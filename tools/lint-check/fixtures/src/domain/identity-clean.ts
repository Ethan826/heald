import { Array as Arr, Data, Schema } from "effect"

export class Empty extends Data.TaggedError("Empty") {}
export const EmptyStruct = Schema.TaggedStruct("EmptyStruct", {})
export type EmptyToken = ""
export interface EmptyKey {
  readonly "": string
}
export interface EmptyMethod {
  ""(): void
}
export const outs = { outs: 0, runner: 1 }
export const noOuts = (count: number): boolean => count === 0
export const record = (recordIndex = 0): number => recordIndex
export const Positive = Schema.Number.check(Schema.isGreaterThan(0))
export const separated = (advances: ReadonlyArray<string>): string => Arr.join(advances, ";")
export const info = (key: string, value: string): string => `info,${key},${value}`
export const templateToken = `/TH`
export const interpolated = (key: string, value: string): string => `${key}${value}`
export const tokens = ["*", "/TH"]
export const seedToken = (xs: ReadonlyArray<string>): string =>
  Arr.reduce(xs, "0", (_previous, current) => current)
export const truth = true
export const falsehood = false
export const emptyFields = {}
