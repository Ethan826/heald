import { Match } from "effect"
import { expect, it } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { EKind, Value } from "./description.ts"
import {
  binaryAction, listAction, tokenValue, unaryAction,
} from "./values.ts"

const first: Value<EKind> = { _tag: "Nat", value: zero }
const second: Value<EKind> = { _tag: "Nat", value: succ(zero) }
const pair: Value<EKind> = { _tag: "Pair", left: first, right: second }
const empty: Value<EKind> = { _tag: "Null" }

const expectFrozenValue = (value: Value<EKind>): void => {
  const control = { ...value }
  expect(Reflect.set(control, "_tag", "changed")).toBe(true)
  expect(Object.isFrozen(value)).toBe(true)
  expect(Reflect.set(value, "_tag", "changed")).toBe(false)
}

it("wraps the actual token without freezing caller data", () => {
  const token = { kind: "a" as const, payload: succ(zero) }
  const value = tokenValue(token)
  expect(value).toEqual({ _tag: "Token", token })
  Match.value(value).pipe(
    Match.tag("Token", (wrapped) => { expect(wrapped.token).toBe(token) }),
    Match.orElse(() => expect.unreachable("expected a token value")),
  )
  expect(Object.isFrozen(value)).toBe(true)
  expect(Reflect.set(token, "payload", zero)).toBe(true)
})

it("implements id, tag and constant actions", () => {
  expect(unaryAction<EKind>({ _tag: "Id" })(pair)).toBe(pair)
  expect(unaryAction<EKind>({ _tag: "Tag", name: "m" })(pair))
    .toEqual({ _tag: "Tag", name: "m", value: pair })
  for (const value of [first, second, empty, pair]) {
    expect(unaryAction({ _tag: "Const", value })(empty)).toBe(value)
  }
})

it("projects only pairs, including nested pairs", () => {
  const nested: Value<EKind> = { _tag: "Pair", left: pair, right: empty }
  const fst = unaryAction<EKind>({ _tag: "Fst" })
  const snd = unaryAction<EKind>({ _tag: "Snd" })
  expect(fst(pair)).toBe(first)
  expect(snd(pair)).toBe(second)
  expect(fst(nested)).toBe(pair)
  expect(snd(nested)).toBe(empty)
  const others: ReadonlyArray<Value<EKind>> = [
    empty, first, { _tag: "Token", token: { kind: "a", payload: zero } },
    { _tag: "Tag", name: "m", value: pair },
    { _tag: "List", values: [first, second] },
  ]
  for (const value of others) {
    expect(fst(value)).toEqual(empty)
    expect(snd(value)).toEqual(empty)
  }
})

it("combines ordered binary arguments", () => {
  expect(binaryAction<EKind>("pair")(first, second)).toEqual(pair)
  expect(binaryAction<EKind>("left")(first, second)).toBe(first)
  expect(binaryAction<EKind>("right")(first, second)).toBe(second)
})

it("copies list containers and preserves element order and identity", () => {
  const third: Value<EKind> = { _tag: "Nat", value: succ(succ(zero)) }
  expect(first).not.toEqual(second)
  expect(first).not.toEqual(third)
  expect(second).not.toEqual(third)
  const values = [first, second, third]
  const list = listAction<EKind>("list")(values)
  expect(list).toEqual({ _tag: "List", values: [first, second, third] })
  expect(Reflect.set(values, 0, third)).toBe(true)
  expect(values).toEqual([third, second, third])
  expect(list).toEqual({ _tag: "List", values: [first, second, third] })
  Match.value(list).pipe(
    Match.tag("List", ({ values: stored }) => {
      expect(stored[0]).toBe(first)
      expect(stored[1]).toBe(second)
      expect(stored[2]).toBe(third)
      expect(Object.isFrozen(stored)).toBe(true)
      expect(Reflect.set(stored, 0, third)).toBe(false)
    }),
    Match.orElse(() => expect.unreachable("expected a list value")),
  )
  expect(listAction<EKind>("list")([])).toEqual({ _tag: "List", values: [] })
  expect(listAction<EKind>("list")([second, first, second]))
    .toEqual({ _tag: "List", values: [second, first, second] })
  expect(listAction<EKind>("count")([])).toEqual(first)
  expect(listAction<EKind>("count")(values))
    .toEqual({ _tag: "Nat", value: succ(succ(succ(zero))) })
})

it("freezes the Null results of both non-pair projections", () => {
  expectFrozenValue(unaryAction<EKind>({ _tag: "Fst" })(first))
  expectFrozenValue(unaryAction<EKind>({ _tag: "Snd" })(first))
})

it("freezes the Tag and Pair records created by actions", () => {
  expectFrozenValue(unaryAction<EKind>({ _tag: "Tag", name: "m" })(first))
  expectFrozenValue(binaryAction<EKind>("pair")(first, second))
})

it("freezes the List and Nat records created by list actions", () => {
  expectFrozenValue(listAction<EKind>("list")([]))
  expectFrozenValue(listAction<EKind>("list")([first, second]))
  expectFrozenValue(listAction<EKind>("count")([]))
  expectFrozenValue(listAction<EKind>("count")([first, second]))
})
