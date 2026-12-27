import { Option, Predicate } from "effect"
import { assert, expect, it } from "vitest"
import {
  productions, type Lowered, type Production,
} from "../../src/domain/Lowered.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import type {
  KindClass, RepresentativeClass,
} from "../../src/domain/TerminalAlgebra.ts"
import { natural, prod, symbol } from "../catalog/expected.ts"
import {
  A, B, C, D, E, N, R, S, X, a, b, dead, empty, followCases as cases,
  lateCycleRows, suffix, times,
} from "./context-fixtures.ts"
import { acceptsContext } from "./context-witness.ts"
import { contextOracle, hole, type Marked } from "./context.ts"
import type { RKind, Token } from "./description.ts"
import { rewriteContexts } from "./rewriting.ts"
import {
  algebra, alt, grammar, id, pureShape, ref, row, seq, star, term, tok,
  undefinedAlgebra,
} from "./span-support.ts"
import { counted } from "./work.ts"

const end: Lookahead<never> = { _tag: "EndOfInput" }
const token = <T>(token: T): { readonly _tag: "Token"; readonly token: T } =>
  ({ _tag: "Token", token })
const samples: ReadonlyArray<Lookahead<Token<RKind>>> =
  [token(tok("a")), token(tok("b")), token(tok("c")), end]

const nameOf = (lookahead: Lookahead<Token<RKind>>) =>
  Predicate.isTagged(lookahead, "Token") ? lookahead.token.kind : "end"

it.each(cases)("finds exact FOLLOW for %s", (_name, form, node, expected) => {
  const oracle = contextOracle(algebra, form)
  const actual = samples.flatMap(lookahead => Option.isSome(
    oracle.context(node, lookahead))
    ? [nameOf(lookahead)] : [])
  expect(actual).toEqual(expected)
})

it("keeps undefined distinct from end of input", () => {
  const terminalClass = undefinedAlgebra.only(undefined)
  const form: Lowered<RepresentativeClass<string | undefined>> = {
    start: S,
    nodes: [
      { id: S, shape: { _tag: "Seq", left: N, right: E } },
      { id: N, shape: { _tag: "Pure" } },
      { id: E, shape: { _tag: "Term", terminalClass } },
    ],
  }
  const oracle = contextOracle(undefinedAlgebra, form)
  const found = oracle.context(N, token(undefined))
  assert(Option.isSome(found))
  expect(found.value.word(natural(2)))
    .toEqual(Option.some([hole, token(undefined)]))
  expect(oracle.context(N, end)).toEqual(Option.none())
})

it("preserves the requested lookahead object's payload and identity", () => {
  const payload = tok("a", 77)
  const context = contextOracle(algebra, suffix).context(N, token(payload))
  assert(Option.isSome(context))
  const marked = context.value.word(natural(2))
  assert(Option.isSome(marked))
  const next = marked.value.at(1)
  assert(next !== undefined && Predicate.isTagged(next, "Token"))
  expect(next.token).toBe(payload)
})

it("checks marked words at stars, undefined nodes and nullable nodes", () => {
  const many = grammar(S, row(S, star(A)), a)
  const missing = grammar(S, row(S, ref(X)))
  const letter = token(tok("a"))
  expect(acceptsContext(algebra, many, S, end, [letter, hole])).toBe(true)
  expect(acceptsContext(algebra, many, S, end, [hole])).toBe(true)
  expect(acceptsContext(algebra, missing, X, end, [hole])).toBe(true)
  expect(acceptsContext(algebra, suffix, N, letter, [hole, letter])).toBe(true)
  expect(acceptsContext(algebra, suffix, N, letter, [letter])).toBe(false)
  const nullable = grammar(S, row(S, ref(N)), empty)
  expect(acceptsContext(algebra, nullable, N, end, [hole])).toBe(true)
  expect(acceptsContext(algebra, nullable, N, end, [])).toBe(false)
})

it("refuses each invalid witness condition independently", () => {
  const letter = token(tok("a"))
  const twice = grammar(S, row(S, seq(N, N)), empty)
  expect(acceptsContext(algebra, twice, N, end, [hole])).toBe(true)
  expect(acceptsContext(algebra, twice, N, end, [hole, hole])).toBe(false)
  const either = grammar(S, row(S, seq(N, E)), empty, row(E, term("a", "b")))
  expect(acceptsContext(algebra, either, N, letter, [hole, letter])).toBe(true)
  expect(acceptsContext(algebra, either, N, letter, [hole, token(tok("b"))]))
    .toBe(false)
  const optional = grammar(S, row(S, seq(N, E)), empty, row(E, alt(A, X)),
    a, row(X, pureShape))
  expect(acceptsContext(algebra, optional, N, end, [hole])).toBe(true)
  expect(acceptsContext(algebra, optional, N, end, [hole, letter])).toBe(false)
  expect(acceptsContext(algebra, suffix, N, letter, [hole, letter, letter]))
    .toBe(false)
})

it("refuses a second hole after the correct next token", () => {
  const form = grammar(S, row(S, seq(N, R)), row(R, seq(B, N)), b, empty)
  const next = token(tok("b"))
  expect(acceptsContext(algebra, form, N, next, [hole, next])).toBe(true)
  expect(acceptsContext(algebra, form, N, next, [hole, next, hole])).toBe(false)
})

it("refuses a hole in an ordinary terminal class", () => {
  const form = grammar(S, row(S, term("a")), empty)
  expect(acceptsContext(algebra, form, N, end, [hole])).toBe(false)
})

it("refuses an ordinary token in place of a hole", () => {
  const form = grammar(S, row(S, seq(N, N)), row(N, ref(N)))
  const next = token(tok("a"))
  expect(acceptsContext(algebra, form, N, next, [hole, next])).toBe(false)
})

it.each(["0", "1", "2"])("keeps witness rows distinct from rule %s", rule => {
  const target = id(rule)
  const form = grammar(S, row(S, seq(N, target)), empty, row(target, term("a")))
  const next = token(tok("a"))
  expect(acceptsContext(algebra, form, N, next, [hole, next])).toBe(true)
  expect(acceptsContext(algebra, form, N, end, [hole])).toBe(false)
})

const doubleRows = (depth: number, last: Parameters<typeof row>[1]) => [
  ...Array.from({ length: depth }, (_, index) => {
    const next = id("double", index + 1)
    return row(id("double", index), seq(next, next))
  }),
  row(id("double", depth), last),
]

it("checks the word budget before walking and eliminates empty links", () => {
  const found = (last: Parameters<typeof row>[1]) => contextOracle(algebra,
    grammar(S, row(S, seq(id("double", 0), N)), ...doubleRows(60, last), empty))
    .context(N, end)
  const huge = found(term("a"))
  assert(Option.isSome(huge))
  expect(counted(() => huge.value.word(natural(12))))
    .toEqual({ result: Option.none(), steps: 0 })
  const small = found(pureShape)
  assert(Option.isSome(small))
  expect(counted(() => small.value.word(natural(12))))
    .toEqual({ result: Option.some([hole]), steps: 1 })
})

it("eliminates empty links to the right of the hole", () => {
  const form = grammar(S, row(S, seq(N, id("double", 0))),
    ...doubleRows(60, pureShape), empty)
  const found = contextOracle(algebra, form).context(N, end)
  assert(Option.isSome(found))
  expect(counted(() => found.value.word(natural(12))))
    .toEqual({ result: Option.some([hole]), steps: 1 })
})

it("rejects a saturated length at the largest budget without walking", () => {
  const form = grammar(S, row(S, seq(N, id("double", 0))),
    ...doubleRows(20, term("a")), empty)
  const found = contextOracle(algebra, form).context(N, token(tok("a")))
  assert(Option.isSome(found))
  const measured = counted(() => found.value.word(natural(1_000_000)))
  expect(Option.isNone(measured.result)).toBe(true)
  expect(measured.steps).toBe(0)
})

it("counts joins and links with an inclusive, repeatable budget", () => {
  const leaf = contextOracle(algebra, grammar(S, row(S, ref(X))))
  expect(counted(() => Option.isSome(leaf.context(X, end))))
    .toEqual({ result: true, steps: 6 })
  const oracle = contextOracle(algebra, grammar(id("prefix", 0),
    ...times(2, N), a, empty))
  const found = oracle.context(N, end)
  assert(Option.isSome(found))
  const letter = token(tok("a"))
  const marked: ReadonlyArray<Marked<Token<RKind>>> = [letter, letter, hole]
  for (const attempt of [1, 2]) {
    expect(counted(() => found.value.word(natural(3))), String(attempt))
      .toEqual({ result: Option.some(marked), steps: 5 })
    expect(found.value.word(natural(2))).toEqual(Option.none())
  }
})

it("predicts by RHS language and exact FOLLOW of nullable alternatives", () => {
  const form = grammar(S,
    row(S, alt(X, R)), row(X, term("a")), row(R, seq(A, B)),
    row(A, alt(E, C)), row(E, pureShape), row(C, term("c")), b)
  const check = (lowered: ReturnType<typeof grammar>, node: typeof S,
    index: number, expected: ReadonlyArray<RKind | "end">) => {
    const production = productions(lowered).find(candidate =>
      candidate.node === node && candidate.index === index)
    assert(production !== undefined)
    expect(predictions(lowered, production)).toEqual(expected)
  }
  check(form, S, 0, ["a"])
  check(form, S, 1, ["b", "c"])
  check(form, A, 0, ["b"])
  const nullable = grammar(S, row(S, ref(N)), empty)
  check(nullable, S, 0, ["end"])
  check(nullable, N, 0, ["end"])
  check(grammar(S, a, row(S, term("a"))), A, 0, ["a"])
  check(grammar(S, row(A, pureShape), row(S, term("a"))), A, 0, [])
  check(grammar(S, row(A, term("b")), row(S, term("a"))), A, 0, ["b"])
  check(grammar(S, row(S, seq(B, D)), b, dead), S, 0, [])
  expect(predictions(form, prod(S, 0, symbol(id("Probe")), symbol(id("Mark")))))
    .toEqual([])
})

const predictions = (form: ReturnType<typeof grammar>,
  production: Production<KindClass<RKind>>) => {
  const oracle = contextOracle(algebra, form)
  return samples.flatMap(lookahead => oracle.predicts(production, lookahead)
    ? [nameOf(lookahead)] : [])
}

it("predicts through a cycle that needs more rounds than rows", () => {
  const form = grammar(S, ...lateCycleRows(B), b)
  expect(predictions(form, prod(S, 0, symbol(id("T1")))))
    .toEqual(["b", "end"])
})

it("rewrites up to the exact symbol and distinct-form limits", () => {
  const rewrite = (
    form: ReturnType<typeof grammar>, symbols: number, forms: number,
  ) => rewriteContexts(algebra, form, [tok("a")], { symbols, forms })
  // These use no trailing epsilon symbol in the three- and four-token forms.
  const three = grammar(id("prefix", 0), ...times(2, A), a)
  const four = grammar(id("prefix", 0), ...times(3, A), a)
  expect(rewrite(three, 3, 100).closed).toBe(true)
  expect(rewrite(four, 3, 100).closed).toBe(false)
  const duplicate = grammar(S, row(S, alt(A, A)), a)
  expect(counted(() => rewrite(duplicate, 1, 3).closed))
    .toEqual({ result: true, steps: 3 })
  expect(rewrite(duplicate, 1, 2).closed).toBe(false)
  const middle = grammar(S, row(S, seq(A, R)), row(R, seq(X, B)),
    row(X, ref(N)), a, b)
  expect(rewriteContexts(algebra, middle, [tok("a"), tok("b")],
    { symbols: 3, forms: 100 }).shows(N, token(tok("b", 2)))).toBe(true)
})

it("shows no context from a sentential form with a second node", () => {
  const form = grammar(S, row(S, seq(N, R)), row(R, seq(A, D)), a, dead, empty)
  const next = tok("a")
  const rewritten = rewriteContexts(algebra, form, [next],
    { symbols: 3, forms: 100 })
  expect(rewritten.closed).toBe(true)
  expect(rewritten.shows(N, token(next))).toBe(false)
})
