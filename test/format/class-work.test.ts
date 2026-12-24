import { Option, Result } from "effect"
import { assert, expect, it, onTestFinished, vi } from "vitest"
import { balancedReducer } from "../../src/format/balanced.ts"
import { anyOf, noneOf } from "../../src/format/chars.ts"
import { toCodePoint, type CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, rangeClass } from "../../src/format/codePoints.ts"
import { lastReached } from "../../src/format/sortedSearch.ts"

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

// chars builds its reducer when it loads. Inside a test the spy showed
// no record of that call, so the calls made while loading are kept here.
const builtAtLoad = [...reducers.mock.calls]
const resultsAtLoad = [...reducers.mock.results]

it("chars builds one reducer, for union with the empty class", () => {
  expect(builtAtLoad).toHaveLength(1)
  expect(builtAtLoad[0]?.[0]).toBe(codePoints.union)
  expect(builtAtLoad[0]?.[1]).toBe(codePoints.empty)
})

/** Spy on the combineAll of the one reducer chars built. */
const combineAllOfTheReducer = () => {
  const built = resultsAtLoad[0]
  assert(built?.type === "return")
  const combineAll = vi.spyOn(built.value, "combineAll")
  onTestFinished(() => { combineAll.mockRestore() })
  return combineAll
}

it("anyOf builds its class through the reducer, once", () => {
  reducers.mockClear()
  const combineAll = combineAllOfTheReducer()
  const any = anyOf("cab")
  const calls = combineAll.mock.calls.length
  combineAll.mockRestore()
  assert(Result.isSuccess(any))
  expect(calls).toBe(1)
  expect(reducers).not.toHaveBeenCalled()
})

it("noneOf builds its class through the reducer, once", () => {
  reducers.mockClear()
  const combineAll = combineAllOfTheReducer()
  const none = noneOf("x")
  const calls = combineAll.mock.calls.length
  combineAll.mockRestore()
  assert(Result.isSuccess(none))
  expect(calls).toBe(1)
  expect(reducers).not.toHaveBeenCalled()
})
