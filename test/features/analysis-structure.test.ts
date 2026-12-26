import { Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { many } from "../../src/domain/Grammar.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { lower } from "../../src/features/lower.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { id } from "../catalog/expected.ts"
import { buildGrammar } from "../oracle/build.ts"
import type { GrammarDescription, RKind } from "../oracle/description.ts"
import { compareTables, expectedTables } from "../oracle/k4-compare.ts"
import { shapeGraph } from "../oracle/reachability.ts"
import {
  algebra, grammar, pureShape, ref, row, star, term,
} from "../oracle/span-support.ts"
import {
  all, checkTables, consumes, expectedOf, queries, reached, tablesOf,
  unreachedPure,
} from "./analysis-assertions.ts"

const s = id("S")
const x = id("X")
const d = id("D")
const t = id("T")
const missing = { nullable: false, productive: false, reachable: false }

const check = (source: ReturnType<typeof grammar>,
  rows: Parameters<typeof expectedOf>[0]): void => {
  checkTables(source, tablesOf(algebra, source), expectedOf(rows))
}

const open = (name: string, source: ReturnType<typeof grammar>): void => {
  const expected = expectedTables(name, algebra, source)
  expect(expected.closed).toBe(false)
  compareTables(name, tablesOf(algebra, source), expected.tables)
  expect(queries(algebra, source, x)).toEqual(missing)
}

it("empty lowered form has no rows and every query is false", () => {
  const source = grammar(s)
  check(source, [])
  expect(queries(algebra, source, s)).toEqual(missing)
  open("empty form", source)
})

it("open star reaches the missing child in the graph only", () => {
  const source = grammar(s, row(s, star(x)))
  check(source, [[s, all]])
  expect(shapeGraph(source).reaches(x)).toBe(true)
  open("open star", source)
})

it("missing start leaves every defined row unreachable", () => {
  const source = grammar(x, row(s, pureShape))
  check(source, [[s, unreachedPure]])
  open("missing start", source)
})

it("repetition of a missing reference keeps its stop production", () => {
  const source = lower(fromList<CodePoint, CodePointClass, unknown>(
    (own) => [["S", many(own("X"))]], "S"))
  checkTables(source, tablesOf(codePoints, source),
    expectedOf([[s, all], [id("S", 0), reached]]))
  const expected = expectedTables("missing reference", codePoints, source)
  expect(expected.closed).toBe(false)
  compareTables("missing reference", tablesOf(codePoints, source),
    expected.tables)
  expect(queries(codePoints, source, x)).toEqual(missing)
})

it("repeated root rows use their own shapes and queries use the first", () => {
  const source = grammar(s, row(s, term("a")), row(id("S"), pureShape))
  check(source, [[s, consumes], [s, all]])
  expect(shapeGraph(source).distinct).toBe(false)
  expect(queries(algebra, source, id("S")))
    .toEqual({ nullable: false, productive: true, reachable: true })
})

it("a round reads the first of two rows with the same id", () => {
  const source = grammar(s, row(d, term()), row(id("D"), pureShape),
    row(s, ref(d)))
  check(source, [[d, reached], [d, all], [s, reached]])
})

it("reachable includes targets from the later row of a repeated id", () => {
  const source = grammar(d, row(d, pureShape), row(id("D"), ref(t)),
    row(t, pureShape))
  check(source, [[d, all], [d, all], [t, all]])
})

const foreignReference = (
  target: string, includeTarget: boolean,
): ReturnType<typeof grammar> => {
  const rules: Array<GrammarDescription<RKind>["rules"][number]> = [
    ["S", { _tag: "Ref", owner: 1, name: target }],
  ]
  if (includeTarget) {
    rules.push(["T", { _tag: "Pure", value: { _tag: "Null" } }])
  }
  const source = buildGrammar({ start: "S", owner: 0, rules }, algebra)
  const lowered = lower(source)
  const reference = lowered.nodes[0]?.shape
  assert(reference !== undefined && Predicate.isTagged(reference, "Ref"))
  expect(reference.owner).not.toBe(source.owner)
  return lowered
}

it("a foreign reference to a present target contributes its edge", () => {
  const source = foreignReference("T", true)
  check(source, [[s, all], [t, all]])
  const expected = expectedTables("foreign present", algebra, source)
  expect(expected.closed).toBe(true)
  compareTables("foreign present", tablesOf(algebra, source), expected.tables)
})

it("a foreign reference to an absent target introduces no row", () => {
  const source = foreignReference("X", false)
  check(source, [[s, reached]])
  open("foreign missing", source)
})

it("same rule, same path, and reordered path ids keep distinct answers", () => {
  const first = id("S", 0, 1)
  const reordered = id("S", 1, 0)
  const otherRule = id("T", 0, 1)
  const source = grammar(first, row(first, pureShape),
    row(reordered, term()), row(otherRule, term("a")))
  check(source, [[first, all], [reordered, [false, false, false]],
    [otherRule, [false, true, false]]])
})
