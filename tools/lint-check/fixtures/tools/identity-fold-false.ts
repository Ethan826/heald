import { Iterable } from "effect"

export const any = (xs: ReadonlyArray<boolean>): boolean =>
  Iterable.reduce(xs, false, (a, b) => a || b)
