import { Array } from "effect"

export const total = (xs: ReadonlyArray<number>): number =>
  Array.reduceRight(xs, 0, (a, b) => a + b)
