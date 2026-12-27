import { Match, Predicate } from "effect"
import { assert } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import type { Item } from "../../src/domain/Diagnostic.ts"
import {
  nodeIdEquivalence, productions, type Lowered, type NodeId,
} from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { derive } from "./derive.ts"
import { nodeIndex } from "./node-key.ts"
import { countStep } from "./work.ts"

/** Counts of reported cycles and their lengths. */
export interface CycleCounts {
  cyclic: number
  cycles: number
  edges: number
  longest: number
}

/** Counts of acyclic rows and label items checked. */
export interface ItemCounts {
  rows: number
  labels: number
}

/** Compare reported cycles with an independently built left-call graph. */
export const compareCycles = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  cycles: ReadonlyArray<ReadonlyArray<NodeId>>,
): CycleCounts => {
  const graph = leftGraph(name, algebra, lowered)
  const searches = lowered.nodes.map(({ id }) =>
    searchGraph(graph.edges, graph.indexOf(id)))
  const expected = expectedGroups(lowered, searches)
  let edges = 0
  let longest = 0
  for (const cycle of cycles) {
    const leader = cycle[0]
    assert(leader !== undefined, `${name} node missing from empty cycle`)
    for (const [position, from] of cycle.entries()) {
      const to = cycle[position + 1] ?? leader
      const calls = graph.edges.get(graph.indexOf(from))
      assert(calls?.has(graph.indexOf(to)),
        `${name} leader ${nameOf(leader)} has no edge `
          + `${nameOf(from)} to ${nameOf(to)}`)
    }
    edges += cycle.length
    longest = Math.max(longest, cycle.length)
  }
  for (let index = 0; index < Math.max(cycles.length, expected.length);
    index += 1) {
    const wanted = expected[index]
    const cycle = cycles[index]
    const found = cycle?.[0]
    assert(wanted !== undefined && found !== undefined &&
      nodeIdEquivalence(wanted.node, found) && wanted.length === cycle?.length,
    `${name} expected leader ${nameOf(wanted?.node)} `
      + `length ${String(wanted?.length)}, `
      + `actual leader ${nameOf(found)} length ${String(cycle?.length)}`)
  }
  return { cyclic: expected.length > 0 ? 1 : 0, cycles: cycles.length,
    edges, longest }
}

/** Compare all item rows and, on acyclic forms, what their items stand for. */
export const compareItems = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  actual: Table<ReadonlyArray<Item<C>>>, first: Table<C>, acyclic: boolean,
): ItemCounts => {
  assertRows(name, lowered, actual)
  if (!acyclic) return { rows: 0, labels: 0 }
  const firstOf = (node: NodeId) => {
    const row = first.find(([id]) => nodeIdEquivalence(node, id))
    return row === undefined ? algebra.empty : row[1]
  }
  let labels = 0
  for (const [position, [node, list]] of actual.entries()) {
    const message = `${name} row ${String(position)} node ${nameOf(node)}`
    labels += compareItemRow(message, algebra, firstOf, node, list)
    const shape = lowered.nodes[position]?.shape
    if (shape !== undefined && Predicate.isTagged(shape, "Label")) {
      const [item] = list
      if (algebra.equivalence(firstOf(node), algebra.empty)) {
        assert(list.length === 0, `${message} expected no label`)
      } else {
        assert(list.length === 1 && item !== undefined &&
          Predicate.isTagged(item, "Label") && item.label === shape.label &&
          nodeIdEquivalence(item.node, node),
        `${message} expected its own label`)
      }
    }
  }
  return { rows: actual.length, labels }
}

const nameOf = (node: NodeId | undefined): string =>
  node === undefined ? "missing row" : [node.rule, ...node.path].join("/")

const leftGraph = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
) => {
  const index = nodeIndex()
  for (const { id } of lowered.nodes) {
    assert(index.get(id) === undefined, `${name} duplicate node ${nameOf(id)}`)
    index.add(id)
  }
  const indexOf = (node: NodeId): number => index.get(node) ?? -1
  const empty = derive(algebra, lowered, [])
  const edges = new Map<number, Set<number>>()
  for (const { node, rhs } of productions(lowered)) {
    const key = indexOf(node)
    const targets = edges.get(key) ?? new Set<number>()
    for (const symbol of rhs) {
      countStep()
      if (Predicate.isTagged(symbol, "Class")) break
      targets.add(index.add(symbol.node))
      if (!empty.has({ node: symbol.node, start: zero, end: zero })) break
    }
    edges.set(key, targets)
  }
  return { edges, indexOf }
}

interface Search {
  readonly distance: ReadonlyMap<number, number>
  readonly shortest: number | undefined
}

const searchGraph = (
  edges: ReadonlyMap<number, ReadonlySet<number>>, root: number,
): Search => {
  const distance = new Map([[root, 0]])
  const pending = [{ node: root, depth: 0 }]
  let shortest: number | undefined
  // Each node enters the queue once. The first closing edge has minimum depth.
  for (const { node, depth } of pending) {
    for (const target of edges.get(node) ?? []) {
      countStep()
      if (target === root && shortest === undefined) shortest = depth + 1
      if (distance.has(target)) continue
      distance.set(target, depth + 1)
      pending.push({ node: target, depth: depth + 1 })
    }
  }
  return { distance, shortest }
}

const expectedGroups = <C>(
  lowered: Lowered<C>, searches: ReadonlyArray<Search>,
): ReadonlyArray<{ readonly node: NodeId; readonly length: number }> => {
  const covered = new Set<number>()
  return lowered.nodes.flatMap(({ id }, position) => {
    const search = searches[position]
    if (search?.shortest === undefined || covered.has(position)) return []
    for (const target of search.distance.keys()) {
      if (searches[target]?.distance.has(position)) covered.add(target)
    }
    return [{ node: id, length: search.shortest }]
  })
}

const assertRows = <C, V>(
  name: string, lowered: Lowered<C>, actual: Table<V>,
): void => {
  const limit = Math.max(lowered.nodes.length, actual.length)
  for (let position = 0; position < limit; position += 1) {
    const expected = lowered.nodes[position]?.id
    const found = actual[position]?.[0]
    assert(expected !== undefined && found !== undefined &&
      nodeIdEquivalence(expected, found),
    `${name} row ${String(position)} expected ${nameOf(expected)}, `
      + `actual ${nameOf(found)}`)
  }
}

const compareItemRow = <T, C>(
  message: string, algebra: TerminalAlgebra<T, C>, firstOf: (node: NodeId) => C,
  node: NodeId, list: ReadonlyArray<Item<C>>,
): number => {
  const denotation = (item: Item<C>): C => {
    if (Predicate.isTagged(item, "Class")) return item.terminalClass
    if (Predicate.isTagged(item, "Label")) return firstOf(item.node)
    return assert.fail(`${message} contains end of input`)
  }
  const seen: Array<Item<C>> = []
  let joined = algebra.empty
  let labels = 0
  for (const item of list) {
    countStep()
    const value = denotation(item)
    if (Predicate.isTagged(item, "Label")) labels += 1
    const equalTo = (earlier: Item<C>) => Match.valueTags(item, {
      EndOfInput: () => false,
      Class: ({ terminalClass }) => Predicate.isTagged(earlier, "Class") &&
        algebra.equivalence(terminalClass, earlier.terminalClass),
      Label: ({ node, label }) => Predicate.isTagged(earlier, "Label") &&
        label === earlier.label && nodeIdEquivalence(node, earlier.node),
    })
    assert(!algebra.equivalence(value, algebra.empty),
      `${message} has an item with empty denotation`)
    assert(!seen.some(equalTo), `${message} repeats an item`)
    seen.push(item)
    joined = algebra.union(joined, value)
  }
  assert(algebra.equivalence(joined, firstOf(node)),
    `${message} item denotations do not equal FIRST`)
  return labels
}
