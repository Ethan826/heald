import { Array as Arr, Equivalence } from "effect"
import { indexTable, valueAt, type Table } from "../domain/Checked.ts"
import {
  nodeIdEquivalence, productions, type Lowered, type NodeId, type Production,
} from "../domain/Lowered.ts"
import { blank, iterate, nodeOf, rounds } from "./support.ts"

/**
 * From an all-false table, mark the start, then follow every production of
 * nodes reached in the previous round. An absent node gets no row.
 * @mirrors Heald.reachableTable
 */
export const reachableTable = <C>(lowered: Lowered<C>): Table<boolean> => {
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, Equivalence.Boolean]))
  const target = (id: NodeId): readonly [NodeId, boolean] =>
    Object.freeze([id, true])
  const edges = ({ node, rhs }: Production<C>) => {
    const nodes = Arr.getSomes(Arr.map(rhs, nodeOf<C>))
    return { node, targets: Object.freeze(Arr.map(nodes, target)) }
  }
  const outgoing = Arr.map(productions(lowered), edges)
  const step = (previous: Table<boolean>): Table<boolean> => {
    const wasReached = indexTable(false, previous)
    const targetsOf = ({ node, targets }: typeof outgoing[number]) =>
      wasReached(node) ? targets : Arr.empty()
    const targets = Object.freeze(Arr.flatMap(outgoing, targetsOf))
    const introduced = indexTable(false, targets)
    const row = ({ id }: Lowered<C>["nodes"][number]):
      readonly [NodeId, boolean] =>
      Object.freeze([
        id, nodeIdEquivalence(id, lowered.start) || introduced(id),
      ])
    return Object.freeze(Arr.map(lowered.nodes, row))
  }
  return iterate(step, equivalent, rounds(lowered), blank(lowered, false))
}

/**
 * Compute whether a defined node occurs in a sentential form from the start.
 * An absent node gives false even when a reachable production names it.
 * @mirrors Heald.reachable
 */
export const reachable = <C>(lowered: Lowered<C>, node: NodeId): boolean =>
  valueAt(false, reachableTable(lowered), node)
