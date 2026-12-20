import { Match, Predicate } from "effect"
import { assert } from "vitest"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import type { Tree } from "../../src/domain/Tree.ts"

interface Summary<T> {
  readonly key: Natural
  readonly tokens: ReadonlyArray<T>
}

/** Canonical structural identities and actual-token checks for K10. */
export interface TreeKeys<T> {
  readonly key: (tree: Tree<T>) => Natural
}

/**
 * Intern exact structural tuples across both interpretations. Token
 * leaves identify a tree constructor; their actual tokens are checked
 * separately, position by position with Object.is. Hence equal keys
 * imply equal structure and equal actual tokens for the supplied input.
 * Memoize shared subtree objects without omitting repeated occurrences
 * from the token order. The traversal is iterative.
 */
export const treeKeys = <T>(input: ReadonlyArray<T>): TreeKeys<T> => {
  const intern = tupleKeys()
  const summaries = new Map<Tree<T>, Summary<T>>()
  const key = (root: Tree<T>): Natural => {
    summarize(root, summaries, intern)
    const result = summary(summaries, root)
    assert(result.tokens.length === input.length, "Tree token count")
    const matches = result.tokens.every((token, index) =>
      Object.is(token, input[index]))
    assert(matches, "Tree token identity and order")
    return result.key
  }
  return { key }
}

/** Assign one exact natural index to each distinct structural tuple. */
const tupleKeys = (): ((signature: string) => Natural) => {
  const interned = new Map<string, Natural>()
  let next = zero
  return signature => {
    const existing = interned.get(signature)
    if (existing !== undefined) return existing
    const key = next
    next = succ(next)
    interned.set(signature, key)
    return key
  }
}

const summary = <T>(
  summaries: ReadonlyMap<Tree<T>, Summary<T>>, tree: Tree<T>,
): Summary<T> => {
  const result = summaries.get(tree)
  assert(result !== undefined)
  return result
}

/** Visit each distinct object once, finishing only after all children. */
const summarize = <T>(
  root: Tree<T>, summaries: Map<Tree<T>, Summary<T>>,
  intern: (signature: string) => Natural,
): void => {
  const pending: Array<readonly [Tree<T>, boolean]> = [[root, false]]
  let job = pending.pop()
  while (job !== undefined) {
    const [tree, finish] = job
    if (!summaries.has(tree)) {
      if (finish) summaries.set(tree, combine(tree, summaries, intern))
      else {
        pending.push([tree, true])
        for (const child of childrenOf(tree)) pending.push([child, false])
      }
    }
    job = pending.pop()
  }
}

/** Combine the summaries in structural child order. */
const combine = <T>(
  tree: Tree<T>, summaries: ReadonlyMap<Tree<T>, Summary<T>>,
  intern: (signature: string) => Natural,
): Summary<T> => {
  const parts = childrenOf(tree).map(child => summary(summaries, child))
  const chosen = Match.valueTags(tree, {
    Pick: ({ index }) => ["Pick", index], Tok: () => ["Tok"],
    Unit: () => ["Unit"], One: () => ["One"], Two: () => ["Two"],
    Many: () => ["Many"],
  })
  const signature = JSON.stringify([...chosen, ...parts.map(part => part.key)])
  const tokens = Predicate.isTagged("Tok")(tree) ? [tree.token]
    : parts.flatMap(part => part.tokens)
  return { key: intern(signature), tokens }
}

const childrenOf = <T>(tree: Tree<T>): ReadonlyArray<Tree<T>> =>
  Match.valueTags(tree, {
    Tok: () => [], Unit: () => [],
    One: ({ child }) => [child],
    Two: ({ left, right }) => [left, right],
    Pick: ({ child }) => [child],
    Many: ({ children }) => children,
  })
