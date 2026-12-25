import { assert, expect, it } from "@effect/vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { RKind, Token } from "./description.ts"
import { familyE } from "./families.ts"
import { expressionsE } from "./exhaustive.ts"
import { frozenTree } from "./frozen.ts"
import { joinTallies } from "./r-tally.ts"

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

it("joins later R tallies into every field", () => {
  const first = {
    ids: new Set(["R:first"]), counts: new Set([1]), payloads: new Set([0]),
    coverage: new Set(["Term"]), maximum: 1, inputCount: 20, memberCount: 3,
    references: { total: 2, foreign: 0 },
  }
  const later = {
    ids: new Set(["R:later"]), counts: new Set([2]), payloads: new Set([1]),
    coverage: new Set(["Pure"]), maximum: 5, inputCount: 30, memberCount: 5,
    references: { total: 7, foreign: 4 },
  }
  expect(joinTallies([first, later])).toEqual({
    ids: new Set(["R:first", "R:later"]), counts: new Set([1, 2]),
    payloads: new Set([0, 1]), coverage: new Set(["Term", "Pure"]),
    maximum: 5, inputCount: 50, memberCount: 8,
    references: { total: 9, foreign: 4 },
  })
})
