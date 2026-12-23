import { Option } from "effect"
import type {
  Lowered, NodeId, ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { productions } from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import { derive, type SpanTable } from "./derive.ts"
import { nodeIndex } from "./node-key.ts"
import { prefixRows } from "./prefix-rows.ts"
import { prefixStore } from "./prefix-store.ts"
import {
  answer, productiveWitnesses, type Witness,
} from "./productive-witness.ts"

/** Shortest productive witnesses (design 6.2 and Mathlib.SeqDerives). */
export interface Productivity<T, C> {
  readonly node: (node: NodeId) => Option.Option<ReadonlyArray<T>>
  readonly sequence: (symbols: ReadonlyArray<ProductionSymbol<C>>) =>
    Option.Option<ReadonlyArray<T>>
}

/** A node and prefix offset (design 11.6). */
export interface PrefixQuery {
  readonly node: NodeId
  readonly offset: Natural
}

/** A sequence and prefix offset (design 11.6). */
export interface SequencePrefixQuery<C> {
  readonly symbols: ReadonlyArray<ProductionSymbol<C>>
  readonly offset: Natural
}

/** Continuations, including empty ones (design 11.6). */
export interface Viability<T, C> {
  readonly node: (query: PrefixQuery) => Option.Option<ReadonlyArray<T>>
  readonly sequence: (query: SequencePrefixQuery<C>) =>
    Option.Option<ReadonlyArray<T>>
}

interface PrefixFact<T> {
  readonly round: Natural
  readonly witness: ReadonlyArray<T>
}

/** Compute shortest witnesses, absent for unproductive nodes (C3). */
export const productivity = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
): Productivity<T, C> => productiveWitnesses(grammar, algebra)

/**
 * Compute prefix continuations, absent for invalid queries (C4).
 * A supplied table must come from derive for the same grammar and algebra,
 * over this input or a longer word having this input as its prefix, through
 * a view retaining the spans inside the prefix (empty end included).
 */
export const viability = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
  prefix: ReadonlyArray<T>,
  supplied?: SpanTable<T, C>,
): Viability<T, C> => {
  const input = Object.freeze([...prefix])
  const span = supplied ?? derive(algebra, grammar, input)
  const productive = productivity(grammar, algebra)
  const rows = prefixRows(algebra, input, span, productive)
  const index = nodeIndex()
  for (const { id } of grammar.nodes) index.add(id)
  const rules = productions(grammar)
  const facts = prefixStore<PrefixFact<T>>()
  let current = zero
  const read = (node: NodeId, offset: Natural): Witness<T> => {
    if (offset === input.length) {
      return Option.getOrUndefined(productive.node(node))
    }
    const at = index.get(node)
    const fact = at === undefined ? undefined : facts.get(at, offset)
    return fact !== undefined && fact.round < current ? fact.witness : undefined
  }
  const round = (): boolean => {
    let changed = false
    for (const rule of rules) {
      const at = index.get(rule.node)
      if (at === undefined) continue
      const candidate = rows(rule.rhs, read)
      for (let offset = zero; offset < input.length; offset = succ(offset)) {
        const witness = candidate[offset]
        if (facts.get(at, offset) === undefined && witness !== undefined) {
          facts.set(at, offset, { round: current, witness })
          changed = true
        }
      }
    }
    current = succ(current)
    return changed
  }
  // One changing round per initially undecided (node, offset) at most,
  // followed by one closure round. No arithmetic on table keys.
  let changed = true
  for (let node = zero; node < grammar.nodes.length; node = succ(node)) {
    for (let offset = zero; offset < input.length; offset = succ(offset)) {
      changed = round()
      if (!changed) break
    }
    if (!changed) break
  }
  if (changed) round()
  return Object.freeze({
    node: ({ node, offset }: PrefixQuery) => answer(read(node, offset)),
    sequence: ({ symbols, offset }: SequencePrefixQuery<C>) => {
      if (offset > input.length) return Option.none()
      if (offset === input.length) return productive.sequence(symbols)
      return answer(rows(symbols, read)[offset])
    },
  })
}
