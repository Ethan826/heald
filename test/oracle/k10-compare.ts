import { Match, Option, Predicate } from "effect"
import { assert } from "vitest"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import type { SpanTable } from "./derive.ts"
import { loweredTrees } from "./lowered-trees.ts"
import { nodeIndex } from "./node-key.ts"
import type {
  SourceAddress, SourceOracle, TreeEnumeration,
} from "./source.ts"
import { treeKeys } from "./tree-keys.ts"

/** What one K10 query established, including nonmembers and large sets. */
export interface Comparison {
  readonly member: boolean
  readonly outcome: "Finite" | "Infinite" | "TooMany" | "DuplicateIds"
}

interface Eligibility {
  readonly idsDistinct: boolean
  readonly duplicateNames: boolean
}

/** The distinct-id hypothesis of G2, computed from the lowered rows. */
export const distinctIds = <C>(lowered: Lowered<C>): boolean => {
  const index = nodeIndex()
  for (const row of lowered.nodes) index.add(row.id)
  return index.size() === lowered.nodes.length
}

/**
 * Compare membership and the entire tree set for one query (K10).
 * An explicitly identified duplicate source name permits membership-only
 * comparison. Otherwise repeated lowered ids fail the G2 hypothesis.
 * Generated callers may reuse their independently checked id census.
 * Every finite tree must evaluate, and every leaf must be the actual
 * token at its input position. Enumeration order has no significance.
 */
export const compareQuery = <T, C>(
  source: SourceOracle<T>, lowered: Lowered<C>, table: SpanTable<T, C>,
  input: ReadonlyArray<T>, address: SourceAddress, node: NodeId,
  eligibility: Eligibility = {
    idsDistinct: distinctIds(lowered), duplicateNames: false,
  },
): Comparison => {
  let end = zero
  while (end < input.length) end = succ(end)
  const member = source.member(address)
  assert(member === table.has({ node, start: zero, end }), "K10 membership")
  if (eligibility.duplicateNames) {
    assert(!eligibility.idsDistinct, "K10 duplicate source names")
    return { member, outcome: "DuplicateIds" }
  }
  assert(eligibility.idsDistinct, "K10 distinct lowered ids")
  const left = source.trees(address)
  const right = loweredTrees(lowered, table, input, node)
  return compareResults(left, right, member, (trees, others) => {
    compareSet(source, address, input, trees, others)
  })
}

/** Compare all three outcomes, with set comparison only for finite members. */
const compareResults = <T>(
  left: TreeEnumeration<T>, right: TreeEnumeration<T>, member: boolean,
  compare: (
    trees: ReadonlyArray<Tree<T>>, others: ReadonlyArray<Tree<T>>,
  ) => void,
): Comparison =>
  Match.valueTags(left, {
    Infinite: (): Comparison => {
      assert(Predicate.isTagged("Infinite")(right), "K10 tree outcome")
      assert(member, "Infinite derivations imply membership")
      return { member, outcome: "Infinite" }
    },
    TooMany: ({ count }): Comparison => {
      assert(member, "Large finite derivations imply membership")
      assert(Predicate.isTagged("TooMany")(right) && count === right.count,
        "K10 exact large finite count and outcome")
      return { member, outcome: "TooMany" }
    },
    Finite: ({ trees }): Comparison => {
      assert(Predicate.isTagged("Finite")(right), "K10 tree outcome")
      assert(member === (trees.length > 0), "K10 finite membership")
      assert(trees.length === right.trees.length, "K10 tree cardinality")
      if (member) compare(trees, right.trees)
      return { member, outcome: "Finite" }
    },
  })

/** Compare structural identities, token identities and source value fit. */
const compareSet = <T>(
  source: SourceOracle<T>, address: SourceAddress, input: ReadonlyArray<T>,
  trees: ReadonlyArray<Tree<T>>, others: ReadonlyArray<Tree<T>>,
): void => {
  const keys = treeKeys(input)
  const sourceKeys = new Set(trees.map(keys.key))
  const loweredKeys = new Set(others.map(keys.key))
  assert(sourceKeys.size === trees.length, "Duplicate source tree")
  assert(loweredKeys.size === others.length, "Duplicate lowered tree")
  assert([...sourceKeys].every(key => loweredKeys.has(key)), "K10 tree set")
  for (const tree of trees) {
    assert(Option.isSome(source.value({ node: address, tree })),
      "K10 source value")
  }
}
