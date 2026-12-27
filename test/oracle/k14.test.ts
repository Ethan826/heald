import { Effect, Option } from "effect"
import { it } from "@effect/vitest"
import { indexTable } from "../../src/domain/Checked.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import { epsilonStep, epsilonTable } from "../../src/features/epsilon.ts"
import { factorHint } from "../../src/features/factorHint.ts"
import { leftCycles } from "../../src/features/leftCycles.ts"
import { lower } from "../../src/features/lower.ts"
import { nullableTable } from "../../src/features/nullable.ts"
import { blank, repeatSteps, rounds } from "../../src/features/support.ts"
import { success } from "../catalog/expected.ts"
import { eAlgebra, rAlgebra } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import { buildGrammar } from "./build.ts"
import { derive } from "./derive.ts"
import type { RKind, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import { compareHints } from "./k14-comparisons.ts"
import { compareTreeTables, compareTrees } from "./k14-tree-comparisons.ts"
import {
  lookaheadRandomCases, lookaheadTotals, runLookaheadBatch,
} from "./lookahead-batches.ts"
import { batchName, familyOrdinals, idOf, ranges, widths } from "./populations.ts"
import { batchTimeout } from "./work.ts"

interface Counts {
  grammars: number
  acyclic: number
  nullableRows: number
  missing: number
  pairs: number
  hints: number
}

const e = success(eAlgebra)
const r = success(rAlgebra)
const eTallies = new Map<number, Counts>()
const rTallies = new Map<number, Counts>()
const counts = (): Counts => ({
  grammars: 0, acyclic: 0, nullableRows: 0, missing: 0, pairs: 0, hints: 0,
})
const add = (total: Counts, value: Counts) => {
  total.grammars += value.grammars
  total.acyclic += value.acyclic
  total.nullableRows += value.nullableRows
  total.missing += value.missing
  total.pairs += value.pairs
  total.hints += value.hints
}

const compare = <K extends RKind>(
  item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>,
): Counts => {
  const form = lower(buildGrammar(item.grammar, algebra))
  const oracle = derive(algebra, form, [])
  const oracleNullable = (node: typeof form.start) =>
    oracle.has({ node, start: zero, end: zero })
  const acyclic = leftCycles(form).length === 0
  const actual = epsilonTable(form)
  const trees = compareTrees(item.id, form, actual, oracleNullable, acyclic)
  const nullable = indexTable(false, nullableTable(form))
  const full = repeatSteps(previous => epsilonStep(form, nullable, previous),
    rounds(form), blank(form, Option.none<Tree<never>>()))
  compareTreeTables(item.id, full, actual)
  const hints = compareHints(item.id, algebra, form, oracleNullable,
    (node, pair) => factorHint(algebra, form, nullable, node, pair))
  return { grammars: 1, acyclic: acyclic ? 1 : 0, ...trees, ...hints }
}

const batches = assignedBatches(familyOrdinals, widths.k14E, 0, 1)
for (const { range: [from, to], cases, ordinals } of batches) {
  const name = batchName("K14 E", from, to)
  registerBatch(name, () => {
    const tally = runLookaheadBatch(cases, e, ordinals.map(idOf),
      counts(), compare, add)
    eTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}

it("K14 E totals", () => {
  lookaheadTotals("K14 E totals", eTallies,
    batches.map(({ range: [from] }) => from), counts(), {
      grammars: 168_510, acyclic: 70_810, nullableRows: 363_176,
      missing: 13_192, pairs: 82_100, hints: 7_863,
    }, add)
}, batchTimeout)

const random = ranges(2_000, widths.k14R)
for (const [from, to] of random) {
  const name = batchName("K14 R", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const { generated, ids } = yield* lookaheadRandomCases(from, to)
    const tally = runLookaheadBatch(generated, r, ids, counts(), compare, add)
    rTallies.set(from, tally)
    return JSON.stringify(tally)
  }))
}

it("K14 R totals", () => {
  lookaheadTotals("K14 R totals", rTallies, random.map(([from]) => from),
    counts(), {
      grammars: 2_000, acyclic: 877, nullableRows: 10_839,
      missing: 286, pairs: 7_479, hints: 99,
    }, add)
}, batchTimeout)
