import { Array } from "effect"

export const all = (xs: ReadonlyArray<boolean>): boolean =>
  Array.reduce(xs, true, (a, b) => a && b)
