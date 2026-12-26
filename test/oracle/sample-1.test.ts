import { sampleGroup } from "./sample-workers.ts"
import { followEGroup } from "./k6-batches.ts"

sampleGroup(1)
followEGroup(1, true, { grammars: 2_714, members: 6_526, spans: 68_358 })
