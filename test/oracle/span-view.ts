import { Option } from "effect"
import type { Natural } from "../../src/domain/Natural.ts"
import type { SpanQuery, SpanTable } from "./derive.ts"

/** Keep exactly the spans inside the prefix, including its empty end span. */
export const restrictSpan = <T, C>(
  table: SpanTable<T, C>, end: Natural,
): SpanTable<T, C> => {
  const inside = (query: SpanQuery) => query.end <= end
  return Object.freeze({
    has: (query: SpanQuery) => inside(query) && table.has(query),
    witness: (query: SpanQuery) => inside(query)
      ? table.witness(query) : Option.none(),
    expansions: (query: SpanQuery) => inside(query)
      ? table.expansions(query) : Object.freeze([]),
  })
}
