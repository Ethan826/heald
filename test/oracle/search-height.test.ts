import { Option } from "effect"
import { assert, expect, it } from "vitest"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import {
  checkWitnessTree, classSymbol, expected, nodeChildren, nodeSymbol,
} from "./evidence-support.ts"
import { search } from "./search.ts"
import {
  algebra, cls, grammar, id, labelShape, pureShape, q, ref, row, star, term, tok,
  word,
} from "./span-support.ts"

const x = id("X")
const x0 = id("X", 0)
const x00 = id("X", 0, 0)
const labelMany = grammar(x, row(x, labelShape(x0)), row(x0, star(x00)),
  row(x00, term("a")))

it("label(many(a)) on aaaaa needs exactly seven levels, in both orders",
  () => {
    const input = word("aaaaa")
    expect(derive(algebra, labelMany, input).has(q(x, 0, 5))).toBe(true)
    const rising = search(algebra, labelMany, input)
    expect(rising.withinHeight(q(x, 0, 5), natural(6))).toBe(false)
    expect(rising.withinHeight(q(x, 0, 5), natural(7))).toBe(true)
    expect(rising.derives(q(x, 0, 5))).toBe(true)
    const falling = search(algebra, labelMany, input)
    expect(falling.withinHeight(q(x, 0, 5), natural(7))).toBe(true)
    expect(falling.withinHeight(q(x, 0, 5), natural(6))).toBe(false)
    expect(falling.withinHeight(q(x, 0, 5), natural(18))).toBe(true)
  })

it("height zero permits nothing, and one permits pure", () => {
  const g = grammar(x, row(x, pureShape))
  const rising = search(algebra, g, word(""))
  expect(rising.withinHeight(q(x, 0, 0), natural(0))).toBe(false)
  expect(rising.withinHeight(q(x, 0, 0), natural(1))).toBe(true)
  const falling = search(algebra, g, word(""))
  expect(falling.withinHeight(q(x, 0, 0), natural(1))).toBe(true)
  expect(falling.withinHeight(q(x, 0, 0), natural(0))).toBe(false)
})

// R = many(C) with C = label(label(a)): C needs three levels on `a` and
// the repetition's stop one, so R needs four on `a` and five on `aa`.
const r = id("R")
const c = id("R", 0)
const deep = grammar(r, row(r, star(c)), row(c, labelShape(id("R", 0, 0))),
  row(id("R", 0, 0), labelShape(id("R", 0, 0, 0))),
  row(id("R", 0, 0, 0), term("a")))

it("a repetition's child comes first and needs its own height", () => {
  const one = search(algebra, deep, word("a"))
  expect(one.withinHeight(q(r, 0, 1), natural(3))).toBe(false)
  expect(one.withinHeight(q(r, 0, 1), natural(4))).toBe(true)
  const two = search(algebra, deep, word("aa"))
  expect(two.withinHeight(q(r, 0, 2), natural(5))).toBe(true)
  expect(two.withinHeight(q(r, 0, 2), natural(4))).toBe(false)
  const input = word("a")
  const table = derive(algebra, deep, input)
  const found = table.witness(q(r, 0, 1))
  assert(Option.isSome(found))
  expect(nodeChildren(found.value).map((w) => [w.query.node, w.round]))
    .toEqual([[c, 3], [r, 1]])
  expect(checkWitnessTree(algebra, input, [
    expected(r, 0), expected(r, 1, nodeSymbol(c), nodeSymbol(r)),
    expected(c, 0, nodeSymbol(id("R", 0, 0))),
    expected(id("R", 0, 0), 0, nodeSymbol(id("R", 0, 0, 0))),
    expected(id("R", 0, 0, 0), 0, classSymbol(cls("a"))),
  ], found.value)).toBe(5)
})

it("the memo tells apart queries that differ in one component", () => {
  const input = word("aaaab")
  const pairs = [
    [q(x, 0, 4), 6, true, q(x00, 0, 4), 6, false],
    [q(x, 3, 4), 3, true, q(x, 0, 4), 3, false],
    [q(x, 0, 4), 6, true, q(x, 0, 5), 6, false],
    [q(x, 0, 4), 6, true, q(x, 0, 4), 5, false],
  ] as const
  for (const [one, oneHeight, oneWant, two, twoHeight, twoWant] of pairs) {
    const forward = search(algebra, labelMany, input)
    expect(forward.withinHeight(one, natural(oneHeight))).toBe(oneWant)
    expect(forward.withinHeight(two, natural(twoHeight))).toBe(twoWant)
    const backward = search(algebra, labelMany, input)
    expect(backward.withinHeight(two, natural(twoHeight))).toBe(twoWant)
    expect(backward.withinHeight(one, natural(oneHeight))).toBe(oneWant)
  }
})

// Two rows, 65,536 positions and height 2^20: a key of the form
// `height · L · width² + (node · width + start) · width + end` reaches
// 2^53 here, where [0, 0) and [0, 1) would round to the same number.
it("the memo keeps queries apart past the safe integers", () => {
  const s = id("S")
  const pures = grammar(s, row(s, pureShape), row(id("T"), pureShape))
  const input = Array.from({ length: 65_535 }, () => tok("a"))
  const height = natural(1_048_576)
  const forward = search(algebra, pures, input)
  expect(forward.withinHeight(q(s, 0, 0), height)).toBe(true)
  expect(forward.withinHeight(q(s, 0, 1), height)).toBe(false)
  const backward = search(algebra, pures, input)
  expect(backward.withinHeight(q(s, 0, 1), height)).toBe(false)
  expect(backward.withinHeight(q(s, 0, 0), height)).toBe(true)
}, 60_000)

it("deep searches run on the work stack, not the call stack", () => {
  const loop = grammar(x, row(x, ref(x)))
  const oracle = search(algebra, loop, word(""))
  const tenThousand = natural(10_000)
  const hundredThousand = natural(100_000)
  let shallow = true
  let deepAnswer = true
  expect(() => {
    shallow = oracle.withinHeight(q(x, 0, 0), tenThousand)
    deepAnswer = oracle.withinHeight(q(x, 0, 0), hundredThousand)
  }).not.toThrow()
  expect(shallow).toBe(false)
  expect(deepAnswer).toBe(false)
  expect(oracle.derives(q(x, 0, 0))).toBe(false)
  expect(derive(algebra, loop, word("")).has(q(x, 0, 0))).toBe(false)
}, 60_000)
