import { Array as Arr, Iterable, Match, Option, Predicate } from "effect"
import {
  nodeIdEquivalence, shape, type Lowered, type NodeId, type ProductionSymbol,
  type Shape,
} from "../domain/Lowered.ts"
import { succ, zero, type Natural } from "../domain/Natural.ts"
import type { TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import { seqNullable } from "./nullable.ts"
import { rounds } from "./support.ts"

/**
 * Find the initial symbol through maps, labels and the left side of a
 * sequence. A reference leads with its target, even when undefined.
 * Each shape read spends one unit of fuel. An absent shape or exhausted fuel
 * gives no lead.
 * @mirrors Heald.leads
 */
export const leads = <C>(
  lowered: Lowered<C>, fuel: Natural, node: NodeId,
): Option.Option<ProductionSymbol<C>> => {
  type Lead = Option.Option<ProductionSymbol<C>>
  type State = Option.Option<readonly [Natural, NodeId]>
  type Turn = readonly [Lead, State]
  const finish = (symbol: ProductionSymbol<C>): Turn =>
    [Object.freeze(Option.some(Object.freeze(symbol))), Option.none()]
  const stop = (): Turn => [Option.none(), Option.none()]
  const inspect = (spent: Natural, source: Shape<C>): Turn => {
    const descend = (child: NodeId): Turn =>
      [Option.none(), Option.some([succ(spent), child])]
    return Match.valueTags(source, {
      Term: ({ terminalClass }) => finish({ _tag: "Class", terminalClass }),
      Ref: ({ target }) => finish({ _tag: "Node", node: target }),
      Map: ({ child }) => descend(child),
      Label: ({ child }) => descend(child),
      Seq: ({ left }) => descend(left),
      Alt: stop,
      Pure: stop,
      Star: stop,
    })
  }
  const read = ([spent, current]: readonly [Natural, NodeId]) =>
    spent >= fuel ? Option.none() : Option.map(shape(lowered, current),
      source => inspect(spent, source))
  const advance = (state: State) => Option.flatMap(state, read)
  const keepLast = (_previous: Lead, next: Lead): Lead => next
  // Every descent decreases the fuel remaining by one.
  return Iterable.reduce(Iterable.unfold<State, Lead>(
    Option.some([zero, node]), advance), Option.none(), keepLast)
}

/**
 * Give the left operand's lead when both indexed alternatives start with
 * equal symbols and the symbol cannot derive empty input under the supplied
 * test. A missing choice, alternative or lead gives none.
 * @mirrors Heald.factorHint
 */
export const factorHint = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  nullable: (node: NodeId) => boolean, node: NodeId,
  alternatives: { readonly left: Natural; readonly right: Natural },
): Option.Option<ProductionSymbol<C>> => {
  const equal = (left: ProductionSymbol<C>, right: ProductionSymbol<C>) =>
    Match.valueTags(left, {
      Class: ({ terminalClass }) => Predicate.isTagged(right, "Class") &&
        algebra.equivalence(terminalClass, right.terminalClass),
      Node: ({ node }) => Predicate.isTagged(right, "Node") &&
        nodeIdEquivalence(node, right.node),
    })
  const compare = (left: NodeId, right: NodeId) => {
    const fuel = rounds(lowered)
    const before = leads(lowered, fuel, left)
    const after = leads(lowered, fuel, right)
    return Option.isSome(before) && Option.isSome(after) &&
      equal(before.value, after.value) && !seqNullable(nullable, [before.value])
      ? before : Option.none()
  }
  const compareChildren = ({ children }: Extract<Shape<C>, { _tag: "Alt" }>) =>
    Option.flatten(Option.zipWith(Arr.get(children, alternatives.left),
      Arr.get(children, alternatives.right), compare))
  const isChoice = (source: Shape<C>): source is Extract<Shape<C>, { _tag: "Alt" }> =>
    Predicate.isTagged(source, "Alt")
  const choice = Option.filter(shape(lowered, node), isChoice)
  return Option.flatMap(choice, compareChildren)
}
