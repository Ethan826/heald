import { expect, it } from "vitest"
import { success } from "../catalog/expected.ts"
import { eAlgebra } from "./alphabet.ts"
import { census, compareGenerated, report } from "./k10-generated.ts"
import { assignedBatches } from "./assigned.ts"
import { batchName, familyOrdinals, familySize, idOf, ranges, widths,
} from "./populations.ts"

const timeout = 60_000
const groups = 8

/** Half-open ranges tiling the complete reduced family E. */
export const eBatches = ranges(familySize, widths.k10)

/**
 * Register deterministic batches in one of eight worker files. Every
 * case id and the exact 84 inputs per case are checked by the batch.
 */
export const eGroup = (group: number, ordinals = familyOrdinals,
  workers = groups): void => {
  for (const batch of assignedBatches(ordinals, widths.k10, group, workers)) {
    const [from, to] = batch.range
    it(batchName("K10 E", from, to),
      () => {
        const tally = census()
        const started = Date.now()
        const algebra = success(eAlgebra)
        const ids: Array<string> = []
        for (const generated of batch.cases) {
          ids.push(generated.id)
          expect(generated.inputs).toHaveLength(84)
          compareGenerated(generated, algebra, tally)
        }
        expect([tally.cases, tally.pairs])
          .toEqual([to - from, 84 * (to - from)])
        expect(ids).toEqual(batch.ordinals.map(idOf))
        report(batchName("E", from, to), tally, started)
      }, timeout)
  }
}
