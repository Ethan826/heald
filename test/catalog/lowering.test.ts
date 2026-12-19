import { assert, expect, expectTypeOf, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import {
  label, many, map, oneOf, pure, terminal, type Grammar,
} from "../../src/domain/Grammar.ts"
import {
  productions, shapeProductions, type Lowered,
} from "../../src/domain/Lowered.ts"
import { define, fromList } from "../../src/domain/Rules.ts"
import { zero } from "../../src/domain/Natural.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"
import { asciiDigits, codePoints } from "../../src/format/codePoints.ts"
import { lower, lowerAlts, lowerExpr } from "../../src/features/lower.ts"
import { numbers } from "./numbers.ts"
import { entry, id, natural, prod, success, symbol, term, token } from
  "./expected.ts"

it("M29 retains record order and a heterogeneous nonfirst start", () => {
  const source = success(numbers())
  const result = lower(source)
  expectTypeOf(result).toEqualTypeOf<Lowered<CodePointClass>>()
  expect(result.start).toEqual(id("list"))
  expect(result.nodes).toEqual([
    entry(id("num"), { _tag: "Map", child: id("num", 0) }),
    entry(id("num", 0), {
      _tag: "Seq", left: id("num", 0, 0), right: id("num", 0, 1),
    }),
    entry(id("num", 0, 0), {
      _tag: "Term", terminalClass: asciiDigits,
    }),
    entry(id("num", 0, 1), { _tag: "Star", child: id("num", 0, 1, 0) }),
    entry(id("num", 0, 1, 0), {
      _tag: "Term", terminalClass: asciiDigits,
    }),
    ...listNodes(source.owner),
  ])
})

// The complete list body expands between, sepBy, optional and sepBy1.
const listNodes = (owner: import("../../src/domain/Owner.ts").Owner) => {
  const list = (...path: Array<number>) => id("list", ...path)
  const ref = { _tag: "Ref" as const, owner, target: id("num") }
  return [
    entry(list(), { _tag: "Seq", left: list(0), right: list(1) }),
    entry(list(0), term("[")),
    entry(list(1), { _tag: "Seq", left: list(1, 0), right: list(1, 1) }),
    entry(list(1, 0), { _tag: "Map", child: list(1, 0, 0) }),
    entry(list(1, 0, 0), {
      _tag: "Alt", children: [list(1, 0, 0, 0), list(1, 0, 0, 1)],
    }),
    entry(list(1, 0, 0, 0), { _tag: "Map", child: list(1, 0, 0, 0, 0) }),
    entry(list(1, 0, 0, 0, 0), {
      _tag: "Seq", left: list(1, 0, 0, 0, 0, 0),
      right: list(1, 0, 0, 0, 0, 1),
    }),
    entry(list(1, 0, 0, 0, 0, 0), ref),
    entry(list(1, 0, 0, 0, 0, 1), {
      _tag: "Star", child: list(1, 0, 0, 0, 0, 1, 0),
    }),
    entry(list(1, 0, 0, 0, 0, 1, 0), {
      _tag: "Seq", left: list(1, 0, 0, 0, 0, 1, 0, 0),
      right: list(1, 0, 0, 0, 0, 1, 0, 1),
    }),
    entry(list(1, 0, 0, 0, 0, 1, 0, 0), term(",")),
    entry(list(1, 0, 0, 0, 0, 1, 0, 1), ref),
    entry(list(1, 0, 0, 1), { _tag: "Pure" }),
    entry(list(1, 1), term("]")),
  ]
}

it("M29 preserves list order and verbatim unusual names", () => {
  const pair = fromList(() => [["first", pure(1)], ["second", pure(2)]],
    "second")
  expect(lower(pair)).toEqual({ start: id("second"), nodes: [
    entry(id("first"), { _tag: "Pure" }),
    entry(id("second"), { _tag: "Pure" }),
  ] })
  const source = fromList(() => [
    ["", pure(1)], ["a/b", pure(2)], ["é", pure(3)],
  ], "a/b")
  expect(lower(source)).toEqual({ start: id("a/b"), nodes: [
    entry(id(""), { _tag: "Pure" }),
    entry(id("a/b"), { _tag: "Pure" }),
    entry(id("é"), { _tag: "Pure" }),
  ] })
  const record = define<unknown, never, { text: number; "2": number }>()(
    () => ({ text: pure(1), "2": pure(2) }), "text",
  )
  expect(lower(record)).toEqual({ start: id("text"), nodes: [
    entry(id("2"), { _tag: "Pure" }), entry(id("text"), { _tag: "Pure" }),
  ] })
})

it("M30 keeps left then right in nodes and sequence productions", () => {
  const source = zip(success(char("a")), success(char("b")))
  const root = id("S")
  const left = id("S", 0)
  const right = id("S", 1)
  const result = lower(fromList(() => [["S", source]], "S"))
  expect(result).toEqual({ start: root, nodes: [
    entry(root, { _tag: "Seq", left, right }),
    entry(left, term("a")), entry(right, term("b")),
  ] })
  expect(productions(result)).toEqual([
    prod(root, 0, symbol(left), symbol(right)),
    prod(left, 0, token("a")), prod(right, 0, token("b")),
  ])
})

it("M1b emits all nested alternatives and their descendants in preorder",
  () => {
    const source = oneOf(pure(1), oneOf(pure(2), map(pure("3"), Number),
      pure(4)), pure(5))
    const root = id("S")
    const first = id("S", 0)
    const second = id("S", 1)
    const third = id("S", 2)
    const innerFirst = id("S", 1, 0)
    const innerSecond = id("S", 1, 1)
    const innerThird = id("S", 1, 2)
    const mapped = id("S", 1, 1, 0)
    const nodes = [
      entry(root, { _tag: "Alt", children: [first, second, third] }),
      entry(first, { _tag: "Pure" }),
      entry(second, {
        _tag: "Alt", children: [innerFirst, innerSecond, innerThird],
      }),
      entry(innerFirst, { _tag: "Pure" }),
      entry(innerSecond, { _tag: "Map", child: mapped }),
      entry(mapped, { _tag: "Pure" }),
      entry(innerThird, { _tag: "Pure" }),
      entry(third, { _tag: "Pure" }),
    ]
    expect(lowerExpr("S", [], source)).toEqual(nodes)
    const result = lower(fromList(() => [["S", source]], "S"))
    expect(result).toEqual({ start: root, nodes })
    expect(productions(result)).toEqual([
      prod(root, 0, symbol(first)), prod(root, 1, symbol(second)),
      prod(root, 2, symbol(third)), prod(first, 0),
      prod(second, 0, symbol(innerFirst)),
      prod(second, 1, symbol(innerSecond)),
      prod(second, 2, symbol(innerThird)),
      prod(innerFirst, 0), prod(innerSecond, 0, symbol(mapped)),
      prod(mapped, 0), prod(innerThird, 0), prod(third, 0),
    ])
  })

it("M1a lowers three alternatives from a supplied prefix and index", () => {
  const prefix = [natural(7)]
  const alternatives = [pure(1), map(pure("2"), Number), pure(3)]
  expect(lowerAlts("S", prefix, natural(2), alternatives)).toEqual([
    entry(id("S", 7, 2), { _tag: "Pure" }),
    entry(id("S", 7, 3), { _tag: "Map", child: id("S", 7, 3, 0) }),
    entry(id("S", 7, 3, 0), { _tag: "Pure" }),
    entry(id("S", 7, 4), { _tag: "Pure" }),
  ])
})

it("lowers empty and single alternatives without an enclosing node", () => {
  expect(lowerAlts("S", [zero], natural(3), [])).toEqual([])
  expect(lowerAlts("S", [], zero, [pure(1)])).toEqual([
    entry(id("S", 0), { _tag: "Pure" }),
  ])
  expect(lowerExpr("S", [natural(3)], oneOf())).toEqual([
    entry(id("S", 3), { _tag: "Alt", children: [] }),
  ])
  expect(lowerExpr("S", [], pure(1))).toEqual([
    entry(id("S"), { _tag: "Pure" }),
  ])
})

it("M65 gives each alternative its own zero-based production", () => {
  const result = lowerExpr("S", [], oneOf(pure(1), pure(2)))
  const root = result[0]
  assert(root !== undefined)
  expect(shapeProductions(root.id, root.shape)).toEqual([
    prod(id("S"), 0, symbol(id("S", 0))),
    prod(id("S"), 1, symbol(id("S", 1))),
  ])
})

it("M66 preserves wrapper shapes and all global star productions", () => {
  const root = id("S")
  const star = id("S", 0)
  const child = id("S", 0, 0)
  const source = label(many(terminal(codePoints.empty)), "empty")
  const result = lower(fromList(() => [["S", source]], "S"))
  expect(result.nodes).toEqual([
    entry(root, { _tag: "Label", label: "empty", child: star }),
    entry(star, { _tag: "Star", child }),
    entry(child, { _tag: "Term", terminalClass: codePoints.empty }),
  ])
  expect(productions(result)).toEqual([
    prod(root, 0, symbol(star)), prod(star, 0),
    prod(star, 1, symbol(child), symbol(star)),
    prod(child, 0, { _tag: "Class", terminalClass: codePoints.empty }),
  ])
  const nullable = lower(fromList(() => [["S", many(pure(0))]], "S"))
  expect(nullable.nodes).toEqual([
    entry(root, { _tag: "Star", child: star }),
    entry(star, { _tag: "Pure" }),
  ])
  expect(productions(nullable)).toEqual([
    prod(root, 0), prod(root, 1, symbol(star), symbol(root)), prod(star, 0),
  ])
  expect(productions(lower(fromList(() => [["S", oneOf()]], "S"))))
    .toEqual([])
})

it("preserves an undefined terminal class and its exact generic type", () => {
  const source: Grammar<string, undefined, string> = terminal(undefined)
  const result = lower(fromList(() => [["S", source]], "S"))
  expectTypeOf(result).toEqualTypeOf<Lowered<undefined>>()
  expectTypeOf(lowerExpr("S", [], source))
    .toEqualTypeOf<Lowered<undefined>["nodes"]>()
  expectTypeOf(lowerAlts("S", [], zero, [source]))
    .toEqualTypeOf<Lowered<undefined>["nodes"]>()
  expect(result.nodes).toEqual([
    entry(id("S"), { _tag: "Term", terminalClass: undefined }),
  ])
  expect(result.nodes[0]?.shape).toHaveProperty("terminalClass", undefined)
})
