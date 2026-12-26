import { Iterable, Option } from "effect"
import { assert, expect, it } from "vitest"
import { lower } from "../../src/features/lower.ts"
import { natural } from "../catalog/expected.ts"
import { buildGrammar } from "./build.ts"
import { derive } from "./derive.ts"
import { familyE } from "./families.ts"
import { familyAlgebra } from "./o1.ts"
import { compareViability } from "./o3.ts"
import { batchName, idOf, ranges } from "./populations.ts"
import { productiveSearch } from "./productive-search.ts"
import { algebra, grammar, ref, row, term, word } from "./span-support.ts"
import { abc, long, S } from "./viable-fixtures.ts"
import { wordsThrough } from "./inputs.ts"
import { productivity, viability } from "./viable.ts"

const key = (input: ReadonlyArray<{ readonly kind: string }>) =>
  input.map((token) => token.kind).join("")

it("O3 harness finds bad positive and false negative answers", () => {
  const prefixes = wordsThrough(word("abc"), natural(2))
  const inputs = wordsThrough(word("abc"), natural(3))
  const correct = compareViability(abc, algebra, prefixes, inputs, key)
  assert(Option.isSome(correct))
  expect(correct.value.initial).toBe(13)
  expect(correct.value.members).toBe(40)
  expect(compareViability(abc, algebra, prefixes, inputs, key,
    (grammar, alg, prefix) => ({
      ...viability(grammar, alg, prefix),
      node: () => Option.some(word("b")),
    }))).toEqual(Option.none())
  expect(compareViability(abc, algebra, prefixes, inputs, key,
    (grammar, alg, prefix) => ({
      ...viability(grammar, alg, prefix),
      node: () => Option.none(),
    }))).toEqual(Option.none())
})

it("O3 includes a member longer than the entire enumeration bound", () => {
  const result = compareViability(long, algebra,
    wordsThrough(word("a"), natural(4)),
    wordsThrough(word("a"), natural(7)), key)
  assert(Option.isSome(result))
  expect(result.value.positives).toBe(5)
  expect(result.value.productive).toBe(5)
  expect(productiveSearch(long, algebra)(S)).toBe(true)
})

it("O3 rejects productivity absence when bounded tree search succeeds", () => {
  expect(compareViability(abc, algebra, [], [], key, viability, {
    productive: (source, alg) => ({
      ...productivity(source, alg), node: () => Option.none(),
    }),
  })).toEqual(Option.none())
})

it("O3 rejects productivity presence when bounded tree search fails", () => {
  const dead = grammar(S, row(S, ref(S)))
  expect(compareViability(dead, algebra, [], [], key, viability, {
    productive: (source, alg) => ({
      ...productivity(source, alg), node: () => Option.some(word("a")),
    }),
  })).toEqual(Option.none())
  // A real productive witness passes the span check. Only disagreement
  // with the supplied search can make this comparison fail.
  expect(compareViability(abc, algebra, [], [], key, viability, {
    exists: () => () => false,
  })).toEqual(Option.none())
})

it("O3 checks all words using maximal input span tables (R12)", () => {
  const dead = grammar(S, row(S, ref(S)))
  const inputs = wordsThrough(word("abc"), natural(3))
  const built: Array<string> = []
  const result = compareViability(dead, algebra, [], inputs, key, viability, {
    span: (alg, source, input) => {
      built.push(key(input))
      return derive(alg, source, input)
    },
  })
  assert(Option.isSome(result))
  expect(result.value.members).toBe(40)
  expect(built.sort()).toEqual(
    inputs.filter((input) => input.length === 3).map(key).sort())
})

it("O3 finds shorter members even when every longest word is rejected", () => {
  const single = grammar(S, row(S, term("a")))
  const inputs = wordsThrough(word("ab"), natural(3))
  const correct = compareViability(single, algebra, [], inputs, key)
  assert(Option.isSome(correct))
  expect(correct.value.members).toBe(15)
  expect(correct.value.prefixes).toBe(2)
  expect(correct.value.positives).toBe(2)
  expect(compareViability(single, algebra, [], inputs, key,
    (source, alg, prefix) => ({
      ...viability(source, alg, prefix), node: () => Option.none(),
    }))).toEqual(Option.none())
})

const stride = 1_681
const firstPair = 410
const sampleSize = 100

const rehearse = (name: string, from: number, to: number): void => {
  const started = Date.now()
  const firstOrdinal = firstPair + from * stride
  const isSelected = (_: unknown, ordinal: number): boolean =>
    ordinal >= firstOrdinal && (ordinal - firstOrdinal) % stride === 0
  const selected = Iterable.filter(familyE(), isSelected)
  // Exhaust the final range so its count also detects an extra strided case.
  const sample = to === sampleSize
    ? selected
    : Iterable.take(selected, to - from)
  const alphabet = [{ kind: "a", payload: natural(0) },
    { kind: "b", payload: natural(0) }] satisfies ReadonlyArray<
      { kind: "a" | "b"; payload: ReturnType<typeof natural> }>
  const inputs = wordsThrough(alphabet, natural(7))
  const ids: Array<string> = []
  for (const item of sample) {
    const grammar = lower(buildGrammar(item.grammar, familyAlgebra))
    const result = compareViability(grammar, familyAlgebra,
      item.prefixes, inputs, key)
    assert(Option.isSome(result), item.id)
    expect(result.value.initial).toBe(31)
    expect(result.value.members).toBe(255)
    ids.push(item.id)
  }
  expect(ids).toHaveLength(20)
  expect(ids).toEqual(Array.from({ length: to - from }, (_, offset) =>
    idOf(firstPair + (from + offset) * stride)))
  process.stdout.write(`${name}: ${String(Date.now() - started)} ms\n`)
}

for (const [from, to] of ranges(sampleSize, 20)) {
  const name = batchName("O3 rehearsal", from, to)
  it(name, () => { rehearse(name, from, to) }, 60_000)
}
