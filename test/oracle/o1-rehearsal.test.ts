import { Iterable, Result } from "effect"
import { assert, expect, it } from "vitest"
import { familyE } from "./families.ts"
import { casesAt, compareCases, diagnostic, exprSize, viaSearch, type Build,
} from "./o1.ts"
import {
  batches, checkTally, compared, familySize, pool,
} from "./o1-batches.ts"

const stride = Math.floor(pool * pool / 100)

// The sample is drawn before the clock starts, so the time is the
// comparison's alone.
const timed = (take: (ordinal: number) => boolean) => {
  const sample = [...casesAt(familyE(), take)]
  const started = Date.now()
  const tally = compared(sample)
  return [tally, Date.now() - started] as const
}

it("O1 rehearsal: 100 one-rule and 100 strided two-rule grammars", () => {
  const ones = Array.from({ length: 100 }, (_, index) => index)
  const twos = Array.from({ length: 100 }, (_, k) => pool + k * stride)
  const [one, oneTime] = timed((ordinal) => ordinal < 100)
  const [two, twoTime] = timed((ordinal) => ordinal >= pool
    && (ordinal - pool) % stride === 0 && ordinal - pool < 100 * stride)
  checkTally(one, ones)
  checkTally(two, twos)
  const projected = oneTime / 100 * pool + twoTime / 100 * pool * pool
  process.stdout.write(`O1 rehearsal (ms): one-rule ${String(oneTime)}, `
    + `two-rule ${String(twoTime)}, projected full `
    + `${String(Math.round(projected))}\n`)
}, 120_000)

it("O1's denominator: the batches tile the whole family", () => {
  let rows = 0
  let cases = 0
  for (const generated of familyE()) {
    cases += 1
    for (const [, body] of generated.grammar.rules) rows += exprSize(body)
  }
  expect([cases, familySize]).toEqual([168_510, 168_510])
  expect(rows).toBe(960_570)
  expect([36 * cases, 220 * rows]).toEqual([6_066_360, 211_325_400])
  expect(batches[0]?.[0]).toBe(0)
  expect(batches[batches.length - 1]?.[1]).toBe(familySize)
  batches.forEach(([from], index) => {
    if (index > 0) expect(batches[index - 1]?.[1]).toBe(from)
  })
  expect(batches).toHaveLength(675)
}, 60_000)

it("O1's comparison fails with its diagnostic on a wrong answer", () => {
  const wrong: Build = (algebra, lowered, input) => {
    const right = viaSearch(algebra, lowered, input)
    return (query) => input.length === 1 && query.start === 0
      && query.end === 1 && query.node.path.length === 0
      ? !right(query) : right(query)
  }
  const result = compareCases(Iterable.take(familyE(), 1), undefined, wrong)
  assert(Result.isFailure(result))
  expect(diagnostic(result.failure)).toBe(
    "O1 disagreement: grammar E:1:0, input \"a0\", node 0, span [0, 1), "
    + "derive true, search false")
})
