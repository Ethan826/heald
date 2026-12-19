import { Array as Arr, Effect, Iterable, Random } from "effect"
import { succ, zero } from "../../src/domain/Natural.ts"
import type {
  EKind, GrammarDescription, Input, RKind,
} from "./description.ts"
import { eKinds, rKinds } from "./alphabet.ts"
import { descriptionsE, expressionsE } from "./exhaustive.ts"
import { wordsThrough } from "./inputs.ts"
import { sampleMember } from "./members.ts"
import { descriptionR, randomInput } from "./random.ts"

/** A shared oracle case with ordered inputs and prefixes (design 11.5). */
export interface GeneratedCase<K extends RKind> {
  readonly id: string
  readonly kinds: ReadonlyArray<K>
  readonly grammar: GrammarDescription<K>
  readonly inputs: ReadonlyArray<Input<K>>
  readonly memberInputs: ReadonlyArray<Input<K>>
  readonly prefixes: ReadonlyArray<Input<K>>
}

/** Generate the reduced three-constructor family lazily (design 11.5). */
export const familyE = (): Iterable<GeneratedCase<EKind>> => {
  const poolCount = expressionsE(3).length
  return Iterable.map(descriptionsE(3), (grammar, ordinal) => {
    const pairOrdinal = ordinal - poolCount
    const indices = [
      Math.floor(pairOrdinal / poolCount), pairOrdinal % poolCount,
    ]
    const id = ordinal < poolCount ? `E:1:${String(ordinal)}` :
      `E:2:${indices.join(":")}`
    return Object.freeze({
      id, kinds: eKinds, grammar, inputs: eInputs, memberInputs: noMembers,
      prefixes: ePrefixes,
    })
  })
}

/** Fixed run seed (design 11.5). */
export const randomSeed = ["heald", "T04g"].join("-")

/** Generate 2,000 independently seeded, lazy random cases (design 11.5). */
export const familyR = (
  seed: string,
): Iterable<Effect.Effect<GeneratedCase<RKind>>> =>
  Iterable.map(Iterable.range(0, 1999), (index) => {
    const id = `R:${String(seed.length)}:${seed}:${String(index)}`
    return generateCase(id).pipe(Random.withSeed(id))
  })

const generateCase = (id: string): Effect.Effect<GeneratedCase<RKind>> =>
  Effect.gen(function*() {
    const grammar = yield* descriptionR()
    const random = yield* Effect.forEach(
      Array.from({ length: 200 }, () => zero), randomInput)
    const attempts = yield* Effect.forEach(
      Array.from({ length: 50 }, () => zero), () => sampleMember(grammar))
    const memberInputs = Object.freeze(Arr.getSomes(attempts))
    return Object.freeze({
      id, kinds: rKinds, grammar,
      inputs: Object.freeze([...random, ...memberInputs]),
      memberInputs, prefixes: rPrefixes,
    })
  })

const two = succ(succ(zero))
const four = succ(succ(two))
const five = succ(four)
const alphabet = <K extends RKind>(kinds: ReadonlyArray<K>, both: boolean) =>
  Object.freeze(kinds.flatMap((kind) => both
    ? [Object.freeze({ kind, payload: zero }),
      Object.freeze({ kind, payload: succ(zero) })]
    : [Object.freeze({ kind, payload: zero })]))

const eInputs = Object.freeze([
  ...wordsThrough(alphabet(eKinds, false), five),
  ...wordsThrough(alphabet(eKinds, true), two),
])
const ePrefixes = wordsThrough(alphabet(eKinds, false), four)
const rPrefixes = wordsThrough(alphabet(rKinds, false), four)
const noMembers: ReadonlyArray<Input<EKind>> = Object.freeze([])
