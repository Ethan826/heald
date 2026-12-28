import { Result, Schema } from "effect"
import type { ResultLine, WireRefusal } from "./result-schema.ts"

const RefusalKind = Schema.Literals([
  "DuplicateRule", "UndefinedRule", "ForeignReference", "UndefinedStart",
  "Nonproductive", "UnreachableRule", "LeftRecursion", "first/first, no hint",
  "first/first, a class as hint", "first/first, a node as hint", "first/follow", "follow/follow",
])

export const refusalKinds = RefusalKind.literals
type RefusalKind = typeof RefusalKind.Type

export const Receipt = Schema.Tuple([
  Schema.String, Schema.NullOr(Schema.Array(RefusalKind).check(Schema.isUnique())),
])
export type Receipt = typeof Receipt.Type

const kindOf = (refusal: WireRefusal): RefusalKind => {
  if ("duplicateRule" in refusal) return "DuplicateRule"
  if ("undefinedRule" in refusal) return "UndefinedRule"
  if ("foreignReference" in refusal) return "ForeignReference"
  if ("undefinedStart" in refusal) return "UndefinedStart"
  if ("nonproductive" in refusal) return "Nonproductive"
  if ("unreachableRule" in refusal) return "UnreachableRule"
  if ("leftRecursion" in refusal) return "LeftRecursion"
  const { kind, hint } = refusal.conflict
  switch (kind) {
    case "firstFirst":
      if (hint === null) return "first/first, no hint"
      return "cls" in hint ? "first/first, a class as hint" : "first/first, a node as hint"
    case "firstFollow": return "first/follow"
    case "followFollow": return "follow/follow"
  }
}

export const receiptOf = ({ id, check }: ResultLine): Receipt =>
  [id, check === "ok" ? null : [...new Set(check.refused.map(kindOf))]]

const decode = Schema.decodeUnknownResult(Receipt)

export const readReceipt = (line: string): Result.Result<Receipt, string> => Result.gen(function*() {
  const json = yield* Result.try({
    try: (): unknown => JSON.parse(line),
    catch: () => `invalid receipt JSON: ${line}`,
  })
  return yield* Result.mapError(decode(json), () => `invalid receipt fields: ${line}`)
})
