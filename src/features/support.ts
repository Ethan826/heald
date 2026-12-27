import { Array as Arr, Iterable, Match, Option } from "effect"
import type { Equivalence } from "effect"
import type { Table } from "../domain/Checked.ts"
import type { Lowered, NodeId, ProductionSymbol } from "../domain/Lowered.ts"
import { succ, zero, type Natural } from "../domain/Natural.ts"

/**
 * Give each lowered row the supplied value in node order, including repeated
 * ids. Freeze the table and pairs while preserving ids and values by identity.
 * @mirrors Heald.Lowered.blank
 */
export const blank = <C, V>(lowered: Lowered<C>, value: V): Table<V> => {
  const row = ({ id }: Lowered<C>["nodes"][number]): readonly [NodeId, V] =>
    Object.freeze([id, value])
  return Object.freeze(Arr.map(lowered.nodes, row))
}

/**
 * Allow one round per lowered record and one more to confirm equality.
 * An empty lowered form gets one round.
 * @mirrors Heald.Lowered.rounds
 */
export const rounds = <C>(lowered: Lowered<C>): Natural =>
  succ(Arr.reduce(lowered.nodes, zero, succ))

/**
 * Apply the step within the bound, preserving the current value when the
 * new value is equivalent. A zero bound returns the initial value untouched.
 * @mirrors Heald.iterate
 */
export const iterate = <V>(
  step: (value: V) => V, equivalent: Equivalence.Equivalence<V>,
  bound: Natural, initial: V,
): V => {
  type State = readonly [Natural, V]
  const advance = ([applied, current]: State): Option.Option<readonly [
    V, State
  ]> => {
    if (applied >= bound) return Option.none()
    const next = step(current)
    return equivalent(next, current)
      ? Option.none()
      : Option.some([next, [succ(applied), next]])
  }
  const keepLast = (_previous: V, next: V): V => next
  // The bound minus the number of applications decreases each round.
  return Iterable.reduce(Iterable.unfold<State, V>([zero, initial], advance),
    initial, keepLast)
}

/**
 * Return a frozen some for a nonterminal and the shared none for any class.
 * @mirrors Heald.Sym.node?
 */
export const nodeOf = <C>(symbol: ProductionSymbol<C>): Option.Option<NodeId> =>
  Match.valueTags(symbol, {
    Node: ({ node }): Option.Option<NodeId> => Object.freeze(Option.some(node)),
    Class: () => Option.none<NodeId>(),
  })

/**
 * Apply the step exactly the given number of times, even if it returns
 * the same value. A zero count returns the original value untouched.
 * @mirrors Heald.repeatSteps
 */
export const repeatSteps = <V>(
  step: (value: V) => V, count: Natural, initial: V,
): V => {
  const advance = (applied: Natural): Option.Option<readonly [Natural, Natural]> =>
    applied >= count ? Option.none() : Option.some([applied, succ(applied)])
  const apply = (value: V): V => step(value)
  // The number of applications remaining decreases by one per turn.
  return Iterable.reduce(Iterable.unfold(zero, advance), initial, apply)
}
