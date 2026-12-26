import { Match, Option } from "effect"
import type { NodeId, ProductionSymbol } from "../../src/domain/Lowered.ts"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import type { SpanTable } from "./derive.ts"
import { cellsOf } from "./node-key.ts"
import {
  concatenate, symbolWitness, type Witness,
} from "./productive-witness.ts"
import type { Productivity } from "./viable.ts"
import { countStep } from "./work.ts"

/** One prefix row, by exact offset (design 11.6, SeqPre). */
export type PrefixRow<T> = ReadonlyArray<Witness<T>>

/** Node and offset lookups used in one synchronous prefix round (C4). */
export type NodePrefix<T> = (node: NodeId, offset: Natural) => Witness<T>

/** Compute the end and every earlier position using right-to-left rows. */
export const prefixRows = <T, C>(
  algebra: TerminalAlgebra<T, C>, prefix: ReadonlyArray<T>,
  span: SpanTable<T, C>, productive: Productivity<T, C>,
): ((symbols: ReadonlyArray<ProductionSymbol<C>>, read: NodePrefix<T>) =>
  PrefixRow<T>) => {
  const cells = cellsOf(prefix)
  const endPositions: Array<Natural> = [zero]
  let end = zero
  for (let offset = zero; offset < cells.length; offset = succ(offset)) {
    end = succ(end)
    endPositions.push(end)
  }
  const empty: ReadonlyArray<T> = Object.freeze([])
  const productiveNode = (node: NodeId) =>
    Option.getOrUndefined(productive.node(node))
  const prod = (symbol: ProductionSymbol<C>): Witness<T> =>
    symbolWitness(algebra, productiveNode, symbol)
  const admits = (terminalClass: C, start: Natural): boolean => {
    const cell = cells[start]
    return cell !== undefined && algebra.member(terminalClass, cell.token)
  }
  const holds = (symbol: ProductionSymbol<C>, start: Natural, stop: Natural) =>
    Match.valueTags(symbol, {
      Class: ({ terminalClass }) =>
        stop === succ(start) && admits(terminalClass, start),
      Node: ({ node }) => span.has({ node, start, end: stop }),
    })
  const pre = (
    symbol: ProductionSymbol<C>, start: Natural, read: NodePrefix<T>,
  ): Witness<T> => Match.valueTags(symbol, {
    Class: ({ terminalClass }) =>
      succ(start) === end && admits(terminalClass, start) ? empty : undefined,
    Node: ({ node }) => read(node, start),
  })
  const entry = (
    symbol: ProductionSymbol<C>, start: Natural, tail: PrefixRow<T>,
    read: NodePrefix<T>,
  ): Witness<T> => {
    for (let split = start; split < end; split = succ(split)) {
      countStep()
      const witness = tail[split]
      if (witness !== undefined && holds(symbol, start, split)) return witness
    }
    return concatenate(pre(symbol, start, read), tail[end])
  }
  return (symbols, read) => {
    let tail: PrefixRow<T> = endPositions.map((offset) =>
      offset === end ? empty : undefined)
    for (const symbol of [...symbols].reverse()) {
      const previous = tail
      tail = endPositions.map((offset) => {
        countStep()
        return offset === end
          ? concatenate(prod(symbol), previous[end])
          : entry(symbol, offset, previous, read)
      })
    }
    return tail
  }
}
