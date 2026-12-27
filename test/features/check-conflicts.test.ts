import { Array as Arr, Option, Predicate, Result } from "effect"
import { assert, expect, it } from "vitest"
import { optional, zip } from "../../src/domain/Derived.ts"
import { label, many, oneOf, pure, terminal, type Grammar } from "../../src/domain/Grammar.ts"
import type { Lowered, Production, ProductionSymbol } from "../../src/domain/Lowered.ts"
import type { ConflictKind, Lookahead, Refusal } from "../../src/domain/Refusal.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { kinds, representatives } from "../../src/domain/TerminalAlgebra.ts"
import { check, conflictKind, conflictsOf, predict } from "../../src/features/check.ts"
import { lower } from "../../src/features/lower.ts"
import { char } from "../../src/format/chars.ts"
import { codePointsOf, type CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { entry, id, natural, success, symbol, token } from "../catalog/expected.ts"
import { factoring } from "../catalog/factoring.ts"

type Body = Grammar<CodePoint, CodePointClass, unknown>
type Conflict = Extract<Refusal<CodePoint, CodePointClass>, { _tag: "Conflict" }>
const rules = fromList<CodePoint, CodePointClass, unknown>
const letter = (s: string) => success(char(s))
const a = letter("a")
const b = letter("b")
const x = letter("x")
const y = letter("y")
const classOf = (text: string) => Arr.reduce(success(codePointsOf(text)),
  codePoints.empty, (cls, point) => codePoints.union(cls, codePoints.only(point)))
const end: Lookahead<CodePoint> = { _tag: "EndOfInput" }
const at = (text: string): Lookahead<CodePoint> => {
  const point = Arr.head(success(codePointsOf(text)))
  assert(Option.isSome(point))
  return { _tag: "Token", token: point.value }
}
const firstFirst = "firstFirst"
const firstFollow = "firstFollow"
const followFollow = "followFollow"
const clash = (
  node: ReturnType<typeof id>, left: number, right: number,
  kind: ConflictKind, text: string, witness: Lookahead<CodePoint>,
  hint = Option.none<ProductionSymbol<CodePointClass>>(),
): Conflict => ({
  _tag: "Conflict", node, left: natural(left), right: natural(right), kind,
  shared: {
    terminalClass: classOf(text), endOfInput: Predicate.isTagged(witness, "EndOfInput"),
  },
  witness, hint,
})
const checkBody = (body: Body) => check(codePoints, rules(() => [["S", body]], "S"))
const production = (...rhs: Array<ProductionSymbol<CodePointClass>>):
  Production<CodePointClass> => ({ node: id("S"), index: natural(0), rhs })

const tests = {
  nullable: (node: ReturnType<typeof id>) => node.rule !== "Z",
  first: (node: ReturnType<typeof id>) =>
    classOf(node.rule === "X" ? "a" : node.rule === "Y" ? "b" : "d"),
  follow: () => ({ terminalClass: classOf("e"), endOfInput: true }),
}

it("predict reads supplied tests and joins FOLLOW only for a nullable side", () => {
  const cases: ReadonlyArray<readonly [Production<CodePointClass>, string, boolean]> = [
    [production(), "e", true],
    [production(symbol(id("Z"))), "d", false],
    [production(symbol(id("X"))), "ae", true],
    [production(symbol(id("X")), symbol(id("Y")), token("c"), symbol(id("Z"))),
      "abc", false],
  ]
  for (const [body, text, endOfInput] of cases) {
    expect(predict(codePoints, tests, body))
      .toEqual({ terminalClass: classOf(text), endOfInput })
  }
})

it("predict reads 100,000 nullable symbols without growing the call stack", () => {
  const node = symbol(id("X"))
  const rhs = Array.from({ length: 100_000 }, () => node)
  expect(predict(codePoints, tests, { ...production(), rhs }))
    .toEqual({ terminalClass: classOf("ae"), endOfInput: true })
})

it("conflictKind checks all nullability cases and FIRST overlap in both orders", () => {
  const nullable = production(symbol(id("X")))
  const overlapping = production(token("a"))
  const disjoint = production(token("b"))
  expect(conflictKind(codePoints, tests, nullable, nullable)).toBe(followFollow)
  expect(conflictKind(codePoints, tests, overlapping, disjoint)).toBe(firstFirst)
  expect(conflictKind(codePoints, tests, nullable, overlapping)).toBe(firstFirst)
  expect(conflictKind(codePoints, tests, overlapping, nullable)).toBe(firstFirst)
  expect(conflictKind(codePoints, tests, nullable, disjoint)).toBe(firstFollow)
  expect(conflictKind(codePoints, tests, disjoint, nullable)).toBe(firstFollow)
})

it("K9 distinguishes empty alternatives, FIRST overlap and token plus end", () => {
  expect(checkBody(oneOf(pure(1), pure(2)))).toEqual(Result.fail([
    clash(id("S"), 0, 1, followFollow, "", end),
  ]))
  expect(checkBody(oneOf<CodePoint, CodePointClass, unknown>(a, optional(a))))
    .toEqual(Result.fail([clash(id("S"), 0, 1, firstFirst, "a", at("a"))]))
  expect(checkBody(zip(oneOf(pure(1), pure(2)), optional(a))))
    .toEqual(Result.fail([clash(id("S", 0), 0, 1, followFollow, "a", end)]))
})

it("reports FIRST/FOLLOW at a referenced choice and at implicit star alternatives", () => {
  const source = rules(ref => [
    ["S", zip(ref("A"), a)], ["A", oneOf(a, pure(0))],
  ], "S")
  expect(check(codePoints, source)).toEqual(Result.fail([
    clash(id("A"), 0, 1, firstFollow, "a", at("a")),
  ]))
  expect(checkBody(zip(many(a), a))).toEqual(Result.fail([
    clash(id("S", 0), 0, 1, firstFollow, "a", at("a")),
  ]))
})

it("enumerates all pairs with whole intersections before a nested conflict", () => {
  const cls = (text: string) => terminal<CodePoint, CodePointClass>(classOf(text))
  const choice = oneOf<CodePoint, CodePointClass, unknown>(
    cls("ab"), cls("bc"), cls("abc"), zip(x, oneOf(y, y)),
  )
  expect(checkBody(choice)).toEqual(Result.fail([
    clash(id("S"), 0, 1, firstFirst, "b", at("b")),
    clash(id("S"), 0, 2, firstFirst, "ab", at("a")),
    clash(id("S"), 1, 2, firstFirst, "bc", at("b")),
    clash(id("S", 3, 1), 0, 1, firstFirst, "y", at("y"), Option.some(token("y"))),
  ]))
  expect(checkBody(oneOf(a, b, b, a))).toEqual(Result.fail([
    clash(id("S"), 0, 3, firstFirst, "a", at("a"), Option.some(token("a"))),
    clash(id("S"), 1, 2, firstFirst, "b", at("b"), Option.some(token("b"))),
  ]))
  const form = rules(() => [["S", oneOf(cls(""), a, a)]], "S")
  expect(conflictsOf(codePoints, lower(form))).toEqual([
    clash(id("S"), 1, 2, firstFirst, "a", at("a"), Option.some(token("a"))),
  ])
})

it("K3 keeps the configured sample and the left intersection representative", () => {
  interface Letter { readonly kind: "a" | "b" }
  const aSample: Letter = { kind: "a" }
  const b1: Letter = { kind: "b" }
  const b2: Letter = { kind: "b" }
  const alphabet = success(kinds({
    kinds: ["b", "a"], samples: { a: aSample, b: b1 },
    kindOf: (value: Letter) => value.kind,
  }))
  const representative = representatives<Letter>((l, r) => l.kind === r.kind)
  const all = alphabet.satisfyKind(() => true)
  const left = representative.union(representative.only(aSample), representative.only(b1))
  const right = representative.only(b2)
  const form = <C>(l: C, r: C): Lowered<C> => ({
    start: id("S"), nodes: [
      entry(id("S"), { _tag: "Alt", children: [id("S", 0), id("S", 1)] }),
      entry(id("S", 0), { _tag: "Term", terminalClass: l }),
      entry(id("S", 1), { _tag: "Term", terminalClass: r }),
    ],
  })
  const kindFaults = conflictsOf(alphabet, form(all, all))
  const representativeFaults = conflictsOf(representative, form(left, right))
  const expected = <C>(terminalClass: C, hint: Option.Option<ProductionSymbol<C>>) => [{
    _tag: "Conflict", node: id("S"), left: 0, right: 1, kind: firstFirst,
    shared: { terminalClass, endOfInput: false }, witness: { _tag: "Token", token: b1 },
    hint,
  }]
  expect(kindFaults).toEqual(expected(all, Option.some({
    _tag: "Class", terminalClass: all,
  })))
  expect(representativeFaults).toEqual(expected(representative.only(b1), Option.none()))
  for (const faults of [kindFaults, representativeFaults]) {
    const [fault] = faults
    assert(Predicate.isTagged(fault, "Conflict") &&
      Predicate.isTagged(fault.witness, "Token"))
    expect(fault.witness.token).toBe(b1)
  }
})

it("K15 keeps the left lead when equivalent classes have different token order", () => {
  const alphabet = representatives<string>((left, right) => left === right)
  const left = alphabet.union(alphabet.only("a"), alphabet.only("b"))
  const right = alphabet.union(alphabet.only("b"), alphabet.only("a"))
  const source = fromList(() => [["S", oneOf(terminal(left), terminal(right))]], "S")
  const answer = check(alphabet, source)
  assert(Result.isFailure(answer))
  expect(answer.failure).toEqual([{
    _tag: "Conflict", node: id("S"), left: 0, right: 1, kind: firstFirst,
    shared: { terminalClass: left, endOfInput: false },
    witness: { _tag: "Token", token: "a" },
    hint: Option.some({ _tag: "Class", terminalClass: left }),
  }])
  const [fault] = answer.failure
  assert(Predicate.isTagged(fault, "Conflict") && Option.isSome(fault.hint))
  assert(Predicate.isTagged(fault.hint.value, "Class"))
  expect(fault.hint.value.terminalClass).toBe(left)
})

it("K15 hints at the original play index and accepts the factored form", () => {
  const { conflicting, factored } = success(factoring())
  expect(check(codePoints, conflicting)).toEqual(Result.fail([
    clash(id("play"), 1, 2, firstFirst, "K", at("K"), Option.some(token("K"))),
  ]))
  expect(Result.isSuccess(check(codePoints, factored))).toBe(true)
})

it("K15 distinguishes equal leads, equivalent FIRST classes and nullable leads", () => {
  const distinct = rules(ref => [
    ["S", oneOf(ref("A"), ref("B"))], ["A", a], ["B", a],
  ], "S")
  const same = rules(ref => [
    ["S", oneOf(zip(ref("A"), x), zip(ref("A"), y))], ["A", a],
  ], "S")
  const nullable = (tail: boolean) => rules(ref => [
    ["S", tail
      ? oneOf<CodePoint, CodePointClass, unknown>(
        zip(ref("A"), letter("c")), zip(ref("A"), zip(letter("c"), letter("d"))),
      )
      : oneOf<CodePoint, CodePointClass, unknown>(zip(ref("A"), pure(1)), pure(2))],
    ["A", pure(0)],
  ], "S")
  expect(check(codePoints, distinct)).toEqual(Result.fail([
    clash(id("S"), 0, 1, firstFirst, "a", at("a")),
  ]))
  expect(check(codePoints, same)).toEqual(Result.fail([
    clash(id("S"), 0, 1, firstFirst, "a", at("a"), Option.some(symbol(id("A")))),
  ]))
  expect(checkBody(oneOf(label(zip(letter("K"), x), "kx"), zip(letter("K"), y))))
    .toEqual(Result.fail([
      clash(id("S"), 0, 1, firstFirst, "K", at("K"), Option.some(token("K"))),
    ]))
  expect(check(codePoints, nullable(false))).toEqual(Result.fail([
    clash(id("S"), 0, 1, followFollow, "", end),
  ]))
  expect(check(codePoints, nullable(true))).toEqual(Result.fail([
    clash(id("S"), 0, 1, firstFirst, "c", at("c")),
  ]))
})

it("reports a late conflict and a conflict between long alternatives", () => {
  const prefix = (letter: Body, tail: Body): Body =>
    Array.from({ length: 7 }, () => letter).reduceRight<Body>(
      (rest, next) => zip(next, rest), tail,
    )
  expect(checkBody(prefix(letter("p"), zip(oneOf(a, pure(0)), a))))
    .toEqual(Result.fail([
      clash(id("S", 1, 1, 1, 1, 1, 1, 1, 0), 0, 1, firstFollow, "a", at("a")),
    ]))
  expect(checkBody(oneOf(zip(a, prefix(letter("q"), x)), zip(a, prefix(letter("q"), y)))))
    .toEqual(Result.fail([
      clash(id("S"), 0, 1, firstFirst, "a", at("a"), Option.some(token("a"))),
    ]))
})

it("repeated IDs use each row's productions and the first row's hint", () => {
  const first = lower(rules(() => [["S", oneOf(a, a)]], "S"))
  const second = lower(rules(() => [["S", oneOf(b, b)]], "S"))
  const [a0, a1, a2] = first.nodes
  const [b0] = second.nodes
  assert(a0 && a1 && a2 && Predicate.isTagged(b0?.shape, "Alt"))
  const form = { start: first.start, nodes: [
    a0, a1, a2,
    entry(b0.id, { _tag: "Alt", children: [id("B", 0), id("B", 1)] }),
    entry(id("B", 0), { _tag: "Term", terminalClass: classOf("b") }),
    entry(id("B", 1), { _tag: "Term", terminalClass: classOf("b") }),
  ] }
  const hint = Option.some(token("a"))
  const actual = conflictsOf(codePoints, form)
  expect(actual).toEqual([
    clash(id("S"), 0, 1, firstFirst, "a", at("a"), hint),
    clash(id("S"), 0, 1, firstFirst, "b", at("b"), hint),
  ])
  const [left, right] = actual
  assert(Predicate.isTagged(left, "Conflict") && Predicate.isTagged(right, "Conflict"))
  expect(left.node).toBe(a0.id)
  expect(right.node).toBe(b0.id)
})
