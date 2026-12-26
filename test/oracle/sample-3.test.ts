import { sampleGroup } from "./sample-workers.ts"
import { followEGroup } from "./k6-batches.ts"

sampleGroup(3)
followEGroup(3, true, { grammars: 2_700, members: 10_931, spans: 163_465 })
