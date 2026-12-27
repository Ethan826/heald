import { Array as Arr, Equivalence, Iterable, Match, Option } from "effect"
import { indexTable, valueAt, type Table } from "../domain/Checked.ts"
import { itemEquivalence, type Item } from "../domain/Diagnostic.ts"
import {
  nodeIdEquivalence, shapeProductions, type Lowered, type NodeId,
  type Production, type ProductionSymbol,
} from "../domain/Lowered.ts"
import { succ, zero, type Natural } from "../domain/Natural.ts"
import type { TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import { firstTable } from "./first.ts"
import { nullableTable } from "./nullable.ts"
import { blank, iterate, rounds } from "./support.ts"

/**
 * Read items through nullable nodes and stop at the first nonnullable
 * node or class. An empty class contributes no item and still stops the
 * scan. Keep the first occurrence of each item in scan order.
 * @mirrors Heald.itemsSeq
 */
export const itemsSeq = <T, C>(
  algebra: TerminalAlgebra<T, C>, nullable: (node: NodeId) => boolean,
  itemsOf: (node: NodeId) => ReadonlyArray<Item<C>>,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
): ReadonlyArray<Item<C>> => {
  type Position = Option.Option<Natural>
  type Step = readonly [ReadonlyArray<Item<C>>, Position]
  const empty = Object.freeze(Arr.empty<Item<C>>())
  const fromClass = (terminalClass: C): ReadonlyArray<Item<C>> =>
    algebra.equivalence(terminalClass, algebra.empty) ? empty :
      Object.freeze([Object.freeze<Item<C>>({ _tag: "Class", terminalClass })])
  const read = (position: Natural) => (symbol: ProductionSymbol<C>): Step =>
    Match.valueTags(symbol, {
      Class: ({ terminalClass }): Step =>
        Object.freeze([fromClass(terminalClass), Option.none()]),
      Node: ({ node }): Step => Object.freeze([
        itemsOf(node),
        nullable(node) ? Object.freeze(Option.some(succ(position))) :
          Option.none(),
      ]),
    })
  const at = (position: Natural) =>
    Option.match(Arr.get(rhs, position), {
      onNone: Option.none<Step>,
      onSome: symbol => Object.freeze(Option.some(read(position)(symbol))),
    })
  const advance = (position: Position) => Option.flatMap(position, at)
  const ownItems = (list: ReadonlyArray<Item<C>>) => list
  // Each continuing step consumes one symbol.
  const groups = Iterable.unfold(Object.freeze(Option.some(zero)), advance)
  return Object.freeze(Arr.dedupeWith(Iterable.flatMap(groups, ownItems),
    itemEquivalence(algebra)))
}

/**
 * Keep the items of each row in production order. A label shows only its
 * own name when FIRST at its id is nonempty. References read the first
 * equal id, with an empty list for an absent id. Compare successive lists
 * in order and use the round bound if a cycle keeps changing the order.
 * @mirrors Heald.itemsTable
 */
export const itemsTable = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): Table<ReadonlyArray<Item<C>>> => {
  type Items = ReadonlyArray<Item<C>>
  const empty = Object.freeze(Arr.empty<Item<C>>())
  const nullable = indexTable(false, nullableTable(lowered))
  const firstOf = indexTable(algebra.empty, firstTable(algebra, lowered))
  const sameItem = itemEquivalence(algebra)
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, Arr.makeEquivalence(sameItem)]))
  const step = (previous: Table<Items>): Table<Items> => {
    const itemsOf = indexTable(empty, previous)
    const fromProduction = ({ rhs }: Production<C>) =>
      itemsSeq(algebra, nullable, itemsOf, rhs)
    const row = ({ id, shape }: Lowered<C>["nodes"][number]):
      Table<Items>[number] => {
      const fromLabel = (label: string): Items =>
        algebra.equivalence(firstOf(id), algebra.empty) ? empty :
          Object.freeze([Object.freeze({ _tag: "Label", label, node: id })])
      const fromShape = (): Items => Object.freeze(Arr.dedupeWith(
        Iterable.flatMap(shapeProductions(id, shape), fromProduction),
        sameItem))
      const found = Match.value(shape).pipe(
        Match.tag("Label", ({ label }) => fromLabel(label)),
        Match.orElse(fromShape))
      return Object.freeze([id, found])
    }
    return Object.freeze(Arr.map(lowered.nodes, row))
  }
  return iterate(step, equivalent, rounds(lowered), blank(lowered, empty))
}

/**
 * Read expectation items at the first structurally equal id. An absent
 * node has no items.
 * @mirrors Heald.items
 */
export const items = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
): ReadonlyArray<Item<C>> =>
  valueAt(Object.freeze(Arr.empty()), itemsTable(algebra, lowered), node)
