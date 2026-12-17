import { Array as Arr, Option } from "effect"
import { expect, it, vi } from "vitest"
import { as } from "../../src/domain/Derived.ts"
import { pure, terminal } from "../../src/domain/Grammar.ts"
import { Owner } from "../../src/domain/Owner.ts"
import {
  define, fromList, ListRules, RecordRules, type RecordRefs, type RuleSet,
} from "../../src/domain/Rules.ts"
import { resolve, type TestGrammar } from "../support/rules.ts"
import type { KindClass, Token } from "../support/source.ts"

interface Results { start: number; x: number }
type Set = RuleSet<Token, KindClass, number, number>
const defineNumbers = define<Token, KindClass, Results>()
const listNumbers = fromList<Token, KindClass, number>
const body = as(terminal<Token, KindClass>(["a"]), 1)
const replacement = pure(0)

const expectOriginal = (rules: Set) => {
  const start = rules.root()
  expect(Option.isSome(start)).toBe(true)
  expect(rules.lookup("start")).toEqual(start)
  expect(rules.lookup("x")).toEqual(Option.some(body))
  expect(Option.flatMap(start, resolve)).toEqual(Option.some(body))
  expect(Option.map(start, (root) => [["start", root], ["x", body]]))
    .toEqual(Option.some(rules.rules))
}

it("K20 snapshots the returned record (M73)", () => {
  interface RecordBody { start: TestGrammar<number>; x: TestGrammar<number> }
  const keep = vi.fn((record: RecordBody) => record)
  const rules = defineNumbers(({ ref }) =>
    keep({ start: ref("x"), x: body }), "start")
  expect(keep).toHaveBeenCalledTimes(1)
  const mutate = ([record]: readonly [RecordBody]) => [
    Reflect.set(record, "x", replacement),
    Reflect.set(record, "start", replacement),
  ]
  const mutations = Option.map(Option.fromNullishOr(keep.mock.lastCall), mutate)
  expect(mutations).toEqual(Option.some([true, true]))
  expectOriginal(rules)
})

type Pair = [string, TestGrammar<number>]
const listPair = (name: string, grammar: TestGrammar<number>): Pair =>
  [name, grammar]

it("K20 isolates the list from element replacement", () => {
  const keep = vi.fn((list: Array<Pair>) => list)
  const rules = listNumbers((ref) => keep([
    listPair("start", ref("x")), listPair("x", body),
  ]), "start")
  expect(keep).toHaveBeenCalledTimes(1)
  const mutate = ([list]: readonly [Array<Pair>]) => [
    Reflect.set(list, 1, listPair("x", replacement)),
    Reflect.set(list, 0, listPair("start", replacement)),
  ]
  const mutations = Option.map(Option.fromNullishOr(keep.mock.lastCall), mutate)
  expect(mutations).toEqual(Option.some([true, true]))
  expectOriginal(rules)
})

it("K20 copies each kept pair and its grammar slot (M74)", () => {
  const pair = listPair("x", body)
  const keep = vi.fn((pair: Pair) => pair)
  const rules = listNumbers((ref) => [keep(listPair("start", ref("x"))), pair],
    "start")
  expect(Reflect.set(pair, 1, replacement)).toBe(true)
  const mutateStart = ([start]: readonly [Pair]) =>
    Reflect.set(start, 1, replacement)
  const kept = Option.fromNullishOr(keep.mock.lastCall)
  const changed = Option.map(kept, mutateStart)
  expect(changed).toEqual(Option.some(true))
  expectOriginal(rules)
})

it("calls each builder and each record getter once", () => {
  const getBody = vi.fn(() => body)
  const getStart = vi.fn((refs: RecordRefs<Token, KindClass, Results>) =>
    refs.ref("x"))
  const returnRecord = vi.fn((refs: RecordRefs<Token, KindClass, Results>) => ({
    get start() { return getStart(refs) },
    get x() { return getBody() },
  }))
  const record = defineNumbers(returnRecord, "start")
  expectOriginal(record)
  expect(record.lookup("x")).toEqual(Option.some(body))
  expect(record.rules).toEqual(record.rules)
  expect(returnRecord).toHaveBeenCalledTimes(1)
  expect(getStart).toHaveBeenCalledTimes(1)
  expect(getBody).toHaveBeenCalledTimes(1)

  const returnList = vi.fn((ref: (name: string) => TestGrammar<number>) => [
    listPair("start", ref("x")), listPair("x", body),
  ])
  const list = listNumbers(returnList, "start")
  expectOriginal(list)
  expect(returnList).toHaveBeenCalledTimes(1)
})

it("resolves to none during build and to the actual rule afterward", () => {
  const early = vi.fn(resolve<number>)
  const record = defineNumbers(({ ref }) => {
    const start = ref("x")
    expect(early(start)).toEqual(Option.none())
    return { start, x: body }
  }, "start")
  const list = listNumbers((ref) => {
    const start = ref("x")
    expect(early(start)).toEqual(Option.none())
    return [["start", start], ["x", body]]
  }, "start")
  expect(early).toHaveBeenCalledTimes(2)
  expectOriginal(record)
  expectOriginal(list)
})

const originalRecord = () => defineNumbers(({ ref }) => ({
  start: ref("x"), x: body,
}), "start")
const originalList = () => listNumbers((ref) => [
  ["start", ref("x")], ["x", body],
], "start")
const frozenSets = [
  { name: "record", build: originalRecord, constructor: RecordRules },
  { name: "list", build: originalList, constructor: ListRules },
]

it.each(frozenSets)("K20 freezes the $name instance (M76)", ({ build }) => {
  const rules = build()
  const owner = rules.owner
  const shadow = { value: () => Option.some(replacement) }
  expect(Reflect.defineProperty(rules, "lookup", shadow)).toBe(false)
  expect(Reflect.set(rules, "rules", [["x", replacement]])).toBe(false)
  expect(Reflect.set(rules, "owner", Owner.make())).toBe(false)
  expect(Reflect.set(rules, "start", "x")).toBe(false)
  expect(rules.owner).toBe(owner)
  expect(rules.start).toBe("start")
  expectOriginal(rules)
})

it.each(frozenSets)("K20 freezes the $name class", ({ build, constructor }) => {
  expect(Reflect.set(constructor, "extra", 1)).toBe(false)
  expect(Reflect.has(constructor, "extra")).toBe(false)
  expectOriginal(build())
})

it.each(frozenSets)("K20 freezes the $name prototype",
  ({ build, constructor }) => {
    const lookup = () => Option.some(replacement)
    expect(Reflect.set(constructor.prototype, "lookup", lookup)).toBe(false)
    expectOriginal(build())
  })

it("K20 rejects changes to an owner, its class, and its prototype", () => {
  const owner = originalRecord().owner
  const shadow = { value: () => false }
  expect(Reflect.defineProperty(owner, "same", shadow)).toBe(false)
  expect(owner.same(owner)).toBe(true)
  expect(Reflect.set(Owner, "make", () => owner)).toBe(false)
  expect(Owner.make().same(owner)).toBe(false)
  expect(Reflect.set(Owner.prototype, "same", () => false)).toBe(false)
  expect(owner.same(owner)).toBe(true)
})

it("K20 rejects changes to the stored list array and pair", () => {
  const rules = originalList()
  expect(Reflect.set(rules.rules, 1, listPair("x", replacement))).toBe(false)
  expectOriginal(rules)
  const pair = Arr.get(rules.rules, 1)
  expect(Option.map(pair, (entry) => Reflect.set(entry, 1, replacement)))
    .toEqual(Option.some(false))
  expectOriginal(rules)
})

it("changing record enumeration and its pairs preserves the snapshot", () => {
  const rules = originalRecord()
  const pairs = rules.rules
  const pair = Arr.get(pairs, 1)
  expect(Option.map(pair, (entry) => Reflect.set(entry, 1, replacement)))
    .toEqual(Option.some(true))
  expectOriginal(rules)
  expect(Reflect.set(pairs, 1, listPair("other", replacement))).toBe(true)
  expectOriginal(rules)
})
