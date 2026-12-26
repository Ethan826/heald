import { Predicate } from "effect"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { SpanQuery, SpanTable } from "./derive.ts"
import { wordsThrough } from "./inputs.ts"
import { nodeIndex } from "./node-key.ts"
import { spanStore } from "./span-store.ts"

/** An occurrence in a complete derivation and the lookahead it witnesses. */
export interface Occurrence<T> {
  readonly query: SpanQuery
  readonly follower: Lookahead<T>
}

/**
 * Visit every node span in some complete derivation of the given word.
 * Queue each triple once, even when an expansion leads back to itself.
 */
export const occurrences = <T, C>(
  table: SpanTable<T, C>, root: SpanQuery, word: ReadonlyArray<T>,
): ReadonlyArray<Occurrence<T>> => {
  if (!table.has(root)) return []
  const positions = word.map((token): Lookahead<T> =>
    ({ _tag: "Token", token }))
  const end: Lookahead<T> = { _tag: "EndOfInput" }
  const index = nodeIndex()
  const visited = spanStore<true>()
  const pending: Array<SpanQuery> = []
  const visit = (query: SpanQuery) => {
    const at = index.add(query.node)
    if (visited.get(at, query.start, query.end)) return
    visited.set(at, query.start, query.end, true)
    pending.push(query)
  }
  visit(root)
  const found: Array<Occurrence<T>> = []
  const isNode = Predicate.isTagged("Node")
  for (const query of pending) {
    found.push({ query, follower: positions[query.end] ?? end })
    for (const { children } of table.expansions(query)) {
      for (const child of children) {
        if (isNode(child)) visit(child.witness.query)
      }
    }
  }
  return found
}

/** A maximum-length input and the prefixes assigned to it. */
export interface PrefixGroup<T> {
  readonly input: ReadonlyArray<T>
  readonly prefixes: ReadonlyArray<ReadonlyArray<T>>
}

/**
 * Assign a shorter word to its first maximum-length extension. That
 * extension is the prefix padded with the first symbol of the alphabet.
 */
export const prefixGroups = <T>(
  alphabet: ReadonlyArray<T>, length: Natural,
): ReadonlyArray<PrefixGroup<T>> => {
  const words = wordsThrough(alphabet, length)
  const longest = words.at(-1)?.length ?? 0
  const [first] = alphabet
  return words.filter(input => input.length === longest).map(input => {
    const prefixes = [input]
    for (let end = input.length - 1; end >= 0; end -= 1) {
      if (!Object.is(input[end], first)) break
      prefixes.push(input.slice(0, end))
    }
    return { input, prefixes }
  })
}
