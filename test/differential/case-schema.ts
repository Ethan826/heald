import { Predicate, Schema } from "effect"
import type { Natural } from "../../src/domain/Natural.ts"
import type {
  Binary, ListAction, ReferenceOwner, RKind,
} from "../oracle/description.ts"

/** Safe naturals on the wire use the same brand as grammar descriptions. */
export const WireNatural = Schema.Natural.pipe(Schema.brand("Natural"))

/** Kinds supported by the description vocabulary. */
const Kind = Schema.Literals(["a", "b", "c", "d"])

/** A kind must also belong to the case's alphabet. */
export const memberKind = (includes: (kind: RKind) => boolean) =>
  Kind.check(Schema.makeFilter(includes))

/** Token positions in values and trees carry a kind and payload. */
export const tokenSchema = (kind: Schema.Codec<RKind>) =>
  Schema.Tuple([kind, WireNatural])

export type WireValue =
  | null | Natural | { readonly tok: readonly [RKind, Natural] }
  | readonly [WireValue, WireValue]
  | { readonly tag: readonly [string, WireValue] }
  | { readonly list: ReadonlyArray<WireValue> }

export type WireUnary = "id" | "fst" | "snd"
  | { readonly tag: string } | { readonly const: WireValue }

export type WireExpr =
  | { readonly term: ReadonlyArray<RKind> }
  | { readonly pure: WireValue }
  | { readonly map: readonly [WireUnary, WireExpr] }
  | { readonly seq: readonly [Binary, WireExpr, WireExpr] }
  | { readonly alt: ReadonlyArray<WireExpr> }
  | { readonly star: readonly [ListAction, WireExpr] }
  | { readonly label: readonly [string, WireExpr] }
  | { readonly ref: readonly [ReferenceOwner, string] }

const valueSchema = (kind: Schema.Codec<RKind>): Schema.Codec<WireValue, unknown> => {
  const child = Schema.suspend(() => value)
  const value: Schema.Codec<WireValue, unknown> = Schema.Union([
    Schema.Null, WireNatural, Schema.Struct({ tok: tokenSchema(kind) }),
    Schema.Tuple([child, child]),
    Schema.Struct({ tag: Schema.Tuple([Schema.String, child]) }),
    Schema.Struct({ list: Schema.Array(child) }),
  ])
  return value
}

const expressionSchema = (kind: Schema.Codec<RKind>): Schema.Codec<WireExpr, unknown> => {
  const value = valueSchema(kind)
  const unary = Schema.Union([
    Schema.Literals(["id", "fst", "snd"]),
    Schema.Struct({ tag: Schema.String }),
    Schema.Struct({ const: value }),
  ])
  const binary = Schema.Literals(["pair", "left", "right"])
  const listAction = Schema.Literals(["list", "count"])
  const child = Schema.suspend(() => expression)
  const expression: Schema.Codec<WireExpr, unknown> = Schema.Union([
    Schema.Struct({ term: Schema.Array(kind) }),
    Schema.Struct({ pure: value }),
    Schema.Struct({ map: Schema.Tuple([unary, child]) }),
    Schema.Struct({ seq: Schema.Tuple([binary, child, child]) }),
    Schema.Struct({ alt: Schema.Array(child) }),
    Schema.Struct({ star: Schema.Tuple([listAction, child]) }),
    Schema.Struct({ label: Schema.Tuple([Schema.String, child]) }),
    Schema.Struct({ ref: Schema.Tuple([Schema.Literals([0, 1]), Schema.String]) }),
  ])
  return expression
}

/** Decode a case using its declared kinds to validate occurrences. */
export const caseSchema = (input: unknown) => {
  const kinds: ReadonlyArray<unknown> =
    Predicate.isObject(input) && Array.isArray(input.kinds) ? input.kinds : []
  const kind = memberKind((candidate) => kinds.includes(candidate))
  return Schema.Struct({
    id: Schema.String,
    kinds: Schema.Array(Kind).check(Schema.isUnique()),
    grammar: Schema.Struct({
      owner: Schema.Literal(0),
      rules: Schema.Array(Schema.Tuple([Schema.String, expressionSchema(kind)])),
      start: Schema.String,
    }),
  })
}

export type EncodedCase = ReturnType<typeof caseSchema>["Type"]
