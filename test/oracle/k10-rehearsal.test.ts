import { Effect, Iterable } from "effect"
import { expect, it } from "@effect/vitest"
import { success } from "../catalog/expected.ts"
import { eAlgebra, rAlgebra } from "./alphabet.ts"
import { familyE, familyR, randomSeed } from "./families.ts"
import { census, compareGenerated, report } from "./k10-generated.ts"
import { idOf, pool } from "./o1-batches.ts"

it("K10 rehearsal: 100 strided two-rule E grammars", () => {
  const stride = Math.floor(pool * pool / 100)
  const sample = [...familyE()].filter((_, at) => at >= pool
    && (at - pool) % stride === 0 && at - pool < 100 * stride)
  const tally = census()
  const algebra = success(eAlgebra)
  const started = Date.now()
  for (const [index, generated] of sample.entries()) {
    expect(generated.id).toBe(idOf(pool + index * stride))
    compareGenerated(generated, algebra, tally)
  }
  expect([tally.cases, tally.pairs]).toEqual([100, 8_400])
  report("E rehearsal", tally, started)
  process.stdout.write(`K10 E projected sequential milliseconds: `
    + `${String(Math.round((Date.now() - started) / 100 * 168_510))}\n`)
}, 60_000)

it.effect("K10 rehearsal: first ten R grammars", () => Effect.gen(function*() {
  const tally = census()
  const algebra = success(rAlgebra)
  const started = Date.now()
  for (const pending of Iterable.take(familyR(randomSeed), 10)) {
    const generated = yield* pending
    expect(generated.id).toBe(
      `R:${String(randomSeed.length)}:${randomSeed}:${String(tally.cases)}`)
    compareGenerated(generated, algebra, tally)
  }
  expect(tally.cases).toBe(10)
  expect(tally.pairs).toBe(200 * tally.cases + tally.sampledMembers)
  report("R rehearsal", tally, started)
  process.stdout.write(`K10 R projected sequential milliseconds: `
    + `${String(Math.round((Date.now() - started) / 10 * 2_000))}\n`)
}), 60_000)
