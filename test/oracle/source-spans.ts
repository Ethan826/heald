import { Match } from "effect"
import {
  enumerate, succ, zero, type Natural,
} from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { tok, unit } from "../../src/domain/Tree.ts"
import type { Occurrence, SourceIndex } from "./source-index.ts"
import { spanStore, type SpanStore } from "./span-store.ts"
import {
  choiceTree, repeatTree, sequenceTree, stopTree, unaryTree,
} from "./tree-building.ts"
import type { Applications, TreeApplication, TreeFact } from "./tree-graph.ts"
import { countStep } from "./work.ts"

type Emit<T> = (application: TreeApplication<T>) => boolean
type Offer<T> = (start: Natural, end: Natural, emit: Emit<T>) => boolean
type Holds = (node: Natural | undefined, start: Natural, end: Natural) =>
  boolean

/** Successful SValid facts and applications for one finite input. */
export interface SourceSpans<T> {
  readonly end: Natural
  readonly has: (fact: TreeFact) => boolean
  readonly applications: Applications<T>
}

/**
 * Saturate source occurrence-span facts from false (C3, Lean SValid).
 * Every addition uses established premises. By induction on a finite
 * derivation, every derivable fact is eventually added. Even an in-place
 * scan adds only such sound facts; the final scan has no new additions.
 * Reverse occurrence order propagates deep structural children first.
 * A smallest witness cannot repeat an occurrence and span on a path.
 * Nested spans change strictly at most input.length times, so its
 * SValid derivation height is at most L * (input.length + 1).
 *
 * At most F + 1 scans for F possible facts; each scan visits all F
 * facts, checking at most input.length + 1 splits per binary rule.
 * Each key is exact (node, start, end), with constant indexed lookup.
 */
export const sourceSpans = <T, C>(
  algebra: TerminalAlgebra<T, C>, index: SourceIndex<T, C>,
  input: ReadonlyArray<T>,
): SourceSpans<T> => {
  const cells = input.map(token => ({ token }))
  const { positions, end } = positionsOf(cells.length)
  const facts = spanStore<true>()
  const holds: Holds = (node, start, finish) =>
    node !== undefined && facts.get(node, start, finish) === true
  const offers = index.occurrences.map(occurrence =>
    compile(algebra, index, occurrence, cells, holds))
  saturate(offers, positions, facts)
  return { end, has: fact => holds(fact.node, fact.start, fact.end),
    applications: collectApplications(offers) }
}

const positionsOf = (length: number) => {
  const positions: Array<Natural> = [zero]
  let end = zero
  while (end < length) {
    end = succ(end)
    positions.push(end)
  }
  return { positions, end }
}

/** Collect each successful application exactly once at saturation. */
const collectApplications = <T>(
  offers: ReadonlyArray<Offer<T>>,
): Applications<T> => ({ node, start, end }) => {
  const result: Array<TreeApplication<T>> = []
  offers[node]?.(start, end, application => {
    result.push(application)
    return false
  })
  return result
}

const saturate = <T>(
  offers: ReadonlyArray<Offer<T>>, positions: ReadonlyArray<Natural>,
  facts: SpanStore<true>,
): void => {
  const reversed = enumerate(offers).slice().reverse()
  let changed = true
  while (changed) {
    countStep()
    changed = false
    for (const [offer, node] of reversed) {
      if (scanNode(offer, node, positions, facts)) changed = true
    }
  }
}

/** Add every newly derivable span of one occurrence during a round. */
const scanNode = <T>(
  offer: Offer<T>, node: Natural, positions: ReadonlyArray<Natural>,
  facts: SpanStore<true>,
): boolean => {
  let changed = false
  for (const start of positions) {
    for (let end = start; end < positions.length; end = succ(end)) {
      countStep()
      if (facts.get(node, start, end) === true) continue
      if (offer(start, end, () => true)) {
        facts.set(node, start, end, true)
        changed = true
      }
    }
  }
  return changed
}

const compile = <T, C>(
  algebra: TerminalAlgebra<T, C>, index: SourceIndex<T, C>,
  { index: self, expression, children }: Occurrence<T, C>,
  cells: ReadonlyArray<{ readonly token: T }>, holds: Holds,
): Offer<T> => {
  const [first, second] = children
  return Match.valueTags(expression, {
    Term: ({ terminalClass }): Offer<T> => (start, end, emit) => {
      const cell = cells[start]
      return end === succ(start) && cell !== undefined
        && algebra.member(terminalClass, cell.token)
        && emit({ dependencies: [], build: () => tok(cell.token) })
    },
    Pure: (): Offer<T> => (start, end, emit) => start === end
      && emit({ dependencies: [], build: unit }),
    Map: () => unary<T>(first, holds),
    Label: () => unary<T>(first, holds),
    Ref: ({ name }) => unary<T>(index.root(name), holds),
    Zip: () => binary<T>(first, second, holds, sequenceTree),
    OneOf: () => alternatives<T>(children, holds),
    Many: () => repetition<T>(self, first, holds),
  })
}

const unary = <T>(child: Natural | undefined, holds: Holds): Offer<T> =>
  (start, end, emit) => child !== undefined && holds(child, start, end)
    && emit({ dependencies: [{ node: child, start, end }], build: unaryTree })

const alternatives = <T>(
  children: ReadonlyArray<Natural>, holds: Holds,
): Offer<T> => {
  const indexed = enumerate(children)
  return (start, end, emit) => {
    for (const [child, index] of indexed) {
      countStep()
      if (holds(child, start, end) && emit({
        dependencies: [{ node: child, start, end }], build: choiceTree(index),
      })) return true
    }
    return false
  }
}

const binary = <T>(
  left: Natural | undefined, right: Natural | undefined, holds: Holds,
  build: TreeApplication<T>["build"],
): Offer<T> => (start, end, emit) => {
  if (left === undefined || right === undefined) return false
  for (let split = start; split <= end; split = succ(split)) {
    countStep()
    if (holds(left, start, split) && holds(right, split, end) && emit({
      dependencies: [
        { node: left, start, end: split }, { node: right, start: split, end },
      ], build,
    })) return true
  }
  return false
}

const repetition = <T>(
  self: Natural, child: Natural | undefined, holds: Holds,
): Offer<T> => {
  const more = binary<T>(child, self, holds, repeatTree)
  return (start, end, emit) => (start === end
    && emit({ dependencies: [], build: stopTree })) || more(start, end, emit)
}
