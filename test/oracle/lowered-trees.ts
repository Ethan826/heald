import { Match, Predicate } from "effect"
import { assert } from "vitest"
import type { Lowered, NodeId, Shape } from "../../src/domain/Lowered.ts"
import { enumerate, succ, zero } from "../../src/domain/Natural.ts"
import { tok, unit } from "../../src/domain/Tree.ts"
import type { SpanExpansion, SpanQuery, SpanTable } from "./derive.ts"
import { nodeIndex } from "./node-key.ts"
import type { TreeEnumeration } from "./source.ts"
import {
  choiceTree, repeatTree, sequenceTree, stopTree, unaryTree,
} from "./tree-building.ts"
import {
  enumerateGraph, finiteTrees, type TreeApplication, type TreeFact,
} from "./tree-graph.ts"

/**
 * Enumerate the whole-input derivations at a lowered node with distinct
 * ids (Lean Valid, C9). Every dependency comes from a successful
 * production expansion, using its child witness's query. A cycle gives
 * Infinite, and a large finite DAG gives its exact count. A missing
 * node or failed membership gives the complete empty tree set.
 */
export const loweredTrees = <T, C>(
  lowered: Lowered<C>, table: SpanTable<T, C>, input: ReadonlyArray<T>,
  node: NodeId,
): TreeEnumeration<T> => {
  let end = zero
  while (end < input.length) end = succ(end)
  const query = { node, start: zero, end }
  if (!table.has(query)) return finiteTrees([])
  const index = nodeIndex()
  const rows = enumerate(lowered.nodes)
  for (const [row] of rows) index.add(row.id)
  assert(index.size() === rows.length)
  const fact = ({ node, start, end }: SpanQuery): TreeFact => {
    const number = index.get(node)
    const row = number === undefined ? undefined : rows[number]
    assert(row !== undefined)
    return { node: row[1], start, end }
  }
  const applications = ({ node, start, end }: TreeFact) => {
    const row = rows[node]
    assert(row !== undefined)
    const [{ id, shape }] = row
    return table.expansions({ node: id, start, end }).map(expansion =>
      application(shape, expansion, fact))
  }
  return enumerateGraph(fact(query), applications)
}

const application = <T, C>(
  shape: Shape<C>, expansion: SpanExpansion<T, C>,
  fact: (query: SpanQuery) => TreeFact,
): TreeApplication<T> => {
  const dependencies = expansion.children.flatMap(child =>
    Predicate.isTagged("Node")(child) ? [fact(child.witness.query)] : [])
  const build = Match.valueTags(shape, {
    Term: () => {
      const child = expansion.children[0]
      assert(child !== undefined && Predicate.isTagged("Token")(child))
      return () => tok(child.token)
    },
    Pure: () => unit,
    Map: () => unaryTree<T>,
    Label: () => unaryTree<T>,
    Ref: () => unaryTree<T>,
    Seq: () => sequenceTree<T>,
    Alt: () => choiceTree<T>(expansion.production.index),
    Star: () => expansion.production.index === zero ? stopTree : repeatTree<T>,
  })
  return { dependencies, build }
}
