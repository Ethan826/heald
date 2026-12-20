import { Predicate } from "effect"
import { assert } from "vitest"
import type { Natural } from "../../src/domain/Natural.ts"
import { many, one, pick, two, type Tree } from "../../src/domain/Tree.ts"

/** Build a unary derivation from a successful unary premise. */
export const unaryTree = <T>(children: ReadonlyArray<Tree<T>>): Tree<T> => {
  const child = children[0]
  assert(child !== undefined)
  return one(child)
}

/** Build a sequence derivation from its two ordered premises. */
export const sequenceTree = <T>(children: ReadonlyArray<Tree<T>>): Tree<T> => {
  const [left, right] = children
  assert(left !== undefined && right !== undefined)
  return two(left, right)
}

/** Build a choice derivation, retaining the original alternative index. */
export const choiceTree = <T>(index: Natural) =>
  (children: ReadonlyArray<Tree<T>>): Tree<T> => {
    const child = children[0]
    assert(child !== undefined)
    return pick(index, child)
  }

/** SValid.stop: one empty repetition tree. */
export const stopTree = (): Tree<never> => many([])

/** SValid.more: flatten the first element and the repetition suffix. */
export const repeatTree = <T>(children: ReadonlyArray<Tree<T>>): Tree<T> => {
  const [first, rest] = children
  assert(first !== undefined && rest !== undefined)
  assert(Predicate.isTagged("Many")(rest))
  return many([first, ...rest.children])
}
