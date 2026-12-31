import type { Natural } from "../../src/domain/Natural.ts"

/** The two kinds of family E (design 11.5). */
export type EKind = "a" | "b"

/** The four kinds of family R (design 11.5). */
export type RKind = EKind | "c" | "d"

/** Own or foreign reference marker (design 11.3). */
export type ReferenceOwner = 0 | 1

/** A kind and a natural payload (design 11.3). */
export interface Token<K extends string> {
  readonly kind: K
  readonly payload: Natural
}

/** Ordered input, including the empty word (design 11.5). */
export type Input<K extends string> = ReadonlyArray<Token<K>>

/** The distinct value forms of design 11.3, including empty lists. */
export type Value<K extends string> =
  | { readonly _tag: "Null" }
  | { readonly _tag: "Nat"; readonly value: Natural }
  | { readonly _tag: "Token"; readonly token: Token<K> }
  | { readonly _tag: "Pair";
      readonly left: Value<K>; readonly right: Value<K> }
  | { readonly _tag: "Tag";
      readonly name: string; readonly value: Value<K> }
  | { readonly _tag: "List";
      readonly values: ReadonlyArray<Value<K>> }

/** Total unary action descriptions (design 11.3). */
export type Unary<K extends string> =
  | { readonly _tag: "Id" }
  | { readonly _tag: "Tag"; readonly name: string }
  | { readonly _tag: "Fst" }
  | { readonly _tag: "Snd" }
  | { readonly _tag: "Const"; readonly value: Value<K> }

/** Named sequence actions (design 11.3). */
export type Binary = "pair" | "left" | "right"

/** Named repetition actions, even on empty lists (design 11.3). */
export type ListAction = "list" | "count"

/** Finite source trees, including empty classes and choices (design 11.3). */
export type Expr<K extends string> =
  | { readonly _tag: "Term"; readonly kinds: ReadonlyArray<K> }
  | { readonly _tag: "Pure"; readonly value: Value<K> }
  | { readonly _tag: "Map";
      readonly action: Unary<K>; readonly source: Expr<K> }
  | { readonly _tag: "Seq"; readonly action: Binary;
      readonly left: Expr<K>; readonly right: Expr<K> }
  | { readonly _tag: "Alt";
      readonly alternatives: ReadonlyArray<Expr<K>> }
  | { readonly _tag: "Star";
      readonly action: ListAction; readonly source: Expr<K> }
  | { readonly _tag: "Label";
      readonly name: string; readonly source: Expr<K> }
  | { readonly _tag: "Ref";
      readonly owner: ReferenceOwner; readonly name: string }

/** Ordered rules, possibly duplicated or missing the start (design 11.3). */
export interface GrammarDescription<K extends string> {
  readonly owner: 0
  readonly rules: ReadonlyArray<readonly [string, Expr<K>]>
  readonly start: string
}
