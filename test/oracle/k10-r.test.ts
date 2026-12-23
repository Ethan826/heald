import { Effect, Iterable } from "effect"
import { expect, it } from "@effect/vitest"
import { afterAll } from "vitest"
import { success } from "../catalog/expected.ts"
import { rAlgebra } from "./alphabet.ts"
import { familyR, randomSeed, type GeneratedCase } from "./families.ts"
import type { RKind } from "./description.ts"
import { rBatches, rBatchName, splitInputs,
  type RBatch } from "./r-batch-plan.ts"
import {
  census, compareGenerated, report, type Census,
} from "./k10-generated.ts"

const timeout = 60_000
const tallies: Array<Census> = []

const sliceCase = (generated: GeneratedCase<RKind>, batch: RBatch):
  GeneratedCase<RKind> => {
  const input = batch.input
  if (input === undefined) return generated
  expect(generated.inputs.length).toBe(splitInputs.get(batch.ordinal))
  const [from, to] = input
  const memberStart = generated.inputs.length - generated.memberInputs.length
  return { ...generated, inputs: generated.inputs.slice(from, to),
    memberInputs: generated.memberInputs.slice(
      Math.max(0, from - memberStart), Math.max(0, to - memberStart)) }
}

for (const batch of rBatches) {
  it.effect(rBatchName(batch),
    () => Effect.gen(function*() {
      const started = Date.now()
      const tally = census()
      const algebra = success(rAlgebra)
      const pending = yield* Effect.fromOption(Iterable.head(
        Iterable.drop(familyR(randomSeed), batch.ordinal)))
      const generated = yield* pending
      expect(generated.id).toBe(
        `R:${String(randomSeed.length)}:${randomSeed}:${String(batch.ordinal)}`)
      expect(generated.inputs.length).toBe(200 + generated.memberInputs.length)
      const part = sliceCase(generated, batch)
      compareGenerated(part, algebra, tally)
      expect(tally.cases).toBe(1)
      expect(tally.pairs).toBe(part.inputs.length)
      expect(tally.sampledMembers).toBe(part.memberInputs.length)
      if (batch.input === undefined) {
        expect(tally.pairs).toBe(200 + tally.sampledMembers)
      } else {
        expect(tally.pairs).toBe(batch.input[1] - batch.input[0])
        if (batch.input[0] !== 0) tally.cases = 0
      }
      tallies.push(tally)
      report(rBatchName(batch).slice("K10 ".length), tally, started)
    }), timeout)
}

afterAll(() => {
  expect(tallies).toHaveLength(rBatches.length)
  const total = census()
  for (const tally of tallies) {
    total.cases += tally.cases
    total.pairs += tally.pairs
    total.finite += tally.finite
    total.tooMany += tally.tooMany
    total.infinite += tally.infinite
    total.nonmembers += tally.nonmembers
    total.outside += tally.outside
    total.sampledMembers += tally.sampledMembers
  }
  expect([total.cases, total.pairs, total.sampledMembers])
    .toEqual([2_000, 455_676, 55_676])
  process.stdout.write(`K10 R total: ${JSON.stringify(total)}\n`)
})
