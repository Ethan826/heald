import { Effect } from "effect"
import { it } from "@effect/vitest"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { followTable } from "../../src/features/follow.ts"
import { lower } from "../../src/features/lower.ts"
import { natural, success } from "../catalog/expected.ts"
import { eAlgebra, eKinds, rAlgebra, rKinds } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import { buildGrammar } from "./build.ts"
import type { RKind, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import {
  compareFollow, type FollowCounts,
} from "./first-follow-comparisons.ts"
import { prefixGroups, type PrefixGroup } from "./follow-evidence.ts"
import { k6RBatches, k6RBatchName, k6RWordGroups } from "./k6-r-batch-plan.ts"
import {
  kindSamples, lookaheadRandomCases, lookaheadTotals,
  runLookaheadBatch,
} from "./lookahead-batches.ts"
import {
  batchName, familyOrdinals, idOf, sampleGroups, sampleOrdinals, widths,
} from "./populations.ts"
import { batchTimeout } from "./work.ts"

const e = success(eAlgebra)
const r = success(rAlgebra)
const counts = (): FollowCounts => ({ grammars: 0, members: 0, spans: 0 })
const add = (total: FollowCounts, value: FollowCounts) => {
  total.grammars += value.grammars
  total.members += value.members
  total.spans += value.spans
}
const compare = <K extends RKind>(
  groups: ReadonlyArray<PrefixGroup<Token<K>>>,
  grammars: number,
) => (item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>) => {
  const form = lower(buildGrammar(item.grammar, algebra))
  const observed = compareFollow(item.id, algebra, form,
    followTable(algebra, form), groups, token => token.kind)
  return { ...observed, grammars }
}

/** Register one K6 worker over the full family E or its fixed sample. */
export const followEGroup = (
  worker: number, sample: boolean, expected: FollowCounts,
): void => {
  const ordinals = sample ? sampleOrdinals : familyOrdinals
  const batches = assignedBatches(ordinals, widths.k6E, worker, sampleGroups)
  const tallies = new Map<number, FollowCounts>()
  const compareCase = compare(prefixGroups(kindSamples(eKinds), natural(5)), 1)
  for (const { range: [from, to], cases, ordinals } of batches) {
    const name = batchName("K6 E", from, to)
    registerBatch(name, () => {
      const tally = runLookaheadBatch(cases, e, ordinals.map(idOf),
        counts(), compareCase, add)
      tallies.set(from, tally)
      return JSON.stringify(tally)
    })
  }
  const name = `K6 E${sample ? " sample" : ""} totals ${String(worker)}`
  it(name, () => {
    lookaheadTotals(name, tallies, batches.map(({ range: [from] }) => from),
      counts(), expected, add)
  }, batchTimeout)
}

/** Register each assigned R grammar, counting it only in its first batch. */
export const followRGroup = (worker: number, expected: FollowCounts): void => {
  const batches = k6RBatches
    .filter(({ ordinal }) => ordinal % sampleGroups === worker)
  const tallies = new Map<number, FollowCounts>()
  const groups = prefixGroups(kindSamples(rKinds), natural(5))
  for (const [index, batch] of batches.entries()) {
    const { ordinal, words } = batch
    const name = k6RBatchName(batch)
    const selected = k6RWordGroups(batch, groups)
    const grammars = Number(words === undefined || words[0] === 0)
    const compareCase = compare(selected, grammars)
    registerEffectBatch(name, () => Effect.gen(function*() {
      const { generated, ids } = yield* lookaheadRandomCases(ordinal,
        ordinal + 1)
      const tally = runLookaheadBatch(generated, r, ids,
        counts(), compareCase, add, grammars)
      tallies.set(index, tally)
      return JSON.stringify(tally)
    }))
  }
  const name = `K6 R totals ${String(worker)}`
  it(name, () => {
    lookaheadTotals(name, tallies, batches.map((_, index) => index),
      counts(), expected, add)
  }, batchTimeout)
}
