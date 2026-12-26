import { Match } from "effect"
import type { Lowered, NodeId, Shape } from "../../src/domain/Lowered.ts"

/** A structural key independent of the analysis index and equality. */
export const reachabilityKey = ({ rule, path }: NodeId): string =>
  JSON.stringify([rule, path.map((step) => step)])

/** Child occurrences read directly from the shape, including star's loop. */
const targets = <C>(id: NodeId, shape: Shape<C>): ReadonlyArray<NodeId> =>
  Match.valueTags(shape, {
    Term: () => [],
    Pure: () => [],
    Seq: ({ left, right }) => [left, right],
    Alt: ({ children }) => children,
    Map: ({ child }) => [child],
    Label: ({ child }) => [child],
    Star: ({ child }) => [child, id],
    Ref: ({ target }) => [target],
  })

/** Traverse the shape graph and establish distinctness and closedness. */
export const shapeGraph = <C>(lowered: Lowered<C>) => {
  const edges = new Map(lowered.nodes.map(({ id, shape }) =>
    [reachabilityKey(id), targets(id, shape).map(reachabilityKey)]))
  const start = reachabilityKey(lowered.start)
  const closed = edges.has(start) && [...edges.values()].every((children) =>
    children.every((child) => edges.has(child)))
  const reached = new Set<string>()
  const pending = [start]
  // Expanding a defined id decreases the number still unexpanded.
  // Every other visit decreases the number of pending visits.
  let visit = pending.pop()
  while (visit !== undefined) {
    if (!reached.has(visit)) {
      reached.add(visit)
      for (const child of edges.get(visit) ?? []) pending.push(child)
    }
    visit = pending.pop()
  }
  return {
    distinct: edges.size === lowered.nodes.length, closed,
    reaches: (id: NodeId) => reached.has(reachabilityKey(id)),
  }
}
