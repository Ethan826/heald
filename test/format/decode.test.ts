import { Predicate } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import type { Cursor } from "../../src/domain/Cursor.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import { fromString, type MalformedText } from "../../src/format/decode.ts"

it("reads scalar tokens with exact decreasing UTF-16 bounds", () => {
  let cursor = fromString("a𝄞b")
  for (const [bound, token] of [[4, 97], [3, 0x1d11e], [1, 98]]) {
    expect(cursor.bound).toBe(bound)
    const step = cursor.next()
    assert(Predicate.isTagged(step, "Token"))
    expect(step.token).toBe(token)
    expect(cursor.next()).toEqual(step)
    cursor = step.rest
  }
  expect(cursor.bound).toBe(0)
  expect(cursor.next()).toEqual({ _tag: "End" })
  expect(cursor.next()).toEqual(cursor.next())
})

it("reads empty text with zero bound and repeatable end", () => {
  const cursor = fromString("")
  expect(cursor.bound).toBe(0)
  const end = cursor.next()
  expect(end).toEqual({ _tag: "End" })
  expect(cursor.next()).toEqual(end)
})

it("reads literal U+FFFD as an ordinary token", () => {
  let cursor = fromString("a\ufffdb")
  for (const token of [97, 0xfffd, 98]) {
    const step = cursor.next()
    assert(Predicate.isTagged(step, "Token"))
    expect(step.token).toBe(token)
    cursor = step.rest
  }
  expect(cursor.next()).toEqual({ _tag: "End" })
})

const malformedCases: ReadonlyArray<{
  text: string; tokens: ReadonlyArray<number>; unit: number; offset: number
}> = [
  { text: "x\ud800", tokens: [120], unit: 0xd800, offset: 1 },
  { text: "\ud800x", tokens: [], unit: 0xd800, offset: 0 },
  { text: "ab\udfff", tokens: [97, 98], unit: 0xdfff, offset: 2 },
  { text: "a\udbffb", tokens: [97], unit: 0xdbff, offset: 1 },
  { text: "a\udc00\udfff", tokens: [97], unit: 0xdc00, offset: 1 },
  { text: "𝄞\ud800", tokens: [0x1d11e], unit: 0xd800, offset: 2 },
]

it.each(malformedCases)(
  "F4: reads $tokens before refusing $unit at UTF-16 offset $offset",
  ({ text, tokens, unit, offset }) => {
    let cursor = fromString(text)
    for (const token of tokens) {
      const step = cursor.next()
      assert(Predicate.isTagged(step, "Token"))
      expect(step.token).toBe(token)
      cursor = step.rest
    }
    expect(cursor.bound).toBe(text.length - offset)
    const error = cursor.next()
    expect(error).toEqual({
      _tag: "Error", error: { _tag: "MalformedText", unit,
        utf16Offset: offset },
    })
    expect(cursor.next()).toEqual(error)
  },
)

it("builds and walks 100,000 scalar values without growing the stack", () => {
  const text = "a𝄞".repeat(50_000)
  expect(() => {
    let cursor = fromString(text)
    for (const value of text) {
      const step = cursor.next()
      assert(Predicate.isTagged(step, "Token"))
      expect(step.token).toBe(value.codePointAt(0))
      cursor = step.rest
    }
    expect(cursor.bound).toBe(0)
    expect(cursor.next()).toEqual({ _tag: "End" })
  }).not.toThrow()
})

const refusesWrite = (record: object, key: PropertyKey) => {
  const control = Object.fromEntries(Object.entries(record))
  expect(Object.hasOwn(control, key)).toBe(true)
  expect(Object.isFrozen(record)).toBe(true)
  expect(Reflect.set(control, key, 42)).toBe(true)
  expect(Reflect.set(record, key, 42)).toBe(false)
}

it("freezes the first cursor", () => {
  refusesWrite(fromString("ab"), "bound")
})

it("freezes the rest cursor", () => {
  const step = fromString("ab").next()
  assert(Predicate.isTagged(step, "Token"))
  refusesWrite(step.rest, "bound")
})

it("freezes the empty cursor", () => {
  refusesWrite(fromString(""), "bound")
})

it("freezes a Token step", () => {
  const step = fromString("a").next()
  assert(Predicate.isTagged(step, "Token"))
  refusesWrite(step, "token")
})

it("freezes an Error step", () => {
  const step = fromString("\ud800").next()
  assert(Predicate.isTagged(step, "Error"))
  refusesWrite(step, "error")
})

it("freezes an End step", () => {
  const step = fromString("").next()
  assert(Predicate.isTagged(step, "End"))
  refusesWrite(step, "_tag")
})

it("freezes the malformed-text record", () => {
  const step = fromString("\ud800").next()
  assert(Predicate.isTagged(step, "Error"))
  refusesWrite(step.error, "unit")
})

it("has the exact cursor and malformed-text types", () => {
  expectTypeOf(fromString).toEqualTypeOf<
    (text: string) => Cursor<CodePoint, MalformedText>
  >()
  expectTypeOf<MalformedText>().toEqualTypeOf<{
    readonly _tag: "MalformedText"
    readonly unit: number
    readonly utf16Offset: Natural
  }>()
})
