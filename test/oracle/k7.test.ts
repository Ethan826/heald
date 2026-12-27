import { Effect, Predicate } from "effect"
import { it } from "@effect/vitest"
import type { Lowered } from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import type { RuleSet } from "../../src/domain/Rules.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { check, conflictsOf } from "../../src/features/check.ts"
import { leftCycles } from "../../src/features/leftCycles.ts"
import { lower } from "../../src/features/lower.ts"
import { id, natural, success } from "../catalog/expected.ts"
import { eAlgebra, eKinds, rAlgebra, rKinds } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import { buildGrammar } from "./build.ts"
import type { RKind, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import { wordsThrough } from "./inputs.ts"
import { compareEmpty, compareOutcome, compareRows, compareWord } from "./k7-comparisons.ts"
import { compareConflicts } from "./k7-conflicts.ts"
import {
  kindSamples, lookaheadRandomCases, lookaheadTotals, runLookaheadBatch,
} from "./lookahead-batches.ts"
import { batchName, familyOrdinals, idOf, ranges, widths } from "./populations.ts"
import { productiveSearch } from "./productive-search.ts"
import { shapeGraph } from "./reachability.ts"
import { prepareSource } from "./source.ts"
import { batchTimeout } from "./work.ts"

type Counts = { grammars: number } & Record<string, number>
const zeroCounts = (): Counts => ({
  grammars: 0, undefined: 0, foreign: 0, nonproductive: 0, unreachable: 0,
  cycles: 0, productive: 0, pairs: 0, questions: 0, shared: 0, conflicts: 0,
  firstFirst: 0, firstFollow: 0, followFollow: 0, hints: 0, endWitness: 0,
  stage1: 0, stage2: 0, stage3: 0, accepted: 0, stage3Conflicts: 0,
  acceptedWords: 0, members: 0, rows: 0, emptyTrees: 0, ambiguous: 0, words: 0,
})
const add = (total: Counts, value: Counts) => {
  for (const [field, amount] of Object.entries(value)) {
    total[field] = (total[field] ?? 0) + amount
  }
}

const names = <T, C>(
  source: RuleSet<T, C, unknown, unknown>, form: Lowered<C>,
) => {
  const defined = new Set(source.rules.map(([name]) => name))
  const undefinedRules: Array<Refusal<T, C>> = []
  const foreign: Array<Refusal<T, C>> = []
  for (const { id: site, shape } of form.nodes) {
    if (!Predicate.isTagged(shape, "Ref")) continue
    const name = shape.target.rule
    if (!defined.has(name)) undefinedRules.push({ _tag: "UndefinedRule", site, name })
    if (shape.owner !== source.owner) foreign.push({ _tag: "ForeignReference", site, name })
  }
  return { undefined: undefinedRules.length, foreign: foreign.length,
    refusals: [...undefinedRules, ...foreign] }
}

const structure = <T, C>(
  source: RuleSet<T, C, unknown, unknown>, form: Lowered<C>,
  productive: (node: Lowered<C>["start"]) => boolean,
) => {
  const graph = shapeGraph(form)
  const dead: Array<Refusal<T, C>> = []
  for (const { id: node } of form.nodes) {
    const parent = { rule: node.rule, path: node.path.slice(0, -1) }
    if (!productive(node) && (node.path.length === 0 || productive(parent))) {
      dead.push({ _tag: "Nonproductive", node })
    }
  }
  const unreachable = source.rules.flatMap(([name]): Array<Refusal<T, C>> =>
    graph.reaches(id(name)) ? [] : [{ _tag: "UnreachableRule", name }])
  const cycles = leftCycles(form).map((cycle): Refusal<T, C> =>
    ({ _tag: "LeftRecursion", cycle }))
  return { nonproductive: dead.length, unreachable: unreachable.length,
    cycles: cycles.length, refusals: [...dead, ...unreachable, ...cycles] }
}

const compare = <K extends RKind>(
  alphabet: ReadonlyArray<Token<K>>, longest: Natural,
) => (item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>): Counts => {
  const source = buildGrammar(item.grammar, algebra)
  const form = lower(source)
  const productive = productiveSearch(form, algebra)
  const allProductive = form.nodes.every(({ id }) => productive(id))
  const actual = check(algebra, source)
  const conflicts = conflictsOf(algebra, form)
  const tallies = compareConflicts(item.id, algebra, form, alphabet, allProductive, conflicts)
  const nameFaults = names(source, form)
  const initial = {
    grammars: 1, productive: Number(allProductive),
    undefined: nameFaults.undefined, foreign: nameFaults.foreign, ...tallies,
  }
  if (nameFaults.refusals.length > 0) {
    compareOutcome(`${item.id} stage 1`, nameFaults.refusals, actual)
    return { ...initial, stage1: 1 }
  }
  const { refusals, ...structural } = structure(source, form, productive)
  if (refusals.length > 0) {
    compareOutcome(`${item.id} stage 2`, refusals, actual)
    return { ...initial, ...structural, stage2: 1 }
  }
  const accepted = compareOutcome(`${item.id} stage 3`, conflicts, actual)
  const read = prepareSource(algebra, source)
  let words = 0
  let members = 0
  let ambiguous = false
  for (const word of wordsThrough(alphabet, longest)) {
    const oracle = read(word)
    const result = compareWord(`${item.id} word ${JSON.stringify(word)}`,
      accepted !== undefined, oracle.trees(oracle.start))
    words += 1
    members += Number(result.member)
    ambiguous ||= result.ambiguous
  }
  if (accepted === undefined) {
    return { ...initial, stage3: 1, stage3Conflicts: conflicts.length,
      words, ambiguous: Number(ambiguous) }
  }
  compareRows(`${item.id} nullable`, form, accepted.nullable)
  compareRows(`${item.id} FIRST`, form, accepted.first)
  compareRows(`${item.id} items`, form, accepted.items)
  compareRows(`${item.id} epsilon`, form, accepted.epsilon)
  const empty = read([])
  let emptyTrees = 0
  for (const [node, tree] of accepted.epsilon) {
    emptyTrees += compareEmpty(`${item.id} epsilon ${JSON.stringify(node)}`,
      empty.trees(node), tree)
  }
  return { ...initial, accepted: 1, words, acceptedWords: words,
    members, rows: accepted.epsilon.length, emptyTrees }
}

const e = success(eAlgebra)
const r = success(rAlgebra)
const compareE = compare(kindSamples(eKinds), natural(5))
const compareR = compare(kindSamples(rKinds), natural(4))
const eTallies = new Map<number, Counts>()
const rTallies = new Map<number, Counts>()
const batches = assignedBatches(familyOrdinals, widths.k7E, 0, 1)
for (const { range: [from, to], cases, ordinals } of batches) {
  registerBatch(batchName("K7 E", from, to), () => {
    const tally = runLookaheadBatch(cases, e, ordinals.map(idOf), zeroCounts(), compareE, add)
    eTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}
it("K7 E totals", () => {
  lookaheadTotals("K7 E totals", eTallies,
    batches.map(({ range: [from] }) => from), zeroCounts(), {
      grammars: 168_510, undefined: 122, foreign: 100_162, nonproductive: 53_034,
      unreachable: 72_520, cycles: 44_733, productive: 79_868, pairs: 155_990,
      questions: 467_970, shared: 71_894, conflicts: 64_474, firstFirst: 23_391,
      firstFollow: 3_325, followFollow: 37_758, hints: 3_375, endWitness: 36_990,
      stage1: 80_649, stage2: 82_380, stage3: 1_448, accepted: 4_033,
      stage3Conflicts: 1_513, words: 345_303, acceptedWords: 254_079,
      members: 26_830, rows: 22_197, emptyTrees: 9_343, ambiguous: 1_301,
    }, add)
}, batchTimeout)

const random = ranges(2_000, widths.k7R)
for (const [from, to] of random) {
  registerEffectBatch(batchName("K7 R", from, to), () => Effect.gen(function*() {
    const { generated, ids } = yield* lookaheadRandomCases(from, to)
    const tally = runLookaheadBatch(generated, r, ids, zeroCounts(), compareR, add)
    rTallies.set(from, tally)
    return JSON.stringify(tally)
  }))
}
it("K7 R totals", () => {
  lookaheadTotals("K7 R totals", rTallies, random.map(([from]) => from),
    zeroCounts(), {
      grammars: 2_000, undefined: 518, foreign: 127, nonproductive: 2_034,
      unreachable: 1_372, cycles: 1_456, productive: 410, pairs: 10_186,
      questions: 50_930, shared: 4_593, conflicts: 2_769, firstFirst: 793,
      firstFollow: 309, followFollow: 1_667, hints: 49, endWitness: 1_586,
      stage1: 520, stage2: 1_326, stage3: 15, accepted: 139,
      stage3Conflicts: 26, words: 52_514, acceptedWords: 47_399,
      members: 1_948, rows: 469, emptyTrees: 228, ambiguous: 11,
    }, add)
}, batchTimeout)
