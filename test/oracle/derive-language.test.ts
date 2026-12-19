import { Option } from "effect"
import { describe, expect, it } from "vitest"
import { Owner } from "../../src/domain/Owner.ts"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import { search } from "./search.ts"
import {
  accepts, algebra, alt, grammar, id, labelShape, mapShape, oracles,
  pureShape, q, ref, row, seq, spansOf, star, term, tok, undefinedAlgebra,
  undefinedGrammar, word,
} from "./span-support.ts"

const s = id("S")
const a = id("A")
const b = id("B")
const otherOwner = Owner.make()

describe.each(oracles)("the %s oracle", (_name, oracle) => {
  it("a terminal derives exactly its one-token spans", () => {
    const g = grammar(s, row(s, term("a")))
    const decide = oracle(algebra, g, word("aba"))
    expect(spansOf(decide, s, 3)).toEqual([[0, 1], [2, 3]])
    const empty = grammar(s, row(s, term()))
    expect(spansOf(oracle(algebra, empty, word("aba")), s, 3)).toEqual([])
  })

  it("pure derives every empty span and the empty choice none", () => {
    const g = grammar(s, row(s, pureShape), row(a, alt()))
    expect(spansOf(oracle(algebra, g, word("ab")), s, 2))
      .toEqual([[0, 0], [1, 1], [2, 2]])
    expect(spansOf(oracle(algebra, g, word("ab")), a, 2)).toEqual([])
    expect(spansOf(oracle(algebra, g, word("")), s, 0)).toEqual([[0, 0]])
    expect(spansOf(oracle(algebra, g, word("")), a, 0)).toEqual([])
  })

  it("a sequence divides at both endpoints and keeps child order", () => {
    const g = grammar(s,
      row(s, seq(id("S", 0), id("S", 1))),
      row(id("S", 0), pureShape), row(id("S", 1), term("a")),
      row(a, seq(id("A", 0), id("A", 1))),
      row(id("A", 0), term("a")), row(id("A", 1), pureShape),
      row(b, seq(id("B", 0), id("B", 1))),
      row(id("B", 0), term("a")), row(id("B", 1), term("b")))
    expect(accepts(oracle, g, s, "a")).toBe(true)
    expect(accepts(oracle, g, a, "a")).toBe(true)
    expect(accepts(oracle, g, b, "ab")).toBe(true)
    for (const text of ["ba", "a", "b", "aba"]) {
      expect(accepts(oracle, g, b, text)).toBe(false)
    }
    expect(spansOf(oracle(algebra, g, word("aba")), b, 3)).toEqual([[0, 2]])
  })

  it("a choice offers every alternative, through map and label", () => {
    const children = [id("S", 0), id("S", 1), id("S", 2)]
    const g = grammar(s,
      row(s, alt(...children)), row(id("S", 0), term("a")),
      row(id("S", 1), term("b")), row(id("S", 2), term("c")),
      row(a, mapShape(s)), row(b, labelShape(s)))
    for (const node of [s, a, b]) {
      for (const text of ["a", "b", "c"]) {
        expect(accepts(oracle, g, node, text)).toBe(true)
      }
      expect(accepts(oracle, g, node, "d")).toBe(false)
      expect(accepts(oracle, g, node, "")).toBe(false)
    }
  })

  it("many(a) repeats any number of times and many(ε) only empty", () => {
    const g = grammar(s, row(s, star(id("S", 0))), row(id("S", 0), term("a")),
      row(a, star(id("A", 0))), row(id("A", 0), pureShape))
    for (const text of ["", "a", "aa", "aaa"]) {
      expect(accepts(oracle, g, s, text)).toBe(true)
    }
    expect(accepts(oracle, g, s, "ab")).toBe(false)
    expect(accepts(oracle, g, a, "")).toBe(true)
    expect(accepts(oracle, g, a, "a")).toBe(false)
  })

  it("references follow their targets, foreign or own", () => {
    const g = grammar(s, row(s, ref(a)), row(a, ref(b)), row(b, term("a")))
    for (const node of [s, a, b]) {
      expect(accepts(oracle, g, node, "a")).toBe(true)
      expect(accepts(oracle, g, node, "")).toBe(false)
    }
    const foreign = grammar(s, row(s, { _tag: "Ref", owner: otherOwner,
      target: a }), row(a, term("a")))
    expect(accepts(oracle, foreign, s, "a")).toBe(true)
    expect(accepts(oracle, foreign, s, "b")).toBe(false)
    const undefinedTarget = grammar(s, row(s, ref(id("X"))))
    expect(spansOf(oracle(algebra, undefinedTarget, word("a")), s, 1))
      .toEqual([])
  })

  it("left recursion and cycles keep exactly their derivable facts", () => {
    const left = grammar(s, row(s, alt(id("S", 0), id("S", 1))),
      row(id("S", 0), seq(id("S", 0, 0), id("S", 0, 1))),
      row(id("S", 0, 0), ref(s)), row(id("S", 0, 1), term("a")),
      row(id("S", 1), term("b")))
    for (const text of ["b", "ba", "baa"]) {
      expect(accepts(oracle, left, s, text)).toBe(true)
    }
    expect(accepts(oracle, left, s, "a")).toBe(false)
    expect(accepts(oracle, left, s, "")).toBe(false)
    const loop = grammar(s, row(s, ref(s)))
    expect(spansOf(oracle(algebra, loop, word("a")), s, 1)).toEqual([])
    const mutual = grammar(s, row(s, ref(a)),
      row(a, alt(id("A", 0), id("A", 1))),
      row(id("A", 0), ref(s)), row(id("A", 1), pureShape))
    expect(accepts(oracle, mutual, s, "")).toBe(true)
    expect(accepts(oracle, mutual, a, "")).toBe(true)
    const noBase = grammar(s, row(s, ref(a)), row(a, alt(id("A", 0))),
      row(id("A", 0), ref(s)))
    expect(accepts(oracle, noBase, s, "")).toBe(false)
    expect(accepts(oracle, noBase, a, "")).toBe(false)
  })

  it("indexes every defined node structurally and refuses bad queries",
    () => {
      const g = grammar(id("Missing"), row(s, term("a")),
        row(id("U", 2), pureShape))
      const decide = oracle(algebra, g, word("a"))
      expect(decide(q(id("U", 2), 1, 1))).toBe(true)
      expect(decide(q({ rule: "U", path: [...id("U", 2).path] }, 0, 0)))
        .toBe(true)
      expect(decide(q(id("U", 1), 0, 0))).toBe(false)
      expect(decide(q(id("U"), 0, 0))).toBe(false)
      expect(decide(q(id("Missing"), 0, 0))).toBe(false)
      expect(decide(q(s, 1, 0))).toBe(false)
      expect(decide(q(id("U", 2), 2, 2))).toBe(false)
      expect(decide(q(s, 0, 2))).toBe(false)
      expect(decide(q(s, 0, 1))).toBe(true)
    })

  it("two rows at one id give the union of their productions", () => {
    const g = grammar(s, row(s, term("a")), row(s, term("b")))
    expect(accepts(oracle, g, s, "a")).toBe(true)
    expect(accepts(oracle, g, s, "b")).toBe(true)
    expect(accepts(oracle, g, s, "c")).toBe(false)
  })

  it("tokens match by class whatever their payload, undefined too", () => {
    const g = grammar(s, row(s, term("a")))
    const decide = oracle(algebra, g, [tok("a", 0), tok("a", 1), tok("b")])
    expect(spansOf(decide, s, 3)).toEqual([[0, 1], [1, 2]])
    const input = [undefined, "x", undefined]
    const tokens = oracle(undefinedAlgebra, undefinedGrammar, input)
    expect(spansOf(tokens, s, 3)).toEqual([[0, 1], [2, 3]])
  })

  it("an empty lowered form derives nothing", () => {
    const decide = oracle(algebra, grammar(s), word(""))
    expect(decide(q(s, 0, 0))).toBe(false)
  })
})

// `S` comes first and `U/2`, a nullable node, second. Over one token,
// the out-of-range query (S, 1, 2) would land on U/2's empty span at 0
// under a cell index `(node · width + start) · width + end`.
it("an end past the input fails in every interface", () => {
  const g = grammar(s, row(s, term("a")), row(id("U", 2), pureShape))
  const input = word("a")
  const past = q(s, 1, 2)
  const table = derive(algebra, g, input)
  const bounded = search(algebra, g, input)
  expect(table.has(q(id("U", 2), 0, 0))).toBe(true)
  expect(table.has(past)).toBe(false)
  expect(Option.isNone(table.witness(past))).toBe(true)
  expect(table.expansions(past)).toEqual([])
  expect(bounded.derives(past)).toBe(false)
  expect(bounded.withinHeight(past, natural(10))).toBe(false)
})
