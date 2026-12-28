import { Effect, Result } from "effect"
import { assert, expect, it } from "vitest"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { eAlgebra, rAlgebra } from "../oracle/alphabet.ts"
import { assignedBatches } from "../oracle/assigned.ts"
import { registerBatch, registerEffectBatch } from "../oracle/batch.ts"
import type { RKind, Token } from "../oracle/description.ts"
import { randomSeed, type GeneratedCase } from "../oracle/families.ts"
import { lookaheadRandomCases } from "../oracle/lookahead-batches.ts"
import { batchName, idOf, ranges, sampleOrdinals } from "../oracle/populations.ts"
import { batchTimeout, counted, countStep } from "../oracle/work.ts"
import { buildResult } from "./result.ts"
import { readCase, readResult, writeCase, writeResult, type ResultLine } from "./wire.ts"
import { t05EWidth, t05RWidth } from "./population.ts"

const countRows = (nodes: ResultLine["nodes"]): void => {
  nodes.forEach(countStep)
}

const roundTrip = <K extends RKind>(
  { id, kinds, grammar }: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>,
): string => {
  const original = { id, kinds, grammar }
  const caseText = writeCase(original)
  const decoded = readCase(caseText)
  // The generators already list class members once in their alphabet order.
  expect(decoded, id).toEqual(Result.succeed(original))
  assert(Result.isSuccess(decoded))
  expect(writeCase(decoded.success), id).toBe(caseText)

  const result = buildResult(id, grammar, algebra)
  assert(Result.isSuccess(result), id)
  const resultText = writeResult(kinds, result.success)
  countRows(result.success.nodes)
  const read = readResult(kinds, resultText)
  expect(read, id).toEqual(result)
  assert(Result.isSuccess(read))
  countRows(read.success.nodes)
  expect(writeResult(kinds, read.success), id).toBe(resultText)
  countRows(read.success.nodes)
  return read.success.id
}

interface Tally {
  readonly ids: ReadonlyArray<string>
  readonly steps: number
}

const compare = <K extends RKind>(
  cases: ReadonlyArray<GeneratedCase<K>>, algebra: KindAlgebra<Token<K>, K>,
): Tally => {
  const { result: ids, steps } = counted(() =>
    cases.map((item) => roundTrip(item, algebra)))
  return { ids, steps }
}

const closing = (
  name: string, tallies: ReadonlyMap<number, Tally>,
  expected: ReadonlyArray<string>, count: number, width: number,
): void => {
  it(name, () => {
    expect([...tallies.keys()]).toEqual(ranges(count, width).map(([from]) => from))
    const batches = [...tallies.values()]
    const ids = batches.flatMap((batch) => batch.ids)
    expect(ids).toHaveLength(count)
    expect(ids).toEqual(expected)
    const maximum = Math.max(...batches.map((batch) => batch.steps))
    process.stdout.write(`${name}: ${String(ids.length)} cases, ${String(maximum)} maximum steps\n`)
  }, batchTimeout)
}

assert(Result.isSuccess(eAlgebra))
const e = eAlgebra.success
const eTallies = new Map<number, Tally>()
for (const { range: [from, to], cases } of
  assignedBatches(sampleOrdinals, t05EWidth, 0, 1)) {
  registerBatch(batchName("T05 E", from, to), () => {
    const tally = compare(cases, e)
    eTallies.set(from, tally)
    return `${String(tally.ids.length)} cases`
  })
}
closing("T05 E totals", eTallies, sampleOrdinals.map(idOf), 10_914, t05EWidth)

assert(Result.isSuccess(rAlgebra))
const r = rAlgebra.success
const rTallies = new Map<number, Tally>()
const rCount = 2_000
for (const [from, to] of ranges(rCount, t05RWidth)) {
  registerEffectBatch(batchName("T05 R", from, to), () => Effect.gen(function*() {
    const { generated } = yield* lookaheadRandomCases(from, to)
    const tally = compare(generated, r)
    rTallies.set(from, tally)
    return `${String(tally.ids.length)} cases`
  }))
}
const rIds = Array.from({ length: rCount }, (_, index) =>
  `R:${String(randomSeed.length)}:${randomSeed}:${String(index)}`)
closing("T05 R totals", rTallies, rIds, rCount, t05RWidth)
