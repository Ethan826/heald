import { Array as Arr, Iterable, Option, Reducer } from "effect"

/** The bits in the unsigned 32-bit integers `Math.clz32` reads. */
const wordBits = 32
/** Each round unites neighbors two at a time. */
const pairWidth = 2

/**
 * One marker for each round that k values need: ceil(log2 k) for k of at
 * least 1, and none for k = 0. Each round takes m values to ceil(m / 2),
 * so ceil(log2 k) rounds leave one value. For k of at least 1 the count
 * is the bit length of k - 1, counted exactly with `Math.clz32`, which
 * is exact for every array length (below 2^32).
 */
const roundsFor = (size: number): ReadonlyArray<number> => {
  const rounds = size === 0 ? 0 : wordBits - Math.clz32(size - 1)
  const lower = (remaining: number):
    Option.Option<readonly [number, number]> =>
    remaining === 0
      ? Option.none()
      : Option.some([remaining, remaining - 1])
  return Arr.unfold(rounds, lower)
}

/**
 * Build a `Reducer` whose `combineAll` unites neighbors in rounds, by
 * bottom-up merging. See [Sedgewick and Wayne, *Algorithms*, 4th edition,
 * section 2.2](https://algs4.cs.princeton.edu/22mergesort/).
 *
 * Each round combines the first value with the second, the third with
 * the fourth and so on, in order, and an odd value at the end passes to
 * the next round uncombined. The rounds go on until at most one value is
 * left. An empty collection gives `initialValue`, and a single value is
 * returned as it is. For k values `combine` is called exactly
 * max(0, k - 1) times, in ceil(log2 k) rounds, and in none when k is 0,
 * so no value sits deeper than ceil(log2 k) combines. A round pairs its
 * values with `Iterable.chunksOf`, which reads each value once. Pairing
 * takes time linear in the round's length. The cost of each `combine`
 * depends on the supplied operation.
 *
 * The collection must be finite; it is read once, so an iterable that
 * can be read only once is allowed. `combine` must be total and
 * associative, with `initialValue` as its identity. Combines that lack
 * these properties are outside the supported domain.
 */
export const balancedReducer = <A>(
  combine: (left: A, right: A) => A, initialValue: A,
): Reducer.Reducer<A> => {
  const unite = (chunk: ReadonlyArray<A>): Option.Option<A> =>
    Option.map(Arr.head(chunk), (left) => Option.match(Arr.get(chunk, 1), {
      onNone: () => left,
      onSome: (right) => combine(left, right),
    }))
  const round = (values: ReadonlyArray<A>): ReadonlyArray<A> =>
    Arr.getSomes(Iterable.map(Iterable.chunksOf(values, pairWidth), unite))
  const combineAll = (collection: Iterable<A>): A => {
    const values = [...collection]
    const last = Arr.reduce(roundsFor(Arr.length(values)), values, round)
    return Option.getOrElse(Arr.head(last), () => initialValue)
  }
  return Reducer.make(combine, initialValue, combineAll)
}
