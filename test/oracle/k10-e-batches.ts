import { Iterable } from "effect"
import { expect, it } from "vitest"
import { success } from "../catalog/expected.ts"
import { eAlgebra } from "./alphabet.ts"
import { familyE } from "./families.ts"
import { census, compareGenerated, report } from "./k10-generated.ts"
import { familySize, idOf } from "./o1-batches.ts"

/** Rehearsal: 100 E cases took 689 ms; each batch has ample margin. */
const batchSize = 2_000
const timeout = 60_000
const groups = 8

/** Half-open ranges tiling the complete reduced family E. */
export const eBatches: ReadonlyArray<readonly [number, number]> =
  Array.from({ length: Math.ceil(familySize / batchSize) }, (_, batch) =>
    [batch * batchSize, Math.min(familySize, (batch + 1) * batchSize)])

/**
 * Register deterministic batches in one of eight worker files. Every
 * case id and the exact 84 inputs per case are checked by the batch.
 */
export const eGroup = (group: number): void => {
  for (const [batch, [from, to]] of eBatches.entries()) {
    if (batch % groups !== group) continue
    it(`K10 E batch ${String(batch)} [${String(from)}, ${String(to)})`,
      () => {
        const tally = census()
        const started = Date.now()
        const algebra = success(eAlgebra)
        for (const generated of Iterable.take(
          Iterable.drop(familyE(), from), to - from)) {
          expect(generated.id).toBe(idOf(from + tally.cases))
          expect(generated.inputs).toHaveLength(84)
          compareGenerated(generated, algebra, tally)
        }
        expect([tally.cases, tally.pairs])
          .toEqual([to - from, 84 * (to - from)])
        report(`E batch ${String(batch)}`, tally, started)
      }, timeout)
  }
}
