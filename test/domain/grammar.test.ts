import { Array as Arr, Match, Option } from "effect"
import { describe, expect, it } from "vitest"
import { fail } from "../../src/domain/Derived.ts"
import {
  label, many, map, oneOf, pure, terminal, zipWith,
} from "../../src/domain/Grammar.ts"
import { fromList } from "../../src/domain/Rules.ts"
import type { TestGrammar } from "../support/rules.ts"
import { type KindClass, read, type Token, token } from "../support/source.ts"

const first = token("a", "first")
const second = token("a", "second")
const other = token("b")
const acceptsA = terminal<Token, KindClass>(["a"])

describe("the primitive grammar (5.1)", () => {
  it("yields the original terminal and consumes one", () => {
    const result = read(acceptsA, [first, other])
    expect(result).toEqual(Option.some([{ value: first, left: [other] }]))
    const match = Option.flatMap(result, Arr.head)
    const yielded = Option.map(match, ({ value }) => value)
    expect(yielded.pipe(Option.getOrNull)).toBe(first)
    expect(read(acceptsA, [other])).toEqual(Option.some([]))
    expect(read(acceptsA, [])).toEqual(Option.some([]))
  })

  it("keeps all alternatives in order, including repeats", () => {
    const repeated = pure("first")
    const alternatives = oneOf(repeated, pure("second"), repeated)
    expect(read(alternatives, [])).toEqual(Option.some([
      { value: "first", left: [] }, { value: "second", left: [] },
      { value: "first", left: [] },
    ]))
  })

  it("yields repeated values in input order and fail matches nothing", () => {
    const source = oneOf(fail, many(acceptsA))
    expect(read(source, [first, second, other])).toEqual(Option.some([
      { value: [], left: [first, second, other] },
      { value: [first], left: [second, other] },
      { value: [first, second], left: [other] },
    ]))
    expect(read(fail, [])).toEqual(Option.some([]))
  })

  it("distinguishes giving up from a completed search with no matches", () => {
    const recursive = fromList<Token, KindClass, number>(
      (ref) => [["x", ref("x")]], "x",
    )
    const loop = Option.flatMap(recursive.root(), (root) =>
      read(root, [], recursive.rules, 1))
    expect(loop).toEqual(Option.none())
    expect(read(many(pure(1)), [])).toEqual(Option.none())
    expect(read(acceptsA, [])).toEqual(Option.some([]))
  })
})

describe("K20 node freezing", () => {
  const ref = fromList<Token, KindClass, number>(
    (reference) => [["ref", reference("x")], ["x", pure(1)]], "ref",
  )
  type Case = readonly [string, Option.Option<TestGrammar<unknown>>]
  const nodes: ReadonlyArray<Case> = [
    ["terminal", Option.some(acceptsA)],
    ["pure", Option.some(pure(1))],
    ["map", Option.some(map(acceptsA, (value) => value.text))],
    ["zipWith", Option.some(zipWith(acceptsA, acceptsA, (left) => left))],
    ["oneOf", Option.some(oneOf(acceptsA, acceptsA))],
    ["many", Option.some(many(acceptsA))],
    ["label", Option.some(label(acceptsA, "a token"))],
    ["refNode", ref.root()],
  ]

  it.each(nodes)("rejects changes to the node from %s", (name, candidate) => {
    expect(Option.isSome(candidate), name).toBe(true)
    Option.map(candidate, (node) => {
      const input = [first, second]
      const before = read(node, input, ref.rules, 1)
      expect(Reflect.set(node, "_tag", "Changed")).toBe(false)
      expect(read(node, input, ref.rules, 1)).toEqual(before)
    })
  })

  it("rejects replacement of an alternative in the stored array", () => {
    const source = oneOf(pure(1), pure(2))
    Match.value(source).pipe(
      Match.tag("OneOf", ({ alternatives }) => {
        expect(Reflect.set(alternatives, 0, pure(0))).toBe(false)
      }),
      Match.exhaustive,
    )
    expect(read(source, [])).toEqual(Option.some([
      { value: 1, left: [] }, { value: 2, left: [] },
    ]))
  })
})
