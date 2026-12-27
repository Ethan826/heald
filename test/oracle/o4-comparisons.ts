import { Option, Predicate } from "effect"
import { assert } from "vitest"
import type { NodeId } from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import { natural } from "../catalog/expected.ts"
import type { Context, Marked } from "./context.ts"

interface Question<T> {
  readonly node: NodeId
  readonly lookahead: Lookahead<T>
}

interface ContextQuestion<T> extends Question<T> {
  readonly found: Option.Option<Context<T>>
  readonly expected: boolean
}

interface PredictionQuestion<T> extends Question<T> {
  readonly index: Natural
  readonly found: boolean
  readonly expected: boolean
}

interface RewriteQuestion<T> extends Question<T> {
  readonly found: boolean
  readonly shown: boolean
}

const wordLimit = natural(12)

interface KindToken {
  readonly kind: string
}

const describe = <T extends KindToken>(name: string, question: Question<T>,
  alternative?: Natural): string => {
  const { node, lookahead } = question
  const path = [node.rule, ...node.path].join("/")
  const production = alternative === undefined
    ? "" : ` alternative ${String(alternative)}`
  const next = Predicate.isTagged(lookahead, "Token")
    ? `Token ${lookahead.token.kind}` : "EndOfInput"
  return `${name} ${path}${production} ${next}`
}

/** Check witnesses and FOLLOW inclusion, with equality on productive forms. */
export const checkContexts = <T extends KindToken>(
  name: string, productive: boolean, questions: Iterable<ContextQuestion<T>>,
  accepts: (
    node: NodeId, lookahead: Lookahead<T>, word: ReadonlyArray<Marked<T>>,
  ) => boolean,
) => {
  let contextQuestions = 0
  let contexts = 0
  for (const question of questions) {
    contextQuestions += 1
    const { found, expected, node, lookahead } = question
    if (Option.isNone(found)) {
      if (productive && expected) {
        const location = describe(name, question)
        assert(false, `${location}: context missing from oracle`)
      }
      continue
    }
    contexts += 1
    const word = found.value.word(wordLimit)
    if (Option.isNone(word) || word.value.length > wordLimit) {
      const location = describe(name, question)
      assert(false, `${location}: context word exceeds 12 entries`)
    }
    if (!accepts(node, lookahead, word.value)) {
      assert(false, `${describe(name, question)}: refused context word`)
    }
    if (!expected) {
      assert(false, `${describe(name, question)}: context missing from FOLLOW`)
    }
  }
  return { contextQuestions, contexts }
}

/** Require prediction inclusion, with equality on productive forms. */
export const checkPredictions = <T extends KindToken>(
  name: string, productive: boolean, questions: Iterable<PredictionQuestion<T>>,
) => {
  let predictionQuestions = 0
  let predictions = 0
  for (const question of questions) {
    predictionQuestions += 1
    const { found, expected, index } = question
    if (found) {
      predictions += 1
      if (!expected) {
        const location = describe(name, question, index)
        assert(false, `${location}: prediction missing from tables`)
      }
    } else if (productive && expected) {
      const location = describe(name, question, index)
      assert(false, `${location}: prediction missing from oracle`)
    }
  }
  return { predictionQuestions, predictions }
}

/** Check every shown context and every negative when rewriting is closed. */
export const checkRewriting = <T extends KindToken>(
  name: string, closed: boolean, questions: Iterable<RewriteQuestion<T>>,
) => {
  let shown = 0
  let negatives = 0
  let open = 0
  for (const question of questions) {
    if (question.shown) {
      shown += 1
      if (!question.found) {
        const location = describe(name, question)
        assert(false, `${location}: rewritten context missing from oracle`)
      }
    } else if (closed) {
      negatives += 1
      if (question.found) {
        const location = describe(name, question)
        assert(false,
          `${location}: oracle context missing from closed rewriting`)
      }
    } else open += 1
  }
  return { shown, negatives, open }
}
