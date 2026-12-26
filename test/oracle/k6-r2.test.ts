import { followRGroup } from "./k6-batches.ts"

followRGroup(2, { grammars: 500, members: 27_567, spans: 2_504_204 })
