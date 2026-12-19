import { Option, Result } from "effect"
import { assert, expect, it } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { eAlgebra, eKinds, rAlgebra, rKinds } from "./alphabet.ts"
import type { RKind, Token } from "./description.ts"

const expectFrozenSamples = <K extends RKind>(
  algebra: KindAlgebra<Token<K>, K>, kinds: ReadonlyArray<K>,
): void => {
  for (const kind of kinds) {
    const singleton = algebra.satisfyKind((candidate) => candidate === kind)
    const sample = algebra.witness(singleton)
    assert(Option.isSome(sample))
    const token = sample.value
    expect(token).toEqual({ kind, payload: zero })
    const control = { ...token }
    expect(Reflect.set(control, "payload", succ(zero))).toBe(true)
    expect(Object.isFrozen(token)).toBe(true)
    expect(Reflect.set(token, "payload", succ(zero))).toBe(false)
  }
}

it("validates the actual E kind algebra including payload equality", () => {
  expect(eKinds).toEqual(["a", "b"])
  assert(Result.isSuccess(eAlgebra))
  const algebra = eAlgebra.success
  const a = algebra.satisfyKind((kind) => kind === "a")
  expect(algebra.member(a, { kind: "a", payload: zero })).toBe(true)
  expect(algebra.member(a, { kind: "a", payload: succ(zero) })).toBe(true)
  expect(algebra.member(a, { kind: "b", payload: zero })).toBe(false)
  expect(algebra.satisfyKind(() => true).kinds).toEqual(eKinds)
  expect(algebra.satisfyKind(() => false).kinds).toEqual([])
})

it("validates the actual R alphabet with a sample of every kind", () => {
  expect(rKinds).toEqual(["a", "b", "c", "d"])
  assert(Result.isSuccess(rAlgebra))
  const algebra = rAlgebra.success
  expect(algebra.satisfyKind(() => true).kinds).toEqual(rKinds)
  for (const kind of rKinds) {
    const singleton = algebra.satisfyKind((candidate) => candidate === kind)
    expect(algebra.witness(singleton)).toMatchObject({
      value: { kind, payload: zero },
    })
  }
})

it("freezes each sample token from both validated algebras", () => {
  assert(Result.isSuccess(eAlgebra))
  assert(Result.isSuccess(rAlgebra))
  expectFrozenSamples(eAlgebra.success, eKinds)
  expectFrozenSamples(rAlgebra.success, rKinds)
})
