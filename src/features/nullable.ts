import { Array as Arr, Equivalence, Match } from "effect"
import { indexTable, valueAt, type Table } from "../domain/Checked.ts"
import {
  nodeIdEquivalence, shapeProductions, type Lowered, type NodeId,
  type Production, type ProductionSymbol,
} from "../domain/Lowered.ts"
import { blank, iterate, rounds } from "./support.ts"

/**
 * A sequence derives empty input when every symbol is a nullable node.
 * The empty sequence qualifies. A class always rejects.
 * @mirrors Heald.seqNullable
 */
export const seqNullable = <C>(
  nullableNode: (node: NodeId) => boolean,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
): boolean => {
  const qualifies = (symbol: ProductionSymbol<C>) => Match.valueTags(symbol, {
    Class: () => false,
    Node: ({ node }) => nullableNode(node),
  })
  return Arr.every(rhs, qualifies)
}

/**
 * Starting with false, mark each row whose productions can derive empty
 * input using the previous round's results. Retain all rows in node order.
 * @mirrors Heald.nullableTable
 */
export const nullableTable = <C>(lowered: Lowered<C>): Table<boolean> => {
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, Equivalence.Boolean]))
  const step = (previous: Table<boolean>): Table<boolean> => {
    const nullableNode = indexTable(false, previous)
    const qualifies = ({ rhs }: Production<C>) => seqNullable(nullableNode, rhs)
    const row = ({ id, shape }: Lowered<C>["nodes"][number]):
      readonly [NodeId, boolean] =>
      Object.freeze([id, Arr.some(shapeProductions(id, shape), qualifies)])
    return Object.freeze(Arr.map(lowered.nodes, row))
  }
  return iterate(step, equivalent, rounds(lowered), blank(lowered, false))
}

/**
 * Compute whether the node derives empty input, defaulting to false when
 * absent. For repeated ids, the first row supplies the answer.
 * @mirrors Heald.nullable
 */
export const nullable = <C>(lowered: Lowered<C>, node: NodeId): boolean =>
  valueAt(false, nullableTable(lowered), node)
