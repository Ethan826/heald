import { Option } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import { positionAt, type Position } from "../../src/format/position.ts"

const natural = (value: number): Natural => {
  let result = zero
  for (let index = 0; index < value; index++) result = succ(result)
  return result
}

type Fields = readonly [number, number, number, number]

const expected = ([offset, utf16Offset, line, column]: Fields) =>
  Option.some({ offset, utf16Offset, line, column })

const table: ReadonlyArray<Fields> = [
  [0, 0, 1, 1], [1, 1, 1, 2], [2, 3, 1, 3],
  [3, 4, 1, 4], [4, 5, 2, 1], [5, 6, 2, 2],
]

it.each(table)("F2: design 9.2 position (%i, %i, %i, %i)",
  (...fields) => {
    const [offset] = fields
    expect(positionAt("a𝄞\r\nb", natural(offset))).toEqual(expected(fields))
  })

const lineCases: ReadonlyArray<{ text: string; fields: Fields }> = [
  { text: "a\rb", fields: [2, 2, 2, 1] },
  { text: "a\r", fields: [2, 2, 2, 1] },
  { text: "\u2028", fields: [1, 1, 1, 2] },
  { text: "\u2029", fields: [1, 1, 1, 2] },
  { text: "\u0085", fields: [1, 1, 1, 2] },
  { text: "\ufffd", fields: [1, 1, 1, 2] },
]

it.each(lineCases)("F2: counts line breaks and ordinary characters: $text",
  ({ text, fields }) => {
    expect(positionAt(text, natural(fields[0]))).toEqual(expected(fields))
  })

const boundaryCases: ReadonlyArray<{ text: string; fields: Fields }> = [
  { text: "", fields: [0, 0, 1, 1] },
  { text: "\ud800", fields: [0, 0, 1, 1] },
  { text: "𝄞\ud800", fields: [1, 2, 1, 2] },
  { text: "\r\ud800", fields: [1, 1, 2, 1] },
  { text: "a𝄞", fields: [2, 3, 1, 3] },
]

it.each(boundaryCases)("locates the end or first malformed unit: $text",
  ({ text, fields }) => {
    expect(positionAt(text, natural(fields[0]))).toEqual(expected(fields))
  })

it.each([
  { text: "", offset: 1 },
  { text: "𝄞\ud800", offset: 2 },
  { text: "a𝄞", offset: 3 },
  { text: "a", offset: 100 },
])("refuses an unreachable position at $offset in $text",
  ({ text, offset }) => {
    expect(positionAt(text, natural(offset))).toEqual(Option.none())
  })

const generator = () => {
  let state = 0x12345678
  const next = (bound: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return (state >>> 8) % bound
  }
  const alphabet = ["a", "𝄞", "\r", "\n", "\u2028", "\u0085"]
  return () => Array.from({ length: next(41) }, () => {
    const point = alphabet[next(alphabet.length)]
    assert(point !== undefined)
    return point
  }).join("")
}

// Scan the whole code point array so CR can inspect the following point.
const oracle = (points: ReadonlyArray<string>): ReadonlyArray<Fields> => {
  let line = 1
  let lineStart = 0
  let utf16Offset = 0
  const positions: Array<Fields> = []
  for (const [offset, point] of points.entries()) {
    positions.push([offset, utf16Offset, line, offset - lineStart + 1])
    utf16Offset += point.length
    if (point === "\n" || (point === "\r" && points[offset + 1] !== "\n")) {
      line++
      lineStart = offset + 1
    }
  }
  positions.push([
    points.length, utf16Offset, line, points.length - lineStart + 1,
  ])
  return positions
}

it("F3: agrees with the independent oracle at every seeded offset", () => {
  const generate = generator()
  for (let sample = 0; sample < 2000; sample++) {
    const text = generate()
    let offset = zero
    for (const fields of oracle(Array.from(text))) {
      expect(positionAt(text, offset)).toEqual(expected(fields))
      offset = succ(offset)
    }
  }
}, 30_000)

it("reaches the end of 100,000 lines without growing the stack", () => {
  const text = "a\r\n".repeat(100_000)
  const offset = natural(300_000)
  expect(() => positionAt(text, offset)).not.toThrow()
  expect(positionAt(text, offset)).toEqual(
    expected([300_000, 300_000, 100_001, 1]),
  )
})

const refusesWrite = (record: object, key: PropertyKey) => {
  const control = Object.fromEntries(Object.entries(record))
  expect(Object.hasOwn(control, key)).toBe(true)
  expect(Object.isFrozen(record)).toBe(true)
  expect(Reflect.set(control, key, 42)).toBe(true)
  expect(Reflect.set(record, key, 42)).toBe(false)
}

it("freezes the position", () => {
  const found = positionAt("a", zero)
  assert(Option.isSome(found))
  refusesWrite(found.value, "column")
})

it("freezes the Some holding the position", () => {
  const found = positionAt("a", zero)
  assert(Option.isSome(found))
  refusesWrite(found, "value")
})

it("leaves the shared None unfrozen", () => {
  const found = positionAt("", succ(zero))
  expect(found).toBe(Option.none())
  expect(Object.isFrozen(found)).toBe(false)
})

it("has the exact position and positionAt types", () => {
  expectTypeOf(positionAt).toEqualTypeOf<
    (text: string, offset: Natural) => Option.Option<Position>
  >()
  expectTypeOf<number>().not.toExtend<Parameters<typeof positionAt>[1]>()
  expectTypeOf<Position>().toEqualTypeOf<{
    readonly offset: Natural
    readonly utf16Offset: Natural
    readonly line: Natural
    readonly column: Natural
  }>()
})
