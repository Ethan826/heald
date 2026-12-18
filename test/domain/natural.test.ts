import { expect, expectTypeOf, it } from "vitest"
import {
  enumerate, naturalEquivalence, succ, zero, type Natural,
} from "../../src/domain/Natural.ts"

it("starts at zero", () => {
  expect(zero).toBe(0)
})

it("counts successive natural numbers", () => {
  expect(succ(zero)).toBe(1)
  expect(succ(succ(zero))).toBe(2)
})

it("compares natural numbers by value", () => {
  expect(naturalEquivalence(succ(zero), succ(zero))).toBe(true)
  expect(naturalEquivalence(zero, succ(zero))).toBe(false)
})

it("enumerates in input order from zero, including duplicates", () => {
  expect(enumerate(["b", "b", "a"])).toEqual([
    ["b", 0], ["b", 1], ["a", 2],
  ])
  expect(enumerate([])).toEqual([])
})

it("requires the natural brand", () => {
  expectTypeOf<number>().not.toExtend<Natural>()
  expectTypeOf(zero).toEqualTypeOf<Natural>()
  expectTypeOf(succ(zero)).toEqualTypeOf<Natural>()
})

it("freezes enumeration pairs and its array, keeping payload identity", () => {
  const payload = { value: "before" }
  const source = [payload]
  const result = enumerate(source)
  expect(Reflect.set([...result], 0, [])).toBe(true)
  expect(Reflect.set(result, 0, [])).toBe(false)
  expect(Object.isFrozen(result)).toBe(true)
  expect(result).toHaveLength(1)
  for (const pair of result) {
    expect(Reflect.set([...pair], 1, zero)).toBe(true)
    expect(Reflect.set(pair, 1, zero)).toBe(false)
    expect(Object.isFrozen(pair)).toBe(true)
    expect(pair[0]).toBe(payload)
  }
  expect(Reflect.set(source, 0, { value: "other" })).toBe(true)
  expect(Reflect.set(payload, "value", "after")).toBe(true)
  expect(result).toEqual([[payload, 0]])
})
