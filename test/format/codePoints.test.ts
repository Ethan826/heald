import { assert, expect, expectTypeOf, it } from "vitest"
import { Option } from "effect"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { toCodePoint, type CodePoint } from "../../src/format/codePoint.ts"
import {
  allScalars, asciiDigits, asciiLetters, codePoints, complement, hexDigits,
  rangeClass, satisfy, type CodePointClass, type CodePointRange,
} from "../../src/format/codePoints.ts"

const point = (value: number): CodePoint => {
  const result = toCodePoint(value)
  assert(Option.isSome(result))
  return result.value
}

const range = (first: number, last: number): CodePointClass =>
  rangeClass(point(first), point(last))
const { empty, union, intersection, member, only, witness, equivalence } =
  codePoints

const universe = [
  ...Array.from({ length: 301 }, (_, index) => index),
  ...Array.from({ length: 16 }, (_, index) => 0xd7f0 + index),
  ...Array.from({ length: 17 }, (_, index) => 0xe000 + index),
]

type Description = ReadonlyArray<readonly [number, number]>

const generator = () => {
  let state = 0x12345678
  const next = (bound: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return (state >>> 8) % bound
  }
  return (): Description => Array.from({ length: next(6) }, () => {
    const first = universe[next(universe.length)]
    const last = universe[next(universe.length)]
    assert(first !== undefined && last !== undefined)
    return [Math.min(first, last), Math.max(first, last)]
  })
}

const build = (description: Description): CodePointClass =>
  description.reduce((result, [first, last]) =>
    union(result, range(first, last)), empty)

const bits = (description: Description): ReadonlyArray<boolean> =>
  universe.map(value => description.some(([first, last]) =>
    first <= value && value <= last))

const members = (terminals: CodePointClass): ReadonlyArray<boolean> =>
  universe.map(value => member(terminals, point(value)))

const canonical = (terminals: CodePointClass): boolean =>
  terminals.ranges.every(({ first, last }, index, ranges) => {
    const previous = ranges[index - 1]
    if (first > last) return false
    if (previous === undefined) return true
    return previous.last + 1 < first &&
      !(previous.last === 0xd7ff && first === 0xe000)
  })

it("K2: matches independent bit sets on 2,000 seeded cases", () => {
  const generate = generator()
  for (let index = 0; index < 2000; index++) {
    const left = generate()
    const right = generate()
    const leftClass = build(left)
    const rightClass = build(right)
    const leftBits = bits(left)
    const rightBits = bits(right)
    const either = union(leftClass, rightClass)
    const both = intersection(leftClass, rightClass)
    const inverse = complement(leftClass)
    expect(members(leftClass)).toEqual(leftBits)
    expect(members(rightClass)).toEqual(rightBits)
    expect(members(either)).toEqual(
      leftBits.map((value, bit) => value || rightBits[bit] === true),
    )
    expect(members(both)).toEqual(
      leftBits.map((value, bit) => value && rightBits[bit] === true),
    )
    expect(members(inverse)).toEqual(leftBits.map(value => !value))
    expect([leftClass, rightClass, either, both, inverse].every(canonical))
      .toBe(true)
  }
}, 30_000)

it("finds witnesses and equivalence throughout the scalar universe", () => {
  expect(witness(complement(range(0, 0x12c)))).toEqual(Option.some(0x12d))
  expect(equivalence(only(point(0x12d)), empty)).toBe(false)
  expect(equivalence(complement(empty), allScalars)).toBe(true)
  expect(equivalence(complement(allScalars), empty)).toBe(true)
  expect(member(allScalars, point(0x10ffff))).toBe(true)
  expect(witness(allScalars)).toEqual(Option.some(0))
  expect(witness(empty)).toEqual(Option.none())
})

it("represents equal sets by identical canonical range lists", () => {
  const expected = range(1, 12)
  for (const candidate of [
    union(range(1, 7), range(5, 12)),
    union(range(4, 8), expected),
    union(range(8, 12), range(1, 7)),
    complement(complement(expected)),
  ]) {
    expect(candidate.ranges).toEqual([{ first: 1, last: 12 }])
    expect(equivalence(candidate, expected)).toBe(true)
  }
  expect(equivalence(expected, range(1, 13))).toBe(false)
  expect(union(range(0xe000, 0xe000), range(0xd7ff, 0xd7ff)).ranges)
    .toEqual([{ first: 0xd7ff, last: 0xe000 }])
  expect(range(0xd7ff, 0xe000).ranges)
    .toEqual([{ first: 0xd7ff, last: 0xe000 }])
  expect(range(10, 1).ranges).toEqual([])
})

it("searches both ends and gaps of many ranges", () => {
  const terminals = build(Array.from({ length: 100 },
    (_, index) => [index * 4 + 1, index * 4 + 2]))
  for (let index = 0; index < 100; index++) {
    for (const offset of [0, 1, 2, 3]) {
      expect(member(terminals, point(index * 4 + offset)))
        .toBe(offset === 1 || offset === 2)
    }
  }
})

it("handles 100,000 ranges with stack-safe operations", () => {
  const accepts = (value: CodePoint) =>
    value >= 0x10000 && value < 0x10000 + 200_000 && value % 2 === 0
  expect(() => satisfy(accepts)).not.toThrow()
  const alternating = satisfy(accepts)
  expect(alternating.ranges.length).toBe(100_000)
  const other = range(0x10001, 0x10000 + 199_997)
  expect(() => union(alternating, other)).not.toThrow()
  expect(() => intersection(alternating, other)).not.toThrow()
  expect(() => complement(alternating)).not.toThrow()
  const either = union(alternating, other)
  const both = intersection(alternating, other)
  const inverse = complement(alternating)
  expect(both.ranges.length).toBe(99_998)
  expect(member(both, point(0x10002))).toBe(true)
  expect(member(both, point(0x10000 + 199_996))).toBe(true)
  expect(member(both, point(0x10000))).toBe(false)
  expect(member(both, point(0x10000 + 199_998))).toBe(false)
  for (const value of [0x10000, 0x10000 + 199_998]) {
    expect(member(either, point(value))).toBe(true)
    expect(member(inverse, point(value))).toBe(false)
    expect(member(inverse, point(value + 1))).toBe(true)
  }
  expect(canonical(either)).toBe(true)
  expect(canonical(inverse)).toBe(true)
})

it("satisfy visits every scalar once in order and records maximal runs", () => {
  let count = 0
  let previous = -1
  let ordered = true
  let unary = true
  const selected = satisfy((value, ...extra: ReadonlyArray<unknown>) => {
    count++
    unary = unary && extra.length === 0
    const expected = previous === 0xd7ff ? 0xe000 : previous + 1
    ordered = ordered && value === expected
    previous = value
    return value === 0xd7ff || value === 0xe000 || value === 0x10ffff
  })
  expect(count).toBe(1_112_064)
  expect(unary).toBe(true)
  expect(ordered).toBe(true)
  expect(previous).toBe(0x10ffff)
  expect(selected.ranges).toEqual([
    { first: 0xd7ff, last: 0xe000 }, { first: 0x10ffff, last: 0x10ffff },
  ])
  expect(equivalence(satisfy(value => value >= 48 && value <= 57),
    asciiDigits)).toBe(true)
  expect(equivalence(satisfy(() => false), empty)).toBe(true)
})

const frozen = (record: object, key: PropertyKey) => {
  expect(Object.isFrozen(record)).toBe(true)
  const entry = (ownKey: PropertyKey): readonly [PropertyKey, unknown] =>
    [ownKey, Reflect.get(record, ownKey)]
  const entries = Reflect.ownKeys(record).map(entry)
  const control = Object.fromEntries(entries)
  expect(Reflect.set(control, key, 42)).toBe(true)
  expect(Reflect.set(record, key, 42)).toBe(false)
}

it("freezes the algebra, class, ranges, prototype and constructor", () => {
  const terminals = range(1, 3)
  frozen(codePoints, "empty")
  frozen(terminals, "ranges")
  expect(Object.isFrozen(terminals.ranges)).toBe(true)
  expect(Reflect.set([...terminals.ranges], 0, {})).toBe(true)
  expect(Reflect.set(terminals.ranges, 0, {})).toBe(false)
  const first = terminals.ranges[0]
  assert(first !== undefined)
  frozen(first, "first")
  const prototype = Reflect.getPrototypeOf(terminals)
  assert(prototype !== null)
  frozen(prototype, "constructor")
  const constructor: unknown = Reflect.get(prototype, "constructor")
  assert(typeof constructor === "function")
  frozen(constructor, "extra")
})

it("has exact class and algebra types", () => {
  expectTypeOf<CodePointRange>().toEqualTypeOf<{
    readonly first: CodePoint; readonly last: CodePoint
  }>()
  expectTypeOf<CodePointClass["ranges"]>()
    .toEqualTypeOf<ReadonlyArray<CodePointRange>>()
  expectTypeOf<{ readonly ranges: ReadonlyArray<CodePointRange> }>()
    .not.toExtend<CodePointClass>()
  expectTypeOf(codePoints)
    .toEqualTypeOf<TerminalAlgebra<CodePoint, CodePointClass>>()
  expectTypeOf(rangeClass).toEqualTypeOf<
    (first: CodePoint, last: CodePoint) => CodePointClass
  >()
  expectTypeOf(complement).toEqualTypeOf<
    (terminals: CodePointClass) => CodePointClass
  >()
  expectTypeOf(satisfy).toEqualTypeOf<
    (holds: (value: CodePoint) => boolean) => CodePointClass
  >()
  expectTypeOf(asciiDigits).toEqualTypeOf<CodePointClass>()
  expectTypeOf(hexDigits).toEqualTypeOf<CodePointClass>()
  expectTypeOf(asciiLetters).toEqualTypeOf<CodePointClass>()
  expectTypeOf(allScalars).toEqualTypeOf<CodePointClass>()
})
