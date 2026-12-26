import { Effect } from "effect"
import { it } from "@effect/vitest"
import { firstTable } from "../../src/features/first.ts"
import { lower } from "../../src/features/lower.ts"
import { success } from "../catalog/expected.ts"
import { eAlgebra, eKinds, rAlgebra, rKinds } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import { buildGrammar } from "./build.ts"
import type { RKind, Token } from "./description.ts"
import { compareFirst, type FirstCounts } from "./first-follow-comparisons.ts"
import {
  kindSamples, lookaheadRandomCases, lookaheadTotals,
  runLookaheadBatch,
} from "./lookahead-batches.ts"
import {
  batchName, familyOrdinals, idOf, ranges, widths,
} from "./populations.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import type { GeneratedCase } from "./families.ts"
import { batchTimeout } from "./work.ts"

const e = success(eAlgebra)
const r = success(rAlgebra)
const eSamples = kindSamples(eKinds)
const rSamples = kindSamples(rKinds)
const eTallies = new Map<number, FirstCounts>()
const rTallies = new Map<number, FirstCounts>()
const counts = (): FirstCounts => ({
  grammars: 0, rows: 0, open: 0, nonproductive: 0, syntactic: 0, language: 0,
})
const add = (total: FirstCounts, value: FirstCounts) => {
  total.grammars += value.grammars
  total.rows += value.rows
  total.open += value.open
  total.nonproductive += value.nonproductive
  total.syntactic += value.syntactic
  total.language += value.language
}
const compare = <K extends RKind>(samples: ReadonlyArray<Token<K>>) =>
  (item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>) => {
    const form = lower(buildGrammar(item.grammar, algebra))
    return compareFirst(item.id, algebra, form, firstTable(algebra, form),
      samples, token => token.kind)
  }

const batches = assignedBatches(familyOrdinals, widths.k5E, 0, 1)
for (const { range: [from, to], cases, ordinals } of batches) {
  const name = batchName("K5 E", from, to)
  registerBatch(name, () => {
    const tally = runLookaheadBatch(cases, e, ordinals.map(idOf),
      counts(), compare(eSamples), add)
    eTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}

it("K5 E totals", () => {
  lookaheadTotals("K5 E totals", eTallies,
    batches.map(({ range: [from] }) => from), counts(), {
      grammars: 168_510, rows: 960_570, open: 114,
      nonproductive: 88_642, syntactic: 549_876, language: 516_808,
    }, add)
}, batchTimeout)

const random = ranges(2_000, widths.k5R)
for (const [from, to] of random) {
  const name = batchName("K5 R", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const { generated, ids } = yield* lookaheadRandomCases(from, to)
    const tally = runLookaheadBatch(generated, r, ids,
      counts(), compare(rSamples), add)
    rTallies.set(from, tally)
    return JSON.stringify(tally)
  }))
}

it("K5 R totals", () => {
  lookaheadTotals("K5 R totals", rTallies, random.map(([from]) => from),
    counts(), {
      grammars: 2_000, rows: 21_883, open: 431,
      nonproductive: 1_590, syntactic: 18_252, language: 16_792,
    }, add)
}, batchTimeout)
