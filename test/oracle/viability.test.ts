import { Option } from "effect"
import { assert, expect, it } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import { nodeSymbol, classSymbol } from "./evidence-support.ts"
import { wordsThrough } from "./inputs.ts"
import {
  algebra, alt, cls, grammar, id, pureShape, ref, row, seq, star, term,
  tok, word, q, undefinedAlgebra, undefinedGrammar,
} from "./span-support.ts"
import {
  S, A, B, C, D, a, b, c, epsilon, abc, long, continuation, accepted,
} from "./viable-fixtures.ts"
import { productivity, viability } from "./viable.ts"

it("a terminal-leading dead cycle has no continuation", () => {
  continuation(grammar(S, row(S, seq(a, D)), row(D, seq(b, D)),
    row(a, term("a")), row(b, term("b"))), "a", undefined)
})

it("a productive self cycle has exactly the singleton nonempty prefix",
  () => {
    for (const choice of [alt(S, a), alt(a, S)]) {
      const source = grammar(S, row(S, choice), row(a, term("a")))
      continuation(source, "a", "")
      continuation(source, "aa", undefined)
      continuation(source, "b", undefined)
    }
  })

it("left recursion admits repeated a but not b", () => {
  const source = grammar(S, row(S, alt(A, epsilon)), row(A, seq(S, a)),
    row(a, term("a")), row(epsilon, pureShape))
  for (const prefix of ["a", "aa", "aaa"]) continuation(source, prefix, "")
  continuation(source, "b", undefined)
})

it("nullable repetition admits only the empty prefix", () => {
  const source = grammar(S, row(S, star(epsilon)), row(epsilon, pureShape))
  continuation(source, "", "")
  continuation(source, "a", undefined)
})

it("continuations can be longer than the enumeration bound", () => {
  continuation(long, "aaaaa", "aaaaaaaaaaa")
  const eight = grammar(D, row(a, term("a")), row(A, seq(a, a)),
    row(B, seq(A, A)), row(D, seq(B, B)))
  continuation(eight, "aaaaa", "aaa")
})

it("a nullable first symbol admits zero-length splits", () => {
  const source = grammar(S, row(S, seq(A, b)), row(A, alt(epsilon, a)),
    row(epsilon, pureShape), row(a, term("a")), row(b, term("b")))
  continuation(source, "b", "")
  continuation(source, "a", "b")
})

it("a nonshortest span and later split may be necessary", () => {
  const source = grammar(S, row(S, seq(A, c)), row(A, alt(a, B)),
    row(B, seq(a, b)), row(a, term("a")), row(b, term("b")), row(c, term("c")))
  continuation(source, "ab", "c")
  continuation(source, "abc", "")
  continuation(source, "acb", undefined)
})

it("a prefix inside a symbol needs a productive suffix", () => {
  const source = grammar(S, row(S, alt(B, b)), row(B, seq(a, D)),
    row(a, term("a")), row(b, term("b")), row(D, ref(D)))
  continuation(source, "", "b")
  continuation(source, "b", "")
  continuation(source, "a", undefined)
})

it("end of input is membership and b is the next terminal", () => {
  const source = grammar(S, row(S, seq(a, A)), row(A, alt(epsilon, b)),
    row(a, term("a")), row(b, term("b")), row(epsilon, pureShape))
  expect(derive(algebra, source, word("a")).has(q(S, 0, 1))).toBe(true)
  continuation(source, "ab", "")
  continuation(source, "aa", undefined)
  continuation(source, "bb", undefined)
})

it("O2: ab is viable even when enumeration finds no members", () => {
  const inputs = wordsThrough(word("abc"), natural(2))
  expect(inputs).toHaveLength(13)
  for (const input of inputs) {
    expect(derive(algebra, abc, input).has(q(S, 0, input.length))).toBe(false)
  }
  continuation(abc, "aa", undefined)
  continuation(abc, "ab", "c")
  continuation(abc, "ac", undefined)
})

it("a context admits a and b after its leading token, but not c", () => {
  const source = grammar(S, row(S, alt(B, C)), row(B, seq(id("x"), id("Ab"))),
    row(C, seq(id("y"), id("Ac"))), row(id("Ab"), seq(A, b)),
    row(id("Ac"), seq(A, c)), row(A, alt(a, epsilon)),
    row(a, term("a")), row(b, term("b")), row(c, term("c")),
    row(id("x"), term("d")), row(id("y"), term("b")),
    row(epsilon, pureShape))
  continuation(source, "da", "b")
  continuation(source, "db", "")
  continuation(source, "dc", undefined)
  continuation(source, "dd", undefined)
})

it("absent nodes, empty forms and absent starts give none", () => {
  const missing = id("missing")
  const source = grammar(S, row(A, pureShape))
  continuation(grammar(S), "", undefined)
  continuation(source, "", undefined)
  continuation(grammar(S, row(S, ref(missing))), "", undefined)
  continuation(grammar(S, row(S, alt(missing, A)), row(A, pureShape)), "", "")
})

it("structural ids and unreachable paths have independent answers", () => {
  const one = id("S", 0)
  const two = id("S", 1)
  const source = grammar(S, row(S, pureShape), row(one, term("a")),
    row(two, term("b")))
  const prod = productivity(source, algebra)
  expect(accepted(source, one, [], prod.node(id("S", 0)))).toEqual(word("a"))
  const table = viability(source, algebra, word("b"))
  expect(table.node({ node: one, offset: zero })).toEqual(Option.none())
  expect(accepted(source, two, word("b"),
    table.node({ node: id("S", 1), offset: zero }))).toEqual([])
})

it("sequence and node queries agree at middle, end and past-end offsets",
  () => {
    const source = grammar(S, row(S, seq(A, b)), row(A, term("a")),
      row(b, term("b")))
    const prefix = word("ca")
    const table = viability(source, algebra, prefix)
    const symbols = [nodeSymbol(A), classSymbol(cls("b"))]
    const offsets: ReadonlyArray<readonly [number, string]> =
      [[1, "b"], [2, "ab"]]
    for (const [offset, rest] of offsets) {
      const query = { offset: natural(offset), symbols }
      const answer = table.sequence(query)
      expect(answer).toEqual(table.node({ node: S, offset: query.offset }))
      expect(accepted(source, S, prefix.slice(offset), answer))
        .toEqual(word(rest))
    }
    expect(table.sequence({ symbols, offset: zero })).toEqual(Option.none())
    expect(table.sequence({ symbols, offset: natural(3) }))
      .toEqual(Option.none())
    expect(table.node({ node: S, offset: natural(3) })).toEqual(Option.none())
  })

it("payload and undefined membership preserve the supplied prefix", () => {
  const token = tok("a", 7)
  const prefix = [token]
  const result = viability(abc, algebra, prefix)
  const answer = result.node({ node: S, offset: zero })
  expect(accepted(abc, S, prefix, answer)).toEqual(word("bc"))
  expect(Object.isFrozen(token)).toBe(false)
  expect(viability(undefinedGrammar, undefinedAlgebra, [undefined])
    .node({ node: undefinedGrammar.start, offset: zero }))
    .toEqual(Option.some([]))
})

it("node witnesses are frozen and the prefix is snapshotted", () => {
  const prefix = [tok("a")]
  const table = viability(abc, algebra, prefix)
  const query = { node: S, offset: zero }
  const first = table.node(query)
  assert(Option.isSome(first))
  prefix[0] = tok("c")
  const second = table.node(query)
  assert(Option.isSome(second))
  expect(second.value).toBe(first.value)
  expect(Object.isFrozen(table)).toBe(true)
  expect(Object.isFrozen(first)).toBe(true)
  expect(Object.isFrozen(first.value)).toBe(true)
})

it("the first viability witness survives later alternatives", () => {
  const source = grammar(S, row(S, alt(B, A)), row(A, seq(a, b)),
    row(B, ref(C)), row(C, ref(a)), row(a, term("a")), row(b, term("b")))
  continuation(source, "a", "b")
})

it("sequence queries are stack safe over 100,000 symbols", () => {
  const source = grammar(S, row(S, pureShape), row(a, term("a")))
  const table = viability(source, algebra, word("a"))
  const symbols = [nodeSymbol(a),
    ...Array.from({ length: 99_999 }, () => nodeSymbol(S))]
  expect(() => {
    expect(table.sequence({ symbols, offset: zero })).toEqual(Option.some([]))
  }).not.toThrow()
})
