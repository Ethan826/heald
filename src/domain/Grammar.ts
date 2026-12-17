import type { Option } from "effect"
import { identity } from "effect/Function"
import type { Owner } from "./Owner.ts"

/** A frozen source node over tokens, classes, and results (design 5.4). */
export type Grammar<T, C, A> =
  | TermNode<T, C, A>
  | PureNode<A>
  | MapNode<T, C, A>
  | ZipNode<T, C, A>
  | OneOfNode<T, C, A>
  | ManyNode<T, C, A>
  | LabelNode<T, C, A>
  | RefNode<T, C, A>

/** A terminal class and the action on its matched token (design 5.1). */
export interface TermNode<T, C, A> {
  readonly _tag: "Term"
  readonly terminalClass: C
  readonly value: (token: T) => A
}

/** An empty match yielding a constant (design 5.1). */
export interface PureNode<A> {
  readonly _tag: "Pure"
  readonly value: A
}

/** A source and an action with a hidden input type (design 5.4). */
export interface MapNode<T, C, A> {
  readonly _tag: "Map"
  readonly open: <R>(
    visit: <X>(source: Grammar<T, C, X>, action: (value: X) => A) => R,
  ) => R
}

/** Two sources and an action that hides their result types (design 5.4). */
export interface ZipNode<T, C, A> {
  readonly _tag: "Zip"
  readonly open: <R>(visit: <X, Y>(
    left: Grammar<T, C, X>,
    right: Grammar<T, C, Y>,
    action: (left: X, right: Y) => A,
  ) => R) => R
}

/** Ordered alternatives whose order records their identities (design 5.7). */
export interface OneOfNode<T, C, A> {
  readonly _tag: "OneOf"
  readonly alternatives: ReadonlyArray<Grammar<T, C, A>>
}

/** A repeated source with a hidden element type and an action (design 5.4). */
export interface ManyNode<T, C, A> {
  readonly _tag: "Many"
  readonly open: <R>(visit: <X>(
    source: Grammar<T, C, X>,
    action: (values: ReadonlyArray<X>) => A,
  ) => R) => R
}

/** A source with a label for expected terminals (design 5.1 and 8.4). */
export interface LabelNode<T, C, A> {
  readonly _tag: "Label"
  readonly source: Grammar<T, C, A>
  readonly name: string
}

/** A named reference and its typed lookup in its own rule set (design 5.2). */
export interface RefNode<T, C, A> {
  readonly _tag: "Ref"
  readonly owner: Owner
  readonly name: string
  readonly resolve: () => Option.Option<Grammar<T, C, A>>
}

/** Match one token admitted by the class and yield that token (design 5.1). */
export const terminal = <T, C>(terminalClass: C): TermNode<T, C, T> =>
  Object.freeze({ _tag: "Term", terminalClass, value: identity })

/** Match the empty sequence and yield the given value (design 5.1). */
export const pure = <A>(value: A): Grammar<unknown, never, A> =>
  Object.freeze({ _tag: "Pure", value })

/** Keep the source's matches and transform their values (design 5.1). */
export const map = <T, C, A, B>(
  source: Grammar<T, C, A>,
  action: (value: A) => B,
): MapNode<T, C, B> => {
  const open: MapNode<T, C, B>["open"] = (visit) => visit(source, action)
  return Object.freeze({ _tag: "Map", open })
}

/** Match left then right and combine their values (design 5.1). */
export const zipWith = <T, C, A, B, R>(
  left: Grammar<T, C, A>,
  right: Grammar<T, C, B>,
  action: (left: A, right: B) => R,
): ZipNode<T, C, R> => {
  const open: ZipNode<T, C, R>["open"] = (visit) => visit(left, right, action)
  return Object.freeze({ _tag: "Zip", open })
}

/** Match any alternative. Keep order and repeats (design 5.1 and 5.7). */
export const oneOf = <T, C, A>(
  ...alternatives: ReadonlyArray<Grammar<T, C, A>>
): OneOfNode<T, C, A> =>
  Object.freeze({ _tag: "OneOf", alternatives: Object.freeze(alternatives) })

/** Match zero or more copies, yielding their values in order (design 5.1). */
export const many = <T, C, A>(
  source: Grammar<T, C, A>,
): ManyNode<T, C, ReadonlyArray<A>> => {
  const open: ManyNode<T, C, ReadonlyArray<A>>["open"] = (visit) =>
    visit(source, identity)
  return Object.freeze({ _tag: "Many", open })
}

/** Give a source a name for its expected terminals (design 5.1 and 8.4). */
export const label = <T, C, A>(
  source: Grammar<T, C, A>,
  name: string,
): LabelNode<T, C, A> => Object.freeze({ _tag: "Label", source, name })

/** Build an owned reference. Internal to `Rules.ts` (design 5.2). */
export const refNode = <T, C, A>(
  owner: Owner,
  name: string,
  resolve: () => Option.Option<Grammar<T, C, A>>,
): RefNode<T, C, A> => Object.freeze({ _tag: "Ref", owner, name, resolve })
