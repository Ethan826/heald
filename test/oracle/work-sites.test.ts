import { expect, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import { oneOf, pure } from "../../src/domain/Grammar.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { unit } from "../../src/domain/Tree.ts"
import { derive } from "./derive.ts"
import { divide } from "./divide.ts"
import { prefixRows } from "./prefix-rows.ts"
import { productiveSearch } from "./productive-search.ts"
import { search } from "./search.ts"
import { sourceIndex } from "./source-index.ts"
import { sourceSpans } from "./source-spans.ts"
import {
  algebra, alt, cls, grammar, id, pureShape, q, row, seq, word,
} from "./span-support.ts"
import { enumerateGraph } from "./tree-graph.ts"
import { productivity } from "./viable.ts"
import { counted } from "./work.ts"

const start = id("start")
const child = id("child")

it("counts the division's candidate and the exhausted frame", () => {
  const run = counted(() => {
    divide(1, 0, 0, () => true, () => true)
  })
  expect(run.steps).toBe(2)
})

it("counts rounds, all productions and spans, and skipped expansions", () => {
  const form = grammar(start, row(start, pureShape), row(child, pureShape))
  for (const attempt of [1, 2]) {
    const table = counted(() => derive(algebra, form, []))
    // Two rounds, each with two productions and two span visits.
    expect(table.steps, String(attempt)).toBe(10)
    // Only the start production expands, but both productions are scanned.
    expect(counted(() => table.result.expansions(q(start, 0, 0))).steps)
      .toBe(2)
  }
})

it("counts the terminating round even with no productions", () => {
  const form = grammar(start, row(start, alt()))
  expect(counted(() => derive(algebra, form, [])).steps).toBe(1)
})

it("counts all row offsets and their splits", () => {
  const form = grammar(start, row(start, alt()))
  const input = word("aa")
  const span = derive(algebra, form, input)
  const rows = prefixRows(algebra, input, span, productivity(form, algebra))
  // Three offsets including end. The first two try two and one splits.
  expect(counted(() => rows([
    { _tag: "Class", terminalClass: cls("a") },
  ], () => undefined)).steps).toBe(6)
})

it("counts both searches and the span search's binary split", () => {
  const form = grammar(start, row(start, seq(child, child)),
    row(child, pureShape))
  const query = q(start, 0, 0)
  // One split. Open the child, close it, reuse it, close the parent.
  expect(counted(() => search(algebra, form, []).derives(query)))
    .toEqual({ result: true, steps: 5 })
  // The productive search also revisits the first premise after it closes.
  expect(counted(() => productiveSearch(form, algebra)(start)))
    .toEqual({ result: true, steps: 5 })
})

it("counts source rounds, known spans, splits, and alternatives", () => {
  const rules = fromList(() => [
    ["start", oneOf(zip(pure(0), pure(1)))],
  ], "start")
  const index = sourceIndex(rules)
  // Two rounds over four occurrences; the first round tries a split
  // and an alternative. The second visits already known spans.
  expect(counted(() => sourceSpans(algebra, index, [])).steps).toBe(12)
})

it("counts applications and every pair at each graph premise", () => {
  const leaf = { node: zero, start: zero, end: zero }
  const unary = { ...leaf, node: succ(zero) }
  const root = { ...leaf, node: succ(unary.node) }
  const run = counted(() => enumerateGraph(root, ({ node }) => {
    const build = unit
    if (node === root.node) return [{ dependencies: [unary, leaf], build }]
    if (node === unary.node) return [{ dependencies: [leaf], build }]
    return [{ dependencies: [], build }, { dependencies: [], build }]
  }))
  // Four applications. The leaf makes no pairs, the unary makes two,
  // and the root makes two then four.
  expect(run.steps).toBe(12)
  expect(run.result).toMatchObject({ _tag: "Finite",
    trees: Array.from({ length: 4 }, unit) })
})
