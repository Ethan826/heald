import { Match, Option } from "effect"
import {
  productions, type Lowered, type NodeId, type ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { nodeIndex } from "./node-key.ts"
import type { Productivity } from "./viable.ts"

/** An owned frozen terminal string, or absence (design 11.6). */
export type Witness<T> = ReadonlyArray<T> | undefined

/** Convert an internal witness to the public option without copying tokens. */
export const answer = <T>(value: Witness<T>): Option.Option<ReadonlyArray<T>> =>
  value === undefined ? Option.none() : Object.freeze(Option.some(value))

/** Productive symbol witness, independent of production analysis (C3). */
export const symbolWitness = <T, C>(
  algebra: TerminalAlgebra<T, C>, node: (id: NodeId) => Witness<T>,
  symbol: ProductionSymbol<C>,
): Witness<T> => Match.valueTags(symbol, {
  Class: ({ terminalClass }) => Option.match(algebra.witness(terminalClass), {
    onNone: () => undefined,
    onSome: (token) => Object.freeze([token]),
  }),
  Node: (entry) => node(entry.node),
})

/** Concatenate finite witnesses in order, without argument spread (C3). */
export const concatenate = <T>(
  left: Witness<T>, right: Witness<T>,
): Witness<T> => {
  if (left === undefined || right === undefined) return undefined
  if (left.length === 0) return right
  if (right.length === 0) return left
  return Object.freeze([...left, ...right])
}

/** Sequence productivity, including the empty sequence (Mathlib.SeqDerives). */
export const sequenceWitness = <T, C>(
  symbols: ReadonlyArray<ProductionSymbol<C>>,
  witness: (symbol: ProductionSymbol<C>) => Witness<T>,
): Witness<T> => {
  const tokens: Array<T> = []
  for (const symbol of symbols) {
    const piece = witness(symbol)
    if (piece === undefined) return undefined
    for (const token of piece) tokens.push(token)
  }
  return Object.freeze(tokens)
}

/** Shortest productive witnesses by bounded synchronous rounds (C3). */
export const productiveWitnesses = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
): Productivity<T, C> => {
  const index = nodeIndex()
  for (const { id } of grammar.nodes) index.add(id)
  const rules = productions(grammar)
  let previous: Array<Witness<T>> = []
  const read = (id: NodeId): Witness<T> => {
    const at = index.get(id)
    return at === undefined ? undefined : previous[at]
  }
  const witness = (symbol: ProductionSymbol<C>) =>
    symbolWitness(algebra, read, symbol)
  const sequence = (symbols: ReadonlyArray<ProductionSymbol<C>>) =>
    sequenceWitness(symbols, witness)
  // Round k considers derivations of height at most k. One final
  // round checks closure after the L possible nonterminal levels.
  for (let round = zero; round <= grammar.nodes.length; round = succ(round)) {
    const next = previous.slice()
    let changed = false
    for (const rule of rules) {
      const at = index.get(rule.node)
      if (at === undefined) continue
      const candidate = sequence(rule.rhs)
      const current = next[at]
      if (candidate !== undefined &&
        (current === undefined || candidate.length < current.length)) {
        next[at] = candidate
        changed = true
      }
    }
    previous = next
    if (!changed) break
  }
  return Object.freeze({
    node: (id: NodeId) => answer(read(id)),
    sequence: (symbols: ReadonlyArray<ProductionSymbol<C>>) =>
      answer(sequence(symbols)),
  })
}
