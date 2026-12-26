import { Array as Arr, Equivalence, HashMap, Option } from "effect"
import { constant } from "effect/Function"
import { indexTable, valueAt, type Table } from "../domain/Checked.ts"
import {
  nodeIdEquivalence, productions, type Lowered, type NodeId,
  type Production, type ProductionSymbol,
} from "../domain/Lowered.ts"
import { enumerate, type Natural } from "../domain/Natural.ts"
import type { Lookaheads } from "../domain/Refusal.ts"
import type { TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import { firstSeq, firstTable } from "./first.ts"
import { nullableTable, seqNullable } from "./nullable.ts"
import { reachableTable } from "./reachable.ts"
import { blank, iterate, nodeOf, rounds } from "./support.ts"

/**
 * Give each node occurrence the FIRST class of its suffix in symbol
 * order. A nullable suffix also passes on the inherited lookaheads.
 * Repeated nodes and empty contributions keep their rows. Classes have
 * no row.
 * @mirrors Heald.followOf
 */
export const followOf = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  tests: {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
  },
  inherited: Lookaheads<C>, rhs: ReadonlyArray<ProductionSymbol<C>>,
): Table<Lookaheads<C>> => {
  const rowFor = (suffix: ReadonlyArray<ProductionSymbol<C>>) =>
    (node: NodeId): Table<Lookaheads<C>>[number] => {
      const first = firstSeq(algebra, tests.nullable, tests.first, suffix)
      const lookaheads: Lookaheads<C> = seqNullable(tests.nullable, suffix)
        ? { terminalClass: algebra.union(first, inherited.terminalClass),
          endOfInput: inherited.endOfInput }
        : { terminalClass: first, endOfInput: false }
      return Object.freeze([node, Object.freeze(lookaheads)])
    }
  const contribution = (symbol: ProductionSymbol<C>, index: number) =>
    Option.map(nodeOf(symbol), node => rowFor(Arr.drop(rhs, index + 1))(node))
  return Object.freeze(Arr.getSomes(Arr.map(rhs, contribution)))
}

/**
 * Compute FOLLOW using only productions of reachable rows. Seed end of
 * input at the start id and retain rows in lowered order. Repeated ids
 * share contributions and absent ids have no row.
 * @mirrors Heald.followTable
 */
export const followTable = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): Table<Lookaheads<C>> => {
  type Follow = Lookaheads<C>
  type Row = Table<Follow>[number]
  const empty: Follow = Object.freeze({
    terminalClass: algebra.empty, endOfInput: false,
  })
  const nullable = indexTable(false, nullableTable(lowered))
  const first = indexTable(algebra.empty, firstTable(algebra, lowered))
  const reachable = indexTable(false, reachableTable(lowered))
  const contributes = ({ node }: Production<C>) => reachable(node)
  const outgoing = Arr.filter(productions(lowered), contributes)
  const position = ([{ id }, index]: readonly [
    Lowered<C>["nodes"][number], Natural,
  ]): readonly [NodeId, Option.Option<Natural>] =>
    Object.freeze([id, Option.some(index)])
  const positions = Object.freeze(Arr.map(enumerate(lowered.nodes), position))
  const positionOf = indexTable(Option.none<Natural>(), positions)
  const sameLookaheads = (left: Follow, right: Follow) =>
    left.endOfInput === right.endOfInput &&
    algebra.equivalence(left.terminalClass, right.terminalClass)
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, sameLookaheads]))
  const join = (left: Follow, right: Follow): Follow => Object.freeze({
    terminalClass: algebra.union(left.terminalClass, right.terminalClass),
    endOfInput: left.endOfInput || right.endOfInput,
  })
  const group = (contributions: Table<Follow>) => HashMap.mutate(
    HashMap.empty<Natural, Follow>(), groups => {
      const add = ([node, value]: Row) => {
        const accumulate = (position: Natural) => {
          const earlier = Option.getOrElse(HashMap.get(groups, position),
            constant(empty))
          HashMap.set(groups, position, join(earlier, value))
        }
        Option.map(positionOf(node), accumulate)
      }
      Arr.forEach(contributions, add)
    })
  const step = (previous: Table<Follow>): Table<Follow> => {
    const inherited = indexTable(empty, previous)
    const contribute = ({ node, rhs }: Production<C>) =>
      followOf(algebra, { nullable, first }, inherited(node), rhs)
    const groups = group(Object.freeze(Arr.flatMap(outgoing, contribute)))
    const row = ({ id }: Lowered<C>["nodes"][number]): Row => {
      const read = (position: Natural) => HashMap.get(groups, position)
      const found = Option.getOrElse(Option.flatMap(positionOf(id), read),
        constant(empty))
      const seed = nodeIdEquivalence(id, lowered.start)
      return Object.freeze([id, seed
        ? Object.freeze({
          terminalClass: found.terminalClass, endOfInput: true,
        })
        : found])
    }
    return Object.freeze(Arr.map(lowered.nodes, row))
  }
  return iterate(step, equivalent, rounds(lowered), blank(lowered, empty))
}

/**
 * Read FOLLOW at the first structurally equal id. An absent node gives
 * an empty terminal class with the end-of-input flag unset.
 * @mirrors Heald.follow
 */
export const follow = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
): Lookaheads<C> => valueAt(
  Object.freeze({ terminalClass: algebra.empty, endOfInput: false }),
  followTable(algebra, lowered), node,
)
