import { Option, Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import {
  many, map, oneOf, pure, terminal, zipWith, type Grammar, type ManyNode,
} from "../../src/domain/Grammar.ts"
import { fromList, type Rule } from "../../src/domain/Rules.ts"
import {
  representatives, type KindClass,
} from "../../src/domain/TerminalAlgebra.ts"
import {
  many as repeated, one, pick, tok, two, unit, type Tree,
} from "../../src/domain/Tree.ts"
import { id, natural } from "../catalog/expected.ts"
import type { RKind, Token } from "./description.ts"
import { algebra, cls, tok as token } from "./span-support.ts"
import { sourceOracle } from "./source.ts"

type T = Token<RKind>
type C = KindClass<RKind>
const first = token("a")
const a = terminal<T, C>(cls("a"))
const read = (body: Grammar<T, C, unknown>, input: ReadonlyArray<T> = []) =>
  sourceOracle(algebra, fromList<T, C, unknown>(() => [["S", body]], "S"),
    input)

it("handles missing start and target and first duplicate name", () => {
  const rules = fromList<T, C, unknown>(ref => [
    ["S", many(ref("X"))], ["R", ref("X")],
    ["x", pure(1)], ["x", a],
  ], "absent")
  const oracle = sourceOracle(algebra, rules, [])
  expect(oracle.member(oracle.start)).toBe(false)
  expect(oracle.trees(oracle.start)).toEqual({ _tag: "Finite", trees: [] })
  expect(oracle.trees(id("R"))).toEqual({ _tag: "Finite", trees: [] })
  expect(oracle.trees(id("S"))).toEqual({
    _tag: "Finite", trees: [repeated([])],
  })
  expect(oracle.value({ node: id("S"), tree: repeated([]) }))
    .toEqual(Option.some([]))
  expect(oracle.trees(id("x"))).toEqual({ _tag: "Finite", trees: [unit()] })
  expect(oracle.value({ node: id("x"), tree: unit() }))
    .toEqual(Option.some(1))
  expect(sourceOracle(algebra, rules, [first]).member(id("x"))).toBe(false)
})

it("resolves foreign references by the supplied set's first name", () => {
  const foreign = fromList<T, C, number>(ref => [
    ["S", ref("x")], ["x", pure(1)],
  ], "S").root()
  assert(Option.isSome(foreign))
  const own = fromList<T, C, number>(() => [
    ["S", foreign.value], ["x", pure(2)],
  ], "S")
  const oracle = sourceOracle(algebra, own, [])
  expect(oracle.member(oracle.start)).toBe(true)
  expect(oracle.trees(oracle.start)).toEqual({
    _tag: "Finite", trees: [one(unit())],
  })
  expect(oracle.value({ node: oracle.start, tree: one(unit()) }))
    .toEqual(Option.some(2))
})

it("refuses structural mismatches independently of input membership", () => {
  const oracle = read(oneOf(pure(1)), [first])
  expect(oracle.value({ node: oracle.start, tree: unit() }))
    .toEqual(Option.none())
  expect(oracle.value({ node: oracle.start, tree: pick(natural(1), unit()) }))
    .toEqual(Option.none())
  expect(oracle.value({ node: oracle.start, tree: pick(natural(0), unit()) }))
    .toEqual(Option.some(1))
  const missing = sourceOracle(algebra,
    fromList<T, C, unknown>(ref => [["S", ref("X")]], "S"), [])
  expect(missing.value({ node: missing.start, tree: one(unit()) }))
    .toEqual(Option.none())
  expect(missing.value({ node: id("X"), tree: unit() }))
    .toEqual(Option.none())
})

it("keeps actual undefined terminal tokens", () => {
  const rep = representatives<string | undefined>((left, right) =>
    left === right)
  const body = terminal<string | undefined, ReturnType<typeof rep.only>>(
    rep.only(undefined))
  const oracle = sourceOracle(rep, fromList(() => [["S", body]], "S"),
    [undefined])
  expect(oracle.member(oracle.start)).toBe(true)
  expect(oracle.trees(oracle.start)).toEqual({
    _tag: "Finite", trees: [tok(undefined)],
  })
  expect(oracle.value({ node: oracle.start, tree: tok(undefined) }))
    .toEqual(Option.some(undefined))
})

it("calls actions only during value folding, once per occurrence", () => {
  let maps = 0
  let zips = 0
  const child = map(a, value => { maps += 1; return value.payload })
  const body = zipWith(child, child, (left, right) => {
    zips += 1
    return [left, right]
  })
  const oracle = read(body, [first, first])
  expect(oracle.member(oracle.start)).toBe(true)
  const shared = one(tok(first))
  expect(oracle.trees(oracle.start)).toEqual({
    _tag: "Finite", trees: [two(shared, shared)],
  })
  expect([maps, zips]).toEqual([0, 0])
  expect(oracle.value({ node: oracle.start, tree: two(shared, shared) }))
    .toEqual(Option.some([0, 0]))
  expect([maps, zips]).toEqual([2, 1])
})

it("applies custom terminal and repetition actions in source order", () => {
  const term = { ...a, value: (value: T) => value.payload + 1 }
  const body: ManyNode<T, C, string> = {
    _tag: "Many", open: visit => visit(term, values => values.join(",")),
  }
  const oracle = read(body, [first, token("a", 1)])
  const tree = repeated([tok(first), tok(token("a", 1))])
  expect(oracle.value({ node: oracle.start, tree })).toEqual(Option.some("1,2"))
  expect(oracle.value({ node: id("S", 0), tree: tok(first) }))
    .toEqual(Option.some(1))
})

it("freezes oracle containers while retaining caller objects", () => {
  const payload = { result: 0 }
  const oracle = read(zip(pure(payload), many(a)), [first])
  expect(Object.isFrozen(oracle)).toBe(true)
  expect(Object.isFrozen(oracle.start)).toBe(true)
  expect(Object.isFrozen(oracle.start.path)).toBe(true)
  const result = oracle.trees(oracle.start)
  assert(Predicate.isTagged("Finite")(result))
  expect(Object.isFrozen(result.trees)).toBe(true)
  const tree = result.trees[0]
  assert(tree !== undefined && Predicate.isTagged("Two")(tree))
  assert(Predicate.isTagged("Many")(tree.right))
  const leaf = tree.right.children[0]
  assert(leaf !== undefined && Predicate.isTagged("Tok")(leaf))
  for (const object of [tree, tree.left, tree.right, tree.right.children,
    leaf]) expect(Object.isFrozen(object)).toBe(true)
  expect(leaf.token).toBe(first)
  expect(Object.isFrozen(first)).toBe(false)
  const value = oracle.value({ node: id("S", 0), tree: unit() })
  assert(Option.isSome(value))
  expect(value.value).toBe(payload)
  expect(Object.isFrozen(payload)).toBe(false)
})

it("counts large finite tree sets exactly before enumeration", () => {
  const rules = fromList<T, C, unknown>(ref => {
    const all: Array<Rule<T, C, unknown>> = [
      ["A0", oneOf(pure(0), pure(1))],
    ]
    for (let level = 1; level <= 5; level += 1) {
      const previous = ref(`A${String(level - 1)}`)
      all.push([`A${String(level)}`, zip(previous, previous)])
    }
    return all
  }, "A5")
  const oracle = sourceOracle(algebra, rules, [])
  expect(oracle.member(oracle.start)).toBe(true)
  expect(oracle.trees(oracle.start)).toEqual({
    _tag: "TooMany", count: 4294967296n,
  })
})

it("evaluates a chain of 100,000 map occurrences without recursion", () => {
  expect(() => {
    let body: Grammar<T, C, number> = pure(0)
    let tree: Tree<T> = unit()
    for (let index = 0; index < 100_000; index += 1) {
      body = map(body, value => value + 1)
      tree = one(tree)
    }
    const oracle = read(body)
    expect(oracle.member(oracle.start)).toBe(true)
    expect(oracle.value({ node: oracle.start, tree }))
      .toEqual(Option.some(100_000))
    const outcome = oracle.trees(oracle.start)
    assert(Predicate.isTagged("Finite")(outcome))
    expect(outcome.trees).toHaveLength(1)
    const enumerated = outcome.trees[0]
    assert(enumerated !== undefined)
    expect(oracle.value({ node: oracle.start, tree: enumerated }))
      .toEqual(Option.some(100_000))
  }).not.toThrow()
}, 60_000)
