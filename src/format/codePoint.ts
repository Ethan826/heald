import { Brand, Iterable, Match, Option, Result, String } from "effect"
import { type Natural, succ, zero } from "../domain/Natural.ts"

/** A Unicode scalar value (design 9.1). */
export type CodePoint = Brand.Branded<number, "CodePoint">

const scalar = Brand.nominal<CodePoint>()
const highFirst = 0xd800
const lowFirst = 0xdc00
const surrogateLast = 0xdfff
const supplementaryFirst = 0x10000
const surrogateWidth = 0x400
const scalarLast = 0x10ffff

/** The first scalar value (design 9.1). */
export const firstScalar: CodePoint = scalar(0)
/** The last scalar value (design 9.1). */
export const lastScalar: CodePoint = scalar(scalarLast)

const isSurrogate = (unit: number): boolean =>
  unit >= highFirst && unit <= surrogateLast

/** Accept exactly the integers in the scalar universe (design 9.1). */
export const toCodePoint = (value: number): Option.Option<CodePoint> =>
  Number.isInteger(value) && value >= firstScalar && value <= lastScalar
    && !isSurrogate(value)
    ? Option.some(scalar(value))
    : Option.none()

/**
 * The next scalar value in scalar order, which skips the surrogates, so
 * U+E000 follows U+D7FF; none after U+10FFFF (design 9.1).
 */
export const successor = (value: CodePoint): Option.Option<CodePoint> =>
  toCodePoint(value + 1 === highFirst ? surrogateLast + 1 : value + 1)

/**
 * The previous scalar value in scalar order, which skips the surrogates,
 * so U+D7FF precedes U+E000; none before U+0000 (design 9.1).
 */
export const predecessor = (value: CodePoint): Option.Option<CodePoint> =>
  toCodePoint(value - 1 === surrogateLast ? highFirst - 1 : value - 1)

const digitZero = 0x30
const digitNine = 0x39
const upperA = 0x41
const upperF = 0x46
const upperZ = 0x5a
const lowerA = 0x61
const lowerF = 0x66
const lowerZ = 0x7a

/** Endpoints of the ASCII helper ranges (design 9.4). */
export const ascii = Object.freeze({
  digitZero: scalar(digitZero), digitNine: scalar(digitNine),
  upperA: scalar(upperA), upperF: scalar(upperF), upperZ: scalar(upperZ),
  lowerA: scalar(lowerA), lowerF: scalar(lowerF), lowerZ: scalar(lowerZ),
})

/** One UTF-16 decoding step (design 9.3). */
export type DecodeStep =
  | { readonly _tag: "Scalar"; readonly value: CodePoint;
      readonly next: Natural }
  | { readonly _tag: "Unpaired"; readonly unit: number }
  | { readonly _tag: "End" }
/** The first malformed unit and its UTF-16 index (design 9.3). */
export interface UnpairedSurrogate {
  readonly _tag: "UnpairedSurrogate"
  readonly unit: number
  readonly index: Natural
}
/**
 * Decode the code point that starts at a UTF-16 index (design 9.3). A
 * lone surrogate gives an `Unpaired` step with its unit, never U+FFFD;
 * an index at or past the end gives `End`. A `Scalar` step's `next` is
 * the index after it: one unit on, or two for a surrogate pair.
 */
export const decodeAt = (text: string, index: Natural): DecodeStep => {
  const readUnit = (unit: number): DecodeStep =>
    isSurrogate(unit)
      ? decodeSurrogate(text, succ(index), unit)
      : decoded(unit, succ(index))
  return Option.match(String.charCodeAt(text, index), {
    onNone: (): DecodeStep => Object.freeze({ _tag: "End" }),
    onSome: readUnit,
  })
}

/**
 * Decode every code point of the text in order, or report the first lone
 * surrogate with its unit and its UTF-16 index, which counts units and
 * not code points (design 9.3).
 */
export const codePointsOf = (text: string):
  Result.Result<ReadonlyArray<CodePoint>, UnpairedSurrogate> => {
  const steps = Iterable.unfold(zero, decodeNext(text))
  const freezePoints = (points: Array<CodePoint>) => Object.freeze(points)
  return Result.map(Result.all(steps), freezePoints)
}

const decoded = (value: number, next: Natural): DecodeStep =>
  Object.freeze({ _tag: "Scalar", value: scalar(value), next })

const unpaired = (unit: number): DecodeStep =>
  Object.freeze({ _tag: "Unpaired", unit })

/** The UTF-16 combining formula from design 9.3. */
const decodeSurrogate = (
  text: string, next: Natural, high: number,
): DecodeStep => {
  if (high >= lowFirst) return unpaired(high)
  const combine = (low: number): DecodeStep =>
    low >= lowFirst && low <= surrogateLast
      ? decoded(supplementaryFirst + (high - highFirst) * surrogateWidth
        + (low - lowFirst), succ(next))
      : unpaired(high)
  return Option.match(String.charCodeAt(text, next), {
    onNone: () => unpaired(high), onSome: combine,
  })
}

type Decoded = Result.Result<CodePoint, UnpairedSurrogate>
type Next = Option.Option<readonly [Decoded, Natural]>

/** Each success consumes one or two units. Result.all stops on failure. */
const decodeNext = (text: string) => (index: Natural): Next =>
  Match.value(decodeAt(text, index)).pipe(
    Match.tag("Scalar", ({ value, next }): Next =>
      Option.some([Result.succeed(value), next])),
    Match.tag("Unpaired", ({ unit }): Next => {
      const problem: UnpairedSurrogate = Object.freeze({
        _tag: "UnpairedSurrogate", unit, index,
      })
      return Option.some([Result.fail(problem), succ(index)])
    }),
    Match.tag("End", (): Next => Option.none()),
    Match.exhaustive,
  )
