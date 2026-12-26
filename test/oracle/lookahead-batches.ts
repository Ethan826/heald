import { Effect, Iterable } from "effect"
import { identity } from "effect/Function"
import { expect } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import type { RKind, Token } from "./description.ts"
import { familyR, randomSeed, type GeneratedCase } from "./families.ts"

/** The maximum duration of a single generated comparison batch. */
export const lookaheadTimeout = 60_000

/** The kind samples with payload zero used by the lookahead comparisons. */
export const kindSamples = <K extends RKind>(
  kinds: ReadonlyArray<K>,
): ReadonlyArray<Token<K>> => kinds.map(kind => ({ kind, payload: zero }))

const randomCases = familyR(randomSeed)

/** Generate family R cases and independent expected ids in range order. */
export const lookaheadRandomCases = (from: number, to: number) =>
  Effect.gen(function*() {
    const cases = Iterable.take(Iterable.drop(randomCases, from), to - from)
    const generated = yield* Effect.forEach(cases, identity)
    const ids = Array.from({ length: to - from }, (_, offset) =>
      `R:${String(randomSeed.length)}:${randomSeed}:${String(from + offset)}`)
    return { generated, ids }
  })

/** Sum the counters and check replay ids and the number of new grammars. */
export const runLookaheadBatch = <
  K extends RKind, Counts extends { grammars: number },
>(
  name: string, cases: ReadonlyArray<GeneratedCase<K>>,
  alphabet: KindAlgebra<Token<K>, K>, ids: ReadonlyArray<string>,
  started: number, initial: Counts,
  compare: (
    item: GeneratedCase<K>, alphabet: KindAlgebra<Token<K>, K>,
  ) => Counts,
  add: (total: Counts, value: Counts) => void,
  expectedGrammars = ids.length,
): Counts => {
  const actual: Array<string> = []
  for (const item of cases) {
    add(initial, compare(item, alphabet))
    actual.push(item.id)
  }
  expect(actual).toEqual(ids)
  expect(initial.grammars).toBe(expectedGrammars)
  process.stdout.write(
    `${name}: ${JSON.stringify(initial)} ${String(Date.now() - started)} ms\n`)
  return initial
}

/** Check every assigned batch finished and report its worker's totals. */
export const lookaheadTotals = <Counts extends { grammars: number }>(
  name: string, tallies: ReadonlyMap<number, Counts>,
  assigned: ReadonlyArray<number>, total: Counts, expected: Counts,
  add: (total: Counts, value: Counts) => void,
): void => {
  for (const tally of tallies.values()) add(total, tally)
  process.stdout.write(`${name}: ${JSON.stringify(total)}\n`)
  expect([...tallies.keys()]).toEqual(assigned)
  expect(total).toEqual(expected)
}
