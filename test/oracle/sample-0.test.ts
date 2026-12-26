import { sampleGroup } from "./sample-workers.ts"
import { followEGroup } from "./k6-batches.ts"

sampleGroup(0)
followEGroup(0, true, { grammars: 2_800, members: 7_768, spans: 116_609 })
