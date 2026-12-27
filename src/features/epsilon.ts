import { Array as Arr, Match, Option, Predicate } from "effect"
import { indexTable, type Table } from "../domain/Checked.ts"
import type { Lowered, NodeId } from "../domain/Lowered.ts"
import { enumerate } from "../domain/Natural.ts"
import { many, one, pick, two, unit, type Tree } from "../domain/Tree.ts"
import { nullableTable } from "./nullable.ts"
import { blank, iterate, rounds } from "./support.ts"

/**
 * Rebuild the empty-tree rows from the previous table. A nullable choice
 * commits to its first nullable alternative even when its tree is absent.
 * Each new tree shares its children with the previous table.
 * @mirrors Heald.epsilonStep
 */
export const epsilonStep = <T, C>(
  lowered: Lowered<C>, nullable: (node: NodeId) => boolean,
  previous: Table<Option.Option<Tree<T>>>,
): Table<Option.Option<Tree<T>>> => {
  type Entry = Option.Option<Tree<T>>
  type Row = Table<Entry>[number]
  const read = indexTable(Option.none<Tree<T>>(), previous)
  const unary = (child: NodeId): Entry => Option.map(read(child), one)
  const choice = (children: ReadonlyArray<NodeId>): Entry => {
    const chosen = Arr.findFirst(enumerate(children), ([child]) => nullable(child))
    return Option.flatMap(chosen, ([child, index]) =>
      Option.map(read(child), tree => pick(index, tree)))
  }
  const row = ({ id, shape }: Lowered<C>["nodes"][number]): Row => {
    if (!nullable(id)) return Object.freeze([id, Option.none()])
    const entry: Entry = Match.valueTags(shape, {
      Pure: () => Option.some(unit()),
      Map: ({ child }) => unary(child),
      Label: ({ child }) => unary(child),
      Ref: ({ target }) => unary(target),
      Seq: ({ left, right }) => Option.zipWith(read(left), read(right), two),
      Alt: ({ children }) => choice(children),
      Star: () => Option.some(many<T>(Arr.empty())),
      Term: () => Option.none<Tree<T>>(),
    })
    return Object.freeze([id, Option.isSome(entry) ? Object.freeze(entry) : entry])
  }
  return Object.freeze(Arr.map(lowered.nodes, row))
}

/**
 * Compute the empty trees within one round per row plus a confirmation
 * round. Each unchanged row keeps its earlier pair by position. A nullable
 * node in a left cycle can remain without an empty tree.
 * @mirrors Heald.epsilonTable
 */
export const epsilonTable = <C>(
  lowered: Lowered<C>,
): Table<Option.Option<Tree<never>>> => {
  type Empty = Tree<never>
  type Entries = Table<Option.Option<Empty>>
  type Row = Entries[number]
  const nullable = indexTable(false, nullableTable(lowered))
  const sameTop = (left: Empty, right: Empty) => Match.valueTags(left, {
    Unit: () => Predicate.isTagged(right, "Unit"),
    One: ({ child }) => Predicate.isTagged(right, "One") && child === right.child,
    Two: ({ left, right: child }) => Predicate.isTagged(right, "Two") &&
      left === right.left && child === right.right,
    Pick: ({ index, child }) => Predicate.isTagged(right, "Pick") &&
      index === right.index && child === right.child,
    Many: ({ children }) => Predicate.isTagged(right, "Many") &&
      Arr.isReadonlyArrayEmpty(children) && Arr.isReadonlyArrayEmpty(right.children),
    Tok: () => false,
  })
  const sameEntry = (left: Row[1], right: Row[1]) =>
    Option.isNone(left) ? Option.isNone(right) :
      Option.isSome(right) && sameTop(left.value, right.value)
  const step = (previous: Entries): Entries => {
    const keep = (changed: boolean, row: Row, position: number):
      readonly [boolean, Row] => {
      const earlier = Arr.get(previous, position)
      return Option.isSome(earlier) && sameEntry(row[1], earlier.value[1])
        ? [changed, earlier.value] : [true, row]
    }
    const [changed, next] = Arr.mapAccum(epsilonStep(lowered, nullable, previous),
      false, keep)
    // Equal top nodes over identical children give equal entries. Reusing
    // their pairs preserves the table's content and the next round's lookups.
    return changed ? Object.freeze(next) : previous
  }
  const sameTable = (next: Entries, previous: Entries) => next === previous
  return iterate(step, sameTable, rounds(lowered), blank(lowered, Option.none()))
}
