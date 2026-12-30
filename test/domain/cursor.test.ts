import { Predicate } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import {
  fromArray, type Cursor, type CursorStep,
} from "../../src/domain/Cursor.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import { token } from "../support/source.ts"

const a = token("a")
const b = token("b")
const c = token("c")
const input = [a, b, a, c]

it("reads an empty array as a stable end with zero bound", () => {
  const cursor = fromArray([])
  expect(cursor.bound).toBe(0)
  const end = cursor.next()
  expect(end).toEqual({ _tag: "End" })
  expect(cursor.next()).toBe(end)
})

it("reads tokens by identity in order with exact decreasing bounds", () => {
  let cursor = fromArray(input)
  for (const [index, expected] of input.entries()) {
    expect(cursor.bound).toBe(input.length - index)
    const step = cursor.next()
    expect(cursor.next()).toBe(step)
    assert(Predicate.isTagged(step, "Token"))
    expect(step.token).toBe(expected)
    cursor = step.rest
  }
  expect(cursor.bound).toBe(0)
  expect(cursor.next()).toEqual({ _tag: "End" })
  expect(cursor.next()).toBe(cursor.next())
})

it("reads each index exactly once during construction", () => {
  const reads = [0, 0, 0, 0]
  const observed = new Proxy(input, {
    get(target, key, receiver: unknown): unknown {
      if (typeof key === "string" && Number.isInteger(Number(key))) {
        const index = Number(key)
        const count = reads[index]
        assert(count !== undefined)
        reads[index] = count + 1
      }
      return Reflect.get(target, key, receiver)
    },
  })
  let cursor = fromArray(observed)
  expect(reads).toEqual([1, 1, 1, 1])
  for (const expected of input) {
    const step = cursor.next()
    assert(Predicate.isTagged(step, "Token"))
    expect(step.token).toBe(expected)
    expect(cursor.next()).toBe(step)
    cursor = step.rest
  }
  expect(cursor.next()).toEqual({ _tag: "End" })
  expect(reads).toEqual([1, 1, 1, 1])
})

it("snapshots the array while leaving array and tokens writable", () => {
  const original = token("a")
  const values = [original]
  const cursor = fromArray(values)
  expect(Reflect.set(values, 0, b)).toBe(true)
  expect(Reflect.set(original, "text", "changed")).toBe(true)
  const step = cursor.next()
  assert(Predicate.isTagged(step, "Token"))
  expect(step.token).toBe(original)
  expect(step.token.text).toBe("changed")
})

const refusesWrite = (object: object, key: PropertyKey, value: unknown) => {
  expect(Reflect.set({ ...object }, key, value)).toBe(true)
  expect(Reflect.set(object, key, value)).toBe(false)
  expect(Object.isFrozen(object)).toBe(true)
}

it.each([{ values: [] }, { values: input }])(
  "K20 freezes every cursor and step (M79), case %#", ({ values }) => {
    let cursor = fromArray(values)
    for (const expected of values) {
      const step = cursor.next()
      assert(Predicate.isTagged(step, "Token"))
      refusesWrite(cursor, "bound", -1)
      refusesWrite(cursor, "next", () => ({ _tag: "End" }))
      refusesWrite(step, "token", token("other"))
      refusesWrite(step, "rest", fromArray([]))
      expect(step.token).toBe(expected)
      expect(cursor.next()).toBe(step)
      cursor = step.rest
    }
    const end = cursor.next()
    expect(end).toEqual({ _tag: "End" })
    refusesWrite(cursor, "bound", 1)
    refusesWrite(cursor, "next", () => ({ _tag: "Token" }))
    refusesWrite(end, "_tag", "Token")
    expect(cursor.next()).toBe(end)
  }
)

it("builds and walks 100,000 tokens without recursion overflow", () => {
  const values = Array.from({ length: 100_000 }, (_, index) => index)
  expect(() => {
    let cursor = fromArray(values)
    for (const expected of values) {
      const step = cursor.next()
      assert(Predicate.isTagged(step, "Token"))
      expect(step.token).toBe(expected)
      cursor = step.rest
    }
    expect(cursor.bound).toBe(0)
    expect(cursor.next()).toEqual({ _tag: "End" })
  }).not.toThrow()
})

it("has a Natural bound and the exact readonly step union", () => {
  type Step =
    | { readonly _tag: "Token"; readonly token: string;
        readonly rest: Cursor<string, boolean> }
    | { readonly _tag: "End" }
    | { readonly _tag: "Error"; readonly error: boolean }
  expectTypeOf<Cursor<string, boolean>["bound"]>().toEqualTypeOf<Natural>()
  expectTypeOf<number>().not.toExtend<Cursor<string, boolean>["bound"]>()
  expectTypeOf<CursorStep<string, boolean>>().toEqualTypeOf<Step>()
})
