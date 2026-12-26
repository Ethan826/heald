import { Match, Option } from "effect"
import {
  nodeId, productions, type Lowered, type NodeId, type Production,
  type ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { divide } from "./divide.ts"
import { cellsOf, nodeIndex } from "./node-key.ts"
import { spanStore } from "./span-store.ts"
import { countStep } from "./work.ts"

/** Input positions `[start, end)` (design 11.6, item 1). */
export interface Span {
  readonly start: Natural
  readonly end: Natural
}

/** Whether a node derives a span of the input (design 11.6, item 1). */
export interface SpanQuery extends Span {
  readonly node: NodeId
}

/** One child of an expansion: an input token or a node's witness (C4). */
export type SpanChild<T, C> =
  | { readonly _tag: "Token"; readonly span: Span; readonly token: T }
  | { readonly _tag: "Node"; readonly witness: SpanWitness<T, C> }

/** One production and one division of a fact's span (C4). */
export interface SpanExpansion<T, C> {
  readonly query: SpanQuery
  readonly production: Production<C>
  readonly children: ReadonlyArray<SpanChild<T, C>>
}

/**
 * The expansion that first established a fact, and its round, counted
 * from one. Every node child comes from a strictly earlier round (C4).
 */
export interface SpanWitness<T, C> extends SpanExpansion<T, C> {
  readonly round: Natural
}

/** The completed span table of one grammar and input (C1). */
export interface SpanTable<T, C> {
  /** Whether the node derives the span; false for an absent node or span. */
  readonly has: (query: SpanQuery) => boolean
  /** One finite derivation of the fact, when it holds. */
  readonly witness: (query: SpanQuery) => Option.Option<SpanWitness<T, C>>
  /**
   * Every successful immediate expansion of the fact, in production order
   * then ascending division, each child a retained witness (C4).
   */
  readonly expansions: (
    query: SpanQuery,
  ) => ReadonlyArray<SpanExpansion<T, C>>
}

interface Fact<T, C> {
  readonly witness: SpanWitness<T, C>
  readonly child: SpanChild<T, C>
}

// The child a symbol gives over `[a, b)` from facts of rounds before
// `before`, or undefined when it gives none.
type ChildAt<T, C> = (a: number, b: number, before: number) =>
  SpanChild<T, C> | undefined

interface Compiled<T, C> {
  readonly head: number
  readonly record: Production<C>
  readonly steps: ReadonlyArray<ChildAt<T, C>>
}

/**
 * Decide, for every defined node and every span of the input, empty spans
 * included, whether the node derives that span in the translated grammar
 * (design 11.6, item 1; Lean `DerivesK` over the input's tokens). Rows
 * that share an id contribute the union of their productions (C2).
 *
 * The facts are the least fixpoint of the productions, computed in rounds
 * from none. Round `r` reads only the facts of rounds before `r` and adds
 * each newly derived fact once, with the first production and the first
 * division in ascending order that derives it (C3, C4). A round that adds
 * nothing ends the loop. With `L` distinct defined ids and `m` tokens
 * there are `B = L(m + 1)(m + 2)/2` facts, and each round but the last
 * adds one, so the measure `B - facts` bounds the loop by `B + 1` rounds.
 * No derivation height is cut off. The input is copied and the grammar
 * indexed once, here (F3).
 *
 * Cost, for `R` rows (empty choices included), `P` productions and
 * `S` spans:
 * - Setup copies the input and builds `m + 1` positions, indexes the `R`
 *   ids, and compiles the `P` productions of at most two symbols each:
 *   `O(m + R + P)` steps plus one map read per path element of each id.
 * - Each round does constant bookkeeping and makes at most
 *   `P · S · (m + 1)` division checks, so at most `B + 1` rounds cost
 *   `O((B + 1) · (1 + P · S · (m + 1)))`; with `P = 0` there is one round.
 * - The table holds at most `B` facts, each with its witness record, kept
 *   by node, then start, then end, so no key is computed by arithmetic.
 * - `has` and `witness` cost one lookup; `expansions` scans the `P`
 *   productions and makes at most `P · (m + 1)` division checks.
 */
export const derive = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  input: ReadonlyArray<T>,
): SpanTable<T, C> => {
  const cells = cellsOf(input)
  const width = cells.length + 1
  const positions: Array<Natural> = []
  for (let at = 0, value = zero; at < width; at += 1, value = succ(value)) {
    positions.push(value)
  }
  const indexOf = nodeIndex()
  const own: Array<NodeId> = []
  for (const { id } of lowered.nodes) {
    if (indexOf.add(id) === own.length) own.push(nodeId(id.rule, id.path))
  }
  const ownId = (node: NodeId): NodeId =>
    own[indexOf.get(node) ?? -1] ?? nodeId(node.rule, node.path)
  // Facts by node, then start, then end: each key is exact (C6).
  const facts = spanStore<Fact<T, C>>()
  const span = (start: number, end: number): Span =>
    Object.freeze({ start: positions[start] ?? zero,
      end: positions[end] ?? zero })
  const leaves = cells.map(({ token }, at): SpanChild<T, C> =>
    Object.freeze({ _tag: "Token", token, span: span(at, at + 1) }))
  const step = (symbol: ProductionSymbol<C>): ChildAt<T, C> =>
    Match.valueTags(symbol, {
      Class: ({ terminalClass }): ChildAt<T, C> => (a, b) => {
        const token = cells[a]
        return b === a + 1 && token !== undefined
          && algebra.member(terminalClass, token.token) ? leaves[a] : undefined
      },
      Node: ({ node }): ChildAt<T, C> => {
        const target = indexOf.get(node)
        if (target === undefined) return () => undefined
        return (a, b, before) => {
          const fact = facts.get(target, a, b)
          return fact !== undefined && fact.witness.round < before
            ? fact.child : undefined
        }
      },
    })
  const compile = (production: Production<C>): Compiled<T, C> => ({
    head: indexOf.get(production.node) ?? -1,
    steps: production.rhs.map(step),
    record: Object.freeze({
      node: ownId(production.node), index: production.index,
      rhs: Object.freeze(production.rhs.map((symbol) => Object.freeze(
        Match.valueTags(symbol, {
          Class: ({ terminalClass }): ProductionSymbol<C> =>
            ({ _tag: "Class", terminalClass }),
          Node: ({ node }): ProductionSymbol<C> =>
            ({ _tag: "Node", node: ownId(node) }),
        })))),
    }),
  })
  const compiled = productions(lowered).map(compile)
  const establish = (
    record: Production<C>, start: number, end: number,
    children: ReadonlyArray<SpanChild<T, C>>, round: Natural,
  ): Fact<T, C> => {
    const query = Object.freeze({ node: record.node, ...span(start, end) })
    const witness: SpanWitness<T, C> = Object.freeze({ query,
      production: record, children: Object.freeze([...children]), round })
    return Object.freeze({ witness,
      child: Object.freeze({ _tag: "Node", witness }) })
  }
  let round = zero
  let changed = true
  while (changed) {
    countStep()
    changed = false
    round = succ(round)
    const now = round
    for (const { head, record, steps } of compiled) {
      countStep()
      for (let start = 0; start < width; start += 1) {
        for (let end = start; end < width; end += 1) {
          countStep()
          if (facts.get(head, start, end) !== undefined) continue
          divide(steps.length, start, end,
            (place, a, b) => steps[place]?.(a, b, now),
            (children) => {
              facts.set(head, start, end,
                establish(record, start, end, children, now))
              changed = true
              return false
            })
        }
      }
    }
  }
  const factOf = ({ node, start, end }: SpanQuery) => {
    const index = indexOf.get(node)
    const valid = Number.isSafeInteger(start) && Number.isSafeInteger(end)
      && start >= 0 && start <= end && end < width
    return index === undefined || !valid ? undefined
      : facts.get(index, start, end)
  }
  // Every successful expansion over the completed table, computed on
  // request: at most `P · (m + 1)` division checks.
  const expansions = (target: SpanQuery) => {
    const fact = factOf(target)
    if (fact === undefined) return Object.freeze([])
    const { query } = fact.witness
    const found: Array<SpanExpansion<T, C>> = []
    for (const { record, steps } of compiled) {
      countStep()
      // Both are the oracle's own id object for the same index.
      if (record.node !== query.node) continue
      divide(steps.length, query.start, query.end,
        (place, a, b) => steps[place]?.(a, b, Infinity),
        (children) => {
          found.push(Object.freeze({ query, production: record,
            children: Object.freeze([...children]) }))
          return true
        })
    }
    return Object.freeze(found)
  }
  return Object.freeze({
    has: (target: SpanQuery) => factOf(target) !== undefined,
    witness: (target: SpanQuery) => {
      const fact = factOf(target)
      return fact === undefined ? Option.none()
        : Object.freeze(Option.some(fact.witness))
    },
    expansions,
  })
}
