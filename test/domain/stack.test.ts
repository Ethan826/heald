import { Option } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import {
  PersistentStack, persistentStack, type StackOps,
} from "../../src/domain/Stack.ts"

it("returns none for the empty stack", () => {
  const ops = persistentStack<number>()
  expect(ops.uncons(ops.empty)).toBe(Option.none())
})

it("returns the latest item and the very tail passed to push", () => {
  const ops = persistentStack<number>()
  const first = ops.push(ops.empty, 1)
  const second = ops.push(first, 2)
  const top = ops.uncons(second)
  const bottom = ops.uncons(first)
  assert(Option.isSome(top))
  assert(Option.isSome(bottom))
  expect(top.value[0]).toBe(2)
  expect(top.value[1]).toBe(first)
  expect(bottom.value[0]).toBe(1)
  expect(bottom.value[1]).toBe(ops.empty)
  expect(ops.uncons(second)).toBe(top)
})

it("shares an unchanged tail between independent pushes", () => {
  const ops = persistentStack<number>()
  const shared = ops.push(ops.empty, 1)
  const left = ops.push(shared, 2)
  const right = ops.push(shared, 3)
  const branches = [[left, 2, shared], [right, 3, shared],
    [shared, 1, ops.empty]] satisfies ReadonlyArray<
      readonly [PersistentStack<number>, number, PersistentStack<number>]
    >
  for (const [stack, item, tail] of branches) {
    const top = ops.uncons(stack)
    assert(Option.isSome(top))
    expect(top.value[0]).toBe(item)
    expect(top.value[1]).toBe(tail)
  }
  expect(ops.uncons(ops.empty)).toBe(Option.none())
  expect(left).not.toBe(right)
})

const refusesWrite = (object: object, key: PropertyKey, value: unknown) => {
  expect(Reflect.set({ ...object }, key, value)).toBe(true)
  expect(Reflect.set(object, key, value)).toBe(false)
  expect(Object.isFrozen(object)).toBe(true)
}

it("freezes the ops, stack instances, stored pair and Some", () => {
  const ops = persistentStack<number>()
  const stack = ops.push(ops.empty, 1)
  const top = ops.uncons(stack)
  assert(Option.isSome(top))
  refusesWrite(ops, "push", () => ops.empty)
  refusesWrite(ops.empty, "extra", 1)
  refusesWrite(stack, "extra", 1)
  refusesWrite(top, "value", [2, ops.empty])
  refusesWrite(top.value, 0, 2)
  refusesWrite(top.value, 1, stack)
  expect(ops.uncons(stack)).toBe(top)
  expect(Object.isFrozen(Option.none())).toBe(false)
})

it("freezes the stack class and prototype", () => {
  refusesWrite(PersistentStack, "extra", 1)
  refusesWrite(PersistentStack.prototype, "extra", 1)
})

it("pushes and reads 100,000 items without recursion overflow", () => {
  const ops = persistentStack<number>()
  const count = 100_000
  expect(() => {
    let stack = ops.empty
    for (let index = 0; index < count; index++) {
      stack = ops.push(stack, index)
    }
    for (let index = count - 1; index >= 0; index--) {
      const top = ops.uncons(stack)
      assert(Option.isSome(top))
      expect(top.value[0]).toBe(index)
      stack = top.value[1]
    }
    expect(stack).toBe(ops.empty)
  }).not.toThrow()
})

it("is opaque and admits an array-backed StackOps implementation", () => {
  expectTypeOf<keyof PersistentStack<number>>().toEqualTypeOf<never>()
  expectTypeOf({}).not.toExtend<PersistentStack<number>>()
  expectTypeOf<typeof PersistentStack>().not.toExtend<
    new (...args: ReadonlyArray<never>) => PersistentStack<number>
  >()
  const arrayOps: StackOps<ReadonlyArray<number>, number> = {
    empty: [],
    push: (stack, item) => [item, ...stack],
    uncons: ([head, ...tail]) => head === undefined
      ? Option.none()
      : Option.some([head, tail]),
  }
  expect(arrayOps.uncons(arrayOps.push(arrayOps.empty, 1)))
    .toEqual(Option.some([1, []]))
})
