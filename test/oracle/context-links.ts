import { Option } from "effect"
import type { Natural } from "../../src/domain/Natural.ts"
import { countStep } from "./work.ts"

/** A context entry, with the hole disjoint from every possible token. */
export type Marked<T> =
  | { readonly _tag: "Hole" }
  | { readonly _tag: "Token"; readonly token: T }

/** A nonempty word as a leaf or two nonempty words, with saturated length. */
export type Link<T> =
  | { readonly length: 1; readonly entry: Marked<T> }
  | { readonly length: number; readonly left: Link<T>; readonly right: Link<T> }

// The largest permitted word budget plus one.
const saturatedLength = 1_000_001

/** Join words, reusing either one alone when the other is empty. */
export const join = <T>(left: Link<T> | undefined, right: Link<T> | undefined):
  Link<T> | undefined => {
  if (left === undefined) return right
  if (right === undefined) return left
  const length = Math.min(saturatedLength, left.length + right.length)
  return { left, right, length }
}

/** Reject oversized words before walking, then visit each link iteratively. */
export const expand = <T>(root: Link<T> | undefined, most: Natural):
  Option.Option<ReadonlyArray<Marked<T>>> => {
  if (root === undefined) return Option.some([])
  if (root.length > most) return Option.none()
  const stack = [root]
  const word: Array<Marked<T>> = []
  for (let link = stack.pop(); link !== undefined; link = stack.pop()) {
    countStep()
    if ("entry" in link) word.push(link.entry)
    else stack.push(link.right, link.left)
  }
  return Option.some(word)
}
