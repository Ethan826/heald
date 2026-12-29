import { Effect, Iterable } from "effect"
import { expect, it } from "@effect/vitest"
import { identity } from "effect/Function"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { lower } from "../../src/features/lower.ts"
import { nullableTable } from "../../src/features/nullable.ts"
import { productiveTable } from "../../src/features/productive.ts"
import { reachableTable } from "../../src/features/reachable.ts"
import { success } from "../catalog/expected.ts"
import { eAlgebra, rAlgebra } from "./alphabet.ts"
import { assignedBatches } from "./assigned.ts"
import { registerBatch, registerEffectBatch } from "./batch.ts"
import { buildGrammar } from "./build.ts"
import type { RKind, Token } from "./description.ts"
import { familyR, randomSeed, type GeneratedCase } from "./families.ts"
import {
  addCounts, analyses, compareTables, counts, expectedTables, type Counts,
} from "./k4-compare.ts"
import {
  batchName, familyOrdinals, idOf, ranges, widths,
} from "./populations.ts"
import { batchTimeout } from "./work.ts"

const e = success(eAlgebra)
const r = success(rAlgebra)
const eTallies = new Map<number, Counts>()
const rTallies = new Map<number, Counts>()

const compare = <K extends RKind>(
  item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>, tally: Counts,
): void => {
  const lowered = lower(buildGrammar(item.grammar, algebra))
  const { tables, closed } = expectedTables(item.id, algebra, lowered)
  compareTables(item.id, {
    nullable: nullableTable(lowered),
    productive: productiveTable(algebra, lowered),
    reachable: reachableTable(lowered),
  }, tables)
  tally.grammars += 1
  tally.rows += lowered.nodes.length
  for (const analysis of analyses) {
    tally[analysis] += tables[analysis].filter(([, answer]) => answer).length
  }
  if (!closed) tally.open += 1
}

const run = <K extends RKind>(
  cases: Iterable<GeneratedCase<K>>,
  algebra: KindAlgebra<Token<K>, K>, ids: ReadonlyArray<string>,
): Counts => {
  const tally = counts()
  const actual: Array<string> = []
  for (const item of cases) {
    compare(item, algebra, tally)
    actual.push(item.id)
  }
  expect(actual).toEqual(ids)
  expect(tally.grammars).toBe(ids.length)
  return tally
}

const totals = (
  name: string, tallies: ReadonlyMap<number, Counts>, count: number,
  width: number, expected: Counts,
): void => {
  expect([...tallies.keys()])
    .toEqual(ranges(count, width).map(([from]) => from))
  const total = counts()
  for (const tally of tallies.values()) addCounts(total, tally)
  process.stdout.write(`${name}: ${JSON.stringify(total)}\n`)
  expect(total).toEqual(expected)
}

for (const { range: [from, to], cases, ordinals } of
  assignedBatches(familyOrdinals, widths.k4E, 0, 1)) {
  const name = batchName("K4 E", from, to)
  registerBatch(name, () => {
    const tally = run(cases, e, ordinals.map(idOf))
    eTallies.set(from, tally)
    return JSON.stringify(tally)
  })
}

it.skip("K4 E totals", () => {
  totals("K4 E totals", eTallies, 168_510, widths.k4E, {
    grammars: 168_510, rows: 960_570, nullable: 363_176,
    productive: 676_391, reachable: 614_250, open: 114,
  })
}, batchTimeout)

const randomCases = familyR(randomSeed)

for (const [from, to] of ranges(2_000, widths.k4R)) {
  const name = batchName("K4 R", from, to)
  registerEffectBatch(name, () => Effect.gen(function*() {
    const cases = Iterable.take(Iterable.drop(randomCases, from), to - from)
    const generated = yield* Effect.forEach(cases, identity)
    const ids = Array.from({ length: to - from }, (_, offset) =>
      `R:${String(randomSeed.length)}:${randomSeed}:${String(from + offset)}`)
    const tally = run(generated, r, ids)
    rTallies.set(from, tally)
    return JSON.stringify(tally)
  }))
}

it("K4 R totals", () => {
  totals("K4 R totals", rTallies, 2_000, widths.k4R, {
    grammars: 2_000, rows: 21_883, nullable: 10_839,
    productive: 15_088, reachable: 12_984, open: 431,
  })
}, batchTimeout)
