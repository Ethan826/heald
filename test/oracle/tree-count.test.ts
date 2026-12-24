import { Predicate } from "effect"
import { assert, describe, expect, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import { oneOf, pure, type Grammar } from "../../src/domain/Grammar.ts"
import { fromList } from "../../src/domain/Rules.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { pick, two, unit, type Tree } from "../../src/domain/Tree.ts"
import { natural } from "../catalog/expected.ts"
import type { RKind, Token } from "./description.ts"
import { algebra } from "./span-support.ts"
import { sourceOracle } from "./source.ts"

// Direct tests of the counting core in tree-graph.ts (ruling R14). K10
// compares two outcomes of the same enumerateGraph, so it cannot see a
// fault there; these tests can, and none builds more than 10,001 trees.

type T = Token<RKind>
type C = KindClass<RKind>

/** A choice of `size` pure alternatives: `size` trees on empty input. */
const choice = (size: number): Grammar<T, C, unknown> =>
  oneOf(...Array.from({ length: size }, (_, index) => pure(index)))

/** A sequence of two choices: `left * right` trees on empty input. */
const pairs = (left: number, right: number): Grammar<T, C, unknown> =>
  zip(choice(left), choice(right))

const picks = (size: number): ReadonlyArray<Tree<T>> =>
  Array.from({ length: size }, (_, index) => pick(natural(index), unit()))

const outcome = (body: Grammar<T, C, unknown>) => {
  const oracle = sourceOracle(algebra,
    fromList<T, C, unknown>(() => [["S", body]], "S"), [])
  return oracle.trees(oracle.start)
}

const finite = (body: Grammar<T, C, unknown>) => {
  const result = outcome(body)
  assert(Predicate.isTagged("Finite")(result))
  return result
}

/** Expect exactly `expected`, as a set, with no tree listed twice. */
const expectSet = (
  actual: ReadonlyArray<Tree<T>>, expected: ReadonlyArray<Tree<T>>,
) => {
  expect(actual).toHaveLength(expected.length)
  expect(actual).toEqual(expect.arrayContaining(expected.slice()))
  expect(expected).toEqual(expect.arrayContaining(actual.slice()))
}

/** A frozen container refuses a write that a writable copy accepts. */
const expectRefusesWrite = (
  frozen: object, writable: object, key: PropertyKey,
) => {
  expect(Reflect.set(writable, key, "written")).toBe(true)
  expect(Object.isFrozen(frozen)).toBe(true)
  expect(Reflect.set(frozen, key, "written")).toBe(false)
}

describe("the tree-counting core", () => {
  it("sums the trees of a choice of two three-tree alternatives", () => {
    const result = finite(oneOf(choice(3), choice(3)))
    expectSet(result.trees, [
      ...picks(3).map(tree => pick(natural(0), tree)),
      ...picks(3).map(tree => pick(natural(1), tree)),
    ])
  })

  it("lists every product of a sequence of two two-tree choices", () => {
    const result = finite(pairs(2, 2))
    expectSet(result.trees, picks(2).flatMap(left =>
      picks(2).map(right => two(left, right))))
  })

  it("lists exactly 10,000 trees as Finite", () => {
    const result = finite(pairs(100, 100))
    expect(result.trees).toHaveLength(10_000)
    expect(result.trees).toContainEqual(two(
      pick(natural(99), unit()), pick(natural(99), unit())))
  })

  it("counts 10,001 trees as TooMany with that count", () => {
    expect(outcome(oneOf(pairs(100, 100), pure(0))))
      .toEqual({ _tag: "TooMany", count: 10_001n })
  })

  it("counts the sum, not the largest application, past the limit", () => {
    expect(outcome(oneOf(pairs(50, 101), choice(5_000))))
      .toEqual({ _tag: "TooMany", count: 10_050n })
  })

  it("freezes the Finite record and its trees array", () => {
    const result = finite(pairs(2, 2))
    expectRefusesWrite(result, { ...result }, "_tag")
    expectRefusesWrite(result.trees, result.trees.slice(), 0)
  })

  it("freezes the Infinite record", () => {
    const rules = fromList<T, C, unknown>(ref => [
      ["S", oneOf(ref("S"), pure(1))],
    ], "S")
    const oracle = sourceOracle(algebra, rules, [])
    const result = oracle.trees(oracle.start)
    expect(result).toEqual({ _tag: "Infinite" })
    expectRefusesWrite(result, { ...result }, "_tag")
  })

  it("freezes the TooMany record", () => {
    const result = outcome(oneOf(pairs(100, 100), pure(0)))
    assert(Predicate.isTagged("TooMany")(result))
    expectRefusesWrite(result, { ...result }, "count")
  })
})
