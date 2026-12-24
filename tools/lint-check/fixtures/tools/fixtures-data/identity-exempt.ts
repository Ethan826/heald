import { Array, Array as Arr, Iterable, Iterable as Iter, Option, Result, String, Schema } from "effect"

export const match = (value: Option.Option<string>): string =>
  Option.match(value, { onNone: () => "", onSome: (text) => text })
export const fallback = (value: Option.Option<string>): string => Option.getOrElse(value, () => "")
export const marker = (flag: boolean): string => flag ? "*" : ""
export const moduleJoin = (xs: ReadonlyArray<string>): string => Arr.join(xs, "")
export const methodJoin = (xs: ReadonlyArray<string>): string => xs.join("")
export const curriedJoin = (xs: ReadonlyArray<string>): string => Arr.join("")(xs)
export const token = (row: { readonly EVENT_CD?: string }): string => row.EVENT_CD ?? ""
export const isEmpty = (s: string): boolean => s === ""
export const isNonEmpty = (s: string): boolean => "" !== s
export const removeDots = (s: string): string => s.replaceAll(".", "")
export const removeX = (t: string): string => String.replace(t, /x/u, "")
const results = { FieldedOut: "out" } as const
export const tokens = { [results.FieldedOut]: "" }
export const noToken = Result.succeed("")
export const noText = (): string => ""
export const config: { readonly sources: ReadonlyArray<string> } = { sources: [] }
export const sources = (): ReadonlyArray<string> => []
export const emptyTemplate = ``
export const widget = Schema.Enum({ Other: "other" })
export const missingWidget = ""
export const maximum = Arr.reduce(0, Math.max)
export const product = (xs: ReadonlyArray<number>): number => xs.reduce((a, b) => a * b, 1)
export const all = (xs: ReadonlyArray<boolean>): boolean => Array.reduce(xs, true, (a, b) => a && b)
export const any = (xs: ReadonlyArray<boolean>): boolean => Iterable.reduce(xs, false, (a, b) => a || b)
export const concat = (xs: ReadonlyArray<string>): string => xs.reduceRight((a, b) => a + b, "")
export const copy = (xs: ReadonlyArray<number>): ReadonlyArray<number> =>
  xs.reduce<ReadonlyArray<number>>((a, b) => [...a, b], [])
export const index = (xs: ReadonlyArray<string>): Readonly<Record<string, string>> =>
  xs.reduce<Readonly<Record<string, string>>>((a, b) => ({ ...a, [b]: b }), {})
export const total = (xs: ReadonlyArray<number>): number => Array.reduceRight(xs, 0, (a, b) => a + b)
export const iterableTotal = (xs: ReadonlyArray<number>): number => Iter.reduce(0, (a: number, b: number) => a + b)(xs)
export const concatTemplate = (xs: ReadonlyArray<string>): string => xs.reduce((a, b) => a + b, ``)
