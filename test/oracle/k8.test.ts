import { Effect } from "effect"
import { it } from "@effect/vitest"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { firstTable } from "../../src/features/first.ts"
import { itemsTable } from "../../src/features/items.ts"
import { leftCycles } from "../../src/features/leftCycles.ts"
import { lower } from "../../src/features/lower.ts"
import { success } from "../catalog/expected.ts"
import { eAlgebra, rAlgebra } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import { buildGrammar } from "./build.ts"
import {
  compareCycles, compareItems, type CycleCounts, type ItemCounts,
} from "./cycle-items-comparisons.ts"
import type { RKind, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import {
  lookaheadRandomCases, lookaheadTotals, runLookaheadBatch,
} from "./lookahead-batches.ts"
import {
  batchName, familyOrdinals, idOf, ranges, widths,
} from "./populations.ts"
import { batchTimeout } from "./work.ts"

interface Counts extends CycleCounts, ItemCounts {
  grammars: number
}

const e = success(eAlgebra)
const r = success(rAlgebra)
const eTallies = new Map<number, Counts>()
const rTallies = new Map<number, Counts>()
const counts = (): Counts => ({
  grammars: 0, cyclic: 0, cycles: 0, edges: 0, longest: 0, rows: 0, labels: 0,
})
const add = (total: Counts, value: Counts) => {
  total.grammars += value.grammars
  total.cyclic += value.cyclic
  total.cycles += value.cycles
  total.edges += value.edges
  total.longest = Math.max(total.longest, value.longest)
  total.rows += value.rows
  total.labels += value.labels
}
const compare = <K extends RKind>(
  item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>,
): Counts => {
  const form = lower(buildGrammar(item.grammar, algebra))
  const cycles = compareCycles(item.id, algebra, form, leftCycles(form))
  const acyclic = cycles.cyclic === 0
  const first = acyclic ? firstTable(algebra, form) : []
  const items = compareItems(item.id, algebra, form,
    itemsTable(algebra, form), first, acyclic)
  return { grammars: 1, ...cycles, ...items }
}

const batches = assignedBatches(familyOrdinals, widths.k8E, 0, 1)
for (const { range: [from, to], cases, ordinals } of batches) {
  const name = batchName("K8 E", from, to)
  registerBatch(name, () => {
    const tally = runLookaheadBatch(cases, e, ordinals.map(idOf),
      counts(), compare, add)
    eTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}

it("K8 E totals", () => {
  lookaheadTotals("K8 E totals", eTallies,
    batches.map(({ range: [from] }) => from), counts(), {
      grammars: 168_510, cyclic: 97_700, cycles: 116_690, edges: 241_024,
      longest: 6, rows: 400_668, labels: 35_436,
    }, add)
}, batchTimeout)

const random = ranges(2_000, widths.k8R)
for (const [from, to] of random) {
  const name = batchName("K8 R", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const { generated, ids } = yield* lookaheadRandomCases(from, to)
    const tally = runLookaheadBatch(generated, r, ids, counts(), compare, add)
    rTallies.set(from, tally)
    return JSON.stringify(tally)
  }))
}

it("K8 R totals", () => {
  lookaheadTotals("K8 R totals", rTallies, random.map(([from]) => from),
    counts(), {
      grammars: 2_000, cyclic: 1_123, cycles: 1_845, edges: 3_267,
      longest: 14, rows: 6_870, labels: 784,
    }, add)
}, batchTimeout)
