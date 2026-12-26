import { expect, it } from "vitest"
import { natural } from "../catalog/expected.ts"
import { rKinds } from "./alphabet.ts"
import { prefixGroups } from "./follow-evidence.ts"
import {
  k6RBatches, k6RBatchName, k6RWordGroups,
} from "./k6-r-batch-plan.ts"
import { kindSamples } from "./lookahead-batches.ts"

it("K6 R runs every grammar and visits each word group exactly once", () => {
  const splitOrdinals = [
    316, 331, 382, 542, 600, 974, 1026, 1075, 1558, 1682, 1944,
  ]
  const expectedRanges = [[0, 256], [256, 512], [512, 768], [768, 1024]]
  const groups = prefixGroups(kindSamples(rKinds), natural(5))
  expect(groups).toHaveLength(1_024)
  expect(k6RBatches).toHaveLength(2_033)
  expect(new Set(k6RBatches.map(k6RBatchName)).size).toBe(2_033)
  expect([...new Set(k6RBatches.map(({ ordinal }) => ordinal))])
    .toEqual(Array.from({ length: 2_000 }, (_, ordinal) => ordinal))
  expect([...new Set(k6RBatches.flatMap(({ ordinal, words }) =>
    words === undefined ? [] : [ordinal]))]).toEqual(splitOrdinals)
  expect(k6RWordGroups({ ordinal: 0 }, groups)).toEqual(groups)
  for (const ordinal of splitOrdinals) {
    const batches = k6RBatches.filter(batch => batch.ordinal === ordinal)
    expect(batches.map(({ words }) => words)).toEqual(expectedRanges)
    const visited = batches.flatMap(batch => k6RWordGroups(batch, groups))
    expect(visited).toEqual(groups)
  }
})
