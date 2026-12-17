import { Option, Result } from "effect"
import { assert, expect, it } from "vitest"
import { kinds, representatives } from "../../src/domain/TerminalAlgebra.ts"

interface Token {
  readonly kind: "word" | "end"
  text: string
}

const kindOf = (token: Token) => token.kind
const sameKind = (left: Token, right: Token): boolean =>
  left.kind === right.kind
const sample: Token = { kind: "word", text: "one" }
const second: Token = { kind: "word", text: "two" }
const end: Token = { kind: "end", text: "." }

const alphabet = <T, E>(result: Result.Result<T, E>): T => {
  assert(Result.isSuccess(result), "expected a valid kind alphabet")
  return result.success
}

const expectDetached = <T>(operation: string, call: () => T, expected: T) => {
  expect(Result.try(call), `detached ${operation}`)
    .toEqual(Result.succeed(expected))
}

it("calls every kind algebra function detached from its object", () => {
  const algebra = alphabet(kinds({
    kinds: ["word", "end"], kindOf, samples: { word: sample, end },
  }))
  const {
    member, only, union, intersection, witness, equivalence, satisfyKind,
  } = algebra
  const one = algebra.only(sample)
  const two = algebra.only(end)
  expectDetached("member", () => member(one, second), true)
  expectDetached("only", () => only(sample).kinds, ["word"])
  expectDetached("union", () => union(one, two).kinds, ["word", "end"])
  expectDetached("intersection", () => intersection(one, one).kinds, ["word"])
  expectDetached("witness", () => witness(one), Option.some(sample))
  expectDetached("equivalence", () => equivalence(one, two), false)
  const allKinds = () => satisfyKind(() => true).kinds
  expectDetached("satisfyKind", allKinds, ["word", "end"])
})

it("calls every representative algebra function detached from its object", () => {
  const algebra = representatives(sameKind)
  const { member, only, union, intersection, witness, equivalence } = algebra
  const one = algebra.only(sample)
  const two = algebra.only(end)
  expectDetached("member", () => member(one, second), true)
  expectDetached("only", () => only(sample).representatives, [sample])
  const joined = () => union(one, two).representatives
  const intersected = () => intersection(one, one).representatives
  expectDetached("union", joined, [sample, end])
  expectDetached("intersection", intersected, [sample])
  expectDetached("witness", () => witness(one), Option.some(sample))
  expectDetached("equivalence", () => equivalence(one, two), false)
})

const checkFrozen = (
  value: object, property: PropertyKey, replacement: unknown,
) => {
  expect(Reflect.set(value, property, replacement)).toBe(false)
  expect(Object.isFrozen(value)).toBe(true)
}

const checkClass = (
  value: object, property: string, list: ReadonlyArray<unknown>,
) => {
  checkFrozen(value, property, [])
  checkFrozen(list, "0", second)
  const prototype = Reflect.getPrototypeOf(value)
  expect(prototype).not.toBeNull()
  if (prototype) {
    checkFrozen(prototype, "constructor", Object)
  }
  checkFrozen(value.constructor, "extra", true)
}

it("freezes kind algebras and classes from every construction path", () => {
  const listed: Array<Token["kind"]> = ["word", "end"]
  const input: Token = { ...sample }
  const samples = { word: input, end }
  const classify = (token: Token) => kindOf(token)
  const options = { kinds: listed, kindOf: classify, samples }
  const algebra = alphabet(kinds(options))
  const one = algebra.only(input)
  const two = algebra.only(second)
  const values = [
    algebra.empty, one, algebra.union(one, two), algebra.intersection(one, two),
    algebra.union(one, algebra.empty), algebra.union(algebra.empty, one),
    algebra.intersection(one, algebra.empty),
    algebra.intersection(algebra.empty, one),
    algebra.satisfyKind(() => true), algebra.satisfyKind(() => false),
  ]
  checkFrozen(algebra, "empty", one)
  values.forEach((value) => {
    checkClass(value, "kinds", value.kinds)
  })
  expect(Reflect.set(listed, "0", "word")).toBe(true)
  expect(Reflect.set(samples, "word", second)).toBe(true)
  expect(Reflect.set(options, "samples", { word: second })).toBe(true)
  expect(Reflect.set(input, "text", "after")).toBe(true)
  expect(Reflect.set(classify, "extra", true)).toBe(true)
})

it("freezes representative algebras and classes from every path", () => {
  const compare = (left: Token, right: Token) => sameKind(left, right)
  const algebra = representatives(compare)
  const input: Token = { kind: "word", text: "before" }
  const one = algebra.only(input)
  const two = algebra.only(second)
  const values = [
    algebra.empty, one, algebra.union(one, two), algebra.intersection(one, two),
    algebra.union(one, algebra.empty), algebra.union(algebra.empty, one),
    algebra.intersection(one, algebra.empty),
    algebra.intersection(algebra.empty, one),
  ]
  checkFrozen(algebra, "empty", one)
  values.forEach((value) => {
    checkClass(value, "representatives", value.representatives)
  })
  expect(Reflect.set(input, "text", "after")).toBe(true)
  expect(Option.getOrNull(algebra.witness(one))).toBe(input)
  expect(Option.getOrNull(algebra.witness(one))?.text).toBe("after")
  expect(Reflect.set(compare, "extra", true)).toBe(true)
})
