import type { Option } from "effect"
import type { NodeId, ProductionSymbol } from "./Lowered.ts"
import type { Natural } from "./Natural.ts"

/** The conflict kinds of Lean ConflictKind. */
export const ConflictKinds = Object.freeze({
  FirstFirst: "firstFirst",
  FirstFollow: "firstFollow",
  FollowFollow: "followFollow",
})

/** The three kinds of LL(1) conflict (Lean ConflictKind). */
export type ConflictKind = typeof ConflictKinds[keyof typeof ConflictKinds]

/** The shared lookahead set. */
export interface Lookaheads<C> {
  readonly terminalClass: C
  readonly endOfInput: boolean
}

/** A concrete lookahead witness. */
export type Lookahead<T> =
  | { readonly _tag: "EndOfInput" }
  | { readonly _tag: "Token"; readonly token: T }

/** The eight reasons to refuse a grammar (Lean Refusal). */
export type Refusal<T, C> =
  | {
    readonly _tag: "DuplicateRule"
    readonly name: string
    readonly positions: readonly [Natural, Natural, ...Array<Natural>]
  }
  | { readonly _tag: "UndefinedRule"; readonly name: string;
      readonly site: NodeId }
  | { readonly _tag: "ForeignReference"; readonly name: string;
      readonly site: NodeId }
  | { readonly _tag: "UndefinedStart"; readonly name: string }
  | { readonly _tag: "Nonproductive"; readonly node: NodeId }
  | { readonly _tag: "UnreachableRule"; readonly name: string }
  | { readonly _tag: "LeftRecursion"; readonly cycle: ReadonlyArray<NodeId> }
  | {
    readonly _tag: "Conflict"
    readonly node: NodeId
    readonly left: Natural
    readonly right: Natural
    readonly kind: ConflictKind
    readonly shared: Lookaheads<C>
    readonly witness: Lookahead<T>
    readonly hint: Option.Option<ProductionSymbol<C>>
  }
