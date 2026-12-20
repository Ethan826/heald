import type { Option } from "effect"
import { zero, type Natural } from "../../src/domain/Natural.ts"
import type { RuleSet } from "../../src/domain/Rules.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import { sourceIndex, type SourceIndex } from "./source-index.ts"
import { sourceSpans } from "./source-spans.ts"
import { sourceValue } from "./source-value.ts"
import { enumerateGraph, finiteTrees, type TreeFact } from "./tree-graph.ts"

/** A structural occurrence in the first rule of its name (SValid). */
export interface SourceAddress {
  readonly rule: string
  readonly path: ReadonlyArray<Natural>
}

/**
 * Finite contains all trees, including [] for a nonmember. TooMany gives
 * the exact count above 10,000. Infinite identifies a productive cycle.
 */
export type TreeEnumeration<T> =
  | { readonly _tag: "Finite"; readonly trees: ReadonlyArray<Tree<T>> }
  | { readonly _tag: "TooMany"; readonly count: bigint }
  | { readonly _tag: "Infinite" }

/** A tree to evaluate under the source expression (Lean seval). */
export interface SourceValueQuery<T> {
  readonly node: SourceAddress
  readonly tree: Tree<T>
}

/** Whole-input membership, derivation trees and source values. */
export interface SourceOracle<T> {
  readonly start: SourceAddress
  readonly member: (node: SourceAddress) => boolean
  readonly trees: (node: SourceAddress) => TreeEnumeration<T>
  readonly value: (query: SourceValueQuery<T>) => Option.Option<unknown>
}

/**
 * Interpret SValid and seval directly at source occurrences, including
 * foreign references by name and first-match duplicate names.
 * Missing addresses have no derivations. Productive cycles give
 * Infinite; acyclic derivations are counted exactly before listing.
 * Evaluation assumes the actions accept the named rules' result types.
 */
export const sourceOracle = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  source: RuleSet<T, C, unknown, unknown>,
  input: ReadonlyArray<T>,
): SourceOracle<T> => prepareSource(algebra, source)(input)

/**
 * Reuse an independent occurrence index over multiple inputs. Each call
 * saturates its own span table; tree and value queries reuse that table.
 */
export const prepareSource = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  source: RuleSet<T, C, unknown, unknown>,
): ((input: ReadonlyArray<T>) => SourceOracle<T>) => {
  const index = sourceIndex(source)
  const start = Object.freeze({ rule: source.start, path: Object.freeze([]) })
  return input => interpret(algebra, index, start, input)
}

const interpret = <T, C>(
  algebra: TerminalAlgebra<T, C>, index: SourceIndex<T, C>,
  start: SourceAddress, input: ReadonlyArray<T>,
): SourceOracle<T> => {
  const spans = sourceSpans(algebra, index, input)
  const fact = (address: SourceAddress): TreeFact | undefined => {
    const node = index.at(address)
    return node === undefined ? undefined
      : { node, start: zero, end: spans.end }
  }
  const member = (address: SourceAddress): boolean => {
    const query = fact(address)
    return query !== undefined && spans.has(query)
  }
  const trees = (address: SourceAddress): TreeEnumeration<T> => {
    const query = fact(address)
    return query === undefined || !spans.has(query) ? finiteTrees([])
      : enumerateGraph(query, spans.applications)
  }
  return Object.freeze({
    start, member, trees,
    value: ({ node, tree }: SourceValueQuery<T>) =>
      sourceValue(index, index.at(node), tree),
  })
}
