import type { NodeId } from "../../src/domain/Lowered.ts"

interface Branch {
  index: number
  readonly steps: Map<number, Branch>
}

/**
 * Dense indices for node ids under `nodeIdEquivalence` (design 5.5):
 * two ids get the same index exactly when their rules and paths are
 * equal. A trie on the rule, then each path step, so a lookup allocates
 * nothing and costs one map read per path step.
 */
export interface NodeIndex {
  /** The id's index, adding it with the next index when new. */
  readonly add: (node: NodeId) => number
  /** The id's index, or undefined when no equal id was added. */
  readonly get: (node: NodeId) => number | undefined
  /** How many distinct ids were added. */
  readonly size: () => number
}

/** A fresh, empty index, private to one oracle invocation. */
export const nodeIndex = (): NodeIndex => {
  const rules = new Map<string, Branch>()
  let count = 0
  const branch = (): Branch => ({ index: -1, steps: new Map() })
  const add = (node: NodeId) => {
    let at = rules.get(node.rule)
    if (at === undefined) {
      at = branch()
      rules.set(node.rule, at)
    }
    for (const step of node.path) {
      let next: Branch | undefined = at.steps.get(step)
      if (next === undefined) {
        next = branch()
        at.steps.set(step, next)
      }
      at = next
    }
    if (at.index < 0) {
      at.index = count
      count += 1
    }
    return at.index
  }
  const get = (node: NodeId) => {
    let at = rules.get(node.rule)
    for (const step of node.path) at = at?.steps.get(step)
    return at === undefined || at.index < 0 ? undefined : at.index
  }
  return { add, get, size: () => count }
}

/** A token kept in a cell, so an `undefined` token is still present. */
export interface Cell<T> {
  readonly token: T
}

/** Copy the input into cells, so later queries read only the copy (F3). */
export const cellsOf = <T>(input: ReadonlyArray<T>): ReadonlyArray<Cell<T>> =>
  Array.from(input, (token) => ({ token }))
