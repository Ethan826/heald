import { Option, Result } from "effect"
import { assert, expect, it } from "vitest"
import { as, zip } from "../../src/domain/Derived.ts"
import { many, map, oneOf, pure, type Grammar } from "../../src/domain/Grammar.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { check } from "../../src/features/check.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { classOf, id, natural, success, token } from "../catalog/expected.ts"

type Fault = Refusal<CodePoint, CodePointClass>
type Body = Grammar<CodePoint, CodePointClass, unknown>
const rules = fromList<CodePoint, CodePointClass, unknown>
const a = success(char("a"))
const x = success(char("x"))
const y = success(char("y"))
const unit = pure(0)
const fail = oneOf<CodePoint, CodePointClass, unknown>()
const undefinedAt = (name: string, rule: string, ...path: Array<number>): Fault =>
  ({ _tag: "UndefinedRule", name, site: id(rule, ...path) })
const foreignAt = (rule: string, ...path: Array<number>): Fault =>
  ({ _tag: "ForeignReference", name: "x", site: id(rule, ...path) })
const missingStart = (name: string): Fault => ({ _tag: "UndefinedStart", name })
const duplicateS: Fault = {
  _tag: "DuplicateRule", name: "S", positions: [natural(1), natural(3)],
}
const nonproductive = (rule: string, ...path: Array<number>): Fault =>
  ({ _tag: "Nonproductive", node: id(rule, ...path) })
const unreachable = (name: string): Fault => ({ _tag: "UnreachableRule", name })
const cycle = (...nodes: Array<ReturnType<typeof id>>): Fault =>
  ({ _tag: "LeftRecursion", cycle: nodes })

it("R1 orders duplicate names by first occurrence and retains every position", () => {
  const source = rules(() => [["T", unit], ["S", unit], ["S", unit],
    ["T", unit], ["T", unit]], "S")
  expect(check(codePoints, source)).toEqual(Result.fail([
    { _tag: "DuplicateRule", name: "T", positions: [0, 3, 4] },
    { _tag: "DuplicateRule", name: "S", positions: [1, 2] },
  ]))
})

it("R2 and K4c give the undefined reference occurrence", () => {
  expect(check(codePoints, rules(ref => [["S", ref("X")]], "S")))
    .toEqual(Result.fail([undefinedAt("X", "S")]))
  expect(check(codePoints, rules(ref => [["S", many(ref("X"))]], "S")))
    .toEqual(Result.fail([undefinedAt("X", "S", 0)]))
})

it("R3 uses the named start with one rule and with zero rules", () => {
  expect(check(codePoints, rules(() => [["S", unit]], "T")))
    .toEqual(Result.fail([missingStart("T")]))
  expect(check(codePoints, rules(() => [], "S")))
    .toEqual(Result.fail([missingStart("S")]))
})

const captureForeign = () => {
  const source = fromList<CodePoint, CodePointClass, number>(ref => [
    ["x", unit], ["y", map(ref("x"), value => value + 1)], ["captured", ref("x")],
  ], "y")
  const ref = source.lookup("captured")
  const body = source.lookup("y")
  assert(Option.isSome(ref) && Option.isSome(body))
  return { ref: ref.value, body: body.value }
}

it("K18 and R8 check ownership at the root and below a map", () => {
  const foreign = captureForeign()
  const source = (body: Body) => rules(() => [
    ["x", as(a, 1)], ["start", body],
  ], "start")
  expect(check(codePoints, source(foreign.ref)))
    .toEqual(Result.fail([foreignAt("start")]))
  expect(check(codePoints, source(foreign.body)))
    .toEqual(Result.fail([foreignAt("start", 0)]))
})

it("reports an undefined foreign reference in both lists", () => {
  const source = rules(() => [["start", captureForeign().ref]], "start")
  expect(check(codePoints, source)).toEqual(Result.fail([
    undefinedAt("x", "start"), foreignAt("start"),
  ]))
})

const nameCases = [
  [true, false, false, false], [false, true, false, false],
  [false, false, true, false], [false, false, false, true],
  [true, true, false, false], [true, false, true, false],
  [true, false, false, true], [false, true, true, false],
  [false, true, false, true], [false, false, true, true],
  [true, true, true, false], [true, true, false, true],
  [true, false, true, true], [false, true, true, true],
  [true, true, true, true],
]

it.each(nameCases)("names in order with duplicate=%s, undefined=%s, foreign=%s, start=%s",
  (duplicate, undefinedRule, foreign, start) => {
    const source = rules(ref => [
      ["x", unit], ["S", undefinedRule ? ref("X") : unit],
      ["F", foreign ? captureForeign().ref : unit],
      [duplicate ? "S" : "W", undefinedRule ? ref("Y") : unit],
    ], start ? "missing" : "S")
    const expected: Array<Fault> = [
      ...(duplicate ? [duplicateS] : []),
      ...(undefinedRule ? [undefinedAt("X", "S"),
        undefinedAt("Y", duplicate ? "S" : "W")] : []),
      ...(foreign ? [foreignAt("F")] : []),
      ...(start ? [missingStart("missing")] : []),
    ]
    expect(check(codePoints, source)).toEqual(Result.fail(expected))
  })

it("R4 stops at the first nonproductive occurrence along each path", () => {
  for (const dead of [fail, zip(fail, fail)]) {
    expect(check(codePoints, rules(() => [["S", oneOf(a, dead)]], "S")))
      .toEqual(Result.fail([nonproductive("S", 1)]))
  }
  const source = rules(ref => [["S", oneOf(a, ref("D"))], ["D", ref("D")]], "S")
  expect(check(codePoints, source)).toEqual(Result.fail([
    nonproductive("S", 1), nonproductive("D"), cycle(id("D")),
  ]))
})

it("R5 reaches from S and reports unreachable rules in source order", () => {
  const source = rules(ref => [
    ["W", unit], ["S", ref("V")], ["V", unit], ["U", unit],
  ], "S")
  expect(check(codePoints, source)).toEqual(Result.fail([
    unreachable("W"), unreachable("U"),
  ]))
})

it("R6 passes nullable prefixes and follows the recursive alternative's path", () => {
  for (const recursiveFirst of [true, false]) {
    const at = recursiveFirst ? 0 : 1
    const source = rules(ref => {
      const recursive = zip(ref("A"), zip(ref("S"), x))
      const choice = oneOf<CodePoint, CodePointClass, unknown>
      return [["S", recursiveFirst ? choice(recursive, y) : choice(y, recursive)],
        ["A", unit]]
    }, "S")
    expect(check(codePoints, source)).toEqual(Result.fail([
      cycle(id("S"), id("S", at), id("S", at, 1), id("S", at, 1, 0)),
    ]))
  }
  expect(check(codePoints, rules(() => [["S", many(unit)]], "S")))
    .toEqual(Result.fail([cycle(id("S"))]))
  const groups = rules(ref => [
    ["T", oneOf(ref("T"), ref("S"))], ["S", oneOf(ref("S"), a)],
  ], "T")
  expect(check(codePoints, groups)).toEqual(Result.fail([
    cycle(id("T"), id("T", 0)), cycle(id("S"), id("S", 0)),
  ]))
})

it.each([
  [true, false, false], [false, true, false], [false, false, true],
  [true, true, false], [true, false, true], [false, true, true],
  [true, true, true],
])("structure in order with dead=%s, unreachable=%s, cycle=%s", (dead, unused, loop) => {
  const body = oneOf(loop ? many(unit) : a, dead ? fail : unit)
  const source = rules(() => unused ? [["S", body], ["U", unit]] : [["S", body]], "S")
  const expected = [
    ...(dead ? [nonproductive("S", 1)] : []),
    ...(unused ? [unreachable("U")] : []),
    ...(loop ? [cycle(id("S", 0))] : []),
  ]
  expect(check(codePoints, source)).toEqual(Result.fail(expected))
})

it("stops at the first refusing stage and only calls its algebra operations", () => {
  const calls = new Set<string>()
  const algebra: typeof codePoints = {
    ...codePoints,
    witness: cls => { calls.add("witness"); return codePoints.witness(cls) },
    union: (l, r) => { calls.add("union"); return codePoints.union(l, r) },
    intersection: (l, r) => {
      calls.add("intersection")
      return codePoints.intersection(l, r)
    },
    equivalence: (l, r) => {
      calls.add("equivalence")
      return codePoints.equivalence(l, r)
    },
  }
  const names = rules(ref => [["S", oneOf(a, a, fail, ref("X"))]], "S")
  const structure = rules(() => [["S", oneOf(a, a, fail)]], "S")
  const conflict = rules(() => [["S", oneOf(a, a)]], "S")
  expect(check(algebra, names)).toEqual(Result.fail([undefinedAt("X", "S", 3)]))
  expect([...calls]).toEqual([])
  expect(check(algebra, structure)).toEqual(Result.fail([nonproductive("S", 2)]))
  expect([...calls]).toEqual(["witness"])
  expect(check(algebra, conflict)).toEqual(Result.fail([{
    _tag: "Conflict", node: id("S"), left: 0, right: 1, kind: "firstFirst",
    shared: { terminalClass: classOf("a"), endOfInput: false },
    witness: { _tag: "Token", token: 97 }, hint: Option.some(token("a")),
  }]))
  expect(calls).toEqual(new Set(["witness", "union", "intersection", "equivalence"]))
})
