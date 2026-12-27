import { Array as Arr, Combiner, Option, Result } from "effect"
import { as, zipRight } from "../domain/Derived.ts"
import { type Grammar, pure, terminal } from "../domain/Grammar.ts"
import { type Natural, succ, zero } from "../domain/Natural.ts"
import {
  type CodePoint, codePointsOf, type UnpairedSurrogate,
} from "./codePoint.ts"
import { balancedReducer } from "./balanced.ts"
import {
  allScalars, asciiDigits, asciiLetters, type CodePointClass, codePoints,
  complement, hexDigits, rangeClass,
} from "./codePoints.ts"

/** A grammar of Unicode scalar values. */
export type TextGrammar<A> = Grammar<CodePoint, CodePointClass, A>

type Argument = "text" | "first" | "last"

/**
 * A refusal to build a character grammar. A helper that can refuse
 * includes this type in its result so callers can handle refusal as a value.
 */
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
 * Match and yield the single scalar in text. Malformed text and other
 * scalar counts are refused. The result type makes refusal explicit so
 * the caller can handle it as a value.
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
 * Match text in order and yield it, including empty text.
 * Refuse malformed text. For a nonempty literal of k scalars, pair
 * neighbors in balanced rounds, then add a root map, so terminal paths
 * have at most ceil(log2 k) + 1 steps. This limits the rounds needed
 * for facts such as FIRST to pass through the literal one level at a time.
 */
export const string = (text: string):
  Result.Result<TextGrammar<string>, CharProblem> => {
  const build = (points: ReadonlyArray<CodePoint>): TextGrammar<string> => {
    const operand = (point: CodePoint) => Option.some(single(point))
    const combined = sequences.combineAll(Arr.map(points, operand))
    return Option.match(combined, {
      onNone: () => pure(text),
      onSome: (source) => as(source, text),
    })
  }
  return Result.map(readArgument("string", "text", text), build)
}

/**
 * Match one scalar in the inclusive range. Each endpoint must be exactly
 * one scalar. Problems are reported in reading order. Check `first`
 * completely, then `last`, then refuse reversed endpoints. An unpaired
 * surrogate takes precedence over a wrong count within the same argument,
 * so a wrong count in `first` comes before an unpaired surrogate in `last`.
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

/** Match any scalar in text, refusing malformed or empty text. */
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
 * Match any scalar outside text. Empty text admits all scalars. Refuse
 * malformed text.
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

/** Unite classes in balanced rounds, with the empty class as identity. */
const classes = balancedReducer(codePoints.union, codePoints.empty)

/** Lift zipRight into Option so none, the absence of a grammar, is its identity. */
const sequences = (() => {
  const reducer = Option.makeReducer(
    Combiner.make<TextGrammar<CodePoint>>(zipRight),
  )
  return balancedReducer(reducer.combine, reducer.initialValue)
})()

/**
 * Build a class by balanced unions of one-scalar classes.
 * Each round merges at most k ranges in all, and there are ceil(log2 k)
 * rounds, for O(k log k) work for k points.
 */
const classOf = (points: ReadonlyArray<CodePoint>): CodePointClass => {
  const only = (point: CodePoint) => codePoints.only(point)
  return classes.combineAll(Arr.map(points, only))
}

const readArgument = (helper: string, argument: Argument, text: string):
  Result.Result<ReadonlyArray<CodePoint>, CharProblem> => {
  const problem = (surrogate: UnpairedSurrogate): CharProblem =>
    Object.freeze({
      _tag: "MalformedArgument", helper, argument, text, surrogate,
    })
  return Result.mapError(codePointsOf(text), problem)
}

/**
 * Decode the argument completely before checking its scalar count so an
 * unpaired surrogate is reported before a wrong count in that argument.
 */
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

/** Match and yield one ASCII decimal digit. */
export const asciiDigit: TextGrammar<CodePoint> = matchClass(asciiDigits)
/** Match and yield one ASCII hexadecimal digit. */
export const hexDigit: TextGrammar<CodePoint> = matchClass(hexDigits)
/** Match and yield one ASCII letter. */
export const asciiLetter: TextGrammar<CodePoint> = matchClass(asciiLetters)
/** Match and yield any Unicode scalar value. */
export const anyCodePoint: TextGrammar<CodePoint> = matchClass(allScalars)
