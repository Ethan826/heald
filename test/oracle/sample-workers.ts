import { expect, it } from "vitest"
import { lower } from "../../src/features/lower.ts"
import { natural } from "../catalog/expected.ts"
import { assignedBatches } from "./assigned.ts"
import { buildGrammar } from "./build.ts"
import type { EKind, Token } from "./description.ts"
import { wordsThrough } from "./inputs.ts"
import { eGroup } from "./k10-e-batches.ts"
import { familyAlgebra } from "./o1.ts"
import { o1Group } from "./o1-batches.ts"
import { key, o3Group } from "./o3-batches.ts"
import { batchName, idOf, sampleGroups, sampleOrdinals, widths,
} from "./populations.ts"
import { checkReuse } from "./reuse-differential.ts"

const alphabet: ReadonlyArray<Token<EKind>> = [
  { kind: "a", payload: natural(0) }, { kind: "b", payload: natural(0) },
]
const inputs = wordsThrough(alphabet, natural(7))

/** Register all sampled comparisons and differential batches (S1, S2). */
export const sampleGroup = (group: number): void => {
  o1Group(group, sampleOrdinals, sampleGroups)
  eGroup(group, sampleOrdinals, sampleGroups)
  o3Group(group, sampleOrdinals, sampleGroups)
  for (const batch of assignedBatches(sampleOrdinals, widths.differential,
    group, sampleGroups)) {
    const name = batchName("O3 differential", ...batch.range)
    it(name, () => {
      const started = Date.now()
      expect(batch.cases.map((item) => item.id))
        .toEqual(batch.ordinals.map(idOf))
      for (const item of batch.cases) {
        expect(item.prefixes).toHaveLength(31)
        expect(inputs).toHaveLength(255)
        const grammar = lower(buildGrammar(item.grammar, familyAlgebra))
        checkReuse(grammar, familyAlgebra, item.prefixes, inputs, key)
      }
      process.stdout.write(`${name}: ${String(Date.now() - started)} ms\n`)
    }, 60_000)
  }
}
