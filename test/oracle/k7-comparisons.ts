import { Option, Predicate, Result } from "effect"
import { assert, expect } from "vitest"
import type { Checked, Table } from "../../src/domain/Checked.ts"
import {
  productions, type Lowered, type NodeId,
} from "../../src/domain/Lowered.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import { reachabilityKey } from "./reachability.ts"
import type { TreeEnumeration } from "./source.ts"
import { countStep } from "./work.ts"

/** Compare refusal lists by position, including their complete payloads. */
export const compareRefusals = <T, C>(
  label: string, expected: ReadonlyArray<Refusal<T, C>>,
  actual: ReadonlyArray<Refusal<T, C>>,
) => {
  const length = Math.max(expected.length, actual.length)
  for (let row = 0; row < length; row += 1) {
    countStep()
    const wanted = expected[row]
    const shown = wanted === undefined ? "no refusal" : JSON.stringify(wanted)
    expect(actual[row], `${label} refusal row ${String(row)} expected ${shown}`)
      .toEqual(wanted)
  }
}

/** Require the first refusing stage's list, or return the checked grammar. */
export const compareOutcome = <T, C, A>(
  label: string,
  expected: ReadonlyArray<Refusal<T, C>>,
  actual: Result.Result<Checked<T, C, A>, ReadonlyArray<Refusal<T, C>>>,
): Checked<T, C, A> | undefined => {
  if (expected.length === 0) {
    assert(Result.isSuccess(actual), `${label} expected success`)
    return actual.success
  }
  assert(Result.isFailure(actual), `${label} expected a refusal`)
  compareRefusals(label, expected, actual.failure)
  return undefined
}

/** Count membership and identify a word with more than one derivation. */
export const compareWord = <T>(
  label: string, accepted: boolean, answer: TreeEnumeration<T>,
) => {
  countStep()
  const member = !Predicate.isTagged(answer, "Finite") || answer.trees.length > 0
  const ambiguous = !Predicate.isTagged(answer, "Finite") || answer.trees.length > 1
  assert(!accepted || !ambiguous, `${label} expected at most one tree`)
  return { member, ambiguous }
}

/** Verify exact row order and a row for every referenced node and the start. */
export const compareRows = <C, A>(
  label: string, form: Lowered<C>, table: Table<A>,
) => {
  const length = Math.max(form.nodes.length, table.length)
  const keys = new Set<string>()
  for (let row = 0; row < length; row += 1) {
    countStep()
    const expected = form.nodes[row]?.id
    const actual = table[row]?.[0]
    expect(actual, `${label} row ${String(row)} expected ${JSON.stringify(expected)}`)
      .toEqual(expected)
    if (actual !== undefined) keys.add(reachabilityKey(actual))
  }
  const found = (node: NodeId) => {
    assert(keys.has(reachabilityKey(node)), `${label} expected a row for ${reachabilityKey(node)}`)
  }
  found(form.start)
  for (const { rhs } of productions(form)) {
    for (const symbol of rhs) if (Predicate.isTagged(symbol, "Node")) found(symbol.node)
  }
}

/** Compare an empty-tree option with the source enumeration at that row. */
export const compareEmpty = <T>(
  label: string, expected: TreeEnumeration<T>, actual: Option.Option<Tree<T>>,
) => {
  countStep()
  assert(Predicate.isTagged(expected, "Finite"), `${label} expected a finite enumeration`)
  const trees = Option.toArray(actual)
  expect(trees, `${label} expected the source empty trees`).toEqual(expected.trees)
  return trees.length
}
