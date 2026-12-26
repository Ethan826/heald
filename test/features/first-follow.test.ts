import { assert, expect, it, vi } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import { oneOf, pure } from "../../src/domain/Grammar.ts"
import type { ProductionSymbol } from "../../src/domain/Lowered.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { first, firstSeq, firstTable } from "../../src/features/first.ts"
import { follow, followOf, followTable } from "../../src/features/follow.ts"
import { lower } from "../../src/features/lower.ts"
import { char } from "../../src/format/chars.ts"
import { codePointsOf } from "../../src/format/codePoint.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { id, success, symbol } from "../catalog/expected.ts"
import { recursiveLookaheads } from "../catalog/first-follow-expected.ts"
import { recursive } from "../catalog/recursive.ts"
import type { RKind } from "../oracle/description.ts"
import {
  algebra, alt, cls, grammar, pureShape, ref, row, seq, star, term,
} from "../oracle/span-support.ts"

const a = id("A")
const b = id("B")
const s = id("S")
const d = id("D")
const x = id("X")
const u = id("U")
const terminal = (...kinds: ReadonlyArray<RKind>):
  ProductionSymbol<ReturnType<typeof cls>> =>
  ({ _tag: "Class", terminalClass: cls(...kinds) })
const look = (endOfInput: boolean, ...kinds: ReadonlyArray<RKind>) =>
  ({ terminalClass: cls(...kinds), endOfInput })
const classes = (text: string) => success(codePointsOf(text)).reduce(
  (previous, point) => codePoints.union(previous, codePoints.only(point)),
  codePoints.empty,
)

it("recursiveInheritedFollowers and all twelve exact FIRST and FOLLOW rows",
  () => {
    const lowered = lower(success(recursive()))
    const starts = firstTable(codePoints, lowered)
    const followers = followTable(codePoints, lowered)
    expect(starts.map(([node]) => node))
      .toEqual(recursiveLookaheads.map(([node]) => node))
    expect(followers.map(([node]) => node))
      .toEqual(recursiveLookaheads.map(([node]) => node))
    for (const [index, [node, before, after, end]] of
      recursiveLookaheads.entries()) {
      const start = starts[index]
      const follower = followers[index]
      assert(start !== undefined && follower !== undefined)
      const wanted = classes(before)
      const next = classes(after)
      expect(codePoints.equivalence(start[1], wanted)).toBe(true)
      expect(codePoints.equivalence(first(codePoints, lowered, node), wanted))
        .toBe(true)
      for (const found of [follower[1], follow(codePoints, lowered, node)]) {
        expect(codePoints.equivalence(found.terminalClass, next)).toBe(true)
        expect(found.endOfInput).toBe(end)
      }
    }
  })

it("firstSeq stops at a class, including the empty class", () => {
  const read = vi.fn(() => cls("a"))
  expect(firstSeq(algebra, () => true, read, [])).toEqual(cls())
  expect(firstSeq(algebra, () => true, read, [terminal(), terminal("b")]))
    .toEqual(cls())
  expect(firstSeq(algebra, () => true, read, [terminal("b"), symbol(a)]))
    .toEqual(cls("b"))
  expect(read).not.toHaveBeenCalled()
})

it("firstSeq reads only through the first nonnullable node", () => {
  const rhs = [symbol(a), symbol(b), terminal("c")]
  const read = (node: typeof a) => node === a ? cls("a") : cls("b")
  expect(firstSeq(algebra, () => true, read, rhs)).toEqual(cls("a", "b", "c"))
  expect(firstSeq(algebra, () => false, read, rhs)).toEqual(cls("a"))
  expect(firstSeq(algebra, (node) => node === a, read, rhs))
    .toEqual(cls("a", "b"))
})

it("firstSeq scans 100,000 nullable nodes without growing the stack", () => {
  const nodes = Array.from({ length: 100_000 }, (_, index) =>
    symbol(index % 2 === 0 ? a : b))
  const read = vi.fn((node: typeof a) => node === a ? cls("a") : cls("b"))
  expect(firstSeq(algebra, () => true, read, [...nodes, terminal("c")]))
    .toEqual(cls("a", "b", "c"))
  expect(read).toHaveBeenCalledTimes(100_000)
  read.mockClear()
  expect(firstSeq(algebra, () => true, read, [terminal("b"), ...nodes]))
    .toEqual(cls("b"))
  expect(read).not.toHaveBeenCalled()
})

it("firstNullablePrefix", () => {
  const empty = id("A", 0)
  const letter = id("A", 1)
  const form = grammar(s, row(s, seq(a, b)), row(a, alt(empty, letter)),
    row(empty, pureShape), row(letter, term("a")), row(b, term("b")))
  expect(first(algebra, form, s)).toEqual(cls("a", "b"))
})

it("firstAllAlternatives", () => {
  const choice = oneOf(success(char("a")), success(char("b")))
  const form = lower(fromList(() => [["S", choice]], "S"))
  expect(firstTable(codePoints, form)).toEqual([
    [s, classes("ab")], [id("S", 0), classes("a")], [id("S", 1), classes("b")],
  ])
})

it("firstRequestedNode", () => {
  const body = zip(pure(0), success(char("a")))
  const form = lower(fromList(() => [["S", body]], "S"))
  expect(first(codePoints, form, id("S"))).toEqual(classes("a"))
  expect(first(codePoints, form, id("S", 0))).toEqual(codePoints.empty)
  expect(first(codePoints, form, id("S", 1))).toEqual(classes("a"))
  expect(first(codePoints, form, id("S", 2))).toEqual(codePoints.empty)
})

it("firstReferenceChain", () => {
  const roots = Array.from({ length: 12 }, (_, index) =>
    id(`N${String(index + 1)}`))
  const rows = roots.map((node, index) => {
    const next = roots[index + 1]
    return row(node, next === undefined ? term("a") : ref(next))
  })
  const form = grammar(id("N1"), ...rows)
  expect(firstTable(algebra, form)).toEqual(roots.map(node => [node, cls("a")]))
})

it("followOf emits every node occurrence with its own suffix", () => {
  const tests = { nullable: () => true, first: () => cls("a") }
  const inherited = look(true, "b")
  expect(followOf(algebra, tests, inherited, [
    symbol(a), symbol(b), terminal("c"),
  ])).toEqual([[a, look(false, "a", "c")], [b, look(false, "c")]])
  expect(followOf(algebra, tests, inherited, [symbol(a), symbol(a)]))
    .toEqual([[a, look(true, "a", "b")], [a, look(true, "b")]])
  expect(followOf(algebra, tests, inherited, [])).toEqual([])
  expect(followOf(algebra, tests, inherited, [terminal("a"), terminal("b")]))
    .toEqual([])
  expect(followOf(algebra, tests, inherited, [symbol(a), terminal()]))
    .toEqual([[a, look(false)]])
  const prefix = Array.from({ length: 100_000 }, () => terminal("a"))
  expect(followOf(algebra, tests, inherited, [...prefix, symbol(a)]))
    .toEqual([[a, look(true, "b")]])
})

it("followSeedsEnd", () => {
  const choice = oneOf(pure(1), pure(2))
  const form = lower(fromList(() => [["S", choice]], "S"))
  expect(followTable(algebra, form)).toEqual([
    [s, look(true)], [id("S", 0), look(true)], [id("S", 1), look(true)],
  ])
})

it("followPreservesEnd", () => {
  const form = grammar(s, row(s, term("a")))
  expect(follow(algebra, form, id("S"))).toEqual(look(true))
})

it("only reachable productions contribute to FOLLOW", () => {
  const form = grammar(s, row(u, seq(a, b)), row(s, ref(a)),
    row(a, term("a")), row(b, term("b")))
  expect(followTable(algebra, form)).toEqual([
    [u, look(false)], [s, look(true)], [a, look(true)], [b, look(false)],
  ])
})

it("FOLLOW at a terminal suffix contains both tokens without end", () => {
  const form = grammar(s, row(s, seq(a, b)), row(a, term("a")),
    row(b, term("b", "c")))
  expect(follow(algebra, form, a)).toEqual(look(false, "b", "c"))
  expect(first(algebra, form, b)).toEqual(cls("b", "c"))
})

it("FIRST and FOLLOW keep both members of one code point class", () => {
  const both = classes("ab")
  const form = { start: s, nodes: [
    { id: s, shape: { _tag: "Seq", left: a, right: b } } as const,
    { id: a, shape: { _tag: "Pure" } } as const,
    { id: b, shape: { _tag: "Term", terminalClass: both } } as const,
  ] }
  const before = first(codePoints, form, s)
  const after = follow(codePoints, form, a)
  expect(codePoints.equivalence(before, both)).toBe(true)
  expect(codePoints.equivalence(after.terminalClass, both)).toBe(true)
  expect(after.endOfInput).toBe(false)
})

it("open forms retain defined rows and never redirect a missing reference",
  () => {
    const open = grammar(s, row(s, star(x)))
    expect(firstTable(algebra, open)).toEqual([[s, cls()]])
    expect(followTable(algebra, open)).toEqual([[s, look(true)]])
    expect(first(algebra, open, x)).toEqual(cls())
    expect(follow(algebra, open, x)).toEqual(look(false))
    const absent = grammar(x, row(s, ref(a)), row(a, term("a")))
    expect(followTable(algebra, absent))
      .toEqual([[s, look(false)], [a, look(false)]])
    const target = grammar(s, row(s, seq(x, b)), row(b, term("c")))
    expect(followTable(algebra, target))
      .toEqual([[s, look(true)], [b, look(true)]])
  })

it("duplicate rows keep their own FIRST and share all FOLLOW contributions",
  () => {
    const form = grammar(s, row(s, seq(d, b)), row(d, term("a")),
      row(id("D"), term("b")), row(b, term("c")))
    expect(firstTable(algebra, form)).toEqual(
      [[s, cls("a")], [d, cls("a")], [d, cls("b")], [b, cls("c")]])
    expect(followTable(algebra, form)).toEqual(
      [[s, look(true)], [d, look(false, "c")], [d, look(false, "c")],
        [b, look(true)]])
  })
