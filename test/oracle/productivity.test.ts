import { Option } from "effect"
import { expect, it } from "vitest"
import {
  algebra, alt, grammar, id, pureShape, ref, row, seq, star, term,
} from "./span-support.ts"
import {
  S, A, B, C, D, a, b, epsilon, shortest,
} from "./viable-fixtures.ts"
import { productivity } from "./viable.ts"

it("a nonempty class has a member, empty classes and choices have none", () => {
  const source = grammar(S, row(S, term("b")), row(A, term()), row(B, alt()))
  shortest(source, S, "b")
  const result = productivity(source, algebra)
  expect(result.node(A)).toEqual(Option.none())
  expect(result.node(B)).toEqual(Option.none())
})

it("pure and empty sequence have empty witnesses", () => {
  const source = grammar(S, row(S, pureShape))
  shortest(source, S, "")
  const result = productivity(source, algebra)
  expect(result.sequence([])).toEqual(Option.some([]))
  expect(Object.isFrozen(result)).toBe(true)
})

it("a terminal-leading unproductive cycle stays unproductive", () => {
  const source = grammar(S, row(S, seq(a, D)), row(D, seq(b, D)),
    row(a, term("a")), row(b, term("b")))
  expect(productivity(source, algebra).node(S)).toEqual(Option.none())
})

it("self cycles require a finite exit, irrespective of alternative order",
  () => {
    expect(productivity(grammar(S, row(S, ref(S))), algebra).node(S))
      .toEqual(Option.none())
    for (const choice of [alt(S, a), alt(a, S)]) {
      shortest(grammar(S, row(S, choice), row(a, term("a"))), S, "a")
    }
  })

it("left recursion and nullable repetition have empty shortest witnesses",
  () => {
    shortest(grammar(S, row(S, alt(A, epsilon)), row(A, seq(S, a)),
      row(a, term("a")), row(epsilon, pureShape)), S, "")
    shortest(grammar(S, row(S, star(epsilon)), row(epsilon, pureShape)),
      S, "")
  })

it("an earlier nonempty witness is replaced by a shorter later one", () => {
  const source = grammar(S, row(S, alt(C, A)), row(C, seq(a, b)),
    row(A, ref(B)), row(B, ref(epsilon)), row(epsilon, pureShape),
    row(a, term("a")), row(b, term("b")))
  shortest(source, S, "")
})

it("eight tokens are necessary despite the enumeration bound", () => {
  shortest(grammar(D, row(a, term("a")), row(A, seq(a, a)),
    row(B, seq(A, A)), row(D, seq(B, B))), D, "aaaaaaaa")
})

it("the first equal-length alternative wins", () => {
  shortest(grammar(S, row(S, alt(b, a)), row(a, term("a")),
    row(b, term("b"))), S, "b")
})

it("missing definitions contribute no witness but alternatives survive", () => {
  const missing = id("Missing")
  const absent = grammar(S, row(S, ref(missing)))
  expect(productivity(absent, algebra).node(S)).toEqual(Option.none())
  const source = grammar(S, row(S, alt(missing, epsilon)),
    row(epsilon, pureShape))
  shortest(source, S, "")
  expect(productivity(source, algebra).node(missing)).toEqual(Option.none())
})
