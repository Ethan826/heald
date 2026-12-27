import {
  Array as Arr, Equivalence, HashMap, HashSet, Iterable, Match,
  MutableList, Option, Order,
} from "effect"
import { constant } from "effect/Function"
import { indexTable, type Table } from "../domain/Checked.ts"
import {
  ids, nodeIdEquivalence, productions, type Lowered, type NodeId,
  type Production, type ProductionSymbol,
} from "../domain/Lowered.ts"
import { enumerate, succ, zero, type Natural } from "../domain/Natural.ts"
import { persistentStack, type PersistentStack } from "../domain/Stack.ts"
import { nullableTable } from "./nullable.ts"
import { blank, iterate, rounds } from "./support.ts"

/**
 * Read leftmost nodes through the first nonnullable node. Every class,
 * including the empty class, stops the scan. Keep repeated occurrences.
 * @mirrors Heald.leftHeads
 */
export const leftHeads = <C>(
  nullable: (node: NodeId) => boolean,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
): ReadonlyArray<NodeId> => {
  type Position = Option.Option<Natural>
  type Step = readonly [NodeId, Position]
  const read = (position: Natural) => (symbol: ProductionSymbol<C>):
    Option.Option<Step> => Match.valueTags(symbol, {
      Class: () => Option.none<Step>(),
      Node: ({ node }): Option.Option<Step> => {
        const next = nullable(node) ? Object.freeze(Option.some(succ(position)))
          : Option.none<Natural>()
        return Object.freeze(Option.some(Object.freeze<Step>([node, next])))
      },
    })
  const at = (position: Natural) =>
    Option.flatMap(Arr.get(rhs, position), read(position))
  const advance = (position: Position) => Option.flatMap(position, at)
  // Each continuing step consumes one symbol.
  return Object.freeze(Arr.fromIterable(
    Iterable.unfold(Object.freeze(Option.some(zero)), advance)))
}

/**
 * Read left calls in production order across all rows of the requested id.
 * Keep the first structurally equal target. An absent id has no calls.
 * @mirrors Heald.leftCallsOf
 */
export const leftCallsOf = <C>(
  lowered: Lowered<C>, nullable: (node: NodeId) => boolean, node: NodeId,
): ReadonlyArray<NodeId> => {
  const matches = (row: Lowered<C>["nodes"][number]) =>
    nodeIdEquivalence(node, row.id)
  const selected = Object.freeze(Arr.filter(lowered.nodes, matches))
  const calls = ({ rhs }: Production<C>) => leftHeads(nullable, rhs)
  return Object.freeze(Arr.dedupeWith(Iterable.flatMap(
    productions({ start: lowered.start, nodes: selected }), calls),
    nodeIdEquivalence))
}

/**
 * Read targets reachable by one or more left calls, ordered by their
 * first position among the row ids followed by the direct calls. An
 * undefined target can be reached and contributes no further calls.
 * @mirrors Heald.leftReach
 */
export const leftReach = <C>(lowered: Lowered<C>):
  Table<ReadonlyArray<NodeId>> => {
  type Positions = HashSet.HashSet<Natural>
  type Nodes = ReadonlyArray<NodeId>
  type Located = Table<Option.Option<Natural>>[number]
  const empty = HashSet.empty<Natural>()
  const rowIds = ids(lowered)
  const nullable = indexTable(false, nullableTable(lowered))
  const locate = ([id, position]: readonly [NodeId, Natural]): Located =>
    Object.freeze([id, Object.freeze(Option.some(position))])
  const indexedRows = enumerate(rowIds)
  const rowPosition = indexTable(Option.none<Natural>(),
    Object.freeze(Arr.map(indexedRows, locate)))
  const grouped = HashMap.mutate(
    HashMap.empty<Natural, MutableList.MutableList<NodeId>>(), groups => {
      const add = ({ node, rhs }: Production<C>) => {
        const appendAt = (position: Natural) => {
          const makeTargets = () => {
            const fresh = MutableList.make<NodeId>()
            HashMap.set(groups, position, fresh)
            return fresh
          }
          const targets = Option.getOrElse(HashMap.get(groups, position),
            makeTargets)
          MutableList.appendAll(targets, leftHeads(nullable, rhs))
        }
        Option.map(rowPosition(node), appendAt)
      }
      Arr.forEach(productions(lowered), add)
    })
  const noTargets = Object.freeze(Arr.empty<NodeId>())
  const targets = ([, position]: readonly [NodeId, Natural]): Nodes =>
    Option.match(HashMap.get(grouped, position), {
      onNone: constant(noTargets),
      onSome: list => Object.freeze(MutableList.toArray(list)),
    })
  const direct = Object.freeze(Arr.map(indexedRows, targets))
  const universe = Object.freeze(Arr.appendAll(rowIds,
    Object.freeze(Arr.flatten(direct))))
  const positionOf = indexTable(Option.none<Natural>(),
    Object.freeze(Arr.map(enumerate(universe), locate)))
  const toPositions = (calls: Nodes) =>
    HashSet.fromIterable(Iterable.getSomes(Iterable.map(calls, positionOf)))
  const edges = Object.freeze(Arr.map(direct, toPositions))
  const edgesAt = (position: Natural) => Arr.get(edges, position)
  const sameMembers = (left: Positions, right: Positions) =>
    HashSet.size(left) === HashSet.size(right) && HashSet.isSubset(left, right)
  const equivalent = Arr.makeEquivalence(
    Equivalence.Tuple([nodeIdEquivalence, sameMembers]))
  const atPosition = (position: Natural) => Arr.get(universe, position)
  const step = (previous: Table<Positions>): Table<Positions> => {
    const reached = indexTable(empty, previous)
    const addReach = (known: Positions, position: Natural) =>
      Option.match(atPosition(position), {
        onNone: constant(known),
        onSome: node => HashSet.union(known, reached(node)),
      })
    const row = (id: NodeId): Table<Positions>[number] => {
      const calls = Option.getOrElse(
        Option.flatMap(rowPosition(id), edgesAt), constant(empty))
      return Object.freeze([id, HashSet.reduce(calls, calls, addReach)])
    }
    return Object.freeze(Arr.map(rowIds, row))
  }
  const final = iterate(step, equivalent, rounds(lowered),
    blank(lowered, empty))
  const decode = ([id, positions]: Table<Positions>[number]):
    Table<Nodes>[number] => {
    const ordered = Object.freeze(Arr.sort(positions, Order.Number))
    return Object.freeze([id, Object.freeze(
      Arr.getSomes(Iterable.map(ordered, atPosition)))])
  }
  return Object.freeze(Arr.map(final, decode))
}

/**
 * Find the first shortest left cycle through the requested node. Search
 * in left-call order, keeping the first path to each new node. The
 * result starts at the requested node and omits the closing occurrence.
 * @mirrors Heald.shortestCycle
 */
export const shortestCycle = <C>(
  lowered: Lowered<C>, nullable: (node: NodeId) => boolean, node: NodeId,
): Option.Option<ReadonlyArray<NodeId>> => {
  type Trail = PersistentStack<NodeId>
  interface Path { readonly newest: NodeId; readonly trail: Trail }
  interface Edge { readonly target: NodeId; readonly from: Path }
  type Seen = HashSet.HashSet<Natural>
  type Frontier = readonly [paths: ReadonlyArray<Path>, seen: Seen]
  type State = readonly [layer: Natural, ...Frontier]
  const stack = persistentStack<NodeId>()
  const path = (newest: NodeId, tail: Trail): Path =>
    Object.freeze({ newest, trail: stack.push(tail, newest) })
  const locate = ([id, position]: readonly [NodeId, Natural]):
    Table<Option.Option<Natural>>[number] =>
    Object.freeze([id, Object.freeze(Option.some(position))])
  const positionOf = indexTable(Option.none<Natural>(),
    Object.freeze(Arr.map(enumerate(ids(lowered)), locate)))
  const bound = rounds(lowered)
  const returns = ({ target }: Edge) => nodeIdEquivalence(node, target)
  const outgoing = (from: Path) => {
    const edge = (target: NodeId): Edge => Object.freeze({ target, from })
    return Object.freeze(Arr.map(leftCallsOf(lowered, nullable, from.newest),
      edge))
  }
  const newPaths = (seen: Seen, edges: ReadonlyArray<Edge>): Frontier => {
    type Visit = readonly [Seen, Option.Option<Path>]
    const enqueue = (seen: Seen, { target, from }: Edge): Visit => {
      const skip = (): Visit => Object.freeze([seen, Option.none()])
      const keep = (position: Natural): Visit =>
        HashSet.has(seen, position) ? skip() :
          Object.freeze([HashSet.add(seen, position),
            Object.freeze(Option.some(path(target, from.trail)))])
      return Option.match(positionOf(target), { onNone: skip, onSome: keep })
    }
    const [visited, kept] = Object.freeze(Arr.mapAccum(edges, seen, enqueue))
    return Object.freeze([Object.freeze(Arr.getSomes(Object.freeze(kept))),
      visited])
  }
  type Step = readonly [Option.Option<Edge>, Option.Option<State>]
  const layer = ([layer, paths, seen]: State): Option.Option<Step> => {
    if (layer >= bound || Arr.isReadonlyArrayEmpty(paths)) return Option.none()
    const edges = Object.freeze(Arr.flatMap(paths, outgoing))
    const closing = Arr.findFirst(edges, returns)
    const next = (): Step => {
      const frontier = newPaths(seen, edges)
      const state = Object.freeze<State>([succ(layer), ...frontier])
      return Object.freeze([Option.none(), Object.freeze(Option.some(state))])
    }
    const done = (edge: Edge): Step =>
      Object.freeze([Object.freeze(Option.some(edge)), Option.none()])
    return Object.freeze(Option.some(Option.match(closing, {
      onNone: next, onSome: done,
    })))
  }
  const advance = (state: Option.Option<State>) => Option.flatMap(state, layer)
  const seen = HashSet.fromIterable(
    Object.freeze(Option.toArray(positionOf(node))))
  const initial = Object.freeze<State>([zero,
    Object.freeze([path(node, stack.empty)]), seen])
  // The remaining layer count decreases on every continuing step.
  const layers = Iterable.unfold(Object.freeze(Option.some(initial)), advance)
  const found = Iterable.head(Iterable.getSomes(layers))
  const cycle = ({ from }: Edge): Option.Option<ReadonlyArray<NodeId>> => {
    const newestFirst = Iterable.unfold<Trail, NodeId>(from.trail, stack.uncons)
    return Object.freeze(Option.some(Object.freeze(Arr.reverse(newestFirst))))
  }
  return Option.flatMap(found, cycle)
}

/**
 * Report a shortest cycle from the first id of each mutually reachable
 * group in row order. Repeated rows of a leader each report its cycle.
 * @mirrors Heald.leftCycles
 */
export const leftCycles = <C>(lowered: Lowered<C>):
  ReadonlyArray<ReadonlyArray<NodeId>> => {
  type Membership = (id: NodeId) => boolean
  const order = ids(lowered)
  const nullable = indexTable(false, nullableTable(lowered))
  const mark = (id: NodeId): Table<boolean>[number] => Object.freeze([id, true])
  const membership = ([id, targets]: Table<ReadonlyArray<NodeId>>[number]):
    Table<Membership>[number] => Object.freeze([
    id, indexTable(false, Object.freeze(Arr.map(targets, mark))),
  ])
  const members = indexTable(constant(false),
    Object.freeze(Arr.map(leftReach(lowered), membership)))
  const locate = ([id, position]: readonly [NodeId, Natural]):
    Table<Natural>[number] => Object.freeze([id, position])
  const positionOf = indexTable(rounds(lowered),
    Object.freeze(Arr.map(enumerate(order), locate)))
  const cyclic = Object.freeze(Arr.filter(order, id => members(id)(id)))
  const leader = (id: NodeId) => {
    const reaches = members(id)
    const position = positionOf(id)
    const earlier = (other: NodeId) => positionOf(other) < position &&
      reaches(other) && members(other)(id)
    return !Arr.some(cyclic, earlier)
  }
  const find = (id: NodeId) => shortestCycle(lowered, nullable, id)
  return Object.freeze(Arr.getSomes(Iterable.map(
    Iterable.filter<NodeId>(cyclic, leader), find)))
}
