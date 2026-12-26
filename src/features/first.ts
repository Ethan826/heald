import { Array as Arr, Equivalence, Iterable, Match, Option } from "effect"
import { indexTable, valueAt, type Table } from "../domain/Checked.ts"
import {
  nodeIdEquivalence, shapeProductions, type Lowered, type NodeId,
  type Production, type ProductionSymbol,
} from "../domain/Lowered.ts"
import { succ, zero, type Natural } from "../domain/Natural.ts"
import type { TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import { nullableTable } from "./nullable.ts"
import { blank, iterate, rounds } from "./support.ts"

/**
 * Join FIRST classes in symbol order until a nonnullable node or a
 * terminal class is read. Even an empty terminal class ends the scan.
 * An empty sequence contributes the empty class.
 * @mirrors Heald.firstSeq
 */
export const firstSeq = <T, C>(
  algebra: TerminalAlgebra<T, C>, nullable: (node: NodeId) => boolean,
  firstOf: (node: NodeId) => C, rhs: ReadonlyArray<ProductionSymbol<C>>,
): C => {
  type Position = Option.Option<Natural>
  type Step = readonly [C, Position]
  const read = (position: Natural) => (symbol: ProductionSymbol<C>): Step =>
    Match.valueTags(symbol, {
      Class: ({ terminalClass }): Step => [terminalClass, Option.none()],
      Node: ({ node }): Step => [
        firstOf(node),
        nullable(node) ? Option.some(succ(position)) : Option.none(),
      ],
    })
  const at = (position: Natural) =>
    Option.map(Arr.get(rhs, position), read(position))
  const advance = (position: Position) => Option.flatMap(position, at)
  const join = (left: C, right: C) => algebra.union(left, right)
  // Each continuing step consumes one symbol.
  return Iterable.reduce(Iterable.unfold(Option.some(zero), advance),
    algebra.empty, join)
}

/**
 * Compute syntactic FIRST even for productions that cannot finish.
 * Keep every row in lowered order, using its own productions. A reference
 * reads the first matching row or the empty class if its target is absent.
 * @mirrors Heald.firstTable
 */
export const firstTable = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): Table<C> => {
  const nullable = indexTable(false, nullableTable(lowered))
  const sameClass = (left: C, right: C) => algebra.equivalence(left, right)
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, sameClass]))
  const step = (previous: Table<C>): Table<C> => {
    const firstOf = indexTable(algebra.empty, previous)
    const accumulate = (found: C, { rhs }: Production<C>) =>
      algebra.union(found, firstSeq(algebra, nullable, firstOf, rhs))
    const row = ({ id, shape }: Lowered<C>["nodes"][number]):
      readonly [NodeId, C] => Object.freeze([
      id, Arr.reduce(shapeProductions(id, shape), algebra.empty, accumulate),
    ])
    return Object.freeze(Arr.map(lowered.nodes, row))
  }
  return iterate(step, equivalent, rounds(lowered),
    blank(lowered, algebra.empty))
}

/**
 * Read syntactic FIRST at the first structurally equal id. An absent node
 * gives the empty class.
 * @mirrors Heald.first
 */
export const first = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
): C => valueAt(algebra.empty, firstTable(algebra, lowered), node)
