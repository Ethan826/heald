import { Option } from "effect"
import { expect, expectTypeOf, it } from "vitest"
import {
  unionExpected, type Expected, type Item, type ParseFailure,
} from "../../src/domain/Diagnostic.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import { nodeId } from "../../src/domain/Lowered.ts"
import {
  representatives, type RepresentativeClass, type TerminalAlgebra,
} from "../../src/domain/TerminalAlgebra.ts"

interface Token { readonly kind: string; text: string }
type Class = RepresentativeClass<Token>
const a: Token = { kind: "a", text: "a" }
const otherA: Token = { kind: "a", text: "other a" }
const b: Token = { kind: "b", text: "b" }
const c: Token = { kind: "c", text: "c" }
const algebra = representatives((left: Token, right: Token) =>
  left.kind === right.kind)
const ab = algebra.union(algebra.only(a), algebra.only(b))
const equivalent = algebra.union(algebra.only(b), algebra.only(otherA))
const bc = algebra.union(algebra.only(b), algebra.only(c))
const cls = (terminalClass: Class): Item<Class> =>
  ({ _tag: "Class", terminalClass })
const label = (text: string, rule: string): Item<Class> =>
  ({ _tag: "Label", label: text, node: nodeId(rule, []) })
const first = cls(ab)
const second = cls(bc)
const earlierLabel = label("name", "root")
const differentNode = label("name", "other")
const differentText = label("other", "root")
const end: Item<Class> = { _tag: "EndOfInput" }
const empty: Expected<Class> = {
  items: [], terminalClass: algebra.empty, endOfInput: false,
}

it("keeps first occurrences across and within both item lists (M67)", () => {
  const left: Expected<Class> = {
    items: [first, earlierLabel, cls(equivalent), end, earlierLabel],
    terminalClass: ab, endOfInput: true,
  }
  const right: Expected<Class> = {
    items: [label("name", "root"), second, cls(equivalent), differentNode,
      differentText, second, { _tag: "EndOfInput" }, differentText],
    terminalClass: bc, endOfInput: true,
  }
  expect(ab).not.toBe(equivalent)
  expect(algebra.equivalence(ab, equivalent)).toBe(true)
  expect(algebra.equivalence(ab, bc)).toBe(false)
  expect(algebra.member(ab, b) && algebra.member(bc, b)).toBe(true)
  const result = unionExpected(algebra, left, right)
  const want = [first, earlierLabel, end, second, differentNode, differentText]
  expect(result.items).toEqual(want)
  result.items.forEach((item, index) => {
    expect(item).toBe(want[index])
  })
  expect(result.terminalClass.representatives).toEqual([a, b, c])
  expect(result.endOfInput).toBe(true)
})

it.each([
  [false, false, false], [false, true, true],
  [true, false, true], [true, true, true],
])("unites flags %s and %s to %s", (left, right, want) => {
  const result = unionExpected(algebra,
    { ...empty, endOfInput: left }, { ...empty, endOfInput: right })
  expect(result.endOfInput).toBe(want)
})

it("unites with the empty set on either side and with itself", () => {
  const value = { items: [first, end], terminalClass: ab, endOfInput: true }
  expect(unionExpected(algebra, empty, value)).toEqual(value)
  expect(unionExpected(algebra, value, empty)).toEqual(value)
  expect(unionExpected(algebra, empty, empty)).toEqual(empty)
  expect(unionExpected(algebra, value, value)).toEqual(value)
})

it("freezes a new expected record and item list, leaving inputs writable",
  () => {
    const items: Array<Item<Class>> = [first]
    const left = { items, terminalClass: ab, endOfInput: false }
    const result = unionExpected(algebra, left, empty)
    expect(Reflect.set({ ...result }, "endOfInput", true)).toBe(true)
    expect(Reflect.set(result, "endOfInput", true)).toBe(false)
    expect(Object.isFrozen(result)).toBe(true)
    expect(Reflect.set([...result.items], 0, end)).toBe(true)
    expect(Reflect.set(result.items, 0, end)).toBe(false)
    expect(Object.isFrozen(result.items)).toBe(true)
    expect(Reflect.set(items, 0, end)).toBe(true)
    expect(result.items[0]).toBe(first)
    expect(Reflect.set(first, "_tag", "Class")).toBe(true)
  })

it("does not freeze an opaque class returned by the algebra", () => {
  const payload = { present: true, description: "a" }
  const absent = { present: false, description: "empty" }
  const opaque: TerminalAlgebra<"a", typeof payload> = {
    empty: absent, only: () => payload, member: (value) => value.present,
    union: (left, right) => left.present || right.present ? payload : absent,
    intersection: (left, right) =>
      left.present && right.present ? payload : absent,
    equivalence: (left, right) => left.present === right.present,
    witness: (value) => value.present ? Option.some("a") : Option.none(),
  }
  const item: Item<typeof payload> = { _tag: "Class", terminalClass: payload }
  const value = { items: [item], terminalClass: payload, endOfInput: false }
  const result = unionExpected(opaque, value, value)
  expect(result.terminalClass).toBe(payload)
  expect(result.items[0]).toBe(item)
  expect(Reflect.set(payload, "description", "changed")).toBe(true)
})

it("has the five precise diagnostic cases, preserving the input error", () => {
  interface Error { readonly offset: Natural; readonly reason: "invalid" }
  type Failure = ParseFailure<Token, Class, Error>
  type Cases =
    | { readonly _tag: "UnexpectedToken"; readonly position: Natural;
        readonly found: Token; readonly expected: Expected<Class> }
    | { readonly _tag: "UnexpectedEndOfInput"; readonly position: Natural;
        readonly expected: Expected<Class> }
    | { readonly _tag: "TrailingInput"; readonly position: Natural;
        readonly found: Token; readonly expected: Expected<Class> }
    | { readonly _tag: "InputError"; readonly position: Natural;
        readonly error: Error }
    | { readonly _tag: "Stuck"; readonly position: Natural }
  expectTypeOf<Failure>().toEqualTypeOf<Cases>()
  expectTypeOf<Extract<Failure, { _tag: "InputError" }>["error"]>()
    .toEqualTypeOf<Error>()
})
