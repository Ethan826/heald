import { it } from "vitest"
import { batchTimeout, runBatch } from "./o1-batches.ts"

// O1 over family E, batches 13 to 16 of 17 (C7, F11).
for (const batch of [13, 14, 15, 16]) {
  it(`O1 batch ${String(batch)}`, () => { runBatch(batch) }, batchTimeout)
}
