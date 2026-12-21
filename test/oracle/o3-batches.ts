import { Iterable, Option } from "effect"
import { assert, expect, it } from "vitest"
import { lower } from "../../src/features/lower.ts"
import { natural } from "../catalog/expected.ts"
import { buildGrammar } from "./build.ts"
import type { Token, EKind } from "./description.ts"
import { familyE, type GeneratedCase } from "./families.ts"
import { wordsThrough } from "./inputs.ts"
import { exprSize, familyAlgebra } from "./o1.ts"
import { familySize, idOf } from "./o1-batches.ts"
import { compareViability } from "./o3.ts"

/**
 * O3's deterministic batch width (R12). The previous 125-case batches
 * took up to 19.644 seconds. A fifth of that width targets four seconds
 * with room for variation under the 60-second ceiling.
 */
export const batchSize = 25

/** Full family E partition, half-open ordinal intervals (C10). */
export const batches = Array.from(
  { length: Math.ceil(familySize / batchSize) },
  (_, index): readonly [number, number] => [
    index * batchSize, Math.min(familySize, (index + 1) * batchSize),
  ],
)

/** The worker files divide the batches by residue (C9). */
export const groups = 8

/** Family E's kind-word key, exact for the all-zero payload corpus (C9). */
export const key = (input: ReadonlyArray<Token<EKind>>): string =>
  input.map((token) => token.kind).join("")

const alphabet: ReadonlyArray<Token<EKind>> = [
  { kind: "a", payload: natural(0) }, { kind: "b", payload: natural(0) },
]
const inputs = wordsThrough(alphabet, natural(7))

/** Run each batch assigned to one worker file, with its pinned counts. */
export const o3Group = (group: number): void => {
  // Generate the family once per worker, retaining only its own cases.
  const assigned = Array.from(Iterable.filter(familyE(), (_, ordinal) =>
    Math.floor(ordinal / batchSize) % groups === group))
  let offset = 0
  for (const [index, range] of batches.entries()) {
    if (index % groups !== group) continue
    const count = range[1] - range[0]
    const cases = assigned.slice(offset, offset + count)
    offset += count
    it(`O3 batch ${String(index)}`, () => { runBatch(range, cases) }, 60_000)
  }
}

const runBatch = (
  [from, to]: readonly [number, number],
  cases: ReadonlyArray<GeneratedCase<EKind>>,
): void => {
  const started = Date.now()
  const ids: Array<string> = []
  let initial = 0
  let members = 0
  let prefixes = 0
  let positives = 0
  let productive = 0
  let rows = 0
  for (const item of cases) {
    ids.push(item.id)
    const names = item.grammar.rules.map(([name]) => name)
    assert(new Set(names).size === names.length, item.id)
    const grammar = lower(buildGrammar(item.grammar, familyAlgebra))
    for (const [, body] of item.grammar.rules) rows += exprSize(body)
    const result = compareViability(grammar, familyAlgebra,
      item.prefixes, inputs, key)
    assert(Option.isSome(result), item.id)
    initial += result.value.initial
    members += result.value.members
    prefixes += result.value.prefixes
    positives += result.value.positives
    productive += result.value.productive
  }
  expect(ids).toEqual(Array.from({ length: to - from },
    (_, index) => idOf(from + index)))
  expect(initial).toBe(31 * ids.length)
  expect(members).toBe(255 * ids.length)
  expect(productive).toBe(rows)
  process.stdout.write(`O3 [${String(from)}, ${String(to)}): `
    + JSON.stringify({ initial, members, prefixes, positives, productive })
    + `, ${String(Date.now() - started)} ms\n`)
}
