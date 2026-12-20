import { Iterable, Result } from "effect"
import { assert, expect, it } from "vitest"
import type { EKind } from "./description.ts"
import { familyE, type GeneratedCase } from "./families.ts"
import { compareCases, diagnostic, type Tally } from "./o1.ts"

/** Family E's one-rule pool; two-rule grammars are its ordered pairs. */
export const pool = 410

/** The number of grammars of family E, as T04g measured it (C8). */
export const familySize = pool + pool * pool

/**
 * Grammars per O1 batch: 1,250. In a full `bun run test`, with the other
 * workers running beside it, a batch of 2,500 took up to 10.4 seconds, so
 * a batch of 1,250 stays near a tenth of its limit, which leaves room for
 * a machine slowed several times over by other work (2026-12-20).
 */
export const batchSize = 1_250

/** The deterministic batches `[from, to)` of family E's ordinals (F11). */
export const batches: ReadonlyArray<readonly [number, number]> =
  Array.from({ length: Math.ceil(familySize / batchSize) }, (_, batch) =>
    [batch * batchSize, Math.min(familySize, (batch + 1) * batchSize)])

/** The per-batch timeout, the 60-second ceiling of C8 (C8, F11). */
export const batchTimeout = 60_000

/** The number of worker files the batches are spread over. */
export const o1Groups = 4

/** The id T04g's generator gives the grammar at an ordinal. */
export const idOf = (ordinal: number): string => ordinal < pool
  ? `E:1:${String(ordinal)}`
  : `E:2:${String(Math.floor((ordinal - pool) / pool))}:`
    + String((ordinal - pool) % pool)

/**
 * Check a run's counts: exactly the expected ids in order, 36 inputs
 * each, rows equal to the source size counted apart from the lowering,
 * and 220 spans per row over the 36 inputs (C7).
 */
export const checkTally = (
  tally: Tally, ordinals: ReadonlyArray<number>,
): void => {
  expect(tally.ids).toEqual(ordinals.map(idOf))
  expect(tally.cases).toBe(ordinals.length)
  expect(tally.pairs).toBe(36 * ordinals.length)
  expect(tally.rows).toBe(tally.sizes)
  expect(tally.queries).toBe(220 * tally.rows)
}

/** Compare a run, failing with C7's diagnostic on a disagreement. */
export const compared = (
  cases: Iterable<GeneratedCase<EKind>>,
): Tally => {
  const result = compareCases(cases)
  if (Result.isFailure(result)) expect.fail(diagnostic(result.failure))
  assert(Result.isSuccess(result))
  return result.success
}

/**
 * Register every batch whose number leaves `group` on division by
 * `o1Groups`, so the four worker files together run every batch (F11).
 */
export const o1Group = (group: number): void => {
  for (const batch of batches.keys()) {
    if (batch % o1Groups !== group) continue
    it(`O1 batch ${String(batch)}`, () => { runBatch(batch) }, batchTimeout)
  }
}

/** Run one batch in full, check its counts and print its time (F11). */
export const runBatch = (batch: number): void => {
  const [from, to] = batches[batch] ?? [0, 0]
  expect(to).toBeGreaterThan(from)
  const started = Date.now()
  const tally = compared(
    Iterable.take(Iterable.drop(familyE(), from), to - from))
  const ordinals = Array.from({ length: to - from }, (_, at) => from + at)
  checkTally(tally, ordinals)
  process.stdout.write(`O1 batch ${String(batch)} [${String(from)}, `
    + `${String(to)}): ${String(tally.queries)} queries, `
    + `${String(Date.now() - started)} ms\n`)
}
