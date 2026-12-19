import { assert, expect, it } from "@effect/vitest"
import { expectTypeOf } from "vitest"
import { Brand, Option, Result } from "effect"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import {
  ascii, codePointsOf, decodeAt, firstScalar, lastScalar, predecessor,
  successor, toCodePoint, type CodePoint, type DecodeStep,
  type UnpairedSurrogate,
} from "../../src/format/codePoint.ts"

const one = succ(zero)
const two = succ(one)
const three = succ(two)
const four = succ(three)

it("validates scalar values exactly", () => {
  for (const value of [0, 0x41, 0xd7ff, 0xe000, 0x10ffff]) {
    expect(toCodePoint(value)).toEqual(Option.some(value))
  }
  for (const value of [
    -1, 0xd800, 0xdbff, 0xdc00, 0xdfff, 0x110000, 1.5, NaN, Infinity,
  ]) {
    expect(toCodePoint(value)).toEqual(Option.none())
  }
  expect(firstScalar).toBe(0)
  expect(lastScalar).toBe(0x10ffff)
  expect(ascii).toEqual({
    digitZero: 48, digitNine: 57, upperA: 65, upperF: 70, upperZ: 90,
    lowerA: 97, lowerF: 102, lowerZ: 122,
  })
})

it("steps in scalar order and undoes each step", () => {
  const neighbors: ReadonlyArray<readonly [number, number]> = [
    [0, 1], [65, 66], [66, 67], [0xd7ff, 0xe000], [0x10fffe, 0x10ffff],
  ]
  for (const [before, after] of neighbors) {
    const left = toCodePoint(before)
    const right = toCodePoint(after)
    assert(Option.isSome(left))
    assert(Option.isSome(right))
    expect(successor(left.value)).toEqual(right)
    expect(predecessor(right.value)).toEqual(left)
  }
  expect(predecessor(firstScalar)).toEqual(Option.none())
  expect(successor(lastScalar)).toEqual(Option.none())
})

it("F1: agrees with codePointAt on every unit and surrogate pair", () => {
  for (let unit = 0; unit <= 0xffff; unit++) {
    const text = String.fromCharCode(unit)
    const expected = unit >= 0xd800 && unit <= 0xdfff
      ? { _tag: "Unpaired", unit }
      : { _tag: "Scalar", value: text.codePointAt(0), next: 1 }
    expect(decodeAt(text, zero)).toEqual(expected)
  }
  for (let high = 0xd800; high <= 0xdbff; high++) {
    for (let low = 0xdc00; low <= 0xdfff; low++) {
      const text = String.fromCharCode(high, low)
      expect(decodeAt(text, zero)).toEqual({
        _tag: "Scalar", value: text.codePointAt(0), next: 2,
      })
    }
  }
}, 30_000)

it("F1: refuses lone units at each position and reads nonzero indices", () => {
  for (let unit = 0xd800; unit <= 0xdfff; unit++) {
    const text = String.fromCharCode(unit)
    for (const { input, index } of [
      { input: text + "ab", index: zero },
      { input: "ab" + text + "cd", index: two },
      { input: "ab" + text, index: two },
      { input: "ab" + text + "\ud800", index: two },
      { input: text + text, index: zero },
      { input: "ab" + text + text, index: two },
    ]) {
      expect(decodeAt(input, index)).toEqual({ _tag: "Unpaired", unit })
    }
  }
  expect(decodeAt("a𝄞b", one)).toEqual({
    _tag: "Scalar", value: 0x1d11e, next: 3,
  })
  expect(decodeAt("a𝄞b", two)).toEqual({
    _tag: "Unpaired", unit: 0xdd1e,
  })
  expect(decodeAt("a𝄞b", three)).toEqual({
    _tag: "Scalar", value: 98, next: 4,
  })
  expect(decodeAt("a𝄞b", four)).toEqual({ _tag: "End" })
  expect(decodeAt("a", two)).toEqual({ _tag: "End" })
  expect(decodeAt("", zero)).toEqual({ _tag: "End" })
  expect(decodeAt("\udc00\ud800", zero)).toEqual({
    _tag: "Unpaired", unit: 0xdc00,
  })
  expect(decodeAt("\udc00\ud800", one)).toEqual({
    _tag: "Unpaired", unit: 0xd800,
  })
  expect(decodeAt("\ufffd", zero)).toEqual({
    _tag: "Scalar", value: 0xfffd, next: 1,
  })
})

it("decodes whole text and reports the first malformed unit", () => {
  expect(codePointsOf("a𝄞b\ufffd")).toEqual(
    Result.succeed([97, 0x1d11e, 98, 0xfffd]),
  )
  expect(codePointsOf("")).toEqual(Result.succeed([]))
  expect(codePointsOf("𝄞\ud800a\udc00")).toEqual(Result.fail({
    _tag: "UnpairedSurrogate", unit: 0xd800, index: 2,
  }))
})

it("decodes 100,000 scalar values without growing the stack", () => {
  const text = "a𝄞".repeat(50_000)
  expect(() => codePointsOf(text)).not.toThrow()
  expect(codePointsOf(text)).toEqual(
    Result.succeed(Array.from({ length: 100_000 },
      (_, index) => index % 2 === 0 ? 97 : 0x1d11e)),
  )
})

it("freezes decoder records, arrays, and ASCII constants", () => {
  const failure = codePointsOf("\ud800")
  assert(Result.isFailure(failure))
  for (const record of [
    decodeAt("a", zero), decodeAt("\ud800", zero), decodeAt("", zero),
    failure.failure,
    ascii,
  ]) {
    expect(Object.isFrozen(record)).toBe(true)
    const control = Object.fromEntries(Object.entries(record))
    for (const key of Object.keys(record)) {
      expect(Reflect.set(control, key, 42)).toBe(true)
      expect(Reflect.set(record, key, 42)).toBe(false)
    }
  }
  for (const text of ["", "a𝄞"]) {
    const result = codePointsOf(text)
    assert(Result.isSuccess(result))
    const points = result.success
    expect(Object.isFrozen(points)).toBe(true)
    expect(Reflect.set([...points], 0, 42)).toBe(true)
    expect(Reflect.set(points, 0, 42)).toBe(false)
  }
})

it("has the exact scalar and decoder types", () => {
  expectTypeOf<CodePoint>().toEqualTypeOf<Brand.Branded<number, "CodePoint">>()
  expectTypeOf<number>().not.toExtend<CodePoint>()
  expectTypeOf<CodePoint>().toExtend<number>()
  expectTypeOf<DecodeStep>().toEqualTypeOf<
    | { readonly _tag: "Scalar"; readonly value: CodePoint;
        readonly next: Natural }
    | { readonly _tag: "Unpaired"; readonly unit: number }
    | { readonly _tag: "End" }
  >()
  expectTypeOf<UnpairedSurrogate>().toEqualTypeOf<{
    readonly _tag: "UnpairedSurrogate"
    readonly unit: number
    readonly index: Natural
  }>()
  expectTypeOf(decodeAt).toEqualTypeOf<
    (text: string, index: Natural) => DecodeStep
  >()
  expectTypeOf<number>().not.toExtend<Natural>()
  expectTypeOf(codePointsOf).toEqualTypeOf<
    (text: string) => Result.Result<ReadonlyArray<CodePoint>, UnpairedSurrogate>
  >()
  expectTypeOf(toCodePoint).toEqualTypeOf<
    (value: number) => Option.Option<CodePoint>
  >()
  expectTypeOf(successor).toEqualTypeOf<typeof predecessor>()
  expectTypeOf(successor).toEqualTypeOf<
    (value: CodePoint) => Option.Option<CodePoint>
  >()
  expectTypeOf(firstScalar).toEqualTypeOf<CodePoint>()
  expectTypeOf(lastScalar).toEqualTypeOf<CodePoint>()
  expectTypeOf(ascii).toEqualTypeOf<Readonly<{
    digitZero: CodePoint; digitNine: CodePoint; upperA: CodePoint;
    upperF: CodePoint; upperZ: CodePoint; lowerA: CodePoint;
    lowerF: CodePoint; lowerZ: CodePoint
  }>>()
})
