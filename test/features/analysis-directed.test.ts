import { expect, it } from "vitest"
import { Option } from "effect"
import { zip } from "../../src/domain/Derived.ts"
import {
  label, many, map, oneOf, pure, terminal, type Grammar,
} from "../../src/domain/Grammar.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { lower } from "../../src/features/lower.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { id, success } from "../catalog/expected.ts"
import { compareTables, expectedTables } from "../oracle/k4-compare.ts"
import { productivity } from "../oracle/viable.ts"
import {
  all, checkQueries, checkTables, consumes, expectedOf, reached, tablesOf,
  unreachedPure,
} from "./analysis-assertions.ts"

type Body = Grammar<CodePoint, CodePointClass, unknown>
type Build = (ref: (name: string) => Body) =>
  ReadonlyArray<readonly [string, Body]>

const a = success(char("a"))
const b = success(char("b"))
const empty = terminal<CodePoint, CodePointClass>(codePoints.empty)
const choice = oneOf<CodePoint, CodePointClass, unknown>()
const epsilon = pure(0)
const s = id("S")
const s0 = id("S", 0)
const s1 = id("S", 1)
const r = id("R")
const u = id("U")
const d = id("D")

const check = (
  name: string, build: Build, rows: Parameters<typeof expectedOf>[0],
  start = "S",
): void => {
  it(name, () => {
    const lowered = lower(fromList(build, start))
    const wanted = expectedOf(rows)
    const actual = tablesOf(codePoints, lowered)
    checkTables(lowered, actual, wanted)
    checkQueries(codePoints, lowered, wanted)
    const expected = expectedTables(name, codePoints, lowered)
    expect(expected.closed).toBe(true)
    compareTables(name, actual, expected.tables)
  })
}

const single = (name: string, body: Body,
  rows: Parameters<typeof expectedOf>[0]): void => {
  check(name, () => [["S", body]], rows)
}

single("sequence of a pure and a terminal", zip(epsilon, a),
  [[s, consumes], [s0, all], [s1, consumes]])
single("a lone nonempty terminal is nonnullable", a, [[s, consumes]])
single("empty terminal class is reachable only", empty, [[s, reached]])
check("nonproductive cycle S -> a D, D -> b D", (ref) => [
  ["S", zip(a, ref("D"))], ["D", zip(b, ref("D"))],
], [[s, reached], [s0, consumes], [s1, reached], [d, reached],
  [id("D", 0), consumes], [id("D", 1), reached]])
single("productive choice with an empty-choice child", oneOf(a, choice),
  [[s, consumes], [s0, consumes], [s1, reached]])
single("empty choice is reachable only", choice, [[s, reached]])
single("empty choice before a pure", oneOf(choice, epsilon),
  [[s, all], [s0, reached], [s1, all]])
single("empty choice after a pure", oneOf(epsilon, choice),
  [[s, all], [s0, all], [s1, reached]])
single("singleton pure start", epsilon, [[s, all]])
check("the later start is the only reachable pure rule",
  () => [["U", epsilon], ["S", epsilon]], [[u, unreachedPure], [s, all]])
check("S reference to R with an unreachable reference to R",
  (ref) => [["S", ref("R")], ["R", epsilon], ["U", ref("R")]],
  [[s, all], [r, all], [u, unreachedPure]])
single("repetition child S/0 is reachable", many(a),
  [[s, all], [s0, consumes]])
single("repetition of an empty choice", many(choice),
  [[s, all], [s0, reached]])
single("repetition of a pure", many(epsilon), [[s, all], [s0, all]])

for (const [name, body, answers] of [
  ["pure", epsilon, all], ["terminal", a, consumes],
  ["empty choice", choice, reached],
] as const) {
  single(`map over a ${name}`, map(body, () => 0),
    [[s, answers], [s0, answers]])
  single(`label over a ${name}`, label(body, "child"),
    [[s, answers], [s0, answers]])
}

for (const [name, end, answers] of [
  ["terminal", a, consumes], ["pure", epsilon, all],
] as const) {
  const names = Array.from({ length: 12 },
    (_, index) => `N${String(index + 1)}`)
  check(`twelve-rule chain with a ${name} at the end`, (ref) =>
    names.map((rule, index) => {
      const next = names[index + 1]
      return [rule, next === undefined ? end : ref(next)]
    }), names.map((rule) => [id(rule), answers]), "N1")
}

const levels = ["A1", "A2", "A3", "A4"]
const doubling: Build = (ref) => [
  ["A0", a],
  ...levels.map((rule, index): readonly [string, Body] => {
    const previous = `A${String(index)}`
    return [rule, zip(ref(previous), ref(previous))]
  }),
]
check("doubling sequence is productive beyond short inputs", doubling, [
  [id("A0"), consumes], ...levels.flatMap((rule) =>
    [id(rule), id(rule, 0), id(rule, 1)].map((node) =>
      [node, consumes] as const)),
], "A4")

it("the doubling sequence's shortest member has 16 tokens", () => {
  const lowered = lower(fromList(doubling, "A4"))
  const witness = productivity(lowered, codePoints).node(id("A4"))
  expect(Option.map(witness, (tokens) => tokens.length))
    .toEqual(Option.some(16))
})
