import { expect, it } from "vitest"
import { eBatches, eGroup } from "./k10-e-batches.ts"

eGroup(0)

it.skip("K10 E covers 168,510 grammars and 14,154,840 entries", () => {
  let count = 0
  for (const [from, to] of eBatches) {
    expect(from).toBe(count)
    expect(to).toBeGreaterThan(from)
    count = to
  }
  expect([count, count * 84]).toEqual([168_510, 14_154_840])
})
