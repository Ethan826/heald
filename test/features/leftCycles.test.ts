import { Option } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import { optional, zip } from "../../src/domain/Derived.ts"
import { many, oneOf, pure } from "../../src/domain/Grammar.ts"
import type {
  Lowered, NodeId, ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import { fromList } from "../../src/domain/Rules.ts"
import {
  leftCallsOf, leftCycles, leftHeads, leftReach, shortestCycle,
} from "../../src/features/leftCycles.ts"
import { lower } from "../../src/features/lower.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { id, success, symbol, token } from "../catalog/expected.ts"
import { recursive } from "../catalog/recursive.ts"
import { alt, grammar, pureShape, ref, row } from "../oracle/span-support.ts"

const a = id("A")
const b = id("B")
const c = id("C")
const d = id("D")
const s = id("S")
const z = id("Z")
const y = id("Y")
const w = id("W")
const p = id("P")
const q = id("Q")
const r = id("R")
const t = id("T")
const x = id("X")
const nullable = () => true
const letter = success(char("a"))

const hidden = (swapped: boolean) =>
  lower(fromList<CodePoint, CodePointClass, unknown>(reference => {
    const branch = zip(reference("A"),
      zip(reference("S"), success(char("x"))))
    const other = success(char("y"))
    return [
      ["S", swapped ? oneOf<CodePoint, CodePointClass, unknown>(other, branch)
        : oneOf<CodePoint, CodePointClass, unknown>(branch, other)],
      ["A", pure(0)],
    ]
  }, "S"))

it("K8 hiddenLeftRecursion", () => {
  expect(leftCycles(hidden(false))).toEqual([
    [s, id("S", 0), id("S", 0, 1), id("S", 0, 1, 0)],
  ])
})

it("K8 secondAlternative on both direct-call paths", () => {
  const form = hidden(true)
  expect(leftCycles(form)).toEqual([
    [s, id("S", 1), id("S", 1, 1), id("S", 1, 1, 0)],
  ])
  expect(leftCallsOf(form, () => false, s))
    .toEqual([id("S", 0), id("S", 1)])
  expect(shortestCycle(form, node => node.rule === "A" ||
    (node.rule === "S" && node.path.length === 2 &&
      node.path[1] === 0), s)).toEqual(Option.some([
    s, id("S", 1), id("S", 1, 1), id("S", 1, 1, 0),
  ]))
})

it("leftHeads passes nullable nodes and stops even at an empty class", () => {
  const rhs = [symbol(a), symbol(b), symbol(c)]
  expect(leftHeads(node => node === a, rhs)).toEqual([a, b])
  expect(leftHeads(nullable, rhs)).toEqual([a, b, c])
  expect(leftHeads(nullable, [symbol(a), token("a"), symbol(c)]))
    .toEqual([a])
  expect(leftHeads<CodePointClass>(nullable, [symbol(a), {
    _tag: "Class", terminalClass: codePoints.empty,
  }, symbol(c)])).toEqual([a])
  expect(leftHeads(nullable, [symbol(a), symbol(a)])).toEqual([a, a])
})

it("leftCallsOf keeps first structurally equal ids in production order", () => {
  const form = grammar(s, row(s, alt(b, a, id("B"))))
  const calls = leftCallsOf(form, nullable, id("S"))
  expect(calls).toEqual([b, a])
  expect(calls[0]).toBe(b)
  expect(leftCallsOf(form, nullable, x)).toEqual([])
})

it("leftReach orders sets by first position and follows a chain", () => {
  expect(leftReach(hidden(false))[0]).toEqual([s, [
    s, id("S", 0), id("S", 0, 0), id("S", 0, 1), id("S", 0, 1, 0),
    id("S", 1), a,
  ]])
  const chain = grammar(a, row(a, ref(b)), row(b, ref(c)), row(c, pureShape))
  expect(leftReach(chain)).toEqual([[a, [b, c]], [b, [c]], [c, []]])
})

it("shortestCycle starts at the requested inner node", () => {
  const inner = id("S", 0, 1)
  const form = hidden(false)
  const isNullable = (node: NodeId) => node.rule === "A" ||
    (node.rule === "S" && node.path.length === 2 && node.path[1] === 0)
  expect(shortestCycle(form, isNullable, inner)).toEqual(Option.some([
    inner, id("S", 0, 1, 0), s, id("S", 0),
  ]))
  const none = Option.none()
  const frozen = Object.isFrozen(none)
  expect(shortestCycle(form, isNullable, a)).toBe(none)
  expect(Object.isFrozen(none)).toBe(frozen)
})

it("shortest ties use call order and include unreachable cyclic groups", () => {
  const form = grammar(w, row(z, alt(c, b, a)), row(a, ref(z)),
    row(b, ref(z)), row(c, ref(d)), row(d, ref(z)), row(y, ref(w)),
    row(w, ref(y)))
  expect(leftCycles(form)).toEqual([[z, b], [y, w]])
})

it("one-way reachability keeps two groups separate", () => {
  const form = grammar(p, row(p, ref(q)), row(q, alt(p, r)),
    row(r, ref(t)), row(t, ref(r)))
  expect(leftCycles(form)).toEqual([[p, q], [r, t]])
})

it("the first path to each new node wins", () => {
  const form = grammar(z, row(z, alt(b, a)), row(a, ref(d)),
    row(b, ref(d)), row(d, ref(z)))
  expect(leftCycles(form)).toEqual([[z, b, d]])
})

it("only nullable repetitions left-call their root", () => {
  const overPure = lower(fromList(() => [["S", many(pure(0))]], "S"))
  const overOptional = lower(fromList(() => [
    ["S", many(optional(letter))],
  ], "S"))
  const overLetter = lower(fromList(() => [["S", many(letter)]], "S"))
  expect(leftCycles(overPure)).toEqual([[s]])
  expect(leftCycles(overOptional)).toEqual([[s]])
  expect(leftCycles(overLetter)).toEqual([])
})

it("right recursion and nonnullable prefixes have no left cycle", () => {
  const right = lower(fromList<CodePoint, CodePointClass, unknown>(ref => [
    ["S", oneOf<CodePoint, CodePointClass, unknown>(
      zip(letter, ref("S")), pure(0),
    )],
  ], "S"))
  const guarded = lower(fromList<CodePoint, CodePointClass, unknown>(ref => [
    ["S", oneOf<CodePoint, CodePointClass, unknown>(
      zip(ref("A"), ref("S")), success(char("y")),
    )],
    ["A", letter],
  ], "S"))
  expect(leftCycles(lower(success(recursive())))).toEqual([])
  expect(leftCycles(right)).toEqual([])
  expect(leftCycles(guarded)).toEqual([])
})

it("duplicate rows share calls and use the first leader position", () => {
  const otherA = id("A")
  expect(leftCycles(grammar(a, row(a, ref(a)), row(otherA, pureShape))))
    .toEqual([[a], [otherA]])
  const pureRow = row(a, pureShape)
  const callingRow = row(otherA, ref(b))
  const back = row(b, ref(a))
  for (const form of [
    grammar(a, pureRow, callingRow, back),
    grammar(a, callingRow, back, pureRow),
  ]) expect(leftCycles(form)).toEqual([[a, b], [a, b]])
})

it("extra id fields do not affect equality or replace first representatives",
  () => {
    const called = { ...b, extra: "edge" }
    const defined = { ...b, extra: "row" }
    const form = grammar(a, row(a, ref(called)), row(defined, ref(id("A"))))
    const [cycle] = leftCycles(form)
    assert(cycle !== undefined)
    expect(cycle).toHaveLength(2)
    expect(cycle[0]).toBe(a)
    expect(cycle[1]).toBe(called)
    const targets = leftReach(form)[0]?.[1]
    expect(targets).toEqual([a, defined])
    expect(targets?.[1]).toBe(defined)
  })

it("undefined calls stay in reach and empty forms have no rows", () => {
  const open = grammar(s, row(s, ref(x)))
  expect(leftReach(open)).toEqual([[s, [x]]])
  expect(leftCycles(open)).toEqual([])
  expect(leftReach(grammar(s))).toEqual([])
  expect(leftCycles(grammar(s))).toEqual([])
})

it("left-cycle outputs are frozen and caller values stay writable", () => {
  const form = grammar(a, row(a, ref(a)))
  const heads = leftHeads(nullable, [symbol(a)])
  const calls = leftCallsOf(form, nullable, a)
  const reach = leftReach(form)
  const cycle = shortestCycle(form, nullable, a)
  const cycles = leftCycles(form)
  assert(Option.isSome(cycle))
  const [reachRow] = reach
  const [reported] = cycles
  assert(reachRow !== undefined && reported !== undefined)
  for (const value of [
    heads, calls, reach, reachRow, reachRow[1], cycle, cycle.value,
    cycles, reported,
  ]) expect(Object.isFrozen(value)).toBe(true)
  expect(Object.isFrozen(a)).toBe(false)
  expect(Object.isFrozen(a.path)).toBe(false)
  expect(Object.isFrozen(form.nodes)).toBe(false)
})

it("leftHeads reads 100,000 nullable nodes and then a class", () => {
  const nodes = Array.from({ length: 100_000 }, () => symbol(a))
  expect(leftHeads(nullable, [...nodes, token("a"), symbol(b)]))
    .toEqual(nodes.map(() => a))
})

it("left-cycle signatures return readonly data", () => {
  type Nullable = (node: NodeId) => boolean
  type Nodes = ReadonlyArray<NodeId>
  expectTypeOf(leftHeads).toEqualTypeOf<
    <C>(nullable: Nullable, rhs: ReadonlyArray<ProductionSymbol<C>>) => Nodes
  >()
  expectTypeOf(leftCallsOf).toEqualTypeOf<
    <C>(form: Lowered<C>, nullable: Nullable, node: NodeId) => Nodes
  >()
  expectTypeOf(leftReach).toEqualTypeOf<<C>(form: Lowered<C>) => Table<Nodes>>()
  expectTypeOf(shortestCycle).toEqualTypeOf<
    <C>(form: Lowered<C>, nullable: Nullable, node: NodeId) =>
      Option.Option<Nodes>
  >()
  expectTypeOf(leftCycles).toEqualTypeOf<
    <C>(form: Lowered<C>) => ReadonlyArray<Nodes>
  >()
})
