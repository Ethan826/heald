import { followRGroup } from "./k6-batches.ts"

followRGroup(1, { grammars: 500, members: 25_053, spans: 1_412_129 })
