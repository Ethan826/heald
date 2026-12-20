import { o1Group } from "./o1-batches.ts"

// O1 over family E: the batches whose number leaves 0 on division by
// four. The four files run side by side in Vitest's workers and together
// cover every batch (C7, F11).
o1Group(0)
