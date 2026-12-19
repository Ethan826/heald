import { it } from "vitest"
import { batchTimeout, runBatch } from "./o1-batches.ts"

// O1 over family E, batches 0 to 4 of 17. The batches are spread over
// four files so that Vitest's workers run them side by side; together
// the files cover every batch (C7, F11).
for (const batch of [0, 1, 2, 3, 4]) {
  it(`O1 batch ${String(batch)}`, () => { runBatch(batch) }, batchTimeout)
}
