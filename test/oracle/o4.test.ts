import { Effect } from "effect"
import { it } from "vitest"
import { success } from "../catalog/expected.ts"
import { eAlgebra, eKinds, rAlgebra, rKinds } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import {
  kindSamples, lookaheadRandomCases, lookaheadTotals, runLookaheadBatch,
} from "./lookahead-batches.ts"
import { compareRewriting, compareTables } from "./o4-generated.ts"
import {
  batchName, familyOrdinals, idOf, ranges, sampleOrdinals, widths,
} from "./populations.ts"
import { batchTimeout } from "./work.ts"

const e = success(eAlgebra)
const r = success(rAlgebra)
const eSamples = kindSamples(eKinds)
const rSamples = kindSamples(rKinds)

const tableCounts = () => ({
  grammars: 0, productive: 0, contextQuestions: 0, contexts: 0,
  predictionQuestions: 0, predictions: 0,
})
type TableCounts = ReturnType<typeof tableCounts>
const addTables = (total: TableCounts, value: TableCounts) => {
  total.grammars += value.grammars
  total.productive += value.productive
  total.contextQuestions += value.contextQuestions
  total.contexts += value.contexts
  total.predictionQuestions += value.predictionQuestions
  total.predictions += value.predictions
}

const rewriteCounts = () => ({
  grammars: 0, closed: 0, shown: 0, negatives: 0, open: 0,
})
type RewriteCounts = ReturnType<typeof rewriteCounts>
const addRewrites = (total: RewriteCounts, value: RewriteCounts) => {
  total.grammars += value.grammars
  total.closed += value.closed
  total.shown += value.shown
  total.negatives += value.negatives
  total.open += value.open
}

const eTallies = new Map<number, TableCounts>()
const rTallies = new Map<number, TableCounts>()
const rewriteTallies = new Map<number, RewriteCounts>()

const exhaustive = assignedBatches(familyOrdinals, widths.o4E, 0, 1)
for (const { range: [from, to], cases, ordinals } of exhaustive) {
  registerBatch(batchName("O4 E", from, to), () => {
    const tally = runLookaheadBatch(cases, e,
      ordinals.map(idOf), tableCounts(),
      (item, algebra) => compareTables(item, algebra, eSamples), addTables)
    eTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}

it("O4 E totals", () => {
  lookaheadTotals("O4 E totals", eTallies,
    exhaustive.map(({ range }) => range[0]), tableCounts(), {
      grammars: 168_510, productive: 79_868, contextQuestions: 2_881_710,
      contexts: 618_624, predictionQuestions: 3_199_437, predictions: 806_196,
    }, addTables)
}, batchTimeout)

const random = ranges(2_000, widths.o4R)
for (const [from, to] of random) {
  const name = batchName("O4 R", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const { generated, ids } = yield* lookaheadRandomCases(from, to)
    const tally = runLookaheadBatch(generated, r,
      ids, tableCounts(),
      (item, algebra) => compareTables(item, algebra, rSamples),
      addTables)
    rTallies.set(from, tally)
    return JSON.stringify(tally)
  }))
}

it("O4 R totals", () => {
  lookaheadTotals("O4 R totals", rTallies, random.map(([from]) => from),
    tableCounts(), {
      grammars: 2_000, productive: 410, contextQuestions: 109_415,
      contexts: 16_769, predictionQuestions: 127_870, predictions: 26_623,
    }, addTables)
}, batchTimeout)

const sample = assignedBatches(sampleOrdinals, widths.o4Rewriting, 0, 1)
for (const { range: [from, to], cases, ordinals } of sample) {
  registerBatch(batchName("O4 rewriting", from, to), () => {
    const tally = runLookaheadBatch(cases, e,
      ordinals.map(idOf), rewriteCounts(),
      (item, algebra) => compareRewriting(item, algebra, eSamples), addRewrites)
    rewriteTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}

it("O4 rewriting totals", () => {
  lookaheadTotals("O4 rewriting totals", rewriteTallies,
    sample.map(({ range }) => range[0]), rewriteCounts(),
    { grammars: 10_914, closed: 7_120, shown: 39_074,
      negatives: 94_307, open: 49_991 },
    addRewrites)
}, batchTimeout)
