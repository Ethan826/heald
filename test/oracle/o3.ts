import { Option } from "effect"
import type { Lowered } from "../../src/domain/Lowered.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { zero, succ } from "../../src/domain/Natural.ts"
import { derive, type SpanTable } from "./derive.ts"
import type { Productivity, Viability } from "./viable.ts"
import { productivity, viability } from "./viable.ts"
import { productiveSearch } from "./productive-search.ts"
import { nodeIndex } from "./node-key.ts"

/** Counts of the O3 comparison (C7). */
export interface Coverage {
  readonly initial: number
  readonly members: number
  readonly prefixes: number
  readonly positives: number
  readonly productive: number
}

/** A prefix oracle constructor supplied to the comparison (C10 F9). */
export type BuildViability<T, C> = (
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
  prefix: ReadonlyArray<T>,
) => Viability<T, C>

/** Replace independent O3 inputs to exercise the comparison (C10 F9). */
export interface ComparisonOracles<T, C> {
  readonly productive?: (
    grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
  ) => Productivity<T, C>
  readonly exists?: typeof productiveSearch<T, C>
  readonly span?: typeof derive<T, C>
}

/** One grammar's reusable O3 queries and cumulative coverage (C7). */
export interface Comparison<T> {
  readonly check: (
    prefixes: ReadonlyArray<ReadonlyArray<T>>,
    inputs: ReadonlyArray<ReadonlyArray<T>>,
  ) => Option.Option<Coverage>
}

/**
 * Compare both O3 directions and bounded tree existence (C7). The key
 * identifies words exactly modulo the supplied algebra's token equality.
 * A disagreement in either direction or a duplicate id gives none.
 */
export const compareViability = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
  prefixes: ReadonlyArray<ReadonlyArray<T>>,
  inputs: ReadonlyArray<ReadonlyArray<T>>,
  key: (input: ReadonlyArray<T>) => string,
  build: BuildViability<T, C> = viability,
  oracles: ComparisonOracles<T, C> = {},
): Option.Option<Coverage> => {
  const run = prepareComparison(grammar, algebra, key, build, oracles)
  return Option.flatMap(run, (comparison) => comparison.check(prefixes, inputs))
}

/**
 * Prepare the independent productivity comparison and one shared cache for
 * successive O3 batches on the same grammar. A duplicate id or a failed
 * productivity comparison gives none (C7, C9).
 */
export const prepareComparison = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
  key: (input: ReadonlyArray<T>) => string,
  build: BuildViability<T, C> = viability,
  oracles: ComparisonOracles<T, C> = {},
): Option.Option<Comparison<T>> => {
  const index = nodeIndex()
  for (const { id } of grammar.nodes) index.add(id)
  if (index.size() !== grammar.nodes.length) return Option.none()
  const buildSpan = oracles.span ?? derive
  const spans = new Map<string, SpanTable<T, C>>()
  const table = (input: ReadonlyArray<T>): SpanTable<T, C> => {
    const name = key(input)
    const known = spans.get(name)
    if (known !== undefined) return known
    const made = buildSpan(algebra, grammar, input)
    spans.set(name, made)
    return made
  }
  const endOf = (input: ReadonlyArray<T>) => {
    let end = zero
    for (let offset = zero; offset < input.length; offset = succ(offset)) {
      end = succ(end)
    }
    return end
  }
  const productive = (oracles.productive ?? productivity)(grammar, algebra)
  const exists = (oracles.exists ?? productiveSearch)(grammar, algebra)
  let productivityQueries = zero
  for (const { id } of grammar.nodes) {
    const result = productive.node(id)
    productivityQueries = succ(productivityQueries)
    if (Option.isSome(result) !== exists(id)) return Option.none()
    if (Option.isSome(result) && !table(result.value).has({
      node: id, start: zero, end: endOf(result.value),
    })) return Option.none()
  }
  // Only the productivity checks need several nodes of one span table.
  // For membership, one span table decides every prefix of its input.
  // Derivation of a span depends only on the tokens inside that span
  // (design 11.6, item 1). Keep each exact word's answer separately.
  const membership = new Map<string, boolean>()
  const accepts = (input: ReadonlyArray<T>): boolean => {
    const name = key(input)
    const known = membership.get(name)
    if (known !== undefined) return known
    const span = spans.get(name) ?? buildSpan(algebra, grammar, input)
    const holds = span.has({ node: grammar.start, start: zero,
      end: endOf(input) })
    membership.set(name, holds)
    for (let offset = zero; offset < input.length; offset = succ(offset)) {
      const prefixName = key(input.slice(zero, offset))
      if (!membership.has(prefixName)) {
        membership.set(prefixName, span.has({
          node: grammar.start, start: zero, end: offset,
        }))
      }
    }
    return holds
  }
  const queried = new Map<string, boolean>()
  let positives = zero
  const query = (prefix: ReadonlyArray<T>): Option.Option<boolean> => {
    const name = key(prefix)
    const known = queried.get(name)
    if (known !== undefined) return Option.some(known)
    const result = build(grammar, algebra, prefix)
      .node({ node: grammar.start, offset: zero })
    const holds = Option.isSome(result)
    if (Option.isSome(result)) {
      if (!accepts([...prefix, ...result.value])) return Option.none()
      positives = succ(positives)
    }
    queried.set(name, holds)
    return Option.some(holds)
  }
  let initial = zero
  let members = zero
  const check: Comparison<T>["check"] = (prefixes, inputs) => {
    // Visit longest words first so one derive covers all their prefixes.
    // A sparse input list also works: uncovered words get their own table.
    const longestFirst = [...inputs].sort(
      (left, right) => right.length - left.length)
    for (const input of longestFirst) accepts(input)
    for (const prefix of prefixes) {
      initial = succ(initial)
      if (Option.isNone(query(prefix))) return Option.none()
    }
    for (const input of inputs) {
      members = succ(members)
      if (!accepts(input)) continue
      for (let offset = zero; offset <= input.length; offset = succ(offset)) {
        const result = query(input.slice(zero, offset))
        if (Option.isNone(result) || !result.value) return Option.none()
      }
    }
    return Option.some(Object.freeze({
      initial, members, prefixes: queried.size, positives,
      productive: productivityQueries,
    }))
  }
  return Option.some(Object.freeze({ check }))
}
