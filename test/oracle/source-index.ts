import { Match } from "effect"
import type { Grammar } from "../../src/domain/Grammar.ts"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import type { RuleSet } from "../../src/domain/Rules.ts"
import type { SourceAddress } from "./source.ts"

/** One structural occurrence, even when the expression object is shared. */
export interface Occurrence<T, C> {
  readonly index: Natural
  readonly expression: Grammar<T, C, unknown>
  readonly children: ReadonlyArray<Natural>
}

/** An independent index of each first-named rule and its descendants. */
export interface SourceIndex<T, C> {
  readonly occurrences: ReadonlyArray<Occurrence<T, C>>
  readonly root: (name: string) => Natural | undefined
  readonly at: (address: SourceAddress) => Natural | undefined
}

/** Read the child order directly through the source existential visitors. */
const childrenOf = <T, C>(expression: Grammar<T, C, unknown>):
  ReadonlyArray<Grammar<T, C, unknown>> => Match.valueTags(expression, {
    Term: () => [],
    Pure: () => [],
    Ref: () => [],
    Map: node => node.open(child => [child]),
    Zip: node => node.open((left, right) => [left, right]),
    OneOf: node => node.alternatives,
    Many: node => node.open(child => [child]),
    Label: node => [node.source],
  })

/**
 * Index all first-named rules, including unreachable ones, following SValid.
 * References are leaves. Each structural occurrence is scheduled once.
 * Resolve a path by following its child indices, avoiding path copies for
 * deep grammars. Lookup is linear in the length of the supplied path.
 */
export const sourceIndex = <T, C>(
  source: RuleSet<T, C, unknown, unknown>,
): SourceIndex<T, C> => {
  const roots = new Map<string, Natural>()
  const pending: Array<Grammar<T, C, unknown>> = []
  const occurrences: Array<Occurrence<T, C>> = []
  let next = zero
  const schedule = (expression: Grammar<T, C, unknown>): Natural => {
    const index = next
    next = succ(next)
    pending.push(expression)
    return index
  }
  for (const [name, expression] of source.rules) {
    if (!roots.has(name)) roots.set(name, schedule(expression))
  }
  let index = zero
  for (const expression of pending) {
    const children = childrenOf(expression).map(schedule)
    occurrences.push({ index, expression, children })
    index = succ(index)
  }
  return {
    occurrences, root: name => roots.get(name),
    at: ({ rule, path }) => followPath(occurrences, roots.get(rule), path),
  }
}

/** Follow only structural children; missing roots or indices give absence. */
const followPath = <T, C>(
  occurrences: ReadonlyArray<Occurrence<T, C>>, root: Natural | undefined,
  path: ReadonlyArray<Natural>,
): Natural | undefined => {
  let current = root
  for (const step of path) {
    if (current === undefined) return undefined
    current = occurrences[current]?.children[step]
  }
  return current
}
