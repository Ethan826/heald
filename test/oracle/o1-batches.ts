import { Result } from "effect"
import { assert, expect, it } from "vitest"
import type { EKind } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import { compareCases, diagnostic, type Tally } from "./o1.ts"
import { assignedBatches } from "./assigned.ts"
import { batchName, familyOrdinals, familySize, idOf, ranges, widths,
} from "./populations.ts"

/** Family E's one-rule pool; two-rule grammars are its ordered pairs. */
export { pool, familySize, idOf } from "./populations.ts"

/** The deterministic batches `[from, to)` of family E's ordinals (F11). */
export const batches = ranges(familySize, widths.o1)

/** The per-batch timeout, the 60-second ceiling of C8 (C8, F11). */
export const batchTimeout = 60_000

/** The number of worker files the batches are spread over. */
export const o1Groups = 4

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
export const o1Group = (group: number, ordinals = familyOrdinals,
  groups = o1Groups): void => {
  for (const batch of assignedBatches(ordinals, widths.o1, group, groups)) {
    const name = batchName("O1", ...batch.range)
    it(name, () => {
      const started = Date.now()
      const tally = compared(batch.cases)
      checkTally(tally, batch.ordinals)
      process.stdout.write(`${name}: ${String(tally.queries)} queries, `
        + `${String(Date.now() - started)} ms\n`)
    }, batchTimeout)
  }
}
