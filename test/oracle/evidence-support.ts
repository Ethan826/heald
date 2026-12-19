import { Match, Option, Predicate } from "effect"
import { assert, expect } from "vitest"
import {
  nodeIdEquivalence, type NodeId, type Production, type ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { natural } from "../catalog/expected.ts"
import type {
  Span, SpanChild, SpanExpansion, SpanTable, SpanWitness,
} from "./derive.ts"

/** The span a child covers. */
export const childSpan = <T, C>(child: SpanChild<T, C>): Span =>
  Match.valueTags(child, {
    Token: ({ span }) => span,
    Node: ({ witness }) => witness.query,
  })

/** The node witnesses among the children, in order. */
export const nodeChildren = <T, C>(
  expansion: SpanExpansion<T, C>,
): ReadonlyArray<SpanWitness<T, C>> =>
  expansion.children.flatMap((child) => Match.valueTags(child, {
    Token: () => [],
    Node: ({ witness }) => [witness],
  }))

/** The tokens among the children, in order. */
export const tokenChildren = <T, C>(
  expansion: SpanExpansion<T, C>,
): ReadonlyArray<T> =>
  expansion.children.flatMap((child) => Match.valueTags(child, {
    Token: ({ token }) => [token],
    Node: () => [],
  }))

/** A node symbol of an expected production. */
export const nodeSymbol = (node: NodeId): ProductionSymbol<never> =>
  ({ _tag: "Node", node })

/** A class symbol of an expected production. */
export const classSymbol = <C>(terminalClass: C): ProductionSymbol<C> =>
  ({ _tag: "Class", terminalClass })

/** An expected production, written by hand from a fixture's rows. */
export const expected = <C>(
  node: NodeId, index: number, ...rhs: ReadonlyArray<ProductionSymbol<C>>
): Production<C> => ({ node, index: natural(index), rhs })

const sameSymbol = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  left: ProductionSymbol<C>, right: ProductionSymbol<C>,
): boolean =>
  Match.valueTags(left, {
    Class: ({ terminalClass }) => Predicate.isTagged(right, "Class")
      && algebra.equivalence(terminalClass, right.terminalClass),
    Node: ({ node }) => Predicate.isTagged(right, "Node")
      && nodeIdEquivalence(node, right.node),
  })

const sameProduction = <T, C>(
  algebra: TerminalAlgebra<T, C>, left: Production<C>, right: Production<C>,
): boolean =>
  nodeIdEquivalence(left.node, right.node) && left.index === right.index
  && left.rhs.length === right.rhs.length
  && left.rhs.every((symbol, at) => {
    const other = right.rhs[at]
    return other !== undefined && sameSymbol(algebra, symbol, other)
  })

/**
 * Check one immediate expansion against the input and the fixture's
 * productions, supplied apart from the oracle: its production equals one
 * of `grammar` in node, alternative index and right-hand side, the head
 * is the queried node, child spans concatenate to the query's span, each
 * class leaf holds the input token at its position and is admitted, and
 * each node leaf is the symbol's node.
 */
export const checkExpansion = <T, C>(
  algebra: TerminalAlgebra<T, C>, input: ReadonlyArray<T>,
  grammar: ReadonlyArray<Production<C>>, expansion: SpanExpansion<T, C>,
): void => {
  const { query, production, children } = expansion
  const known = grammar.some((entry) =>
    sameProduction(algebra, entry, production))
  expect([production.node, production.index, known])
    .toEqual([production.node, production.index, true])
  expect(nodeIdEquivalence(production.node, query.node)).toBe(true)
  expect(children.length).toBe(production.rhs.length)
  let cursor: number = query.start
  production.rhs.forEach((symbol, position) => {
    const child = children[position]
    assert(child !== undefined)
    const span = childSpan(child)
    expect(span.start).toBe(cursor)
    cursor = span.end
    Match.valueTags(symbol, {
      Class: ({ terminalClass }) => {
        const token = tokenChildren({ ...expansion, children: [child] })
        expect(token).toHaveLength(1)
        expect(span.end).toBe(span.start + 1)
        expect(span.start in input).toBe(true)
        expect(token[0]).toBe(input[span.start])
        expect(token.every((t) => algebra.member(terminalClass, t)))
          .toBe(true)
      },
      Node: ({ node }) => {
        const [witness] = nodeChildren({ ...expansion, children: [child] })
        assert(witness !== undefined)
        expect(nodeIdEquivalence(witness.query.node, node)).toBe(true)
      },
    })
  })
  expect(cursor).toBe(query.end)
}

/**
 * Check a list of expansions, in order, against productions written by
 * hand: the `n`th expansion's production equals the `n`th expected one in
 * node, alternative index and right-hand side, and each expansion also
 * passes `checkExpansion` against the whole hand-written grammar.
 */
export const expectProductions = <T, C>(
  algebra: TerminalAlgebra<T, C>, input: ReadonlyArray<T>,
  grammar: ReadonlyArray<Production<C>>,
  wanted: ReadonlyArray<Production<C>>,
  found: ReadonlyArray<SpanExpansion<T, C>>,
): void => {
  expect(found).toHaveLength(wanted.length)
  found.forEach((expansion, at) => {
    const want = wanted[at]
    assert(want !== undefined)
    expect([at, sameProduction(algebra, want, expansion.production)])
      .toEqual([at, true])
    checkExpansion(algebra, input, grammar, expansion)
  })
}

/** The witness of a node over `[start, end)`, which must exist. */
export const witnessOf = <T, C>(
  table: SpanTable<T, C>, node: NodeId, start: number, end: number,
): SpanWitness<T, C> => {
  const found = table.witness(
    { node, start: natural(start), end: natural(end) })
  assert(Option.isSome(found))
  return found.value
}

/** The first element of a list, which must exist. */
export const first = <A>(values: ReadonlyArray<A>): A => {
  const [value] = values
  assert(value !== undefined)
  return value
}

/** Every witness reachable from the root, each visited once by identity. */
export const reachable = <T, C>(
  root: SpanWitness<T, C>,
): ReadonlyArray<SpanWitness<T, C>> => {
  const seen = new Set<SpanWitness<T, C>>([root])
  const pending = [root]
  for (const witness of pending) {
    for (const child of nodeChildren(witness)) {
      if (!seen.has(child)) {
        seen.add(child)
        pending.push(child)
      }
    }
  }
  return pending
}

/**
 * Check every reachable witness against the fixture's productions, and
 * that rounds strictly decrease.
 */
export const checkWitnessTree = <T, C>(
  algebra: TerminalAlgebra<T, C>, input: ReadonlyArray<T>,
  grammar: ReadonlyArray<Production<C>>, root: SpanWitness<T, C>,
): number => {
  const all = reachable(root)
  for (const witness of all) {
    checkExpansion(algebra, input, grammar, witness)
    for (const child of nodeChildren(witness)) {
      expect(child.round).toBeLessThan(witness.round)
    }
  }
  return all.length
}
