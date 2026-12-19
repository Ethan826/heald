import { Iterable, Match, Option, String } from "effect"
import { succ, zero, type Natural } from "../domain/Natural.ts"
import { decodeAt, type CodePoint } from "./codePoint.ts"

/**
 * Text position (design 9.2). Offsets are zero-based code point and
 * UTF-16 unit counts; line and code point column are one-based.
 */
export interface Position {
  readonly offset: Natural
  readonly utf16Offset: Natural
  readonly line: Natural
  readonly column: Natural
}

const one = succ(zero)
const makePosition = (
  offset: Natural, utf16Offset: Natural, line: Natural, column: Natural,
): Position => Object.freeze({ offset, utf16Offset, line, column })

const start = makePosition(zero, zero, one, one)

/**
 * Find the position at a code point offset (design 9.2 and 14.7).
 * Line breaks are exactly `\n`, `\r\n` (one break), and `\r` when
 * no `\n` follows. A break's characters belong to the line they end.
 * U+2028, U+2029 and U+0085 are ordinary characters.
 * Columns count code points.
 * The end and the first lone surrogate itself have positions. Past
 * either, return none. Only preceding points are decoded.
 */
export const positionAt = (text: string, offset: Natural):
  Option.Option<Position> => {
  const reached = (position: Position) => position.offset === offset
  const next = (position: Position): Option.Option<Position> =>
    reached(position) ? Option.none() : advance(text, position)
  const emit = (position: Position):
    readonly [Position, Option.Option<Position>] =>
    [position, next(position)]
  const positions = Iterable.unfold(Option.some(start), Option.map(emit))
  const found = Iterable.findFirst(positions, reached)
  return Option.isSome(found) ? Object.freeze(found) : found
}

const carriageReturn = 0x0d
const lineFeed = 0x0a

/** CR ends a line unless the following UTF-16 unit is LF (design 9.2). */
const endsLine = (text: string, point: CodePoint, next: Natural): boolean =>
  point === lineFeed || (point === carriageReturn
    && !Option.contains(String.charCodeAt(text, next), lineFeed))

const moved = (
  text: string, position: Position, point: CodePoint, next: Natural,
): Position => {
  const lineEnded = endsLine(text, point, next)
  const line = lineEnded ? succ(position.line) : position.line
  const column = lineEnded ? one : succ(position.column)
  return makePosition(succ(position.offset), next, line, column)
}

/**
 * Each successful advance decreases the remaining requested offset by
 * one. End or a lone surrogate terminates the walk immediately.
 */
const advance = (text: string, position: Position): Option.Option<Position> =>
  Match.value(decodeAt(text, position.utf16Offset)).pipe(
    Match.tag("Scalar", ({ value, next }) =>
      Option.some(moved(text, position, value, next))),
    Match.tag("Unpaired", Option.none<Position>),
    Match.tag("End", Option.none<Position>),
    Match.exhaustive,
  )
