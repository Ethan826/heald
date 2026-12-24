import { expect, expectTypeOf, it, onTestFinished, vi } from "vitest"
import type { Reducer } from "effect"
import { balancedReducer } from "../../src/format/balanced.ts"

/** A value that records its text and the depth of combines below it. */
interface Joined {
  readonly text: string
  readonly depth: number
}

const nothing: Joined = { text: "", depth: 0 }
const leaf = (text: string): Joined => ({ text, depth: 0 })

/** A reducer that joins text, which is associative and not commutative. */
const counting = () => {
  const calls = { count: 0 }
  const reducer = balancedReducer<Joined>((left, right) => {
    calls.count += 1
    return {
      text: left.text + right.text,
      depth: Math.max(left.depth, right.depth) + 1,
    }
  }, nothing)
  return { calls, reducer }
}

const leaves = (size: number): ReadonlyArray<Joined> =>
  Array.from({ length: size }, (_, index) => leaf(`${String(index)},`))

const rounds = (size: number): number =>
  size === 0 ? 0 : Math.ceil(Math.log2(size))

it("keeps the order of its values", () => {
  const { reducer } = counting()
  expect(reducer.combineAll(["a", "b", "c", "d", "e"].map(leaf)).text)
    .toBe("abcde")
  expect(reducer.combineAll(["x", "y"].map(leaf)).text).toBe("xy")
})

it("combines k - 1 times in ceil(log2 k) rounds for k from 0 to 129", () => {
  for (let size = 0; size <= 129; size++) {
    const { calls, reducer } = counting()
    const values = leaves(size)
    const result = reducer.combineAll(values)
    expect(result.text).toBe(values.map(({ text }) => text).join(""))
    expect(calls.count).toBe(Math.max(0, size - 1))
    expect(result.depth).toBe(rounds(size))
  }
})

it("keeps an odd value at the end of a round", () => {
  const { calls, reducer } = counting()
  expect(reducer.combineAll(["a", "b", "c"].map(leaf)))
    .toEqual({ text: "abc", depth: 2 })
  expect(calls.count).toBe(2)
  expect(reducer.combineAll(["a", "b", "c", "d", "e", "f", "g"].map(leaf)))
    .toEqual({ text: "abcdefg", depth: 3 })
})

it("combines the last pair", () => {
  const { calls, reducer } = counting()
  expect(reducer.combineAll(["a", "b"].map(leaf)))
    .toEqual({ text: "ab", depth: 1 })
  expect(calls.count).toBe(1)
})

/** An iterable whose values can be read only once. */
const once = function*(values: ReadonlyArray<Joined>): Generator<Joined> {
  yield* values
}

it("reads an iterable once; returns the identity or the single value", () => {
  const { reducer } = counting()
  const values = leaves(37)
  expect(reducer.combineAll(once(values)))
    .toEqual(reducer.combineAll(values))
  expect(reducer.combineAll(once([]))).toBe(nothing)
  expect(reducer.combineAll([])).toBe(nothing)
  const single = leaf("only")
  expect(reducer.combineAll(once([single]))).toBe(single)
  expect(reducer.combineAll([single])).toBe(single)
})

it("reads an array's own iterator exactly once", () => {
  const calls = { count: 0 }
  const values = [1]
  values[Symbol.iterator] = () => {
    calls.count += 1
    return [2, 3][Symbol.iterator]()
  }
  const reducer = balancedReducer((left: number, right) => left + right, 0)
  expect(reducer.combineAll(values)).toBe(5)
  expect(calls.count).toBe(1)
})

it("copies at most 2k elements through slice in all rounds", () => {
  const { reducer } = counting()
  const size = 1_000
  const values = leaves(size)
  const slice = vi.spyOn(Array.prototype, "slice")
  onTestFinished(() => { slice.mockRestore() })
  const result = reducer.combineAll(values)
  const copied = slice.mock.results.reduce((total, outcome) =>
    total + (outcome.type === "return" ? outcome.value.length : 0), 0)
  slice.mockRestore()
  expect(result.depth).toBe(rounds(size))
  expect(copied).toBeLessThanOrEqual(2 * size)
})

it("has the type the task gives", () => {
  expectTypeOf(balancedReducer).toEqualTypeOf<<A>(
    combine: (left: A, right: A) => A, initialValue: A,
  ) => Reducer.Reducer<A>>()
})
