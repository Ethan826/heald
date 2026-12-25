import { Array as Arr, Brand, Equivalence } from "effect"

/**
 * A natural number, as in Lean Nat. Values come from `zero` and `succ`,
 * which keep them nonnegative and integral. The compiler rejects a plain
 * number in place of a `Natural` without inspecting its value. `succ` is
 * exact below 2^53.
 */
export type Natural = Brand.Branded<number, "Natural">

const natural = Brand.nominal<Natural>()

/** The first natural number (Lean Nat.zero). */
export const zero: Natural = natural(0)

/** The next natural number (Lean Nat.succ). */
export const succ = (value: Natural): Natural => natural(value + 1)

/** Equality of natural numbers (Lean Nat). */
export const naturalEquivalence: Equivalence.Equivalence<Natural> =
  Equivalence.Number

/** Pair elements with their natural indices (Lean List.zipIdx). */
export const enumerate = <A>(
  values: ReadonlyArray<A>,
): ReadonlyArray<readonly [A, Natural]> => {
  const count = (index: Natural, value: A):
    readonly [Natural, readonly [A, Natural]] =>
    [succ(index), Object.freeze([value, index])]
  const [, indexed] = Arr.mapAccum(values, zero, count)
  return Object.freeze(indexed)
}
