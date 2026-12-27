import { Option, Predicate, Result } from "effect"
import { assert, expect, it, onTestFinished, vi } from "vitest"
import { balancedReducer } from "../../src/format/balanced.ts"
import { anyOf, char, noneOf, string } from "../../src/format/chars.ts"
import { toCodePoint, type CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, rangeClass } from "../../src/format/codePoints.ts"
import { lastReached } from "../../src/format/sortedSearch.ts"
import { readWith } from "../support/source.ts"

vi.mock(import("../../src/format/sortedSearch.ts"), { spy: true })
vi.mock(import("../../src/format/balanced.ts"), { spy: true })

const search = vi.mocked(lastReached)
const reducers = vi.mocked(balancedReducer)

const point = (value: number): CodePoint => {
  const result = toCodePoint(value)
  assert(Option.isSome(result))
  return result.value
}

it("member calls lastReached once, with the class's own ranges", () => {
  const terminals = codePoints.union(
    rangeClass(point(1), point(3)), rangeClass(point(10), point(12)))
  for (const [value, expected] of [[0, false], [2, true], [5, false],
    [10, true], [13, false]] as const) {
    search.mockClear()
    expect(codePoints.member(terminals, point(value))).toBe(expected)
    expect(search).toHaveBeenCalledOnce()
    expect(search.mock.calls[0]?.[0]).toBe(terminals.ranges)
  }
})

// Keep the calls made while loading, before Vitest clears the spy.
const builtAtLoad = [...reducers.mock.calls]
const resultsAtLoad = [...reducers.mock.results]
const classReducerIndex = builtAtLoad.findIndex(
  ([combine]) => combine === codePoints.union)
const literalReducerIndex = builtAtLoad.findIndex(
  ([combine]) => combine !== codePoints.union)

it("chars builds reducers for class union and literal sequencing at load", () => {
  expect(builtAtLoad).toHaveLength(2)
  const classes = builtAtLoad[classReducerIndex]
  expect(classes?.[0]).toBe(codePoints.union)
  expect(classes?.[1]).toBe(codePoints.empty)
  const literal = builtAtLoad[literalReducerIndex]
  assert(literal !== undefined)
  const [combine, empty] = literal
  expect(empty).toBe(Option.none())
  const letter = char("a")
  assert(Result.isSuccess(letter))
  const operand = Option.some(letter.success)
  expect(combine(empty, operand)).toBe(operand)
  expect(combine(operand, empty)).toBe(operand)
  const pair = combine(operand, operand)
  assert(Option.isOption(pair) && Option.isSome(pair))
  expect(pair.value).toHaveProperty("_tag", "Zip")
})

it("the literal reducer keeps the right operand's value", () => {
  const literal = string("ab")
  assert(Result.isSuccess(literal))
  assert(Predicate.isTagged("Map")(literal.success))
  const values = literal.success.open(source =>
    readWith(codePoints.member, source, [point(97), point(98)]))
  expect(values).toEqual(Option.some([{ value: 98, left: [] }]))
})

/** Spy on the combineAll of a reducer built at load. */
const combineAllOfTheReducer = (index: number) => {
  const built = resultsAtLoad[index]
  assert(built?.type === "return")
  const combineAll = vi.spyOn(built.value, "combineAll")
  onTestFinished(() => { combineAll.mockRestore() })
  return combineAll
}

it("anyOf builds its class through the reducer, once", () => {
  reducers.mockClear()
  const combineAll = combineAllOfTheReducer(classReducerIndex)
  const any = anyOf("cab")
  const calls = combineAll.mock.calls.length
  combineAll.mockRestore()
  assert(Result.isSuccess(any))
  expect(calls).toBe(1)
  expect(reducers).not.toHaveBeenCalled()
})

it("noneOf builds its class through the reducer, once", () => {
  reducers.mockClear()
  const combineAll = combineAllOfTheReducer(classReducerIndex)
  const none = noneOf("x")
  const calls = combineAll.mock.calls.length
  combineAll.mockRestore()
  assert(Result.isSuccess(none))
  expect(calls).toBe(1)
  expect(reducers).not.toHaveBeenCalled()
})

it("string uses the literal reducer built at load once per call", () => {
  reducers.mockClear()
  const combineAll = combineAllOfTheReducer(literalReducerIndex)
  for (const literal of ["cab", "𝄞"]) {
    combineAll.mockClear()
    assert(Result.isSuccess(string(literal)))
    expect(combineAll).toHaveBeenCalledOnce()
  }
  expect(reducers).not.toHaveBeenCalled()
})
