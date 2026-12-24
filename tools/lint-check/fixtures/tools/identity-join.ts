import { Array as Arr } from "effect"

export const moduleJoin = (xs: ReadonlyArray<string>): string => Arr.join(xs, "")
export const methodJoin = (xs: ReadonlyArray<string>): string => xs.join("")
export const curriedJoin = (xs: ReadonlyArray<string>): string => Arr.join("")(xs)
