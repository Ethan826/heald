import { Match } from "effect"
import { expect, it } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { EKind, Expr, RKind } from "./description.ts"
import { descriptionsE, expressionsE } from "./exhaustive.ts"
import { frozenTree } from "./frozen.ts"

const children = <K extends RKind>(
  expression: Expr<K>,
): ReadonlyArray<Expr<K>> => Match.value(expression).pipe(
  Match.tags({
    Term: () => [],
    Pure: () => [],
    Ref: () => [],
    Alt: ({ alternatives }) => alternatives,
    Map: ({ source }) => [source],
    Star: ({ source }) => [source],
    Label: ({ source }) => [source],
    Seq: ({ left, right }) => [left, right],
  }),
  Match.exhaustive,
)

const size = <K extends RKind>(expression: Expr<K>): number => {
  const pending = [expression]
  let count = 0
  for (const node of pending) {
    count += 1
    pending.push(...children(node))
  }
  return count
}

const key = (expression: Expr<EKind>) => JSON.stringify(expression)

it("counts exact constructors, not depth, and has no duplicate trees", () => {
  const expressions = expressionsE(4)
  const counts = [1, 2, 3, 4].map((n) =>
    expressions.filter((expression) => size(expression) === n).length)
  expect(counts).toEqual([10, 40, 360, 3040])
  expect(new Set(expressions.map(key)).size).toBe(3450)
  expect(frozenTree(expressions)).toBe(true)
  expect(expressionsE(3)).toEqual(expressions.slice(0, 410))
})

it("has exactly the ten specified leaves", () => {
  const leaves: ReadonlyArray<Expr<EKind>> = [
    { _tag: "Term", kinds: ["a"] },
    { _tag: "Term", kinds: ["b"] },
    { _tag: "Term", kinds: ["a", "b"] },
    { _tag: "Pure", value: { _tag: "Nat", value: zero } },
    { _tag: "Pure", value: { _tag: "Nat", value: succ(zero) } },
    { _tag: "Ref", owner: 0, name: "0" },
    { _tag: "Ref", owner: 0, name: "1" },
    { _tag: "Ref", owner: 1, name: "0" },
    { _tag: "Ref", owner: 1, name: "1" },
    { _tag: "Alt", alternatives: [] },
  ]
  expect(new Set(expressionsE(4).filter((e) => size(e) === 1).map(key)))
    .toEqual(new Set(leaves.map(key)))
})

it("contains every unary and ordered binary product", () => {
  const expressions = expressionsE(4)
  const keys = new Set(expressions.map(key))
  expect(keys.size).toBe(3450)
  for (const source of expressionsE(3)) {
    const expected: ReadonlyArray<Expr<EKind>> = [
      { _tag: "Map", action: { _tag: "Tag", name: "m" }, source },
      { _tag: "Alt", alternatives: [source] },
      { _tag: "Star", action: "list", source },
      { _tag: "Label", name: "L", source },
    ]
    for (const node of expected) expect(keys.has(key(node))).toBe(true)
  }
  const children = expressions.filter((expression) => size(expression) <= 2)
  for (const left of children) {
    for (const right of children) {
      if (size(left) + size(right) <= 3) {
        expect(keys.has(key({ _tag: "Seq", action: "pair", left, right })))
          .toBe(true)
        expect(keys.has(key({ _tag: "Alt", alternatives: [left, right] })))
          .toBe(true)
      }
    }
  }
})

it("actually yields 11,905,950 original grammar descriptions", () => {
  const started = Date.now()
  let count = 0
  for (const description of descriptionsE(4)) {
    count += description.rules.length > 0 ? 1 : 0
  }
  expect(count).toBe(11905950)
  process.stdout.write(
    `E bound four count (ms): ${String(Date.now() - started)}\n`)
}, 60_000)

it("enumerates the reduced ordered rule products exactly once", () => {
  const started = Date.now()
  const expressions = expressionsE(3)
  const indices = new Map(expressions.map((expression, index) =>
    [key(expression), index]))
  const seen = new Set<string>()
  let singles = 0
  let doubles = 0
  for (const description of descriptionsE(3)) {
    expect(Object.isFrozen(description)).toBe(true)
    expect(Object.isFrozen(description.rules)).toBe(true)
    expect(description.rules.every(Object.isFrozen)).toBe(true)
    expect(description.start).toBe("0")
    expect(description.owner).toBe(0)
    const names = description.rules.map(([name]) => name)
    expect(names).toEqual(names.length === 1 ? ["0"] : ["0", "1"])
    const tuple = description.rules.map(([, body]) => indices.get(key(body)))
    expect(tuple.every((index) => index !== undefined)).toBe(true)
    seen.add(JSON.stringify(tuple))
    if (names.length === 1) singles += 1
    else doubles += 1
  }
  expect([singles, doubles, seen.size]).toEqual([410, 168100, 168510])
  process.stdout.write(
    `E reduced count (ms): ${String(Date.now() - started)}\n`)
}, 60_000)
