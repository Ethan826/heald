import { it } from "vitest"
import { batchTimeout, runBatch } from "./o1-batches.ts"

// O1 over family E, batches 9 to 12 of 17 (C7, F11).
for (const batch of [9, 10, 11, 12]) {
  it(`O1 batch ${String(batch)}`, () => { runBatch(batch) }, batchTimeout)
}
