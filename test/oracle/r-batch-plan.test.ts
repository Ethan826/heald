import { expect, it } from "vitest"
import { rBatches, rBatchName, splitInputs } from "./r-batch-plan.ts"

it("K10 R batches account for all cases and tile split inputs once", () => {
  const cases = new Map<number, Array<readonly [number, number]>>()
  for (const batch of rBatches) {
    const ranges = cases.get(batch.ordinal) ?? []
    if (batch.input !== undefined) ranges.push(batch.input)
    cases.set(batch.ordinal, ranges)
  }
  expect([...cases.keys()]).toEqual(Array.from({ length: 2_000 },
    (_, ordinal) => ordinal))
  expect(new Set(rBatches.map(rBatchName)).size).toBe(rBatches.length)
  expect([...splitInputs.entries()])
    .toEqual([[917, 217], [981, 232], [1985, 243]])
  for (const [ordinal, ranges] of cases) {
    const count = splitInputs.get(ordinal)
    if (count === undefined) {
      expect(ranges).toEqual([])
      expect(rBatches.filter((batch) => batch.ordinal === ordinal))
        .toHaveLength(1)
      continue
    }
    // Pinned apart from the plan's own width: a split part of at most
    // ten inputs measured well under the six-second margin (T08c S3).
    for (const [from, to] of ranges) {
      expect(to - from).toBeGreaterThan(0)
      expect(to - from).toBeLessThanOrEqual(10)
    }
    expect(rBatches.filter((batch) => batch.ordinal === ordinal))
      .toHaveLength(ranges.length)
    expect(ranges.flatMap(([from, to]) => Array.from({ length: to - from },
      (_, index) => from + index))).toEqual(Array.from({ length: count },
      (_, index) => index))
  }
})
