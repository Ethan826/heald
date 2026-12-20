import { Match, Option, Predicate } from "effect"
import type { Natural } from "../../src/domain/Natural.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import { invoke } from "../support/source.ts"
import type { Occurrence, SourceIndex } from "./source-index.ts"

interface Goal<T> {
  readonly node: Natural | undefined
  readonly tree: Tree<T>
}

interface Plan<T> {
  readonly children: ReadonlyArray<Goal<T>>
  readonly apply: (values: ReadonlyArray<unknown>) => unknown
}

type Job = () => boolean

/**
 * Fold a source derivation as Lean seval. Shape mismatches, absent names
 * and choices give none; undefined is a legitimate value. Children are
 * scheduled in tree order and each occurrence enters and finishes once.
 * The work list is bounded by the number of nodes in the supplied tree.
 */
export const sourceValue = <T, C>(
  index: SourceIndex<T, C>, node: Natural | undefined, tree: Tree<T>,
): Option.Option<unknown> => {
  const jobs: Array<Job> = []
  const values: Array<unknown> = []
  const schedule = (goal: Goal<T>): void => {
    jobs.push(() => {
      const occurrence = goal.node === undefined ? undefined
        : index.occurrences[goal.node]
      if (occurrence === undefined) return false
      const plan = planFor(index, occurrence, goal.tree)
      if (plan === undefined) return false
      jobs.push(() => {
        const args = values.splice(values.length - plan.children.length)
        values.push(plan.apply(args))
        return true
      })
      for (const child of plan.children.slice().reverse()) schedule(child)
      return true
    })
  }
  schedule({ node, tree })
  let job = jobs.pop()
  while (job !== undefined) {
    if (!job()) return Option.none()
    job = jobs.pop()
  }
  return Option.some(values[0])
}

const identityValue = (values: ReadonlyArray<unknown>): unknown => values[0]

const planFor = <T, C>(
  index: SourceIndex<T, C>, { expression, children }: Occurrence<T, C>,
  tree: Tree<T>,
): Plan<T> | undefined => {
  const [first, second] = children
  return Match.valueTags(tree, {
    Tok: ({ token }) => Predicate.isTagged("Term")(expression)
      ? { children: [], apply: () => expression.value(token) } : undefined,
    Unit: () => Predicate.isTagged("Pure")(expression)
      ? { children: [], apply: () => expression.value } : undefined,
    One: ({ child }) => unaryPlan(index, expression, first, child),
    Two: ({ left, right }) => Predicate.isTagged("Zip")(expression)
      ? expression.open((_, __, action): Plan<T> => ({
        children: [{ node: first, tree: left }, { node: second, tree: right }],
        apply: args => invoke(action, args),
      })) : undefined,
    Pick: ({ index, child }) => Predicate.isTagged("OneOf")(expression)
      ? { children: [{ node: children[index], tree: child }],
        apply: identityValue } : undefined,
    Many: ({ children }) => Predicate.isTagged("Many")(expression)
      ? expression.open((_, action): Plan<T> => ({
        children: children.map(tree => ({ node: first, tree })),
        apply: args => invoke(action, [args]),
      })) : undefined,
  })
}

const unaryPlan = <T, C>(
  index: SourceIndex<T, C>, expression: Occurrence<T, C>["expression"],
  first: Natural | undefined, tree: Tree<T>,
): Plan<T> | undefined => {
  if (Predicate.isTagged("Map")(expression)) {
    return expression.open((_, action) => ({
      children: [{ node: first, tree }], apply: args => invoke(action, args),
    }))
  }
  if (Predicate.isTagged("Label")(expression)) {
    return { children: [{ node: first, tree }], apply: identityValue }
  }
  if (Predicate.isTagged("Ref")(expression)) {
    return { children: [{ node: index.root(expression.name), tree }],
      apply: identityValue }
  }
  return undefined
}
