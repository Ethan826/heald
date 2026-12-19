import { Effect, Iterable, Match } from "effect"
import { assert, expect, it } from "@effect/vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { Expr, RKind, Token } from "./description.ts"
import { familyE, familyR, randomSeed } from "./families.ts"
import { expressionsE } from "./exhaustive.ts"
import { frozenTree } from "./frozen.ts"

const wordKeys = (words: ReadonlyArray<ReadonlyArray<unknown>>) =>
  words.map((word) => JSON.stringify(word))

const orderedWords = <T>(alphabet: ReadonlyArray<T>, length: number) => {
  const all: Array<ReadonlyArray<T>> = [[]]
  for (let size = 1; size <= length; size += 1) {
    const count = alphabet.length ** size
    for (let ordinal = 0; ordinal < count; ordinal += 1) {
      const word = Array.from({ length: size }, (_, index) =>
        alphabet[Math.floor(ordinal / alphabet.length ** (size - index - 1))
          % alphabet.length])
      all.push(word.filter((token) => token !== undefined))
    }
  }
  return all
}

const tokens = <K extends RKind>(kinds: ReadonlyArray<K>, both: boolean) =>
  kinds.flatMap((kind): ReadonlyArray<Token<K>> => both
    ? [{ kind, payload: zero }, { kind, payload: succ(zero) }]
    : [{ kind, payload: zero }])

it("shares exact E inputs and ordered prefixes on early consumption", () => {
  const iterator = familyE()[Symbol.iterator]()
  const first = iterator.next()
  assert(!first.done)
  const kinds = ["a", "b"] as const
  const kindWords = orderedWords(tokens(kinds, false), 5)
  const payloadWords = orderedWords(tokens(kinds, true), 2)
  expect(first.value.inputs).toEqual([...kindWords, ...payloadWords])
  expect(first.value.prefixes).toEqual(orderedWords(tokens(kinds, false), 4))
  expect(first.value.memberInputs).toEqual([])
  expect(new Set(wordKeys(first.value.inputs)).size).toBe(77)
  expect(first.value.inputs).toHaveLength(84)
  expect(first.value.prefixes).toHaveLength(31)
  expect(Object.isFrozen(first.value)).toBe(true)
  expect(Object.isFrozen(first.value.inputs)).toBe(true)
  expect(frozenTree(first.value)).toBe(true)
  expect(Reflect.set(first.value.grammar, "start", "X")).toBe(false)
  expect(Reflect.set(first.value.inputs, 0, [])).toBe(false)
  expect(Reflect.set({ start: "0" }, "start", "X")).toBe(true)
  const second = iterator.next()
  assert(!second.done)
  expect(second.value.inputs).toBe(first.value.inputs)
  expect(second.value.prefixes).toBe(first.value.prefixes)
})

it("replays each ordered E grammar with unique reconstructible IDs", () => {
  const started = Date.now()
  const expressions = expressionsE(3)
  const indexes = new Map(expressions.map((body, index) =>
    [JSON.stringify(body), index]))
  const replay = familyE()[Symbol.iterator]()
  const seen = new Set<string>()
  let count = 0
  for (const generated of familyE()) {
    const other = replay.next()
    assert(!other.done)
    expect(generated.id).toBe(other.value.id)
    expect(generated.grammar).toEqual(other.value.grammar)
    const bodies = generated.grammar.rules.map(([, body]) =>
      indexes.get(JSON.stringify(body)))
    expect(generated.id).toBe(`E:${String(bodies.length)}:${bodies.join(":")}`)
    seen.add(generated.id)
    count += 1
  }
  expect(replay.next().done).toBe(true)
  expect([count, seen.size]).toEqual([168510, 168510])
  process.stdout.write(`E replay (ms): ${String(Date.now() - started)}\n`)
}, 60_000)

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

it.effect("covers the R corpus, input bounds, prefixes and actions",
  () => Effect.gen(function*() {
    const started = Date.now()
    const cases = familyR(randomSeed)
    const coverage = new Set<string>()
    const counts = new Set<number>()
    const ids = new Set<string>()
    const references = { foreign: 0, total: 0 }
    const payloads = new Set<number>()
    let maximum = 0
    let inputCount = 0
    let memberCount = 0
    const prefixes = orderedWords(tokens(["a", "b", "c", "d"], false), 4)
    for (const effect of cases) {
      const generated = yield* effect
      expect(frozenTree(generated)).toBe(true)
      ids.add(generated.id)
      counts.add(generated.grammar.rules.length)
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
      inputCount += random.length
      memberCount += generated.memberInputs.length
    }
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
    process.stdout.write(`R coverage (ms): ${String(Date.now() - started)}\n`)
  }), 60_000)

it.effect("replays every R case and independently seeded effects",
  () => Effect.gen(function*() {
    const started = Date.now()
    expect(randomSeed).toBe("heald-T04g")
    const other = familyR(randomSeed)[Symbol.iterator]()
    let count = 0
    for (const effect of familyR(randomSeed)) {
      const next = other.next()
      assert(!next.done)
      const first = yield* effect
      expect(yield* next.value).toEqual(first)
      expect(first.id).toBe(
        `R:${String(randomSeed.length)}:${randomSeed}:${String(count)}`)
      count += 1
    }
    expect(count).toBe(2000)
    expect(other.next().done).toBe(true)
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
    process.stdout.write(
      `R reproduction (ms): ${String(Date.now() - started)}\n`)
  }), 60_000)
