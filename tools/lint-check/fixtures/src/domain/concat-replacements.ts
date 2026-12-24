import { String } from "effect"

export const join = (a: string, b: string): string => String.ReducerConcat.combineAll([a, b])
export const label = (a: string, b: string): string => `item:${a},${b}`
export const count = (n: number): string => `count:${n.toString()}`
export const countJoined = (a: string, n: number): string =>
  String.ReducerConcat.combineAll([a, n.toString()])
