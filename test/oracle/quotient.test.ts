import { Effect, Iterable, Option, Predicate, Result } from "effect"
import { identity } from "effect/Function"
import { it as effectIt } from "@effect/vitest"
import { expect, it } from "vitest"
import type { Checked } from "../../src/domain/Checked.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import {
  kinds, representatives, type RepresentativeClass, type TerminalAlgebra,
} from "../../src/domain/TerminalAlgebra.ts"
import { check } from "../../src/features/check.ts"
import { success } from "../catalog/expected.ts"
import { rKinds } from "./alphabet.ts"
import { buildOver, type ClassBuilder } from "./build.ts"
import type { GrammarDescription, RKind, Token } from "./description.ts"
import { familyE, familyR, randomSeed } from "./families.ts"
import { wordsThrough } from "./inputs.ts"
import { pool } from "./populations.ts"
import { prepareSource } from "./source.ts"
import { batchTimeout, counted } from "./work.ts"

// By design 5.3, the Lean theorems apply to `representatives` through a finite
// quotient, "formed by the equivalence classes of the representatives that the
// grammar mentions plus one class for every other terminal". A grammar should
// never separate two tokens in one block of that quotient. Here two tokens are
// equal when their kinds are, so each kind that a grammar names is a block, and
// the kinds that it does not name share the block "other". No grammar names
// the kind "e", so that block always has a token.
//
// The test builds each grammar twice: over `representatives`, and over the
// blocks of its quotient. It compares the two languages and the two results of
// `check`. The quotient uses the `kinds` instance, whose operations are written
// separately from those of `representatives`. Both grammars use the same
// oracle, description, builder and analysis, so this test can miss a fault in
// any of them. It has these limits too:
// - It compares classes as sets. It leaves out the order of a class's tokens
//   and which of several equal tokens the class keeps. For the token that a
//   conflict shows, it checks only that the token is in the class that the
//   conflict reports. `test/domain/terminal-algebra.test.ts` tests the order
//   and the tokens kept.
// - Words have at most three tokens, or at most two for the random grammars,
//   and a token has one of two payloads.
// - For a grammar that names no token, it shows only that words of the same
//   length get the same answer. Each test counts those grammars.

/** The kinds of the tokens in the words. */
type Kind = RKind | "e"
/** The blocks of the quotient: a kind that is named, or all the others. */
type Block = RKind | "other"
type T = Token<Kind>
type B = Token<Block>
type C = RepresentativeClass<T>

const token = <K extends string>(kind: K, payload = zero): Token<K> =>
  Object.freeze({ kind, payload })
const one = succ(zero)
const two = succ(one)
const three = succ(two)
const sameKind = (left: T, right: T): boolean => left.kind === right.kind
const tokens = representatives(sameKind)

/** An algebra with every block that some grammar needs. For one grammar, the
 * blocks of the kinds that it does not name stay unused. */
const quotient = success(kinds<B, Block>({
  kinds: [...rKinds, "other"],
  kindOf: ({ kind }) => kind,
  samples: {
    a: token("a"), b: token("b"), c: token("c"), d: token("d"),
    other: token("other"),
  },
}))

/** Name each kind by two equal tokens that no input contains. */
const named: ClassBuilder<Kind, C> = {
  satisfyKind: (accepts) => rKinds.filter(accepts)
    .flatMap(kind => [token(kind, three), token(kind, two)])
    .reduce((left, name) => tokens.union(left, tokens.only(name)),
      tokens.empty),
}

/** The kinds that the terminals of a grammar name, in any of its rules. */
const kindsNamed = (grammar: GrammarDescription<RKind>):
  ReadonlySet<Kind> => {
  const found = new Set<Kind>()
  const record: ClassBuilder<RKind, undefined> = {
    satisfyKind: (accepts) => {
      for (const kind of rKinds.filter(accepts)) found.add(kind)
      return undefined
    },
  }
  buildOver(grammar, record)
  return found
}

/** Send a token to its block in the quotient of the grammar that names these
 * kinds. */
const blockIn = (names: ReadonlySet<Kind>) => ({ kind }: T): B =>
  token(kind !== "e" && names.has(kind) ? kind : "other")

/** Two equal tokens of each kind that a grammar can name, and one of "e". */
const concrete: ReadonlyArray<T> = [
  ...rKinds.flatMap(kind => [token(kind), token(kind, one)]), token("e"),
]
const spell = (word: ReadonlyArray<T | B>): string =>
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
  /** Grammars that name no token. */
  nameless: number
  /** Grammars whose words have tokens of two kinds in the block "other". */
  sharing: number
  accepted: number
  members: number
  words: number
}

/** Compare one grammar on both sides, on every word given. */
const compare = (id: string, grammar: GrammarDescription<RKind>,
  alphabet: ReadonlyArray<T>, words: ReadonlyArray<ReadonlyArray<T>>,
  tally: Tally): void => {
  const fine = buildOver(grammar, named)
  const coarse = buildOver(grammar, quotient)
  const names = kindsNamed(grammar)
  const blockOf = blockIn(names)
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
  tally.nameless += names.size === 0 ? 1 : 0
  const others = alphabet.filter(one => blockOf(one).kind === "other")
  tally.sharing += new Set(others.map(({ kind }) => kind)).size > 1 ? 1 : 0
  tally.accepted += Result.isSuccess(checked) ? 1 : 0
}

const fresh = (): Tally => ({
  grammars: 0, nameless: 0, sharing: 0, accepted: 0, members: 0,
  words: 0,
})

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
    const alphabet = [
      token("a"), token("a", one), token("b"), token("b", one), token("c"),
      token("e"),
    ]
    const words = wordsThrough(alphabet, three)
    measured("quotient E", 8_300_000, () => {
      for (const { id, grammar } of Iterable.take(familyE(), pool)) {
        compare(id, grammar, alphabet, words, tally)
      }
    })
    expect(tally).toEqual({
      grammars: 410, nameless: 245, sharing: 410, accepted: 125,
      members: 1_386, words: 106_190,
    })
  }, batchTimeout)

interface Part {
  readonly from: number
  readonly expected: Omit<Tally, "grammars" | "words">
}

/** Where each part of the random grammars begins, and the tally expected
 * for that part. */
const parts: ReadonlyArray<Part> = [
  { from: 0, expected:
    { nameless: 190, sharing: 423, accepted: 28, members: 2_732 } },
  { from: 500, expected:
    { nameless: 192, sharing: 416, accepted: 34, members: 3_660 } },
  { from: 1_000, expected:
    { nameless: 191, sharing: 427, accepted: 35, members: 3_369 } },
  { from: 1_500, expected:
    { nameless: 170, sharing: 415, accepted: 42, members: 3_411 } },
]
for (const { from, expected } of parts) {
  effectIt.effect(`gives random grammars from ${String(from)} `
    + "the language and check of their quotient", () => Effect.gen(function*() {
    const tally = fresh()
    const words = wordsThrough(concrete, two)
    const cases = yield* Effect.forEach(
      Iterable.take(Iterable.drop(familyR(randomSeed), from), 500), identity)
    measured(`quotient R from ${String(from)}`, 13_500_000, () => {
      for (const { id, grammar } of cases) {
        compare(id, grammar, concrete, words, tally)
      }
    })
    expect(tally).toEqual({ grammars: 500, words: 45_500, ...expected })
  }), batchTimeout)
}
