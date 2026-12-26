import { Match, Option } from "effect"
import { assert } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import {
  nodeIdEquivalence, type Lowered, type NodeId,
} from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { Lookahead, Lookaheads } from "../../src/domain/Refusal.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import { syntacticFirst } from "./first-evidence.ts"
import { occurrences, type PrefixGroup } from "./follow-evidence.ts"
import { nodeIndex } from "./node-key.ts"
import { shapeGraph } from "./reachability.ts"
import { productivity, viability } from "./viable.ts"

/** The counts checked by each K5 batch. */
export interface FirstCounts {
  grammars: number
  rows: number
  open: number
  nonproductive: number
  syntactic: number
  language: number
}

/** The counts checked by each K6 batch. */
export interface FollowCounts {
  grammars: number
  members: number
  spans: number
}

const nameOf = (node: NodeId | undefined): string =>
  node === undefined ? "missing row" : [node.rule, ...node.path].join("/")

const rowStructure = <C, V>(
  name: string, lowered: Lowered<C>, actual: Table<V>,
): void => {
  const limit = Math.max(lowered.nodes.length, actual.length)
  for (let index = 0; index < limit; index += 1) {
    const expected = lowered.nodes[index]?.id
    const found = actual[index]?.[0]
    if (expected === undefined || found === undefined ||
      !nodeIdEquivalence(expected, found)) {
      assert.fail(`${name} row ${String(index)} expected ${nameOf(expected)}, `
        + `actual ${nameOf(found)}`)
    }
  }
}

/** Compare every FIRST row with independent syntactic and language FIRST. */
export const compareFirst = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  actual: Table<C>, alphabet: ReadonlyArray<T>, tokenName: (token: T) => string,
): FirstCounts => {
  rowStructure(name, lowered, actual)
  const graph = shapeGraph(lowered)
  const starts = syntacticFirst(algebra, lowered, alphabet)
  const productive = productivity(lowered, algebra)
  const allProductive = lowered.nodes.every(({ id }) =>
    Option.isSome(productive.node(id)))
  const continuations = alphabet.map(token => ({
    token, accepts: viability(lowered, algebra, [token]).node,
  }))
  let syntactic = 0
  let language = 0
  for (const [node, terminalClass] of actual) {
    const expected = starts(node)
    for (const { token, accepts } of continuations) {
      const member = algebra.member(terminalClass, token)
      const inSyntax = expected.has(token)
      const inLanguage = Option.isSome(accepts({ node, offset: zero }))
      if (inSyntax) syntactic += 1
      if (inLanguage) language += 1
      if (member !== inSyntax || (inLanguage && !member) ||
        (allProductive && member !== inLanguage)) {
        assert.fail(`${name} node ${nameOf(node)} kind ${tokenName(token)}: `
          + `table ${String(member)}, syntax ${String(inSyntax)}, `
          + `language ${String(inLanguage)}`)
      }
    }
  }
  return { grammars: 1, rows: actual.length, open: Number(!graph.closed),
    nonproductive: Number(!allProductive), syntactic, language }
}

/** Check table shape and inclusion of every observed follower. */
export const compareFollow = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  actual: Table<Lookaheads<C>>, groups: ReadonlyArray<PrefixGroup<T>>,
  tokenName: (token: T) => string,
): FollowCounts => {
  rowStructure(name, lowered, actual)
  const index = nodeIndex()
  for (const [node] of actual) index.add(node)
  const holds = (lookaheads: Lookaheads<C>, follower: Lookahead<T>) =>
    Match.valueTags(follower, {
      EndOfInput: () => lookaheads.endOfInput,
      Token: ({ token }) => algebra.member(lookaheads.terminalClass, token),
    })
  const nameOfFollower = (follower: Lookahead<T>) =>
    Match.valueTags(follower, {
      EndOfInput: () => "end of input",
      Token: ({ token }) => tokenName(token),
    })
  let members = 0
  let spans = 0
  for (const { input, prefixes } of groups) {
    const table = derive(algebra, lowered, input)
    for (const word of prefixes) {
      const root = {
        node: lowered.start, start: zero, end: natural(word.length),
      }
      const found = occurrences(table, root, word)
      if (found.length === 0) continue
      members += 1
      spans += found.length
      for (const { query: { node }, follower } of found) {
        const at = index.get(node)
        const lookaheads = at === undefined ? undefined : actual[at]?.[1]
        const observed = lookaheads !== undefined &&
          holds(lookaheads, follower)
        if (observed) continue
        assert.fail(`${name} word "${word.map(tokenName).join("")}" `
          + `node ${nameOf(node)} missing ${nameOfFollower(follower)}`)
      }
    }
  }
  return { grammars: 1, members, spans }
}
