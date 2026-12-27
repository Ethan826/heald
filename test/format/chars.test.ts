import { assert, expect, expectTypeOf, it } from "vitest"
import { Option, Result } from "effect"
import type { Grammar } from "../../src/domain/Grammar.ts"
import { type Natural } from "../../src/domain/Natural.ts"
import {
  type CodePoint, type UnpairedSurrogate, codePointsOf,
} from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import {
  anyCodePoint, anyOf, asciiDigit, asciiLetter, char, hexDigit, noneOf,
  range, string, type CharProblem, type TextGrammar,
} from "../../src/format/chars.ts"
import { readWith } from "../support/source.ts"

const points = (text: string): ReadonlyArray<CodePoint> => {
  const result = codePointsOf(text)
  assert(Result.isSuccess(result))
  return result.success
}

const grammar = <A>(result: Result.Result<TextGrammar<A>, CharProblem>):
  TextGrammar<A> => {
  assert(Result.isSuccess(result))
  return result.success
}

const read = <A>(source: TextGrammar<A>, text: string) =>
  readWith(codePoints.member, source, points(text))

interface CharacterCase {
  readonly name: string
  readonly build: () => TextGrammar<CodePoint>
  readonly accepted: string
  readonly rejected: string
}

const cases: ReadonlyArray<CharacterCase> = [
  { name: "char BMP", build: () => grammar(char("a")),
    accepted: "a", rejected: "b" },
  { name: "char supplementary", build: () => grammar(char("𝄞")),
    accepted: "𝄞", rejected: "a" },
  { name: "range digits", build: () => grammar(range("0", "9")),
    accepted: "09", rejected: "/:" },
  { name: "range across surrogates",
    build: () => grammar(range("\ud7ff", "\ue000")),
    accepted: "\ud7ff\ue000", rejected: "\ud7fe\ue001" },
  { name: "anyOf", build: () => grammar(anyOf("ab𝄞")),
    accepted: "ab𝄞", rejected: "c" },
  { name: "anyOf duplicates", build: () => grammar(anyOf("aab")),
    accepted: "ab", rejected: "c" },
  { name: "noneOf", build: () => grammar(noneOf("ab")),
    accepted: "c𝄞", rejected: "ab" },
  { name: "noneOf empty", build: () => grammar(noneOf("")),
    accepted: "ab𝄞", rejected: "" },
  { name: "asciiDigit", build: () => asciiDigit,
    accepted: "09", rejected: "/:٠@A" },
  { name: "hexDigit", build: () => hexDigit,
    accepted: "09AFaf", rejected: "/:@G[g`g{٠é" },
  { name: "asciiLetter", build: () => asciiLetter,
    accepted: "AZaz", rejected: "@[`{09é" },
  { name: "anyCodePoint", build: () => anyCodePoint,
    accepted: "\u0000a𝄞\u{10ffff}", rejected: "" },
]

for (const { name, build, accepted, rejected } of cases) {
  it(`${name} matches exactly its class and consumes one point`, () => {
    const source = build()
    for (const text of accepted) {
      const value = text.codePointAt(0)
      expect(read(source, text)).toEqual(Option.some([{ value, left: [] }]))
      expect(read(source, text + "𝄞x")).toEqual(
        Option.some([{ value, left: [0x1d11e, 120] }]),
      )
    }
    for (const text of rejected) {
      expect(read(source, text)).toEqual(Option.some([]))
    }
    expect(read(source, "")).toEqual(Option.some([]))
  })
}

it("string matches the ordered sequence and yields the original text", () => {
  const source = grammar(string("a𝄞b"))
  expect(read(source, "a𝄞b")).toEqual(
    Option.some([{ value: "a𝄞b", left: [] }]),
  )
  expect(read(source, "a𝄞bx")).toEqual(
    Option.some([{ value: "a𝄞b", left: [120] }]),
  )
  for (const text of ["", "a", "a𝄞", "b𝄞a", "a𝄞c", "ab𝄞"]) {
    expect(read(source, text)).toEqual(Option.some([]))
  }
})

const expectLiteralBehavior = (scalars: ReadonlyArray<string>) => {
  const text = scalars.join("")
  const source = grammar(string(text))
  expect(read(source, text)).toEqual(Option.some([{ value: text, left: [] }]))
  expect(read(source, text + "x"))
    .toEqual(Option.some([{ value: text, left: [120] }]))
  for (let index = 0; index < scalars.length; index += 1) {
    const prefix = scalars.slice(0, index).join("")
    const altered = prefix + "x" + scalars.slice(index + 1).join("")
    expect(read(source, prefix)).toEqual(Option.some([]))
    expect(read(source, altered)).toEqual(Option.some([]))
  }
}

it("keeps literal values, leftovers and refusals for lengths 0 to 9", () => {
  const scalars = Array.from("𝄞abcdefgh")
  for (let length = 0; length <= scalars.length; length += 1) {
    expectLiteralBehavior(scalars.slice(0, length))
  }
})

it("keeps literal values, leftovers and refusals for repeated scalars", () => {
  expectLiteralBehavior(Array.from("a𝄞a"))
})

it("empty string is a pure node and leaves every input untouched", () => {
  const source = grammar(string(""))
  expect(source).toEqual({ _tag: "Pure", value: "" })
  expect(read(source, "")).toEqual(Option.some([{ value: "", left: [] }]))
  expect(read(source, "𝄞")).toEqual(
    Option.some([{ value: "", left: [0x1d11e] }]),
  )
})

it("builds classes from 100,000 distinct points without stack growth", () => {
  const text = Array.from({ length: 100_000 }, (_, index) =>
    String.fromCodePoint(0x10000 + 2 * (99_999 - index))).join("")
  for (const build of [anyOf, noneOf]) {
    expect(() => grammar(build(text))).not.toThrow()
    const source = grammar(build(text))
    for (const offset of [0, 1, 199_998, 199_999]) {
      const value = 0x10000 + offset
      const accepts = (offset % 2 === 0) === (build === anyOf)
      expect(read(source, String.fromCodePoint(value)))
        .toEqual(Option.some(accepts ? [{ value, left: [] }] : []))
    }
  }
}, 30_000)

const malformed = (
  helper: string, argument: string, text: string, unit: number, index: number,
) => ({
  _tag: "MalformedArgument", helper, argument, text,
  surrogate: { _tag: "UnpairedSurrogate", unit, index },
})
const countProblem = (
  helper: string, argument: string, text: string, count: number,
) => ({ _tag: "NotOneCodePoint", helper, argument, text, count })

const refusals = [
  { run: () => char(""), expected: countProblem("char", "text", "", 0) },
  { run: () => char("ab"), expected: countProblem("char", "text", "ab", 2) },
  { run: () => char("a𝄞"),
    expected: countProblem("char", "text", "a𝄞", 2) },
  { run: () => char("ab\ud800"),
    expected: malformed("char", "text", "ab\ud800", 0xd800, 2) },
  { run: () => char("\ud800"),
    expected: malformed("char", "text", "\ud800", 0xd800, 0) },
  { run: () => string("a\udc00"),
    expected: malformed("string", "text", "a\udc00", 0xdc00, 1) },
  { run: () => range("9", "0"),
    expected: { _tag: "ReversedRange", first: 57, last: 48 } },
  { run: () => range("ab", "c"),
    expected: countProblem("range", "first", "ab", 2) },
  { run: () => range("a", "bc"),
    expected: countProblem("range", "last", "bc", 2) },
  { run: () => range("a", "\ud800"),
    expected: malformed("range", "last", "\ud800", 0xd800, 0) },
  { run: () => range("ab", "\ud800"),
    expected: countProblem("range", "first", "ab", 2) },
  { run: () => range("\ud800", "bc"),
    expected: malformed("range", "first", "\ud800", 0xd800, 0) },
  { run: () => anyOf(""),
    expected: { _tag: "EmptySet", helper: "anyOf", text: "" } },
  { run: () => anyOf("a\ud800"),
    expected: malformed("anyOf", "text", "a\ud800", 0xd800, 1) },
  { run: () => noneOf("a\ud800"),
    expected: malformed("noneOf", "text", "a\ud800", 0xd800, 1) },
]

for (const [index, { run, expected }] of refusals.entries()) {
  const { _tag: tag } = expected
  it(`refusal ${String(index + 1)}: ${tag}`, () => {
    expect(run()).toEqual(Result.fail(expected))
  })
}

it("Result.all composes grammars and preserves the first refusal", () => {
  const combined = Result.all([char("a"), string("𝄞")])
  assert(Result.isSuccess(combined))
  const [first, second] = combined.success
  expect(read(first, "a")).toEqual(Option.some([{ value: 97, left: [] }]))
  expect(read(second, "𝄞")).toEqual(
    Option.some([{ value: "𝄞", left: [] }]),
  )
  expect(Result.all([char(""), anyOf("")])).toEqual(
    Result.fail(countProblem("char", "text", "", 0)),
  )
})

it("Result.gen composes grammars and preserves the first refusal", () => {
  const combined = Result.gen(function*() {
    const first = yield* char("a")
    const second = yield* string("𝄞")
    return { first, second }
  })
  assert(Result.isSuccess(combined))
  expect(read(combined.success.first, "a")).toEqual(
    Option.some([{ value: 97, left: [] }]),
  )
  expect(read(combined.success.second, "𝄞")).toEqual(
    Option.some([{ value: "𝄞", left: [] }]),
  )
  const failed = Result.gen(function*() {
    const first = yield* char("")
    const second = yield* anyOf("")
    return [first, second]
  })
  expect(failed).toEqual(Result.fail(countProblem("char", "text", "", 0)))
})

it("freezes all helper problems and their nested surrogate records", () => {
  for (const { run } of refusals) {
    const result: Result.Result<unknown, CharProblem> = run()
    assert(Result.isFailure(result))
    const problem = result.failure
    expect(Object.isFrozen(problem)).toBe(true)
    const control = Object.fromEntries(Object.entries(problem))
    expect(Reflect.set(control, "_tag", "changed")).toBe(true)
    expect(Reflect.set(problem, "_tag", "changed")).toBe(false)
    if ("surrogate" in problem) {
      const surrogate = problem.surrogate
      expect(Object.isFrozen(surrogate)).toBe(true)
      const copy = Object.fromEntries(Object.entries(surrogate))
      expect(Reflect.set(copy, "unit", 0)).toBe(true)
      expect(Reflect.set(surrogate, "unit", 0)).toBe(false)
    }
  }
})

it("helper types retain all refusal fields and exact result values", () => {
  type Argument = "text" | "first" | "last"
  expectTypeOf<CharProblem>().toEqualTypeOf<
    | { readonly _tag: "MalformedArgument"; readonly helper: string;
        readonly argument: Argument; readonly text: string;
        readonly surrogate: UnpairedSurrogate }
    | { readonly _tag: "NotOneCodePoint"; readonly helper: "char" | "range";
        readonly argument: Argument; readonly text: string;
        readonly count: Natural }
    | { readonly _tag: "ReversedRange"; readonly first: CodePoint;
        readonly last: CodePoint }
    | { readonly _tag: "EmptySet"; readonly helper: "anyOf";
        readonly text: string }
  >()
  expectTypeOf<TextGrammar<string>>()
    .toEqualTypeOf<Grammar<CodePoint, CodePointClass, string>>()
  type CharacterResult = Result.Result<TextGrammar<CodePoint>, CharProblem>
  expectTypeOf(char).toEqualTypeOf<(text: string) => CharacterResult>()
  expectTypeOf(anyOf).toEqualTypeOf<typeof char>()
  expectTypeOf(noneOf).toEqualTypeOf<typeof char>()
  expectTypeOf(range).toEqualTypeOf<
    (first: string, last: string) => CharacterResult
  >()
  expectTypeOf(string).toEqualTypeOf<
    (text: string) => Result.Result<TextGrammar<string>, CharProblem>
  >()
  expectTypeOf(asciiDigit).toEqualTypeOf<TextGrammar<CodePoint>>()
  expectTypeOf(hexDigit).toEqualTypeOf<TextGrammar<CodePoint>>()
  expectTypeOf(asciiLetter).toEqualTypeOf<TextGrammar<CodePoint>>()
  expectTypeOf(anyCodePoint).toEqualTypeOf<TextGrammar<CodePoint>>()
})
