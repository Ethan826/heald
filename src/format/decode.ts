import { Array as Arr, Match, Option, String } from "effect"
import { constant } from "effect/Function"
import type { Cursor, CursorStep } from "../domain/Cursor.ts"
import { succ, zero, type Natural } from "../domain/Natural.ts"
import { decodeAt, type CodePoint } from "./codePoint.ts"

/**
 * The lone surrogate unit (0xD800 to 0xDFFF) and its zero-based
 * UTF-16 index (design 9.3).
 */
export interface MalformedText {
  readonly _tag: "MalformedText"
  readonly unit: number
  readonly utf16Offset: Natural
}

type TextCursor = Cursor<CodePoint, MalformedText>
type TextStep = CursorStep<CodePoint, MalformedText>
type Neighbors = readonly [TextCursor, TextCursor]

/**
 * Build frozen cursor shells with exact remaining UTF-16 unit counts
 * (design 7.4, 7.7). Empty text has bound zero. Each next decodes only
 * at its own index, refusing a lone surrogate when reached (9.3).
 */
export const fromString = (text: string): TextCursor => {
  const length = String.length(text)
  // The measure length - index decreases by one until the unfold ends.
  const unitIndex = (index: Natural):
    Option.Option<readonly [Natural, Natural]> =>
    index < length ? Option.some([index, succ(index)]) : Option.none()
  const indices = Arr.unfold(zero, unitIndex)
  const endIndex = Option.match(Arr.last(indices), {
    onNone: constant(zero), onSome: succ,
  })
  const end = endCursor(text, endIndex)
  const neighbors: Neighbors = [end, end]
  const [first] = Arr.reduceRight(indices, neighbors, prepend(text))
  return first
}

/** The end shell decodes at the end index, which can only yield End. */
const endCursor = (text: string, index: Natural): TextCursor => {
  const end: TextCursor = Object.freeze({
    bound: zero,
    next: () => readStep(text, index, end, end),
  })
  return end
}

/**
 * Fold from the end, one unit per iteration. Keep the two following
 * shells so a scalar can advance by either one or two units in O(1).
 */
const prepend = (text: string) =>
  ([rest, afterRest]: Neighbors, index: Natural): Neighbors => {
    const cursor: TextCursor = Object.freeze({
      bound: succ(rest.bound),
      next: () => readStep(text, index, rest, afterRest),
    })
    return [cursor, rest]
  }

const malformed = (unit: number, utf16Offset: Natural): TextStep => {
  const error: MalformedText = Object.freeze({
    _tag: "MalformedText", unit, utf16Offset,
  })
  return Object.freeze({ _tag: "Error", error })
}

/** Translate exactly one decode step, retaining its UTF-16 error index. */
const readStep = (
  text: string, index: Natural, rest: TextCursor, afterRest: TextCursor,
): TextStep =>
  Match.value(decodeAt(text, index)).pipe(
    Match.tag("Scalar", ({ value, next }): TextStep => Object.freeze({
      _tag: "Token", token: value,
      rest: next === succ(index) ? rest : afterRest,
    })),
    Match.tag("Unpaired", ({ unit }) => malformed(unit, index)),
    Match.tag("End", (): TextStep => Object.freeze({ _tag: "End" })),
    Match.exhaustive,
  )
