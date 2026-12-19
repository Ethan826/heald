import { Array as Arr, Option, Result } from "effect"
import { zipLeft } from "../domain/Derived.ts"
import { type Grammar, pure, terminal } from "../domain/Grammar.ts"
import { type Natural, succ, zero } from "../domain/Natural.ts"
import {
  type CodePoint, codePointsOf, type UnpairedSurrogate,
} from "./codePoint.ts"
import {
  allScalars, asciiDigits, asciiLetters, type CodePointClass, codePoints,
  complement, hexDigits, rangeClass,
} from "./codePoints.ts"

/** A grammar of Unicode scalar values (design 9.1 and 9.4). */
export type TextGrammar<A> = Grammar<CodePoint, CodePointClass, A>

type Argument = "text" | "first" | "last"

/** A refusal to build a character grammar (design 9.3 and 9.4, C5). */
export type CharProblem =
  | { readonly _tag: "MalformedArgument"; readonly helper: string;
      readonly argument: Argument; readonly text: string;
      readonly surrogate: UnpairedSurrogate }
  | { readonly _tag: "NotOneCodePoint"; readonly helper: "char" | "range";
      readonly argument: Argument; readonly text: string;
      readonly count: Natural }
  | { readonly _tag: "ReversedRange"; readonly first: CodePoint;
      readonly last: CodePoint }
  | { readonly _tag: "EmptySet"; readonly helper: "anyOf";
      readonly text: string }

/**
 * Match and yield the single scalar in text (design 9.4). Malformed
 * text and other scalar counts are refused (9.3, C5).
 *
 * @example
 * ```ts
 * const pair = Result.all([char("a"), char("b")])
 * ```
 *
 * @example
 * ```ts
 * const pair = Result.gen(function*() {
 *   const first = yield* char("a")
 *   const second = yield* char("b")
 *   return [first, second]
 * })
 * ```
 */
export const char = (text: string):
  Result.Result<TextGrammar<CodePoint>, CharProblem> =>
  Result.map(onePoint("char", "text", text), single)

/**
 * Match text in order and yield it, including empty text (design 9.4).
 * Refuse malformed text (design 9.3).
 */
export const string = (text: string):
  Result.Result<TextGrammar<string>, CharProblem> => {
  const build = (points: ReadonlyArray<CodePoint>): TextGrammar<string> => {
    const append = (source: TextGrammar<string>, point: CodePoint) =>
      zipLeft(source, single(point))
    return Arr.reduce(points, pure(text), append)
  }
  return Result.map(readArgument("string", "text", text), build)
}

/**
 * Match one scalar in the inclusive range (design 9.4). Each endpoint
 * must be exactly one scalar, checked first then last (design 9.3, C9).
 * Refuse reversed endpoints.
 */
export const range = (first: string, last: string):
  Result.Result<TextGrammar<CodePoint>, CharProblem> =>
  Result.gen(function*() {
    const lower = yield* onePoint("range", "first", first)
    const upper = yield* onePoint("range", "last", last)
    if (lower > upper) {
      const problem: CharProblem = Object.freeze({
        _tag: "ReversedRange", first: lower, last: upper,
      })
      return yield* Result.fail(problem)
    }
    return matchClass(rangeClass(lower, upper))
  })

/** Match any scalar in text, refusing malformed or empty text (design 9.4). */
export const anyOf = (text: string):
  Result.Result<TextGrammar<CodePoint>, CharProblem> => {
  const build = (points: ReadonlyArray<CodePoint>):
    Result.Result<TextGrammar<CodePoint>, CharProblem> => {
    if (Arr.isReadonlyArrayEmpty(points)) {
      const problem: CharProblem = Object.freeze({
        _tag: "EmptySet", helper: "anyOf", text,
      })
      return Result.fail(problem)
    }
    return Result.succeed(matchClass(classOf(points)))
  }
  return Result.flatMap(readArgument("anyOf", "text", text), build)
}

/**
 * Match any scalar outside text (design 9.4). Empty text admits all
 * scalars. Refuse malformed text (design 9.3).
 */
export const noneOf = (text: string):
  Result.Result<TextGrammar<CodePoint>, CharProblem> => {
  const build = (points: ReadonlyArray<CodePoint>) =>
    matchClass(complement(classOf(points)))
  return Result.map(readArgument("noneOf", "text", text), build)
}

const matchClass = (terminals: CodePointClass): TextGrammar<CodePoint> =>
  terminal<CodePoint, CodePointClass>(terminals)
const single = (point: CodePoint) => matchClass(codePoints.only(point))

/**
 * Build a class by balanced unions (design 9.4). Each split strictly
 * reduces the point count. Each level merges at most that many ranges,
 * for O(k log k) work and logarithmic call depth for k points.
 */
const classOf = (points: ReadonlyArray<CodePoint>): CodePointClass => {
  const size = Arr.length(points)
  if (size <= 1) {
    return Option.match(Arr.head(points), {
      onNone: () => codePoints.empty, onSome: codePoints.only,
    })
  }
  const halves = 2
  const [left, right] = Arr.splitAt(points, Math.floor(size / halves))
  return codePoints.union(classOf(left), classOf(right))
}

const readArgument = (helper: string, argument: Argument, text: string):
  Result.Result<ReadonlyArray<CodePoint>, CharProblem> => {
  const problem = (surrogate: UnpairedSurrogate): CharProblem =>
    Object.freeze({
      _tag: "MalformedArgument", helper, argument, text, surrogate,
    })
  return Result.mapError(codePointsOf(text), problem)
}

/** Decode completely before checking the count (design 9.3, C9). */
const onePoint = (helper: "char" | "range", argument: Argument, text: string):
  Result.Result<CodePoint, CharProblem> => {
  const exact = (points: ReadonlyArray<CodePoint>):
    Result.Result<CodePoint, CharProblem> => {
    if (Arr.isReadonlyArrayNonEmpty(points) && Arr.length(points) === 1) {
      return Result.succeed(Arr.headNonEmpty(points))
    }
    const count = Arr.reduce(points, zero, succ)
    const problem: CharProblem = Object.freeze({
      _tag: "NotOneCodePoint", helper, argument, text, count,
    })
    return Result.fail(problem)
  }
  return Result.flatMap(readArgument(helper, argument, text), exact)
}

/** Match and yield one ASCII decimal digit (design 9.4). */
export const asciiDigit: TextGrammar<CodePoint> = matchClass(asciiDigits)
/** Match and yield one ASCII hexadecimal digit (design 9.4). */
export const hexDigit: TextGrammar<CodePoint> = matchClass(hexDigits)
/** Match and yield one ASCII letter (design 9.4). */
export const asciiLetter: TextGrammar<CodePoint> = matchClass(asciiLetters)
/** Match and yield any Unicode scalar value (design 9.4). */
export const anyCodePoint: TextGrammar<CodePoint> = matchClass(allScalars)
