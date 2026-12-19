import { expect, it } from "vitest"
import { search } from "./search.ts"
import { spanStore } from "./span-store.ts"
import {
  algebra, alt, grammar, id, pureShape, q, row, tok,
} from "./span-support.ts"

// The owner's case (review mxuyu9av-m7sxh9, F2): 8,193 rows, 8,192 empty
// choices and then a pure node, over 1,048,575 tokens, so the width is
// 2^20. Then B = 8,193 · S and H = 8,193 · 2^20 are safe integers, yet
// the flat key `(node · width + start) · width + end` gives the last
// node's [0, 0) and [0, 1) the same number, 2^53.
const nodes = 8_193
const length = 1_048_575
const width = length + 1
const last = nodes - 1

it("a flat cell index would merge the two cells of the owner's case",
  () => {
    const flat = (node: number, start: number, end: number) =>
      (node * width + start) * width + end
    expect(flat(last, 0, 0)).toBe(2 ** 53)
    expect(flat(last, 0, 1)).toBe(flat(last, 0, 0))
    const facts = nodes * ((width * (width + 1)) / 2)
    expect([facts, Number.isSafeInteger(facts)])
      .toEqual([4_504_153_678_675_968, true])
    expect([nodes * width, Number.isSafeInteger(nodes * width)])
      .toEqual([8_590_983_168, true])
  })

it("the span oracle's fact store tells those two cells apart", () => {
  const facts = spanStore<string>()
  facts.set(last, 0, 0, "empty")
  expect(facts.get(last, 0, 0)).toBe("empty")
  expect(facts.get(last, 0, 1)).toBeUndefined()
  facts.set(last, 0, 1, "one")
  expect([facts.get(last, 0, 0), facts.get(last, 0, 1)])
    .toEqual(["empty", "one"])
  expect(facts.get(last, length, width)).toBeUndefined()
  expect(facts.get(last - 1, 0, 0)).toBeUndefined()
})

it("the search tells those two cells apart in the owner's case", () => {
  const names = Array.from({ length: nodes }, (_, at) => id(`N${String(at)}`))
  const rows = names.map((name, at) =>
    row(name, at === last ? pureShape : alt()))
  const top = id(`N${String(last)}`)
  const lowered = grammar(top, ...rows)
  const input = Array.from({ length }, () => tok("a"))
  const forward = search(algebra, lowered, input)
  expect(forward.derives(q(top, 0, 0))).toBe(true)
  expect(forward.derives(q(top, 0, 1))).toBe(false)
  const backward = search(algebra, lowered, input)
  expect(backward.derives(q(top, 0, 1))).toBe(false)
  expect(backward.derives(q(top, 0, 0))).toBe(true)
}, 60_000)
