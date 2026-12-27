import { Option, Predicate } from "effect"
import { indexTable } from "../../src/domain/Checked.ts"
import { productions } from "../../src/domain/Lowered.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { firstSeq, firstTable } from "../../src/features/first.ts"
import { followTable } from "../../src/features/follow.ts"
import { lower } from "../../src/features/lower.ts"
import { nullableTable, seqNullable } from "../../src/features/nullable.ts"
import { productiveTable } from "../../src/features/productive.ts"
import { buildGrammar } from "./build.ts"
import { acceptsContext } from "./context-witness.ts"
import { contextOracle } from "./context.ts"
import type { RKind, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import {
  checkContexts, checkPredictions, checkRewriting,
} from "./o4-comparisons.ts"
import { rewriteContexts } from "./rewriting.ts"

const lookaheads = <T>(
  alphabet: ReadonlyArray<T>,
): ReadonlyArray<Lookahead<T>> => {
  const tokenLookahead = (token: T): Lookahead<T> => ({ _tag: "Token", token })
  return [...alphabet.map(tokenLookahead), { _tag: "EndOfInput" }]
}

/** Compare the exact oracle with the feature tables and check its witnesses. */
export const compareTables = <K extends RKind>(
  item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>,
  alphabet: ReadonlyArray<Token<K>>,
) => {
  const form = lower(buildGrammar(item.grammar, algebra))
  const oracle = contextOracle(algebra, form)
  const first = indexTable(algebra.empty, firstTable(algebra, form))
  const follow = indexTable({ terminalClass: algebra.empty, endOfInput: false },
    followTable(algebra, form))
  const nullable = indexTable(false, nullableTable(form))
  const productive = productiveTable(algebra, form).every(([, value]) => value)
  const alternatives = productions(form).map(production => ({
    production,
    first: firstSeq(algebra, nullable, first, production.rhs),
    nullable: seqNullable(nullable, production.rhs),
    follow: follow(production.node),
  }))
  const counts = {
    grammars: 1, productive: Number(productive), contextQuestions: 0,
    contexts: 0, predictionQuestions: 0, predictions: 0,
  }
  for (const lookahead of lookaheads(alphabet)) {
    const contains = (cls: typeof algebra.empty) =>
      Predicate.isTagged(lookahead, "Token")
      && algebra.member(cls, lookahead.token)
    const follows = (set: ReturnType<typeof follow>) =>
      Predicate.isTagged(lookahead, "EndOfInput")
        ? set.endOfInput : contains(set.terminalClass)
    const contextQuestions = form.nodes.map(({ id }) => ({
      node: id, lookahead, expected: follows(follow(id)),
      found: oracle.context(id, lookahead),
    }))
    const contexts = checkContexts(item.id, productive, contextQuestions,
      (node, next, word) => acceptsContext(algebra, form, node, next, word))
    const predictionQuestions = alternatives.map(entry => ({
      node: entry.production.node, index: entry.production.index,
      lookahead,
      expected: contains(entry.first)
        || (entry.nullable && follows(entry.follow)),
      found: oracle.predicts(entry.production, lookahead),
    }))
    const predictions =
      checkPredictions(item.id, productive, predictionQuestions)
    counts.contextQuestions += contexts.contextQuestions
    counts.contexts += contexts.contexts
    counts.predictionQuestions += predictions.predictionQuestions
    counts.predictions += predictions.predictions
  }
  return counts
}

/** Compare every row and lookahead with the independently rewritten forms. */
export const compareRewriting = <K extends RKind>(
  item: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>,
  alphabet: ReadonlyArray<Token<K>>,
) => {
  const form = lower(buildGrammar(item.grammar, algebra))
  const oracle = contextOracle(algebra, form)
  const rewriting = rewriteContexts(algebra, form, alphabet,
    { symbols: 6, forms: 3_000 })
  const questions = lookaheads(alphabet).flatMap(lookahead =>
    form.nodes.map(({ id }) => ({
      node: id, lookahead, shown: rewriting.shows(id, lookahead),
      found: Option.isSome(oracle.context(id, lookahead)),
    })))
  return { grammars: 1, closed: Number(rewriting.closed),
    ...checkRewriting(item.id, rewriting.closed, questions) }
}
