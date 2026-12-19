import { Result } from "effect"
import { assert } from "vitest"
import type {
  Lowered, NodeId, Shape,
} from "../../src/domain/Lowered.ts"
import { Owner } from "../../src/domain/Owner.ts"
import {
  representatives, type KindAlgebra, type KindClass,
  type RepresentativeClass, type TerminalAlgebra,
} from "../../src/domain/TerminalAlgebra.ts"
import { id, natural } from "../catalog/expected.ts"
import { rAlgebra } from "./alphabet.ts"
import { derive, type SpanQuery } from "./derive.ts"
import type { RKind, Token } from "./description.ts"
import { search } from "./search.ts"

/** The four-kind algebra of family R, used by the direct tests. */
export const algebra: KindAlgebra<Token<RKind>, RKind> = (() => {
  assert(Result.isSuccess(rAlgebra))
  return rAlgebra.success
})()

/** A writable token of the given kind and payload. */
export const tok = (kind: RKind, payload = 0): Token<RKind> =>
  ({ kind, payload: natural(payload) })

/** Tokens of the given kinds, one per character, payload zero. */
export const word = (text: string): ReadonlyArray<Token<RKind>> =>
  Array.from(text, (kind) => {
    const known = ["a", "b", "c", "d"].find((entry) => entry === kind)
    assert(known === "a" || known === "b" || known === "c" || known === "d")
    return tok(known)
  })

/** The class of exactly the listed kinds. */
export const cls = (...kinds: ReadonlyArray<RKind>): KindClass<RKind> =>
  algebra.satisfyKind((kind) => kinds.includes(kind))

/** One own owner for the hand-written references. */
export const owner = Owner.make()

type C = KindClass<RKind>
type Row = Lowered<C>["nodes"][number]

/** A writable lowered row. */
export const row = (node: NodeId, shape: Shape<C>): Row => ({ id: node, shape })

/** A writable hand-written lowered form. */
export const grammar = (start: NodeId, ...nodes: Array<Row>): Lowered<C> =>
  ({ start, nodes })

/** Shapes, written briefly. */
export const term = (...kinds: ReadonlyArray<RKind>): Shape<C> =>
  ({ _tag: "Term", terminalClass: cls(...kinds) })
export const pureShape: Shape<C> = { _tag: "Pure" }
export const ref = (target: NodeId): Shape<C> =>
  ({ _tag: "Ref", owner, target })
export const seq = (left: NodeId, right: NodeId): Shape<C> =>
  ({ _tag: "Seq", left, right })
export const alt = (...children: Array<NodeId>): Shape<C> =>
  ({ _tag: "Alt", children })
export const star = (child: NodeId): Shape<C> => ({ _tag: "Star", child })
export const mapShape = (child: NodeId): Shape<C> => ({ _tag: "Map", child })
export const labelShape = (child: NodeId): Shape<C> =>
  ({ _tag: "Label", label: "L", child })

/** A lawful algebra in which `undefined` is a token like any other. */
export const undefinedAlgebra = representatives<string | undefined>(
  (left, right) => left === right)

/** `S` admits exactly the token `undefined`. */
export const undefinedGrammar: Lowered<
  RepresentativeClass<string | undefined>
> = {
  start: id("S"),
  nodes: [{ id: id("S"), shape: {
    _tag: "Term", terminalClass: undefinedAlgebra.only(undefined),
  } }],
}

/** A query over numeric positions. */
export const q = (node: NodeId, start: number, end: number): SpanQuery =>
  ({ node, start: natural(start), end: natural(end) })

/** A membership decision over one grammar and input. */
export type Decide = (query: SpanQuery) => boolean

/** Build a decision procedure from a grammar and an input. */
export type Oracle = <T, K>(
  algebra: TerminalAlgebra<T, K>, lowered: Lowered<K>,
  input: ReadonlyArray<T>,
) => Decide

/** Each oracle on its own, so each meets the hand expectations. */
export const oracles: ReadonlyArray<readonly [string, Oracle]> = [
  ["derive", (alg, lowered, input) => derive(alg, lowered, input).has],
  ["search", (alg, lowered, input) => search(alg, lowered, input).derives],
]

/** Every span of an input of length `m` that the node derives. */
export const spansOf = (
  decide: Decide, node: NodeId, length: number,
): ReadonlyArray<readonly [number, number]> => {
  const found: Array<readonly [number, number]> = []
  for (let start = 0; start <= length; start += 1) {
    for (let end = start; end <= length; end += 1) {
      if (decide(q(node, start, end))) found.push([start, end])
    }
  }
  return found
}

/** Whether the node derives the whole input. */
export const accepts = (
  oracle: Oracle, lowered: Lowered<C>, node: NodeId, text: string,
): boolean => {
  const input = word(text)
  return oracle(algebra, lowered, input)(q(node, 0, input.length))
}

export { id }
