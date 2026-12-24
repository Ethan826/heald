import { Array as Arr, Boolean, Number, Option, Record as Rec, Result, String } from "effect"
import type { EmptyKey } from "./identity-clean.ts"

export const match = (value: Option.Option<string>): string =>
  Option.match(value, { onNone: () => String.empty, onSome: (text) => text })
export const fallback = (value: Option.Option<string>): string =>
  Option.getOrElse(value, () => String.empty)
export const marker = (flag: boolean): string =>
  Boolean.match(flag, { onFalse: () => String.empty, onTrue: () => "*" })
export const join = (xs: ReadonlyArray<string>): string => String.ReducerConcat.combineAll(xs)
export const token = (row: { readonly EVENT_CD?: string }): string =>
  Option.getOrElse(Option.fromNullishOr(row.EVENT_CD), () => String.empty)
export const isEmpty = (s: string): boolean => String.isEmpty(s)
export const isNonEmpty = (s: string): boolean => String.isNonEmpty(s)
export const removeDots = (s: string): string => String.replaceAll(s, ".", String.empty)
export const removeX = (t: string): string => String.replace(t, /x/u, String.empty)
const results = { FieldedOut: "out" } as const
export const tokens = { [results.FieldedOut]: String.empty }
export const emptyKey: EmptyKey = { [String.empty]: "token" }
export const noToken = Result.succeed(String.empty)
export const noText = (): string => String.empty
export const config: { readonly sources: ReadonlyArray<string> } = { sources: Arr.empty() }
export const sources = (): ReadonlyArray<string> => Arr.empty()
export const sum = (xs: ReadonlyArray<number>): number => Number.ReducerSum.combineAll(xs)
export const product = (xs: ReadonlyArray<number>): number => Number.ReducerMultiply.combineAll(xs)
export const all = (xs: ReadonlyArray<boolean>): boolean => Boolean.ReducerAnd.combineAll(xs)
export const any = (xs: ReadonlyArray<boolean>): boolean => Boolean.ReducerOr.combineAll(xs)
export const maximum = (xs: ReadonlyArray<number>): number => Number.ReducerMax.combineAll(xs)
const minimumScore = 0
export const score = Arr.reduce(minimumScore, (a: number, b: number) => Math.max(a, b))
export const copy = (xs: ReadonlyArray<number>): ReadonlyArray<number> =>
  Arr.reduce(xs, Arr.empty<number>(), (a, b) => Arr.append(a, b))
export const index = (xs: ReadonlyArray<string>): Readonly<Record<string, string>> =>
  Arr.reduce(xs, Rec.empty<string, string>(), (a, b) => ({ ...a, [b]: b }))
