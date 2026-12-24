import { Option } from "effect"
import { expect, expectTypeOf, it } from "vitest"
import { lastReached } from "../../src/format/sortedSearch.ts"

/** The largest number of calls to `reaches` the search may make. */
const bound = (size: number): number =>
  size === 0 ? 0 : Math.floor(Math.log2(size)) + 1

/** Count the calls of a predicate that holds up to and including `target`. */
const counted = (target: number) => {
  const calls = { count: 0 }
  const reaches = (entry: number): boolean => {
    calls.count += 1
    return entry <= target
  }
  return { calls, reaches }
}

it("finds the last reached entry for every length from 0 to 129", () => {
  for (let size = 0; size <= 129; size++) {
    // Entries 1, 3, 5, ...: targets fall on entries and in the gaps.
    const sorted = Array.from({ length: size }, (_, index) => 2 * index + 1)
    for (let target = -1; target <= 2 * size + 1; target++) {
      const { calls, reaches } = counted(target)
      const expected = sorted.filter((entry) => entry <= target).at(-1)
      expect(lastReached(sorted, reaches))
        .toEqual(Option.fromUndefinedOr(expected))
      expect(calls.count).toBeLessThanOrEqual(bound(size))
    }
  }
})

it("never calls reaches on an empty array", () => {
  const { calls, reaches } = counted(0)
  expect(lastReached([], reaches)).toEqual(Option.none())
  expect(calls.count).toBe(0)
})

it("calls reaches at most floor(log2 n) + 1 times", () => {
  const sorted = Array.from({ length: 129 }, (_, index) => index)
  for (const target of [-1, 0, 64, 127, 128, 129]) {
    const { calls, reaches } = counted(target)
    lastReached(sorted, reaches)
    expect(calls.count).toBeLessThanOrEqual(8)
  }
})

/** An empty array that reports `size` and gives each index as its entry. */
const indices = (size: number): ReadonlyArray<number> =>
  new Proxy<ReadonlyArray<number>>([], {
    get: (target, key): unknown => {
      if (key === "length") return size
      if (typeof key === "string" && /^(0|[1-9][0-9]*)$/.test(key)) {
        const index = Number(key)
        return index < size ? index : undefined
      }
      return Reflect.get(target, key)
    },
  })

it("is right at both ends of arrays around 2^31 entries", () => {
  const sizes = [2 ** 31 - 1, 2 ** 31, 2 ** 31 + 1, 2 ** 32 - 1]
  for (const size of sizes) {
    const sorted = indices(size)
    const last = size - 1
    const cases: ReadonlyArray<readonly [number, Option.Option<number>]> = [
      [-1, Option.none()], [0, Option.some(0)], [1, Option.some(1)],
      [last - 1, Option.some(last - 1)], [last, Option.some(last)],
      [size, Option.some(last)],
    ]
    for (const [target, expected] of cases) {
      const { calls, reaches } = counted(target)
      expect(lastReached(sorted, reaches)).toEqual(expected)
      expect(calls.count).toBeLessThanOrEqual(bound(size))
    }
  }
})

it("has the type the task gives", () => {
  expectTypeOf(lastReached).toEqualTypeOf<<A>(
    sorted: ReadonlyArray<A>, reaches: (entry: A) => boolean,
  ) => Option.Option<A>>()
})
