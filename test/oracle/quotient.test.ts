import { Effect, Iterable, Option, Predicate, Result } from "effect"
import { identity } from "effect/Function"
import { it as effectIt } from "@effect/vitest"
import { expect, it } from "vitest"
import type { Checked } from "../../src/domain/Checked.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import {
  representatives, type RepresentativeClass, type TerminalAlgebra,
} from "../../src/domain/TerminalAlgebra.ts"
import { check } from "../../src/features/check.ts"
import { success } from "../catalog/expected.ts"
import { rAlgebra, rKinds } from "./alphabet.ts"
import { buildOver, type ClassBuilder } from "./build.ts"
import type { GrammarDescription, RKind, Token } from "./description.ts"
import { familyE, familyR, randomSeed } from "./families.ts"
import { wordsThrough } from "./inputs.ts"
import { pool } from "./populations.ts"
import { prepareSource } from "./source.ts"
import { batchTimeout, counted } from "./work.ts"

// The operations of `representatives` compare tokens only with the given
// equality. So a grammar should have the language and the result of `check`
// that its finite quotient has. The kinds here are the blocks of the
// quotient, and the equality ignores the payload. The quotient side uses the
// `kinds` instance, whose operations are written separately from those of
// `representatives`. Both sides use the same oracle, the same grammars and
// the same analysis, so this test cannot find a fault in the oracle, the
// grammars or the analysis. Its words have at most three tokens, or at most
// two for the random grammars, and only two payloads, so it cannot find a
// fault that needs more.

type T = Token<RKind>
type C = RepresentativeClass<T>

const token = (kind: RKind, payload = zero): T =>
  Object.freeze({ kind, payload })
const one = succ(zero)
const two = succ(one)
const three = succ(two)
const sameKind = (left: T, right: T): boolean => left.kind === right.kind
const tokens = representatives(sameKind)
const quotient = success(rAlgebra)

/** Name each kind by two equal tokens that no input contains. */
const named: ClassBuilder<RKind, C> = {
  satisfyKind: (accepts) => rKinds.filter(accepts)
    .flatMap(kind => [token(kind, three), token(kind, two)])
    .reduce((left, name) => tokens.union(left, tokens.only(name)),
      tokens.empty),
}

/** Every token of a block, for each kind, in both payloads. */
const concrete = rKinds.flatMap(kind => [token(kind), token(kind, one)])
const blockOf = ({ kind }: T): T => token(kind)
const spell = (word: ReadonlyArray<T>): string =>
  word.map(({ kind, payload }) => `${kind}${String(payload)}`).join(" ")

/** The sorted kinds of a class of either instance. A kind that is there twice
 * stays twice, so that a union that repeats a token is caught. */
const blocks = (value: unknown): ReadonlyArray<string> | undefined => {
  if (Predicate.hasProperty(value, "representatives")
    && Array.isArray(value.representatives)) {
    const kinds = value.representatives.map(entry =>
      Predicate.hasProperty(entry, "kind") ? String(entry.kind) : "?")
    return [...kinds].sort()
  }
  return Predicate.hasProperty(value, "kinds") && Array.isArray(value.kinds)
    ? value.kinds.map(String).sort() : undefined
}

/** Write a result as text, with each class as its blocks. Functions are
 * left out. */
const show = (value: unknown): string => JSON.stringify(value,
  (_key, entry: unknown) => blocks(entry) ?? entry)

/** The tables of an accepted grammar, or every refusal without its witness. */
const outcome = <X, D>(result: Result.Result<Checked<X, D, unknown>,
  ReadonlyArray<Refusal<X, D>>>): string => Result.match(result, {
  onSuccess: ({ nullable, first, items, epsilon }) =>
    show({ nullable, first, items, epsilon }),
  onFailure: (refusals) => show(refusals.map(refusal =>
    Predicate.isTagged(refusal, "Conflict")
      ? { ...refusal, witness: Predicate.isTagged(refusal.witness, "Token") }
      : refusal)),
})

/** A conflict's witness is a token of the class that it is shown for. */
const witnessesHeld = <X, D>(algebra: TerminalAlgebra<X, D>,
  refusals: ReadonlyArray<Refusal<X, D>>): boolean =>
  refusals.every(refusal => !Predicate.isTagged(refusal, "Conflict")
    || !Predicate.isTagged(refusal.witness, "Token")
    || algebra.member(refusal.shared.terminalClass, refusal.witness.token))

interface Tally {
  grammars: number
  accepted: number
  members: number
  words: number
}

/** Compare one grammar on both sides, on every word given. */
const compare = (id: string, grammar: GrammarDescription<RKind>,
  words: ReadonlyArray<ReadonlyArray<T>>, tally: Tally): void => {
  const fine = buildOver(grammar, named)
  const coarse = buildOver(grammar, quotient)
  const checked = check(tokens, fine)
  expect(outcome(checked), id).toBe(outcome(check(quotient, coarse)))
  const refusals = Option.getOrElse(Result.getFailure(checked), () => [])
  expect(witnessesHeld(tokens, refusals), id).toBe(true)
  const read = prepareSource(tokens, fine)
  const readBlocks = prepareSource(quotient, coarse)
  const known = new Map<string, boolean>()
  const inQuotient = (word: ReadonlyArray<T>): boolean => {
    const image = word.map(blockOf)
    const key = spell(image)
    const earlier = known.get(key)
    if (earlier !== undefined) return earlier
    const oracle = readBlocks(image)
    const found = oracle.member(oracle.start)
    known.set(key, found)
    return found
  }
  for (const word of words) {
    const oracle = read(word)
    const member = oracle.member(oracle.start)
    expect(member, `${id} on [${spell(word)}]`).toBe(inQuotient(word))
    tally.members += member ? 1 : 0
    tally.words += 1
  }
  tally.grammars += 1
  tally.accepted += Result.isSuccess(checked) ? 1 : 0
}

const fresh = (): Tally => ({ grammars: 0, accepted: 0, members: 0, words: 0 })

/** Run the comparisons, and fail if they take more steps than the limit. */
const measured = (name: string, limit: number, run: () => void): void => {
  const { steps } = counted(run)
  process.stdout.write(`${name}: ${String(steps)} steps\n`)
  expect(steps).toBeGreaterThan(0)
  expect(steps).toBeLessThanOrEqual(limit)
}

it("gives family E's single rules the language and check of their quotient",
  () => {
    const tally = fresh()
    const words = wordsThrough([
      token("a"), token("a", one), token("b"), token("b", one), token("c"),
    ], three)
    measured("quotient E", 5_900_000, () => {
      for (const { id, grammar } of Iterable.take(familyE(), pool)) {
        compare(id, grammar, words, tally)
      }
    })
    expect(tally).toEqual({
      grammars: 410, accepted: 125, members: 1_386, words: 63_960,
    })
  }, batchTimeout)

/**
 * Where each part begins, how many of its grammars `check` accepts, and how
 * many of the words tried are in the language of their grammar.
 */
const parts: ReadonlyArray<readonly [number, number, number]> = [
  [0, 28, 2_732], [500, 34, 3_660], [1_000, 35, 3_369], [1_500, 42, 3_411],
]
for (const [from, accepted, members] of parts) {
  effectIt.effect(`gives random grammars from ${String(from)} `
    + "the language and check of their quotient", () => Effect.gen(function*() {
    const tally = fresh()
    const words = wordsThrough(concrete, two)
    const cases = yield* Effect.forEach(
      Iterable.take(Iterable.drop(familyR(randomSeed), from), 500), identity)
    measured(`quotient R from ${String(from)}`, 12_000_000, () => {
      for (const { id, grammar } of cases) compare(id, grammar, words, tally)
    })
    expect(tally).toEqual({
      grammars: 500, accepted, members, words: 36_500,
    })
  }), batchTimeout)
}
