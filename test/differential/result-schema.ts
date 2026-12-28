import { Schema } from "effect"
import type { Natural } from "../../src/domain/Natural.ts"
import type { RKind } from "../oracle/description.ts"
import { memberKind, tokenSchema, WireNatural } from "./case-schema.ts"

const NodeId = Schema.Tuple([Schema.String, Schema.Array(WireNatural)])
const Cycle = Schema.Array(NodeId)

export type WireTree =
  | { readonly tok: readonly [RKind, Natural] } | "unit"
  | { readonly one: WireTree } | { readonly two: readonly [WireTree, WireTree] }
  | { readonly pick: readonly [Natural, WireTree] }
  | { readonly many: ReadonlyArray<WireTree> }

const treeSchema = (kind: Schema.Codec<RKind>): Schema.Codec<WireTree, unknown> => {
  const child = Schema.suspend(() => tree)
  const tree: Schema.Codec<WireTree, unknown> = Schema.Union([
    Schema.Struct({ tok: tokenSchema(kind) }),
    Schema.Literal("unit"),
    Schema.Struct({ one: child }),
    Schema.Struct({ two: Schema.Tuple([child, child]) }),
    Schema.Struct({ pick: Schema.Tuple([WireNatural, child]) }),
    Schema.Struct({ many: Schema.Array(child) }),
  ])
  return tree
}

/** The result line, with kind membership supplied by the corresponding case. */
export const resultSchema = (kinds: ReadonlyArray<RKind>) => {
  const kind = memberKind((candidate) => kinds.includes(candidate))
  const first = Schema.Array(kind)
  const lookaheads = Schema.Array(Schema.NullOr(kind))
  const cls = Schema.Struct({ cls: first })
  const item = Schema.Union([
    cls, Schema.Struct({ label: Schema.Tuple([Schema.String, NodeId]) }),
    Schema.Literal("end"),
  ])
  const hint = Schema.NullOr(Schema.Union([cls, Schema.Struct({ node: NodeId })]))
  const namedSite = Schema.Tuple([Schema.String, NodeId])
  const refusal = Schema.Union([
    Schema.Struct({ duplicateRule: Schema.String }),
    Schema.Struct({ undefinedRule: namedSite }),
    Schema.Struct({ foreignReference: namedSite }),
    Schema.Struct({ undefinedStart: Schema.String }),
    Schema.Struct({ nonproductive: NodeId }),
    Schema.Struct({ unreachableRule: Schema.String }),
    Schema.Struct({ leftRecursion: Cycle }),
    Schema.Struct({ conflict: Schema.Struct({
      node: NodeId, i: WireNatural, j: WireNatural,
      kind: Schema.Literals(["firstFirst", "firstFollow", "followFollow"]),
      shared: lookaheads, hint,
    }) }),
  ])
  return Schema.Struct({
    id: Schema.String,
    check: Schema.Union([
      Schema.Literal("ok"), Schema.Struct({ refused: Schema.Array(refusal) }),
    ]),
    nodes: Schema.Array(Schema.Struct({
      id: NodeId,
      nullable: Schema.Boolean,
      productive: Schema.Boolean,
      reachable: Schema.Boolean,
      first,
      follow: lookaheads,
      items: Schema.Array(item),
      empty: Schema.NullOr(treeSchema(kind)),
    })),
    cycles: Schema.Array(Cycle),
  })
}

export type ResultLine = ReturnType<typeof resultSchema>["Type"]
export type WireNode = ResultLine["nodes"][number]
export type WireNodeId = WireNode["id"]
export type WireItem = WireNode["items"][number]
export type WireRefusal = Exclude<ResultLine["check"], "ok">["refused"][number]
export type WireHint = NonNullable<
  Extract<WireRefusal, { readonly conflict: unknown }>["conflict"]["hint"]
>
