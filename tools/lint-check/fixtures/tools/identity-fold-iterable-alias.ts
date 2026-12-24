import { Iterable as Iter } from "effect"

export const total = (xs: Iterable<number>): number =>
  Iter.reduce(0, (a: number, b: number) => a + b)(xs)
