import { Iterable, Result } from "effect"
import { assert } from "vitest"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import type {
  KindAlgebra, KindClass,
} from "../../src/domain/TerminalAlgebra.ts"
import { lower } from "../../src/features/lower.ts"
import { natural } from "../catalog/expected.ts"
import { eAlgebra } from "./alphabet.ts"
import { buildGrammar } from "./build.ts"
import { derive, type SpanQuery } from "./derive.ts"
import type { EKind, Expr, Input, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import { nodeIndex } from "./node-key.ts"
import { search } from "./search.ts"

type E = Token<EKind>
type K = KindClass<EKind>

/** A decision procedure built for one grammar and input. */
export type Build = (
  algebra: KindAlgebra<E, EKind>, lowered: Lowered<K>, input: Input<EKind>,
) => (query: SpanQuery) => boolean

/** The two interpreters O1 compares (design 15.2). */
export const viaTable: Build = (algebra, lowered, input) =>
  derive(algebra, lowered, input).has
export const viaSearch: Build = (algebra, lowered, input) =>
  search(algebra, lowered, input).derives

/** The first query on which the two answers differ (C7). */
export interface Disagreement {
  readonly grammar: string
  readonly input: string
  readonly node: string
  readonly start: number
  readonly end: number
  readonly derive: boolean
  readonly search: boolean
}

/** The diagnostic for a disagreement, with everything needed to replay. */
export const diagnostic = (found: Disagreement): string =>
  `O1 disagreement: grammar ${found.grammar}, input "${found.input}", `
  + `node ${found.node}, span [${String(found.start)}, ${String(found.end)})`
  + `, derive ${String(found.derive)}, search ${String(found.search)}`

/** What a run covered (C7). */
export interface Tally {
  readonly ids: ReadonlyArray<string>
  readonly cases: number
  readonly pairs: number
  readonly rows: number
  readonly queries: number
  readonly sizes: number
}

/** Family E's O1 inputs: those of length at most three, in order (C8). */
export const o1Inputs = (
  inputs: ReadonlyArray<Input<EKind>>,
): ReadonlyArray<Input<EKind>> => inputs.filter((input) => input.length <= 3)

/** The family E algebra, asserted to be valid. */
export const familyAlgebra: KindAlgebra<E, EKind> = (() => {
  assert(Result.isSuccess(eAlgebra))
  return eAlgebra.success
})()

/** The number of constructors of a source expression, counted apart. */
export const exprSize = (expression: Expr<EKind>): number => {
  let count = 0
  const pending = [expression]
  for (const next of pending) {
    count += 1
    if ("source" in next) pending.push(next.source)
    if ("left" in next) pending.push(next.left, next.right)
    if ("alternatives" in next) pending.push(...next.alternatives)
  }
  return count
}

const positions = [0, 1, 2, 3].map(natural)

const nodeText = (node: NodeId) =>
  [node.rule, ...node.path.map(String)].join("/")

const inputText = (input: Input<EKind>) =>
  input.map(({ kind, payload }) => `${kind}${String(payload)}`).join(" ")

/**
 * Compare both answers on every defined node and every span of every O1
 * input of each case, and on the start when it is absent (C7). Counted
 * loops; stops at the first disagreement.
 */
export const compareCases = (
  cases: Iterable<GeneratedCase<EKind>>,
  left: Build = viaTable, right: Build = viaSearch,
): Result.Result<Tally, Disagreement> => {
  const ids: Array<string> = []
  let pairs = 0
  let rows = 0
  let queries = 0
  let sizes = 0
  for (const generated of cases) {
    ids.push(generated.id)
    const lowered = lower(buildGrammar(generated.grammar, familyAlgebra))
    rows += lowered.nodes.length
    for (const [, body] of generated.grammar.rules) sizes += exprSize(body)
    const keys = nodeIndex()
    const nodes: Array<NodeId> = []
    for (const { id } of lowered.nodes) {
      if (keys.add(id) === nodes.length) nodes.push(id)
    }
    if (keys.get(lowered.start) === undefined) nodes.push(lowered.start)
    for (const input of o1Inputs(generated.inputs)) {
      pairs += 1
      const one = left(familyAlgebra, lowered, input)
      const two = right(familyAlgebra, lowered, input)
      const m = input.length
      for (const node of nodes) {
        for (let start = 0; start <= m; start += 1) {
          for (let end = start; end <= m; end += 1) {
            queries += 1
            const query = { node, start: positions[start] ?? natural(start),
              end: positions[end] ?? natural(end) }
            const fromTable = one(query)
            const fromSearch = two(query)
            if (fromTable !== fromSearch) {
              return Result.fail({ grammar: generated.id,
                input: inputText(input), node: nodeText(node), start, end,
                derive: fromTable, search: fromSearch })
            }
          }
        }
      }
    }
  }
  return Result.succeed({ ids, cases: ids.length, pairs, rows, queries,
    sizes })
}

/** The cases at the given ordinals of family E, in order. */
export const casesAt = (
  family: Iterable<GeneratedCase<EKind>>, take: (ordinal: number) => boolean,
): Iterable<GeneratedCase<EKind>> =>
  Iterable.filter(family, (_, ordinal) => take(ordinal))
