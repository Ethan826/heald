import { Array as Arr, Option } from "effect"

/** The bits in the unsigned 32-bit integers `Math.clz32` reads. */
const wordBits = 32
/** The base of each step size. */
const two = 2

/**
 * The step sizes for n entries: the powers of two from the largest that
 * is at most n down to 1, or none when n is 0. Their count is
 * floor(log2 n) + 1, counted exactly with `Math.clz32`, which is exact
 * for every array length (below 2^32). Each size is an ordinary power,
 * never a signed shift, which would turn 2^31 negative.
 * The empty case is handled first because `Arr.makeBy` always produces
 * at least one element.
 */
const stepSizes = (size: number): ReadonlyArray<number> => {
  if (size === 0) return Arr.empty()
  const count = wordBits - Math.clz32(size)
  const step = (index: number): number => two ** (count - index - 1)
  return Arr.makeBy(count, step)
}

/**
 * The last entry of a sorted array for which `reaches` holds, or none.
 *
 * Implements Peters's bitwise binary search.
 * [Orson Peters, "Bitwise Binary Search: Elegant and
 * Fast"](https://orlp.net/blog/bitwise-binary-search/).
 *
 * The position starts before the first entry. The fold adds each step
 * size in turn, from the largest power of two at most n down to 1, whenever
 * the entry it lands on exists and `reaches` holds. A position past the end is
 * padding: the step is not taken and `reaches` is not called. So for n
 * entries `reaches` is called at most floor(log2 n) + 1 times, and never
 * for an empty array.
 *
 * The array must be dense and must not change during the call, and
 * `reaches` must be total and hold for a prefix of the array and fail
 * after it. If `reaches` breaks that, the search still ends within the
 * same bound, and its answer is unspecified.
 */
export const lastReached = <A>(
  sorted: ReadonlyArray<A>, reaches: (entry: A) => boolean,
): Option.Option<A> => {
  const step = (position: number, size: number): number => {
    const candidate = position + size
    const advances = Option.exists(Arr.get(sorted, candidate), reaches)
    return advances ? candidate : position
  }
  const before = -1
  const found = Arr.reduce(stepSizes(Arr.length(sorted)), before, step)
  return Arr.get(sorted, found)
}
