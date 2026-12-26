import { Effect, Hash, Option, Random } from "effect"
import { assert, expect, it } from "@effect/vitest"
import {
  indexTable, valueAt, type Table,
} from "../../src/domain/Checked.ts"
import type { NodeId } from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import { recursiveAnswers } from "../catalog/analysis-expected.ts"
import { id } from "../catalog/expected.ts"

const fallback = { label: "missing" }

it("indexed lookup agrees with valueAt on fresh and absent ids", () => {
  const table: Table<boolean> = recursiveAnswers
  const lookup = indexTable(false, table)
  for (const [node, value] of table) {
    const fresh = id(node.rule, ...node.path)
    expect(lookup(fresh)).toBe(value)
    expect(lookup(fresh)).toBe(valueAt(false, table, fresh))
  }
  const paths: Table<string> = [[id("A", 0, 1), "ordered"]]
  for (const other of [id("B", 0, 1), id("A", 0), id("A", 1, 0), id("A", 2)]) {
    expect(indexTable("missing", paths)(other)).toBe("missing")
    expect(indexTable("missing", paths)(other))
      .toBe(valueAt("missing", paths, other))
  }
  expect(indexTable(fallback, [])(id("S"))).toBe(fallback)
})

it("valueAt reads true for the fresh handwritten L row", () => {
  expect(valueAt(false, recursiveAnswers, id("L"))).toBe(true)
})

it("indexed lookup preserves first matches and falsy values", () => {
  const none = Option.none()
  const stored = { label: "stored" }
  const table: Table<unknown> = [
    [id("one"), undefined], [id("one"), true], [id("two"), false],
    [id("three"), none], [id("four"), stored],
  ]
  const lookup = indexTable(fallback, table)
  expect(lookup(id("one"))).toBeUndefined()
  expect(lookup(id("two"))).toBe(false)
  expect(lookup(id("three"))).toBe(none)
  expect(lookup(id("four"))).toBe(stored)
  expect(lookup(id("missing"))).toBe(fallback)
})

it("extra fields and custom path iterators do not change indexed equality",
  () => {
    const plain = id("A", 0)
    const extra = { ...plain, detail: "ignored" }
    const unusual = {
      rule: plain.rule,
      path: Object.assign([zero], {
        *[Symbol.iterator]() { yield* id("ignored", 1, 2).path },
      }),
    }
    for (const special of [extra, unusual]) {
      for (const [stored, queried] of [[special, plain], [plain, special]]) {
        assert(stored !== undefined && queried !== undefined)
        const table: Table<string> = [[stored, "found"]]
        expect(valueAt("missing", table, queried)).toBe("found")
        expect(indexTable("missing", table)(queried)).toBe("found")
      }
    }
  })

it("indexed lookup distinguishes colliding root ids FF and aA", () => {
  const left = id("FF")
  const right = id("aA")
  expect(Hash.string(left.rule)).toBe(Hash.string(right.rule))
  const lookup = indexTable("missing", [[left, "left"], [right, "right"]])
  expect(lookup(left)).toBe("left")
  expect(lookup(right)).toBe("right")
})

it("a slash in a rule does not encode a path step", () => {
  const lookup = indexTable("missing", [
    [id("A/0"), "root"], [id("A", 0), "child"],
  ])
  expect(lookup(id("A/0"))).toBe("root")
  expect(lookup(id("A", 0))).toBe("child")
})

it.effect("indexed lookup agrees on seeded tables with repeats and gaps",
  () => Effect.gen(function*() {
    const pool = [id("A"), id("A", 0), id("A", 0, 1), id("A", 1, 0),
      id("B"), id("B", 0), id("FF"), id("aA")]
    const draw = Effect.gen(function*() {
      const length = yield* Random.nextIntBetween(0, 40)
      return yield* Effect.forEach(Array.from({ length }, (_, index) => index),
        (index) => Effect.map(Random.choice(pool), (node): readonly [
          NodeId, { readonly index: number }
        ] => [node, { index }]))
    })
    const tables = yield* Effect.forEach(
      Array.from({ length: 64 }), () => draw,
    ).pipe(Random.withSeed("T04b index"))
    let repeated = 0
    let absent = 0
    for (const table of tables) {
      const lookup = indexTable<unknown>(fallback, table)
      for (const node of pool) {
        const count = table.filter(([stored]) => stored === node).length
        if (count > 1) repeated += 1
        if (count === 0) absent += 1
        const fresh = id(node.rule, ...node.path)
        expect(lookup(fresh)).toBe(valueAt<unknown>(fallback, table, fresh))
      }
    }
    expect(repeated).toBeGreaterThan(0)
    expect(absent).toBeGreaterThan(0)
  }))

it("indexed lookup reads each input row once regardless of call count", () => {
  const table: Array<readonly [NodeId, number]> = []
  const reads: Array<NodeId> = []
  const nodes = [id("A"), id("B"), id("A", 0)]
  for (const [position, node] of nodes.entries()) {
    Object.defineProperty(table, position, {
      get: () => {
        reads.push(node)
        return [node, position]
      },
    })
  }
  const lookup = indexTable(-1, table)
  expect(reads).toEqual(nodes)
  for (const [position, node] of nodes.entries()) {
    expect(lookup(node)).toBe(position)
    expect(lookup(node)).toBe(position)
  }
  expect(reads).toEqual(nodes)
})
