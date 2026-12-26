import { expect, it } from "vitest"
import { id } from "../catalog/expected.ts"
import { compareTables, type Tables } from "./k4-compare.ts"

const yes = id("yes")
const no = id("no")
const other = id("other")
const expected: Tables = {
  nullable: [[yes, true], [no, false], [other, false]],
  productive: [[yes, true], [no, false], [other, true]],
  reachable: [[yes, true], [no, false], [other, true]],
}

it("K4 comparison accepts complete ordered tables", () => {
  expect(() => { compareTables("fixture", expected, expected) }).not.toThrow()
})

it("K4 comparison names a false negative row", () => {
  const actual: Tables = {
    ...expected, nullable: [[yes, false], [no, false], [other, false]],
  }
  expect(() => { compareTables("fixture", actual, expected) })
    .toThrow(/fixture.*nullable.*yes.*true.*false/)
})

it("K4 comparison names a false positive row", () => {
  const actual: Tables = {
    ...expected, productive: [[yes, true], [no, true], [other, true]],
  }
  expect(() => { compareTables("fixture", actual, expected) })
    .toThrow(/fixture.*productive.*no.*false.*true/)
})

it("K4 comparison names an omitted all-false row", () => {
  const actual: Tables = {
    ...expected, reachable: [[yes, true], [other, true]],
  }
  expect(() => { compareTables("fixture", actual, expected) })
    .toThrow(/fixture.*reachable.*no.*false.*other/)
})

it("K4 comparison names the first swapped row", () => {
  const actual: Tables = {
    ...expected, nullable: [[yes, true], [other, false], [no, false]],
  }
  expect(() => { compareTables("fixture", actual, expected) })
    .toThrow('fixture nullable row 1 expected [{"rule":"no","path":[]},false], '
      + 'actual [{"rule":"other","path":[]},false]')
})
