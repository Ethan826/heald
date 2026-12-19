import { Array as Arr, Iterable, Option } from "effect"
import { PersistentStack } from "../domain/Stack.ts"
import type { TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import {
  ascii, type CodePoint, firstScalar, lastScalar, predecessor, successor,
} from "./codePoint.ts"

/** An inclusive range in scalar order (design 9.4). */
export interface CodePointRange {
  readonly first: CodePoint
  readonly last: CodePoint
}
/** Frozen, canonical scalar ranges (design 9.4). */
class CodePointClass {
  readonly #ranges: ReadonlyArray<CodePointRange>
  readonly ranges: ReadonlyArray<CodePointRange>

  constructor(ranges: ReadonlyArray<CodePointRange>) {
    const freezeRange = (entry: CodePointRange) => Object.freeze(entry)
    this.#ranges = Object.freeze(Arr.map(ranges, freezeRange))
    this.ranges = this.#ranges
    Object.freeze(this)
  }
}

/** A canonical list of disjoint, nonadjacent scalar ranges (design 9.4). */
export type { CodePointClass }

const empty = new CodePointClass([])

/** An inclusive scalar range, or the empty class if reversed (design 9.4). */
export const rangeClass = (
  first: CodePoint, last: CodePoint,
): CodePointClass =>
  first > last ? empty : new CodePointClass([{ first, last }])

/** The gaps before, between and after the ranges (design 9.4). */
export const complement = (terminals: CodePointClass): CodePointClass => {
  const cut = (start: Option.Option<CodePoint>, entry: CodePointRange):
    readonly [Option.Option<CodePoint>, Option.Option<CodePointRange>] =>
    [successor(entry.last), gap(start, predecessor(entry.first))]
  const [start, gaps] = Arr.mapAccum(
    terminals.ranges, Option.some(firstScalar), cut,
  )
  const tail = gap(start, Option.some(lastScalar))
  return new CodePointClass(Arr.getSomes(Arr.append(gaps, tail)))
}

/** Visit each scalar once and keep its maximal accepting runs (design 5.3). */
export const satisfy = (
  holds: (value: CodePoint) => boolean,
): CodePointClass => {
  const step = (current: Option.Option<CodePoint>) =>
    Option.map(current, scalarStep)
  const points = Iterable.unfold<Option.Option<CodePoint>, CodePoint>(
    Option.some(firstScalar), step,
  )
  const singleton = (value: CodePoint): CodePointRange =>
    ({ first: value, last: value })
  const accepts = (value: CodePoint) => holds(value)
  const selected = Iterable.filter(points, accepts)
  return coalesce(Iterable.map(selected, singleton))
}

const scalarStep = (value: CodePoint):
  readonly [CodePoint, Option.Option<CodePoint>] => [value, successor(value)]

/** Compute a gap only when both endpoints exist and are ordered. */
const gap = (first: Option.Option<CodePoint>, last: Option.Option<CodePoint>):
  Option.Option<CodePointRange> => {
  if (Option.isNone(first) || Option.isNone(last)) return Option.none()
  if (first.value > last.value) return Option.none()
  return Option.some({ first: first.value, last: last.value })
}

/** Search an interval of range indices, halving it on each recursive call. */
const search = (
  ranges: ReadonlyArray<CodePointRange>, token: CodePoint,
  start: number, end: number,
): boolean => {
  if (start >= end) return false
  const halves = 2
  const middle = start + Math.floor((end - start) / halves)
  const candidate = Arr.get(ranges, middle)
  if (Option.isNone(candidate)) return false
  const { first, last } = candidate.value
  if (token < first) return search(ranges, token, start, middle)
  if (token > last) return search(ranges, token, middle + 1, end)
  return true
}

type Indices = readonly [left: number, right: number]
type Ranges = ReadonlyArray<CodePointRange>
const start: Indices = [0, 0]

/** Yield the earlier range and advance its index. */
const mergeNext = (left: Ranges, right: Ranges) =>
  ([leftIndex, rightIndex]: Indices):
    Option.Option<readonly [CodePointRange, Indices]> => {
    const earlier = Arr.get(left, leftIndex)
    const later = Arr.get(right, rightIndex)
    if (Option.isNone(earlier)) {
      const advanceRight = (entry: CodePointRange):
        readonly [CodePointRange, Indices] =>
        [entry, [leftIndex, rightIndex + 1]]
      return Option.map(later, advanceRight)
    }
    if (Option.isNone(later) || earlier.value.first <= later.value.first) {
      return Option.some([earlier.value, [leftIndex + 1, rightIndex]])
    }
    return Option.some([later.value, [leftIndex, rightIndex + 1]])
  }

type RangeStack = PersistentStack<CodePointRange>

/** Keep sorted input in reverse order, joining with the most recent range. */
const extend = (stack: RangeStack, entry: CodePointRange): RangeStack => {
  const top = PersistentStack.uncons(stack)
  if (Option.isNone(top)) return PersistentStack.push(stack, entry)
  const [previous, rest] = top.value
  const touches = Option.contains(successor(previous.last), entry.first)
  if (entry.first > previous.last && !touches) {
    return PersistentStack.push(stack, entry)
  }
  const last = previous.last >= entry.last ? previous.last : entry.last
  return PersistentStack.push(rest, { first: previous.first, last })
}

/** Consume each sorted range once, then reverse the finished range stack. */
const coalesce = (sorted: Iterable<CodePointRange>): CodePointClass => {
  const initial = PersistentStack.empty<CodePointRange>()
  const stack = Iterable.reduce(sorted, initial, extend)
  const pop = (remaining: RangeStack) => PersistentStack.uncons(remaining)
  const reversed = Arr.unfold(stack, pop)
  return new CodePointClass(Arr.reverse(reversed))
}

const union = (left: CodePointClass, right: CodePointClass): CodePointClass =>
  coalesce(Iterable.unfold(start, mergeNext(left.ranges, right.ranges)))

/** Emit the overlap if any, advancing the range that finishes first. */
const overlapNext = (left: Ranges, right: Ranges) =>
  ([leftIndex, rightIndex]: Indices):
    Option.Option<readonly [Option.Option<CodePointRange>, Indices]> => {
    const earlier = Arr.get(left, leftIndex)
    const later = Arr.get(right, rightIndex)
    if (Option.isNone(earlier) || Option.isNone(later)) return Option.none()
    const first = earlier.value.first >= later.value.first
      ? earlier.value.first : later.value.first
    const leftEndsFirst = earlier.value.last <= later.value.last
    const last = leftEndsFirst ? earlier.value.last : later.value.last
    const overlap = first <= last ? Option.some({ first, last }) : Option.none()
    const next: Indices = leftEndsFirst
      ? [leftIndex + 1, rightIndex] : [leftIndex, rightIndex + 1]
    return Option.some([overlap, next])
  }

const intersection = (
  left: CodePointClass, right: CodePointClass,
): CodePointClass => new CodePointClass(Arr.getSomes(
  Iterable.unfold(start, overlapNext(left.ranges, right.ranges)),
))

const sameRanges = Arr.makeEquivalence<CodePointRange>((left, right) =>
  left.first === right.first && left.last === right.last)
const firstOf = (entry: CodePointRange) => entry.first

/** Scalar membership, class operations and lowest witnesses (design 5.3). */
export const codePoints: TerminalAlgebra<CodePoint, CodePointClass> =
  Object.freeze<TerminalAlgebra<CodePoint, CodePointClass>>({
    empty, union, intersection,
    only: (token) => rangeClass(token, token),
    member: ({ ranges }, token) => search(ranges, token, 0, Arr.length(ranges)),
    witness: ({ ranges }) => Option.map(Arr.head(ranges), firstOf),
    equivalence: (left, right) => sameRanges(left.ranges, right.ranges),
  })

/** The ASCII decimal digits (design 9.4). */
export const asciiDigits = rangeClass(ascii.digitZero, ascii.digitNine)

/** The ASCII hexadecimal digits, in both cases (design 9.4). */
export const hexDigits = new CodePointClass([
  { first: ascii.digitZero, last: ascii.digitNine },
  { first: ascii.upperA, last: ascii.upperF },
  { first: ascii.lowerA, last: ascii.lowerF },
])

/** The ASCII letters, in both cases (design 9.4). */
export const asciiLetters = new CodePointClass([
  { first: ascii.upperA, last: ascii.upperZ },
  { first: ascii.lowerA, last: ascii.lowerZ },
])

/** All Unicode scalar values in a single scalar-order range (design 9.4). */
export const allScalars = rangeClass(firstScalar, lastScalar)

Object.freeze(CodePointClass.prototype)
Object.freeze(CodePointClass)
