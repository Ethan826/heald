import { Option, Predicate } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import {
  label, many, map, oneOf, pure, terminal, zipWith, type Grammar,
} from "../../src/domain/Grammar.ts"
import { zero, type Natural } from "../../src/domain/Natural.ts"
import { fromList } from "../../src/domain/Rules.ts"
import {
  representatives, type KindClass,
} from "../../src/domain/TerminalAlgebra.ts"
import {
  many as repeated, one, pick, tok, two, unit, type Tree,
} from "../../src/domain/Tree.ts"
import { id, natural } from "../catalog/expected.ts"
import type { RKind, Token } from "./description.ts"
import { algebra, cls, tok as token, word } from "./span-support.ts"
import {
  sourceOracle, type SourceAddress, type SourceOracle,
  type TreeEnumeration,
} from "./source.ts"

type T = Token<RKind>
type C = KindClass<RKind>
type Body = Grammar<T, C, unknown>

const a = terminal<T, C>(cls("a"))
const b = terminal<T, C>(cls("b"))
const first = token("a")
const second = token("a", 1)
const read = (body: Body, input: ReadonlyArray<T> = []) =>
  sourceOracle(algebra, fromList<T, C, unknown>(() => [["S", body]], "S"),
    input)

const finite = <X>(
  oracle: SourceOracle<X>, node = oracle.start,
): ReadonlyArray<Tree<X>> => {
  const result = oracle.trees(node)
  assert(Predicate.isTagged("Finite")(result))
  expect(oracle.member(node)).toBe(result.trees.length > 0)
  expect(Object.isFrozen(result.trees)).toBe(true)
  for (const tree of result.trees) {
    expect(Option.isSome(oracle.value({ node, tree }))).toBe(true)
  }
  return result.trees
}

const check = <X>(
  oracle: SourceOracle<X>, trees: ReadonlyArray<Tree<X>>,
  values: ReadonlyArray<unknown>, node = oracle.start,
) => {
  expect(finite(oracle, node)).toEqual(trees)
  expect(trees.map(tree => oracle.value({ node, tree })))
    .toEqual(values.map(Option.some))
}

it("distinguishes pure undefined from absence and empty choice", () => {
  check(read(pure(0)), [unit()], [0])
  check(read(pure(undefined)), [unit()], [undefined])
  check(read(pure(0), [first]), [], [])
  check(read(oneOf()), [], [])
  check(read(oneOf(), [first]), [], [])
})

it("matches exactly one actual token with either terminal algebra", () => {
  const oracle = read(a, [second])
  check(oracle, [tok(second)], [second])
  const tree = finite(oracle)[0]
  assert(tree !== undefined && Predicate.isTagged("Tok")(tree))
  expect(tree.token).toBe(second)
  check(read(a), [], [])
  check(read(a, word("b")), [], [])
  check(read(a, [first, second]), [], [])
  const rep = representatives<T>((left, right) => left.kind === right.kind)
  const body = terminal<T, ReturnType<typeof rep.only>>(rep.only(first))
  const other = sourceOracle(rep, fromList(() => [["S", body]], "S"),
    [second])
  check(other, [tok(second)], [second])
  const matched = finite(other)[0]
  assert(matched !== undefined && Predicate.isTagged("Tok")(matched))
  expect(matched.token).toBe(second)
  const rules = fromList(() => [["S", body]], "S")
  check(sourceOracle(rep, rules, []), [], [])
  check(sourceOracle(rep, rules, word("b")), [], [])
  check(sourceOracle(rep, rules, [first, second]), [], [])
})

it("preserves unary wrappers and their actions", () => {
  const observed: Array<T> = []
  const body = label(map(a, value => {
    observed.push(value)
    return { actual: value }
  }), "L")
  const rules = fromList<T, C, unknown>(ref => [
    ["S", ref("x")], ["x", body],
  ], "S")
  const oracle = sourceOracle(algebra, rules, [second])
  check(oracle, [one(one(one(tok(second))))], [{ actual: second }])
  check(oracle, [one(one(tok(second)))], [{ actual: second }], id("x"))
  const value = oracle.value({ node: oracle.start,
    tree: one(one(one(tok(second)))) })
  assert(Option.isSome(value))
  expect(value.value).toEqual({ actual: second })
  expect(observed.length).toBeGreaterThan(0)
  for (const actual of observed) expect(actual).toBe(second)
})

it("uses both sequence endpoints and preserves child order", () => {
  const beta = token("b")
  check(read(zipWith(a, b, (left, right) => [right, left]), [first, beta]),
    [two(tok(first), tok(beta))], [[beta, first]])
  check(read(zip(pure(0), a), [first]), [two(unit(), tok(first))],
    [[0, first]])
  check(read(zip(a, pure(0)), [first]), [two(tok(first), unit())],
    [[first, 0]])
})

it("keeps repeated alternatives and structural occurrence addresses", () => {
  const shared = pure(1)
  const rules = fromList<T, C, unknown>(() => [
    ["S", oneOf(shared, shared, pure(2))], ["unused", pure(3)],
  ], "S")
  const oracle = sourceOracle(algebra, rules, [])
  check(oracle, [pick(zero, unit()), pick(natural(1), unit()),
    pick(natural(2), unit())], [1, 1, 2])
  check(oracle, [unit()], [1], id("S", 0))
  check(oracle, [unit()], [1], id("S", 1))
  check(oracle, [unit()], [3], id("unused"))
  check(oracle, [], [], id("S", 3))
})

it("enumerates every repetition partition of a sequence", () => {
  check(read(zip(many(a), many(a)), [first, second]), [
    two(repeated([]), repeated([tok(first), tok(second)])),
    two(repeated([tok(first)]), repeated([tok(second)])),
    two(repeated([tok(first), tok(second)]), repeated([])),
  ], [[[], [first, second]], [[first], [second]], [[first, second], []]])
})

it("keeps repetition flat, ordered and unbounded by a fixed height", () => {
  check(read(many(a)), [repeated([])], [[]])
  check(read(many(a), [first, second]),
    [repeated([tok(first), tok(second)])], [[first, second]])
  check(read(many(a), word("ab")), [], [])
  const input = word("aaaaa")
  check(read(label(many(a), "L"), input),
    [one(repeated(input.map(tok)))], [input])
})

it("detects productive nullable repetition only on a member", () => {
  const oracle = read(many(pure(0)))
  expect(oracle.member(oracle.start)).toBe(true)
  expect(oracle.trees(oracle.start)).toEqual({ _tag: "Infinite" })
  check(read(many(pure(0)), [first]), [], [])
})

it("decides productive and unproductive self recursion", () => {
  const productive = fromList<T, C, unknown>(ref => [
    ["S", oneOf(ref("S"), pure(1))],
  ], "S")
  const oracle = sourceOracle(algebra, productive, [])
  expect(oracle.member(oracle.start)).toBe(true)
  expect(oracle.trees(oracle.start)).toEqual({ _tag: "Infinite" })
  const dead = fromList<T, C, unknown>(ref => [["S", ref("S")]], "S")
  check(sourceOracle(algebra, dead, []), [], [])
})

it("enumerates consuming left recursion", () => {
  const rules = fromList<T, C, unknown>(ref => [
    ["S", oneOf<T, C, unknown>(zip(ref("S"), a), b)],
  ], "S")
  const beta = token("b")
  const base = pick(natural(1), tok(beta))
  const middle = pick(zero, two(one(base), tok(first)))
  const last = pick(zero, two(one(middle), tok(second)))
  check(sourceOracle(algebra, rules, [beta]), [base], [beta])
  check(sourceOracle(algebra, rules, [beta, first]), [middle],
    [[beta, first]])
  check(sourceOracle(algebra, rules, [beta, first, second]), [last],
    [[[beta, first], second]])
  check(sourceOracle(algebra, rules, word("ab")), [], [])
  check(sourceOracle(algebra, rules, []), [], [])
})

it("ignores cycles outside successful dependencies", () => {
  const rules = fromList<T, C, unknown>(ref => [
    ["S", oneOf(pure(1), ref("D"))], ["D", ref("D")],
    ["P", oneOf(ref("P"), pure(2))],
  ], "S")
  const oracle = sourceOracle(algebra, rules, [])
  check(oracle, [pick(zero, unit())], [1])
  check(oracle, [], [], id("D"))
  expect(oracle.trees(id("P"))).toEqual({ _tag: "Infinite" })
})

it("propagates mutual recursion only when a base exists", () => {
  const chain = (base: Body) => fromList<T, C, unknown>(ref => [
    ["S", ref("A")], ["A", ref("B")],
    ["B", oneOf(ref("S"), base)],
  ], "S")
  const yes = sourceOracle(algebra, chain(pure(1)), [])
  for (const name of ["S", "A", "B"]) {
    expect(yes.member(id(name))).toBe(true)
    expect(yes.trees(id(name))).toEqual({ _tag: "Infinite" })
  }
  const no = sourceOracle(algebra, chain(oneOf()), [])
  for (const name of ["S", "A", "B"]) check(no, [], [], id(name))
})

it("has exact public result and address types", () => {
  const oracle = read(a)
  expectTypeOf(oracle.start.path).toEqualTypeOf<ReadonlyArray<Natural>>()
  expectTypeOf(oracle.start).toEqualTypeOf<SourceAddress>()
  expectTypeOf(oracle.member(oracle.start)).toEqualTypeOf<boolean>()
  expectTypeOf(oracle.trees(oracle.start)).toEqualTypeOf<TreeEnumeration<T>>()
  expectTypeOf<TreeEnumeration<T>>().not.toEqualTypeOf<boolean>()
  expectTypeOf<Extract<Tree<T>, { readonly _tag: "Tok" }>["token"]>()
    .toEqualTypeOf<T>()
})
