import { Predicate, Option } from "effect"
import { assert, expect, it, vi } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import { decodeAt } from "../../src/format/codePoint.ts"
import { fromString } from "../../src/format/decode.ts"
import { positionAt } from "../../src/format/position.ts"

vi.mock(import("../../src/format/codePoint.ts"), { spy: true })

const decoder = vi.mocked(decodeAt)

it("constructs 1,000 units without decoding and reads only on next", () => {
  decoder.mockClear()
  const text = "a𝄞b".repeat(250)
  let cursor = fromString(text)
  expect(decoder).not.toHaveBeenCalled()
  let index = 0
  for (const point of text) {
    decoder.mockClear()
    const step = cursor.next()
    expect(decoder).toHaveBeenCalledExactlyOnceWith(text, index)
    assert(Predicate.isTagged(step, "Token"))
    expect(step.token).toBe(point.codePointAt(0))
    cursor = step.rest
    index += point.length
  }
  decoder.mockClear()
  expect(cursor.next()).toEqual({ _tag: "End" })
  expect(decoder).toHaveBeenCalledExactlyOnceWith(text, 1000)
})

it("does not decode a malformed unit before reaching its cursor", () => {
  decoder.mockClear()
  const text = "x\ud800"
  const cursor = fromString(text)
  expect(decoder).not.toHaveBeenCalled()
  const step = cursor.next()
  expect(decoder).toHaveBeenCalledExactlyOnceWith(text, 0)
  assert(Predicate.isTagged(step, "Token"))
  expect(step.token).toBe(120)
  decoder.mockClear()
  expect(step.rest.next()).toEqual({
    _tag: "Error",
    error: { _tag: "MalformedText", unit: 0xd800, utf16Offset: 1 },
  })
  expect(decoder).toHaveBeenCalledExactlyOnceWith(text, 1)
})

it("decodes exactly three points for offset three in 100,000 points", () => {
  decoder.mockClear()
  const text = "a𝄞".repeat(50_000)
  const found = positionAt(text, succ(succ(succ(zero))))
  expect(decoder).toHaveBeenCalledTimes(3)
  expect(decoder.mock.calls.map(([input, index]) =>
    [input === text, index])).toEqual([[true, 0], [true, 1], [true, 3]])
  expect(found).toEqual(Option.some({
    offset: 3, utf16Offset: 4, line: 1, column: 4,
  }))
})
