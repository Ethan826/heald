import { Array as Arr, Equivalence, Match } from "effect"
import { indexTable, valueAt, type Table } from "../domain/Checked.ts"
import {
  nodeIdEquivalence, shapeProductions, type Lowered, type NodeId,
  type Production, type ProductionSymbol,
} from "../domain/Lowered.ts"
import { isEmpty, type TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import { blank, iterate, rounds } from "./support.ts"

/**
 * A sequence is productive when every class admits a token and every node
 * is productive. An empty sequence is productive.
 * @mirrors Heald.seqProductive
 */
export const seqProductive = <T, C>(
  algebra: TerminalAlgebra<T, C>, productiveNode: (node: NodeId) => boolean,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
): boolean => {
  const qualifies = (symbol: ProductionSymbol<C>) => Match.valueTags(symbol, {
    Class: ({ terminalClass }) => !isEmpty(algebra, terminalClass),
    Node: ({ node }) => productiveNode(node),
  })
  return Arr.every(rhs, qualifies)
}

/**
 * Starting with false, mark each row with a finite terminal derivation
 * using the previous round's results. Retain all rows in node order.
 * @mirrors Heald.productiveTable
 */
export const productiveTable = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): Table<boolean> => {
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, Equivalence.Boolean]))
  const step = (previous: Table<boolean>): Table<boolean> => {
    const productiveNode = indexTable(false, previous)
    const qualifies = ({ rhs }: Production<C>) =>
      seqProductive(algebra, productiveNode, rhs)
    const row = ({ id, shape }: Lowered<C>["nodes"][number]):
      readonly [NodeId, boolean] =>
      Object.freeze([id, Arr.some(shapeProductions(id, shape), qualifies)])
    return Object.freeze(Arr.map(lowered.nodes, row))
  }
  return iterate(step, equivalent, rounds(lowered), blank(lowered, false))
}

/**
 * Compute whether the node can derive a finite terminal sequence, including
 * the empty sequence. An absent node gives false and the first match wins.
 * @mirrors Heald.productive
 */
export const productive = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
): boolean => valueAt(false, productiveTable(algebra, lowered), node)
