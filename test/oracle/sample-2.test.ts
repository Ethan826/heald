import { sampleGroup } from "./sample-workers.ts"
import { followEGroup } from "./k6-batches.ts"

sampleGroup(2)
followEGroup(2, true, { grammars: 2_700, members: 5_216, spans: 54_833 })
