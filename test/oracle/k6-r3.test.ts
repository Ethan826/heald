import { followRGroup } from "./k6-batches.ts"

followRGroup(3, { grammars: 500, members: 17_645, spans: 1_231_107 })
