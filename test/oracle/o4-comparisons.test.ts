import { Option } from "effect"
import { expect, it } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import { acceptsContext } from "./context-witness.ts"
import { hole, type Context, type Marked } from "./context.ts"
import type { RKind, Token } from "./description.ts"
import {
  checkContexts, checkPredictions, checkRewriting,
} from "./o4-comparisons.ts"
import {
  algebra, grammar, id, pureShape, row, seq, term, tok,
} from "./span-support.ts"

const start = id("S")
const node = id("N", 1)
const other = id("E")
const form = grammar(start, row(start, seq(node, other)),
  row(node, pureShape), row(other, term("a")))
const lookahead = {
  _tag: "Token", token: tok("a"),
} satisfies Lookahead<Token<RKind>>
const accepts = (node: typeof start, lookahead: Lookahead<Token<RKind>>,
  word: ReadonlyArray<Marked<Token<RKind>>>) =>
  acceptsContext(algebra, form, node, lookahead, word)
const right = {
  node, lookahead, expected: true,
  found: Option.some<Context<Token<RKind>>>({
    word: () => Option.some([hole, lookahead]),
  }),
}
const oversized = [hole, ...Array.from({ length: 12 }, () => lookahead)]

it.each([
  ["underivable word", "refused context word",
    { ...right, found: Option.some({ word: () => Option.some([hole]) }) }],
  ["word unavailable at the limit", "context word exceeds 12 entries",
    { ...right, found: Option.some({ word: () => Option.none() }) }],
  ["oversized returned word", "context word exceeds 12 entries",
    { ...right, found: Option.some({ word: () => Option.some(oversized) }) }],
  ["context absent from table", "context missing from FOLLOW",
    { ...right, expected: false }],
  ["context absent from oracle", "context missing from oracle",
    { ...right, found: Option.none() }],
])("rejects %s alone and after a correct context", (label, message, wrong) => {
  const productive = Option.isNone(wrong.found) ? [true] : [false, true]
  for (const allProductive of productive) {
    for (const prefix of [[], [right]]) {
      const name = `case E:4 ${label}`
      const rejects = () =>
        checkContexts(name, allProductive, [...prefix, wrong], accepts)
      expect(rejects).toThrow(`${name} N/1 Token a: ${message}`)
    }
  }
})

const predicted = { node, lookahead, index: zero, found: true, expected: true }
it.each([
  ["prediction missing from tables", { ...predicted, expected: false }],
  ["prediction missing from oracle", { ...predicted, found: false }],
])("rejects %s alone and after a correct prediction", (message, wrong) => {
  const productive = wrong.found ? [false, true] : [true]
  for (const allProductive of productive) {
    for (const prefix of [[], [predicted]]) {
      const rejects = () =>
        checkPredictions("case E:4", allProductive, [...prefix, wrong])
      expect(rejects).toThrow(`case E:4 N/1 alternative 0 Token a: ${message}`)
    }
  }
})

const shown = { node, lookahead, found: true, shown: true }
it.each([
  ["rewritten context missing from oracle", { ...shown, found: false }],
  ["oracle context missing from closed rewriting", { ...shown, shown: false }],
])("rejects %s before and after a valid result", (message, wrong) => {
  const closedStates = wrong.shown ? [false, true] : [true]
  for (const closed of closedStates) {
    for (const prefix of [[], [shown]]) {
      expect(() => checkRewriting("case E:4", closed, [...prefix, wrong]))
        .toThrow(`case E:4 N/1 Token a: ${message}`)
    }
  }
})

it("allows conservative table results on an unproductive grammar", () => {
  expect(checkContexts("case E:4", false,
    [right, { ...right, found: Option.none() }], accepts))
    .toEqual({ contextQuestions: 2, contexts: 1 })
  const predictions = [predicted, { ...predicted, found: false }]
  expect(checkPredictions("case E:4", false, predictions))
    .toEqual({ predictionQuestions: 2, predictions: 1 })
})

it("treats unshown contexts on open rewriting as unresolved", () => {
  expect(checkRewriting("case E:4", false, [
    shown, { ...shown, shown: false }, { ...shown, found: false, shown: false },
  ])).toEqual({ shown: 1, negatives: 0, open: 2 })
})
