import { it } from "vitest"
import { batchTimeout, runBatch } from "./o1-batches.ts"

// O1 over family E, batches 5 to 8 of 17 (C7, F11).
for (const batch of [5, 6, 7, 8]) {
  it(`O1 batch ${String(batch)}`, () => { runBatch(batch) }, batchTimeout)
}
