import { followRGroup } from "./k6-batches.ts"

followRGroup(0, { grammars: 500, members: 27_953, spans: 1_577_119 })
