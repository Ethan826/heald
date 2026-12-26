import { Effect, Iterable, Match } from "effect"
import { assert, expect, it } from "@effect/vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import { registerEffectBatch } from "./batch.ts"
import type { Expr, RKind, Token } from "./description.ts"
import { familyR, randomSeed, type GeneratedCase } from "./families.ts"
import { frozenTree } from "./frozen.ts"
import { batchName, ranges } from "./populations.ts"
import { joinTallies, type RTally } from "./r-tally.ts"
import { batchTimeout } from "./work.ts"

const caseCount = 2_000
const batchWidth = 200
const batches = ranges(caseCount, batchWidth)
const tallies = new Map<number, RTally>()
const kinds: ReadonlyArray<RKind> = ["a", "b", "c", "d"]
const alphabet = kinds.map((kind): Token<RKind> => ({ kind, payload: zero }))
const prefixLength = 4

// Enumerate by first token and suffix to check the generator's prefix order.
const orderedPrefixes = () => {
  const empty: ReadonlyArray<Token<RKind>> = []
  const words = [empty]
  let suffixes = [empty]
  for (let length = 0; length < prefixLength; length += 1) {
    const next = alphabet.flatMap((first) =>
      suffixes.map((suffix) => [first, ...suffix]))
    words.push(...next)
    suffixes = next
  }
  return words
}

const prefixes = orderedPrefixes()

const timed = (
  name: string, test: () => Effect.Effect<void>,
): void => {
  it.effect(name, () => Effect.gen(function*() {
    const started = Date.now()
    yield* test()
    process.stdout.write(`${name}: ${String(Date.now() - started)} ms\n`)
  }), batchTimeout)
}

const effectsIn = (from: number, to: number) =>
  Iterable.take(Iterable.drop(familyR(randomSeed), from), to - from)

const idsIn = (from: number) =>
  Array.from({ length: batchWidth }, (_, offset) =>
    `R:${String(randomSeed.length)}:${randomSeed}:${String(from + offset)}`)

for (const [from, to] of batches) {
  const name = batchName("R corpus", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const observations: Array<RTally> = []
    for (const effect of effectsIn(from, to)) {
      observations.push(inspectCase(yield* effect))
    }
    expect(observations.flatMap(({ ids }) => [...ids]))
      .toEqual(idsIn(from))
    tallies.set(from, joinTallies(observations))
    return undefined
  }))
}

timed("R corpus totals", () => Effect.sync(() => {
  expect([...tallies.keys()].sort((left, right) => left - right))
    .toEqual(batches.map(([from]) => from))
  const { ids, inputCount, maximum, counts, payloads, coverage, memberCount,
    references } = joinTallies([...tallies.values()])
  expect([ids.size, inputCount, maximum]).toEqual([2000, 400000, 10])
  expect(counts).toEqual(new Set([1, 2, 3]))
  expect(payloads).toEqual(new Set([0, 1]))
  expect(coverage).toEqual(new Set([
    "Term", "Pure", "Map", "Alt", "Label", "a", "b", "c", "d",
    "Id", "Tag", "Fst", "Snd", "Const", "pair", "left", "right",
    "list", "count", "Ref:0", "Ref:1", "Ref:2", "Owner:0", "Owner:1",
  ]))
  expect(memberCount).toBeGreaterThan(0)
  process.stdout.write(
    `R members: ${String(memberCount)}; ` +
    `references: ${String(references.total)};` +
    ` foreign: ${String(references.foreign)}\n`)
}))

for (const [from, to] of batches) {
  const name = batchName("R replay", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const other = effectsIn(from, to)[Symbol.iterator]()
    const ids: Array<string> = []
    for (const effect of effectsIn(from, to)) {
      const next = other.next()
      assert(!next.done)
      const first = yield* effect
      expect(yield* next.value).toEqual(first)
      ids.push(first.id)
    }
    expect(ids).toEqual(idsIn(from))
    expect(other.next().done).toBe(true)
    return undefined
  }))
}

timed("R replay order and seeds", () => Effect.gen(function*() {
  expect(randomSeed).toBe("heald-T04g")
  expect(Array.from(familyR(randomSeed))).toHaveLength(caseCount)
  const [first, second, third] = Array.from(
    Iterable.take(familyR(randomSeed), 3))
  assert(first && second && third)
  const original = yield* first
  const originalSecond = yield* second
  yield* third
  expect(yield* second).toEqual(originalSecond)
  expect(yield* first).toEqual(original)
  const ids = new Set<string>()
  for (const seed of ["", "a:1", "a1", "a:"]) {
    const next = familyR(seed)[Symbol.iterator]().next()
    assert(!next.done)
    const changed = yield* next.value
    ids.add(changed.id)
    expect(changed.inputs).not.toEqual(original.inputs)
  }
  expect(ids.size).toBe(4)
}))

const inspectCase = (generated: GeneratedCase<RKind>): RTally => {
  const coverage = new Set<string>()
  const references = { foreign: 0, total: 0 }
  const payloads = new Set<number>()
  let maximum = 0
  expect(frozenTree(generated)).toBe(true)
  expect(generated.grammar.rules.map(([name]) => name)).toEqual(
    Array.from({ length: generated.grammar.rules.length }, (_, index) =>
      String(index)))
  expect(generated.grammar.rules.some(([name]) =>
    name === generated.grammar.start)).toBe(true)
  for (const [, body] of generated.grammar.rules) {
    const size = inspect(body, coverage, references)
    expect(size).toBeGreaterThanOrEqual(1)
    expect(size).toBeLessThanOrEqual(10)
    maximum = Math.max(maximum, size)
  }
  const random = generated.inputs.slice(0, 200)
  expect(random).toHaveLength(200)
  expect(random.every((input) => input.length <= 12)).toBe(true)
  expect(random.flat().every(({ kind, payload }) =>
    ["a", "b", "c", "d"].includes(kind) &&
    (payload === zero || payload === succ(zero)))).toBe(true)
  for (const input of random) {
    for (const token of input) payloads.add(token.payload)
  }
  expect(generated.memberInputs).toEqual(generated.inputs.slice(200))
  expect(generated.memberInputs.length).toBeLessThanOrEqual(50)
  const start = generated.grammar.rules.find(([name]) =>
    name === generated.grammar.start)
  assert(start)
  Match.value(start[1]).pipe(
    Match.tag("Pure", () => {
      expect(generated.memberInputs).toEqual(
        Array.from({ length: 50 }, () => []))
    }),
    Match.orElse(() => undefined),
  )
  expect(generated.prefixes).toEqual(prefixes)
  return {
    ids: new Set([generated.id]),
    counts: new Set([generated.grammar.rules.length]),
    payloads, coverage, maximum, references, inputCount: random.length,
    memberCount: generated.memberInputs.length,
  }
}

interface References { foreign: number; total: number }

const inspect = (
  body: Expr<RKind>, coverage: Set<string>, references: References,
): number => {
  const pending = [body]
  for (const node of pending) {
    Match.valueTags(node, {
      Term: ({ kinds }) => {
        coverage.add("Term")
        for (const kind of kinds) coverage.add(kind)
      },
      Pure: () => { coverage.add("Pure") },
      Ref: ({ name, owner }) => {
        references.total += 1
        if (owner === 1) references.foreign += 1
        coverage.add(`Ref:${name}`)
        coverage.add(`Owner:${String(owner)}`)
      },
      Map: ({ action, source }) => {
        coverage.add("Map")
        Match.valueTags(action, {
          Id: () => { coverage.add("Id") },
          Tag: () => { coverage.add("Tag") },
          Fst: () => { coverage.add("Fst") },
          Snd: () => { coverage.add("Snd") },
          Const: () => { coverage.add("Const") },
        })
        pending.push(source)
      },
      Seq: ({ action, left, right }) => {
        coverage.add(action)
        pending.push(left, right)
      },
      Alt: ({ alternatives }) => {
        coverage.add("Alt")
        pending.push(...alternatives)
      },
      Star: ({ action, source }) => {
        coverage.add(action)
        pending.push(source)
      },
      Label: ({ source }) => {
        coverage.add("Label")
        pending.push(source)
      },
    })
  }
  return pending.length
}
