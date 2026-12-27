import { Array as Arr, Match, Predicate } from "effect"
import { nodeIdEquivalence, type NodeId } from "./Lowered.ts"
import type { Natural } from "./Natural.ts"
import type { TerminalAlgebra } from "./TerminalAlgebra.ts"

/** An expectation item (Lean Item). */
export type Item<C> =
  | { readonly _tag: "Class"; readonly terminalClass: C }
  | { readonly _tag: "Label"; readonly label: string; readonly node: NodeId }
  | { readonly _tag: "EndOfInput" }

/** The items and exact lookahead set (Lean Expected). */
export interface Expected<C> {
  readonly items: ReadonlyArray<Item<C>>
  readonly terminalClass: C
  readonly endOfInput: boolean
}

/** The five parser failures (Lean Diagnostic and stuck). */
export type ParseFailure<T, C, E> =
  | { readonly _tag: "UnexpectedToken"; readonly position: Natural;
      readonly found: T; readonly expected: Expected<C> }
  | { readonly _tag: "UnexpectedEndOfInput"; readonly position: Natural;
      readonly expected: Expected<C> }
  | { readonly _tag: "TrailingInput"; readonly position: Natural;
      readonly found: T; readonly expected: Expected<C> }
  | { readonly _tag: "InputError"; readonly position: Natural;
      readonly error: E }
  | { readonly _tag: "Stuck"; readonly position: Natural }

/**
 * Unite expected lookaheads, keeping items at their first occurrence
 * in left-to-right order.
 * @mirrors Heald.Expected.union
 */
export const unionExpected = <T, C>(
  algebra: TerminalAlgebra<T, C>, left: Expected<C>, right: Expected<C>,
): Expected<C> => {
  const items = Arr.dedupeWith([...left.items, ...right.items],
    itemEquivalence(algebra))
  return Object.freeze({
    items: Object.freeze(items),
    terminalClass: algebra.union(left.terminalClass, right.terminalClass),
    endOfInput: left.endOfInput || right.endOfInput,
  })
}

/**
 * Compare items by their kind, class equivalence, or the label's text and
 * node id. This lets read-outs keep the first representative of each item.
 */
export const itemEquivalence = <T, C>(algebra: TerminalAlgebra<T, C>) =>
  (left: Item<C>, right: Item<C>): boolean =>
    Match.valueTags(left, {
      Class: (item) => Predicate.isTagged(right, "Class") &&
        algebra.equivalence(item.terminalClass, right.terminalClass),
      Label: (item) => Predicate.isTagged(right, "Label") &&
        item.label === right.label && nodeIdEquivalence(item.node, right.node),
      EndOfInput: () => Predicate.isTagged(right, "EndOfInput"),
    })
