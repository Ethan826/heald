import { Option, Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { many, oneOf, pure } from "../../src/domain/Grammar.ts"
import { ids, productions, shape } from "../../src/domain/Lowered.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { lower } from "../../src/features/lower.ts"
import { movedReferences } from "../support/moved-references.ts"
import { entry, id, prod, symbol } from "./expected.ts"

it("keeps reused occurrences and ids stable across edits to earlier rules",
  () => {
    const shared = pure(1)
    const repeated = oneOf(shared, shared)
    const before = lower(fromList(() => [
      ["A", pure(0)], ["B", repeated],
    ], "B"))
    const after = lower(fromList(() => [
      ["A", oneOf(pure(0), pure(2))], ["B", repeated],
    ], "B"))
    const want = [
      entry(id("B"), { _tag: "Alt", children: [id("B", 0), id("B", 1)] }),
      entry(id("B", 0), { _tag: "Pure" }),
      entry(id("B", 1), { _tag: "Pure" }),
    ]
    expect(before.nodes.slice(1)).toEqual(want)
    expect(after.nodes.slice(3)).toEqual(want)
    expect(productions(before).slice(1)).toEqual([
      prod(id("B"), 0, symbol(id("B", 0))),
      prod(id("B"), 1, symbol(id("B", 1))),
      prod(id("B", 0), 0), prod(id("B", 1), 0),
    ])
  })

it("M62 uses the first duplicate body and returns none for missing names",
  () => {
    const first = pure(1)
    const second = pure(2)
    const source = fromList(() => [["A", first], ["A", second]], "A")
    expect(first).not.toBe(second)
    const found = source.lookup("A")
    assert(Option.isSome(found))
    expect(found.value).toBe(first)
    expect(source.lookup("missing")).toEqual(Option.none())
  })

it("keeps duplicate roots and the hidden reference production", () => {
  const source = fromList<unknown, never, number>(ref => [
    ["A", pure(0)], ["A", ref("B")],
  ], "A")
  const result = lower(source)
  expect(result).toEqual({ start: id("A"), nodes: [
    entry(id("A"), { _tag: "Pure" }),
    entry(id("A"), { _tag: "Ref", owner: source.owner, target: id("B") }),
  ] })
  expect(ids(result)).toEqual([id("A"), id("A")])
  expect(shape(result, id("A"))).toEqual(Option.some({ _tag: "Pure" }))
  expect(productions(result)).toEqual([
    prod(id("A"), 0), prod(id("A"), 0, symbol(id("B"))),
  ])
})

it("keeps the declared start even for an empty or unclosed rule set", () => {
  expect(lower(fromList(() => [], "missing"))).toEqual({
    start: id("missing"), nodes: [],
  })
  expect(lower(fromList(() => [["A", pure(1)]], "missing"))).toEqual({
    start: id("missing"), nodes: [entry(id("A"), { _tag: "Pure" })],
  })
})

it("K4c preserves the missing target and original owner under repetition",
  () => {
    const source = fromList<unknown, never, unknown>(ref => [
      ["start", many(ref("X"))],
    ], "start")
    const result = lower(source)
    expect(result).toEqual({ start: id("start"), nodes: [
      entry(id("start"), { _tag: "Star", child: id("start", 0) }),
      entry(id("start", 0), {
        _tag: "Ref", owner: source.owner, target: id("X"),
      }),
    ] })
    const child = result.nodes[1]?.shape
    assert(Predicate.isTagged("Ref")(child))
    expect(child.owner).toBe(source.owner)
    expect(shape(result, id("X"))).toEqual(Option.none())
  })

it("lowers a self reference as a single leaf", () => {
  const source = fromList<unknown, never, number>(ref => [
    ["S", ref("S")],
  ], "S")
  expect(lower(source)).toEqual({ start: id("S"), nodes: [
    entry(id("S"), { _tag: "Ref", owner: source.owner, target: id("S") }),
  ] })
})

it("keeps both bare and nested moved references foreign", () => {
  const fixture = movedReferences()
  assert(Option.isSome(fixture))
  const { original, bare, mapped } = fixture.value
  const bareResult = lower(bare)
  const mappedResult = lower(mapped)
  for (const [result, path] of [
    [bareResult, id("start")], [mappedResult, id("start", 0)],
  ] as const) {
    const found = shape(result, path)
    assert(Option.isSome(found) && Predicate.isTagged("Ref")(found.value))
    expect(found.value).toEqual({
      _tag: "Ref", owner: original.owner, target: id("x"),
    })
    expect(found.value.owner).toBe(original.owner)
  }
  expect(ids(bareResult)).toEqual([id("start"), id("x"), id("x", 0)])
  expect(ids(mappedResult)).toEqual([
    id("start"), id("start", 0), id("x"), id("x", 0),
  ])
})
