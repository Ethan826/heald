import { Option, Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import { many, oneOf, pure, terminal } from "../../src/domain/Grammar.ts"
import { zero, succ } from "../../src/domain/Natural.ts"
import { fromList, type Rule, type RuleSet } from "../../src/domain/Rules.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { pick, tok, two, unit } from "../../src/domain/Tree.ts"
import { lower } from "../../src/features/lower.ts"
import { codePointsOf } from "../../src/format/codePoint.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { id, success } from "../catalog/expected.ts"
import { numbers, numbersMembers } from "../catalog/numbers.ts"
import { derive } from "./derive.ts"
import { wordsThrough } from "./inputs.ts"
import { loweredTrees } from "./lowered-trees.ts"
import { compareQuery, distinctIds } from "./k10-compare.ts"
import { sourceOracle } from "./source.ts"
import { algebra, cls, tok as token } from "./span-support.ts"

const alpha = token("a")
const beta = token("b")
const gamma = token("c")
const a = terminal<typeof alpha, ReturnType<typeof cls>>(cls("a"))
const b = terminal<typeof beta, ReturnType<typeof cls>>(cls("b"))
const c = terminal<typeof gamma, ReturnType<typeof cls>>(cls("c"))
const twice = succ(succ(zero))

const compare = <T, C>(
  alg: TerminalAlgebra<T, C>, rules: RuleSet<T, C, unknown, unknown>,
  input: ReadonlyArray<T>, member: boolean, rule?: string,
) => {
  const source = sourceOracle(alg, rules, input)
  const lowered = lower(rules)
  const table = derive(alg, lowered, input)
  const address = rule === undefined ? source.start : id(rule)
  const node = rule === undefined ? lowered.start : id(rule)
  const duplicateNames = new Set(rules.rules.map(([name]) => name)).size
    !== rules.rules.length
  const eligibility = { idsDistinct: distinctIds(lowered), duplicateNames }
  const result = compareQuery(source, lowered, table, input, address, node,
    eligibility)
  expect(source.member(address)).toBe(member)
  expect(result.member).toBe(member)
  return source
}

it("K10 preserves the third alternative (M1b)", () => {
  const rules = fromList(() => [["S", oneOf(a, b, c)]], "S")
  const inputs = wordsThrough([alpha, beta, gamma], twice)
  expect(inputs).toHaveLength(13)
  for (const input of inputs) {
    const oracle = compare(algebra, rules, input, input.length === 1)
    if (input.length === 1 && input[0] === gamma) {
      expect(oracle.trees(oracle.start)).toEqual({
        _tag: "Finite", trees: [pick(twice, tok(gamma))],
      })
    }
  }
})

it("K10 preserves sequence child order (M30)", () => {
  const rules = fromList(() => [["S", zip(a, b)]], "S")
  const inputs = wordsThrough([alpha, beta], twice)
  expect(inputs).toHaveLength(7)
  for (const input of inputs) {
    const member = input.length === 2 && input[0] === alpha
      && input[1] === beta
    const oracle = compare(algebra, rules, input, member)
    if (member) {
      const tree = two(tok(alpha), tok(beta))
      expect(oracle.trees(oracle.start)).toEqual({
        _tag: "Finite", trees: [tree],
      })
      expect(oracle.value({ node: oracle.start, tree }))
        .toEqual(Option.some([alpha, beta]))
    }
  }
})

it("K10 uses the named heterogeneous start (M29)", () => {
  const rules = success(numbers())
  for (const { text, value } of numbersMembers) {
    const oracle = compare(codePoints, rules, success(codePointsOf(text)),
      true)
    const result = oracle.trees(oracle.start)
    assert(Predicate.isTagged("Finite")(result))
    expect(result.trees).toHaveLength(1)
    for (const tree of result.trees) {
      expect(oracle.value({ node: oracle.start, tree }))
        .toEqual(Option.some(value))
    }
  }
  for (const text of ["1", "[1,]", "["]) {
    compare(codePoints, rules, success(codePointsOf(text)), false)
  }
  compare(codePoints, rules, success(codePointsOf("1")), true, "num")
})

it("K10 covers all 341 short numbers inputs", () => {
  const rules = success(numbers())
  const inputs = wordsThrough(success(codePointsOf("[],1")), succ(succ(twice)))
  expect(inputs).toHaveLength(341)
  const members = ["[]", "[1]", "[11]"].map(text => success(codePointsOf(text)))
  for (const input of inputs) {
    const member = members.some(word => word.length === input.length
      && word.every((point, index) => point === input[index]))
    compare(codePoints, rules, input, member)
  }
})

it("K10 compares ambiguity, both endpoints and repetition partitions", () => {
  const shared = pure(1)
  const choices = fromList(() => [["S", oneOf(shared, shared, pure(2))]],
    "S")
  compare(algebra, choices, [], true)
  const first = fromList(() => [["S", zip(pure(0), a)]], "S")
  const last = fromList(() => [["S", zip(a, pure(0))]], "S")
  compare(algebra, first, [alpha], true)
  compare(algebra, last, [alpha], true)
  const partitions = fromList(() => [["S", zip(many(a), many(a))]], "S")
  compare(algebra, partitions, [alpha, token("a", 1)], true)
})

it("K10 distinguishes infinite recursion from two finite alternatives", () => {
  const rules = fromList<typeof alpha, ReturnType<typeof cls>, unknown>(
    ref => [["S", oneOf(pure(0), pure(1), ref("S"))]], "S")
  const oracle = compare(algebra, rules, [], true)
  expect(oracle.trees(oracle.start)).toEqual({ _tag: "Infinite" })
})

it("lowered enumeration uses only successful expansion dependencies", () => {
  const rules = fromList<typeof alpha, ReturnType<typeof cls>, unknown>(
    ref => [["S", oneOf(pure(0), ref("D"))], ["D", ref("D")]], "S")
  const lowered = lower(rules)
  const table = derive(algebra, lowered, [])
  expect(loweredTrees(lowered, table, [], lowered.start)).toEqual({
    _tag: "Finite", trees: [pick(zero, unit())],
  })
})

it("K10 counts the large finite A5 tree set on both sides", () => {
  type C = ReturnType<typeof cls>
  const rules = fromList<typeof alpha, C, unknown>(ref => {
    const all: Array<Rule<typeof alpha, C, unknown>> = [
      ["A0", oneOf(pure(0), pure(1))],
    ]
    for (let level = 1; level <= 5; level += 1) {
      const previous = ref(`A${String(level - 1)}`)
      all.push([`A${String(level)}`, zip(previous, previous)])
    }
    return all
  }, "A5")
  const oracle = compare(algebra, rules, [], true)
  expect(oracle.trees(oracle.start)).toEqual({
    _tag: "TooMany", count: 4294967296n,
  })
})

it("K10 compares distinct occurrences of the same source object", () => {
  const rules = fromList(() => [["S", oneOf(a, a)]], "S")
  const input = [alpha]
  const source = sourceOracle(algebra, rules, input)
  const lowered = lower(rules)
  const table = derive(algebra, lowered, input)
  for (const index of [0, 1]) {
    const node = id("S", index)
    expect(compareQuery(source, lowered, table, input, node, node).member)
      .toBe(true)
  }
})

it("K10 compares duplicate names with identical languages", () => {
  const rules = fromList(() => [["S", pure(0)], ["S", pure(1)]], "S")
  compare(algebra, rules, [], true)
  compare(algebra, rules, [alpha], false)
})

it("K10 refuses duplicate lowered ids for distinct source names", () => {
  const rules = fromList(() => [["S", pure(0)]], "S")
  const source = sourceOracle(algebra, rules, [])
  const correct = lower(rules)
  const lowered = { ...correct, nodes: [...correct.nodes, ...correct.nodes] }
  const table = derive(algebra, lowered, [])
  expect(() => compareQuery(source, lowered, table, [], source.start,
    lowered.start)).toThrow("K10 distinct lowered ids")
})
