import { expect, it } from "vitest"
import { lower } from "../../src/features/lower.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import {
  checkQueries, checkTables, tablesOf,
} from "../features/analysis-assertions.ts"
import { compareTables, expectedTables } from "../oracle/k4-compare.ts"
import type { Table } from "../../src/domain/Checked.ts"
import { recursiveAnswers, tailAnswers } from "./analysis-expected.ts"
import { id, success } from "./expected.ts"
import { factoring } from "./factoring.ts"
import { numbers } from "./numbers.ts"
import { optionalTail } from "./optional-tail.ts"
import { recursive } from "./recursive.ts"
import { sharing } from "./sharing.ts"

const handwritten = (nullable: Table<boolean>) => {
  const all = nullable.map(([node]): typeof nullable[number] => [node, true])
  return { nullable, productive: all, reachable: all }
}

for (const [name, lowered, wanted] of [
  ["14.2", lower(success(recursive())), handwritten(recursiveAnswers)],
  ["optional tail", lower(success(optionalTail())), handwritten(tailAnswers)],
] as const) {
  it(`K19 ${name} handwritten analysis tables and every fresh-id query`, () => {
    checkTables(lowered, tablesOf(codePoints, lowered), wanted)
    checkQueries(codePoints, lowered, wanted)
    const expected = expectedTables(name, codePoints, lowered)
    expect(expected.closed).toBe(true)
    compareTables(name, wanted, expected.tables)
  })
}

it("14.2 nullable reads true for L and for both references to L", () => {
  const lowered = lower(success(recursive()))
  const actual = tablesOf(codePoints, lowered).nullable
  for (const node of [id("L"), id("S", 0, 1, 0), id("L", 0, 1)]) {
    expect(actual).toContainEqual([node, true])
  }
})

const { conflicting, factored } = success(factoring())
for (const [name, lowered] of [
  ["numbers", lower(success(numbers()))],
  ["factoring before", lower(conflicting)],
  ["factoring after", lower(factored)],
  ["sharing", lower(sharing())],
] as const) {
  it(`K4 ${name} agrees with the oracles on every row and query`, () => {
    const expected = expectedTables(name, codePoints, lowered)
    expect(expected.closed).toBe(true)
    compareTables(name, tablesOf(codePoints, lowered), expected.tables)
    checkQueries(codePoints, lowered, expected.tables)
  })
}
