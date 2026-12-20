import { Effect, Iterable } from "effect"
import { expect, it } from "@effect/vitest"
import { afterAll } from "vitest"
import { success } from "../catalog/expected.ts"
import { rAlgebra } from "./alphabet.ts"
import { familyR, randomSeed } from "./families.ts"
import {
  census, compareGenerated, report, type Census,
} from "./k10-generated.ts"

const batchSize = 50
const count = 2_000
const timeout = 60_000
const tallies: Array<Census> = []
const batches = Array.from({ length: count / batchSize }, (_, index) => index)

for (const batch of batches) {
  const from = batch * batchSize
  const to = from + batchSize
  it.effect(`K10 R batch ${String(batch)} [${String(from)}, ${String(to)})`,
    () => Effect.gen(function*() {
      const started = Date.now()
      const tally = census()
      const algebra = success(rAlgebra)
      for (const pending of Iterable.take(
        Iterable.drop(familyR(randomSeed), from), batchSize)) {
        const generated = yield* pending
        const ordinal = from + tally.cases
        expect(generated.id).toBe(
          `R:${String(randomSeed.length)}:${randomSeed}:${String(ordinal)}`)
        expect(generated.inputs.length)
          .toBe(200 + generated.memberInputs.length)
        compareGenerated(generated, algebra, tally)
      }
      expect(tally.cases).toBe(batchSize)
      expect(tally.pairs).toBe(200 * tally.cases + tally.sampledMembers)
      tallies.push(tally)
      report(`R batch ${String(batch)}`, tally, started)
    }), timeout)
}

afterAll(() => {
  expect(tallies).toHaveLength(batches.length)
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
