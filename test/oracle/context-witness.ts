import { Match, Option, Predicate } from "effect"
import {
  nodeId, nodeIdEquivalence, productions, type Lowered, type NodeId, type Shape,
} from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { hole, type Marked } from "./context.ts"
import { derive } from "./derive.ts"

interface Class<C> {
  readonly tokens: C
  readonly hole: boolean
}

/** Check the position and lookahead of the hole, then derive the whole word. */
export const acceptsContext = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
  lookahead: Lookahead<T>, word: ReadonlyArray<Marked<T>>,
): boolean => {
  const isHole = Predicate.isTagged("Hole")
  const position = word.findIndex(isHole)
  const laterHole = (entry: Marked<T>, index: number) =>
    index > position && isHole(entry)
  if (position < 0 || word.some(laterHole)) {
    return false
  }
  const next = word.at(position + 1)
  const matches = Match.valueTags(lookahead, {
    EndOfInput: () => next === undefined,
    Token: ({ token }) =>
      next !== undefined && Predicate.isTagged(next, "Token")
      && algebra.member(algebra.only(token), next.token),
  })
  if (!matches) return false
  const marked = markGrammar(algebra.empty, lowered, node)
  const end = word.reduce(succ, zero)
  return derive(markedAlgebra(algebra), marked, word)
    .has({ node: marked.start, start: zero, end })
}

const markedAlgebra = <T, C>(
  base: TerminalAlgebra<T, C>,
): TerminalAlgebra<Marked<T>, Class<C>> => ({
  member: (cls, entry) => Predicate.isTagged(entry, "Token")
    ? base.member(cls.tokens, entry.token) : cls.hole,
  only: entry => Predicate.isTagged(entry, "Token")
    ? { tokens: base.only(entry.token), hole: false }
    : { tokens: base.empty, hole: true },
  union: (left, right) => ({
    tokens: base.union(left.tokens, right.tokens),
    hole: left.hole || right.hole,
  }),
  intersection: (left, right) => ({
    tokens: base.intersection(left.tokens, right.tokens),
    hole: left.hole && right.hole,
  }),
  witness: cls => cls.hole ? Option.some(hole)
    : Option.map(base.witness(cls.tokens), token => ({ _tag: "Token", token })),
  empty: { tokens: base.empty, hole: false },
  equivalence: (left, right) =>
    left.hole === right.hole && base.equivalence(left.tokens, right.tokens),
})

const markGrammar = <C>(empty: C, lowered: Lowered<C>, node: NodeId):
  Lowered<Class<C>> => {
  const used = new Set([lowered.start.rule, node.rule])
  for (const row of lowered.nodes) used.add(row.id.rule)
  for (const production of productions(lowered)) {
    for (const symbol of production.rhs) {
      if (Predicate.isTagged(symbol, "Node")) used.add(symbol.node.rule)
    }
  }
  let candidate = 0
  const fresh = () => {
    while (used.has(String(candidate))) candidate += 1
    const id = nodeId(String(candidate), [])
    candidate += 1
    return id
  }
  const holeId = fresh()
  const nodes: Array<Lowered<Class<C>>["nodes"][number]> = [
    {
      id: holeId,
      shape: { _tag: "Term", terminalClass: { tokens: empty, hole: true } },
    },
  ]
  let present = false
  for (const { id, shape } of lowered.nodes) {
    if (!nodeIdEquivalence(id, node)) {
      nodes.push({ id, shape: liftShape(shape) })
      continue
    }
    present = true
    const old = fresh()
    nodes.push({ id, shape: { _tag: "Alt", children: [old, holeId] } })
    if (Predicate.isTagged(shape, "Star")) {
      // Its repeat production still returns to the original (marked) node.
      const stop = fresh()
      const repeat = fresh()
      nodes.push(
        { id: old, shape: { _tag: "Alt", children: [stop, repeat] } },
        { id: stop, shape: { _tag: "Pure" } },
        { id: repeat, shape: { _tag: "Seq", left: shape.child, right: id } },
      )
    } else nodes.push({ id: old, shape: liftShape(shape) })
  }
  if (!present) {
    nodes.push({ id: node, shape: { _tag: "Alt", children: [holeId] } })
  }
  return { start: lowered.start, nodes }
}

const liftShape = <C>(shape: Shape<C>): Shape<Class<C>> =>
  Predicate.isTagged(shape, "Term")
    ? { _tag: "Term", terminalClass: {
      tokens: shape.terminalClass, hole: false,
    } }
    : shape
