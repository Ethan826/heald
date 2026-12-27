import { Option, Predicate } from "effect"
import { assert } from "vitest"
import {
  productions, type Lowered, type NodeId, type Production,
  type ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { expand, join, type Link, type Marked } from "./context-links.ts"
import { nodeIndex } from "./node-key.ts"
import { countStep } from "./work.ts"

export type { Marked } from "./context-links.ts"
/** The position of the one unexpanded node. */
export const hole: Marked<never> = Object.freeze({ _tag: "Hole" })

/** One finite derivation, stored independently of its expanded word. */
export interface Context<T> {
  /** Expand the word when it has at most `most` entries (up to 1,000,000). */
  readonly word: (most: Natural) => Option.Option<ReadonlyArray<Marked<T>>>
}

/** Exact FOLLOW and prediction decisions over the language. */
export interface ContextOracle<T, C> {
  readonly context: (node: NodeId, lookahead: Lookahead<T>) =>
    Option.Option<Context<T>>
  readonly predicts: (
    production: Production<C>, lookahead: Lookahead<T>,
  ) => boolean
}

type State = 0 | 1 | 2
const beforeHole = 0
const afterHole = 1
const afterToken = 2
const pairsPerNode = 6

interface Pair<T> {
  readonly from: State
  readonly to: State
  readonly link: Link<T> | undefined
}

const identity: ReadonlyArray<Pair<never>> = [
  { from: beforeHole, to: beforeHole, link: undefined },
  { from: afterHole, to: afterHole, link: undefined },
  { from: afterToken, to: afterToken, link: undefined },
]
const marked: Pair<never> = {
  from: beforeHole, to: afterHole, link: { length: 1, entry: hole },
}

const probe: { readonly _tag: "Probe" } = { _tag: "Probe" }
const mark: { readonly _tag: "Mark" } = { _tag: "Mark" }
type Key = number | typeof probe | typeof mark

interface ClassSymbol<C> {
  readonly _tag: "Class"
  readonly terminalClass: C
}
type SymbolAt<C> =
  | ClassSymbol<C>
  | { readonly _tag: "Node"; readonly key: Key | undefined }

interface Rule<C> {
  readonly head: Key
  readonly body: ReadonlyArray<SymbolAt<C>>
}
type Relation<T> = Map<Key, Array<Pair<T>>>

/**
 * Intersect the grammar with the three-state automaton for a marked context.
 * Pairs added in one round are read only from the next round onward.
 * Every nonfinal round adds a pair, and the initial hole already takes
 * one of the six possible pairs at its node.
 */
export const contextOracle = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): ContextOracle<T, C> => {
  const index = nodeIndex()
  const start = index.add(lowered.start)
  for (const row of lowered.nodes) index.add(row.id)
  const compile = (symbol: ProductionSymbol<C>): SymbolAt<C> =>
    Predicate.isTagged(symbol, "Class") ? symbol
      : { _tag: "Node", key: index.add(symbol.node) }
  const rules = productions(lowered).map(production => ({
    head: index.add(production.node), body: production.rhs.map(compile),
  }))
  const external = (symbol: ProductionSymbol<C>): SymbolAt<C> =>
    Predicate.isTagged(symbol, "Class") ? symbol
      : { _tag: "Node", key: index.get(symbol.node) }
  let previous: {
    lookahead: Lookahead<T>
    ask: ReturnType<typeof queries<T, C>>
  } | undefined
  const forLookahead = (lookahead: Lookahead<T>) => {
    if (previous?.lookahead !== lookahead) {
      const ask = queries(algebra, rules, start, index.size(), lookahead)
      previous = { lookahead, ask }
    }
    return previous.ask
  }
  return {
    context: (node, lookahead) =>
      forLookahead(lookahead).context(index.get(node)),
    predicts: (production, lookahead) => forLookahead(lookahead).predicts(
      index.get(production.node), production.rhs.map(external)),
  }
}

const queries = <T, C>(
  algebra: TerminalAlgebra<T, C>, rules: ReadonlyArray<Rule<C>>,
  start: Key, nodes: number, lookahead: Lookahead<T>,
) => {
  const terminals = new Map<ClassSymbol<C>, ReadonlyArray<Pair<T>>>()
  const probeTerminal = (symbol: ClassSymbol<C>) =>
    terminalPairs(algebra, symbol.terminalClass, lookahead)
  const terminal = (symbol: ClassSymbol<C>) => {
    const earlier = terminals.get(symbol)
    if (earlier !== undefined) return earlier
    const found = probeTerminal(symbol)
    terminals.set(symbol, found)
    return found
  }
  const contexts = new Map<Key, Option.Option<Context<T>>>()
  const tokenQuery = Predicate.isTagged(lookahead, "Token")
  const target = tokenQuery ? afterToken : afterHole
  let unmarked: Relation<T> | undefined
  const context = (node: Key | undefined): Option.Option<Context<T>> => {
    if (node === undefined) return Option.none()
    const earlier = contexts.get(node)
    if (earlier !== undefined) return earlier
    const relation: Relation<T> = new Map([[node, [marked]]])
    saturate(relation, rules, terminal, pairsPerNode * nodes)
    const pair = fromStart(relation.get(start), target)
    const found = pair === undefined ? Option.none<Context<T>>()
      : Option.some({ word: (most: Natural) => expand(pair.link, most) })
    contexts.set(node, found)
    return found
  }
  const predicts = (node: Key | undefined, rhs: ReadonlyArray<SymbolAt<C>>) => {
    if (unmarked === undefined) {
      unmarked = new Map([[mark, [marked]]])
      saturate(unmarked, rules, terminal, pairsPerNode * (nodes + 1))
    }
    // No ordinary production refers to probe. Its final row can be computed
    // once, after the rules it reads have stabilized.
    const body = prependMark(rhs)
    const pairs = derivePairs(body, unmarked, probeTerminal)
    const relation = new Map([[probe, pairs]])
    const atProbe = relation.get(probe)
    return (tokenQuery && fromStart(atProbe, afterToken) !== undefined)
      || (fromStart(atProbe, afterHole) !== undefined
        && Option.isSome(context(node)))
  }
  return { context, predicts }
}

const prependMark = function*<C>(
  rhs: ReadonlyArray<SymbolAt<C>>,
): Iterable<SymbolAt<C>> {
  yield { _tag: "Node", key: mark }
  yield* rhs
}

const fromStart = <T>(pairs: ReadonlyArray<Pair<T>> | undefined, to: State) =>
  pairs?.find(pair => pair.from === beforeHole && pair.to === to)
const terminalPairs = <T, C>(
  algebra: TerminalAlgebra<T, C>, value: C, lookahead: Lookahead<T>,
): ReadonlyArray<Pair<T>> => {
  const pairs: Array<Pair<T>> = []
  const witness = algebra.witness(value)
  if (Option.isSome(witness)) {
    const link: Link<T> = {
      length: 1, entry: { _tag: "Token", token: witness.value },
    }
    pairs.push({ from: beforeHole, to: beforeHole, link },
      { from: afterToken, to: afterToken, link })
  }
  if (Predicate.isTagged(lookahead, "Token")
    && algebra.member(value, lookahead.token)) {
    pairs.push({
      from: afterHole, to: afterToken,
      link: { length: 1, entry: { _tag: "Token", token: lookahead.token } },
    })
  }
  return pairs
}
const saturate = <T, C>(
  relation: Relation<T>, rules: ReadonlyArray<Rule<C>>,
  terminal: (symbol: ClassSymbol<C>) => ReadonlyArray<Pair<T>>, rounds: number,
): void => {
  for (let left = rounds; left > 0; left -= 1) {
    const added: Relation<T> = new Map()
    for (const { head, body } of rules) {
      const old = relation.get(head)
      for (const pair of derivePairs(body, relation, terminal)) {
        if (old?.some(earlier => samePair(earlier, pair))) continue
        const pending = added.get(head)
        if (pending === undefined) added.set(head, [pair])
        else if (!pending.some(earlier => samePair(earlier, pair))) {
          pending.push(pair)
        }
      }
    }
    if (added.size === 0) return
    for (const [head, pairs] of added) {
      const old = relation.get(head)
      if (old === undefined) relation.set(head, pairs)
      else old.push(...pairs)
    }
  }
  assert.fail(`Context oracle exhausted ${String(rounds)} rounds`)
}

const derivePairs = <T, C>(
  body: Iterable<SymbolAt<C>>, relation: Relation<T>,
  terminal: (symbol: ClassSymbol<C>) => ReadonlyArray<Pair<T>>,
): ReadonlyArray<Pair<T>> => {
  let pairs: ReadonlyArray<Pair<T>> = identity
  for (const symbol of body) {
    const next = Predicate.isTagged(symbol, "Class") ? terminal(symbol)
      : symbol.key === undefined ? undefined : relation.get(symbol.key)
    if (next === undefined || pairs.length === 0) return []
    pairs = compose(pairs, next)
  }
  return pairs
}

const samePair = <T>(left: Pair<T>, right: Pair<T>) =>
  left.from === right.from && left.to === right.to

const compose = <T>(
  left: ReadonlyArray<Pair<T>>, right: ReadonlyArray<Pair<T>>,
) => {
  const joined: Array<Pair<T>> = []
  for (const first of left) {
    for (const next of right) {
      countStep()
      if (first.to !== next.from) continue
      const pair = { from: first.from, to: next.to }
      const alreadyJoined = joined.some(earlier =>
        earlier.from === pair.from && earlier.to === pair.to)
      if (alreadyJoined) continue
      joined.push({ ...pair, link: join(first.link, next.link) })
    }
  }
  return joined
}
