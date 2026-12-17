import { Array as Arr, Match, Option } from "effect"
import { expect, expectTypeOf, it } from "vitest"
import { pure, terminal } from "../../src/domain/Grammar.ts"
import type { Owner } from "../../src/domain/Owner.ts"
import { define, fromList, type RecordRefs } from "../../src/domain/Rules.ts"
import { movedReferences } from "../support/moved-references.ts"
import { referenceOwner, resolve, type TestGrammar } from "../support/rules.ts"
import { type KindClass, read, type Token, token } from "../support/source.ts"

interface Results { count: number; input: Token }
const defineMixed = define<Token, KindClass, Results>()
const count = pure(1)
const input = terminal<Token, KindClass>(["a"])
const makeRecord = () => defineMixed(() => ({ count, input }), "count")
const listNumbers = fromList<Token, KindClass, number>
const makeList = () => listNumbers(() => [["x", count]], "x")

it("types each record reference and resolver by its own rule name", () => {
  type WithAliases = Results & {
    countRef: number
    inputRef: Token
  }
  const defineAliases = define<Token, KindClass, WithAliases>()
  const build = ({ ref }: RecordRefs<Token, KindClass, WithAliases>) => {
    const countRef = ref("count")
    const inputRef = ref("input")
    expectTypeOf(countRef).toEqualTypeOf<TestGrammar<number>>()
    expectTypeOf(inputRef).toEqualTypeOf<TestGrammar<Token>>()
    return { count, input, countRef, inputRef }
  }
  const rules = defineAliases(build, "countRef")
  const other = defineAliases(build, "inputRef")
  const exactCount = Option.flatMap(rules.root(), resolve)
  const exactInput = Option.flatMap(other.root(), resolve)
  expectTypeOf(exactCount).toEqualTypeOf<Option.Option<TestGrammar<number>>>()
  expectTypeOf(exactInput).toEqualTypeOf<Option.Option<TestGrammar<Token>>>()
  expect(exactCount).toEqual(Option.some(count))
  expect(exactInput).toEqual(Option.some(input))
})

it("refuses wrong bodies, unknown record names, and structural owners", () => {
  type Build = Parameters<typeof defineMixed>[0]
  type Ref = Parameters<Build>[0]["ref"]
  expectTypeOf<{ count: typeof input; input: typeof input }>()
    .not.toExtend<ReturnType<Build>>()
  expectTypeOf<Parameters<Ref>[0]>().toEqualTypeOf<"count" | "input">()
  expectTypeOf<Parameters<typeof defineMixed>[1]>()
    .toEqualTypeOf<"count" | "input">()
  expectTypeOf({}).not.toExtend<Owner>()
  expectTypeOf<{ same: (other: Owner) => boolean }>().not.toExtend<Owner>()
  const list = listNumbers((ref) => {
    expectTypeOf<Parameters<typeof ref>[0]>().toEqualTypeOf<string>()
    return [["", ref("whatever")]]
  }, "not defined")
  expect(list.root()).toEqual(Option.none())
})

it("keeps the result type of the selected start", () => {
  const countFirst = makeRecord()
  const tokenFirst = defineMixed(() => ({ count, input }), "input")
  expectTypeOf(countFirst.root())
    .toEqualTypeOf<Option.Option<TestGrammar<number>>>()
  expectTypeOf(tokenFirst.root())
    .toEqualTypeOf<Option.Option<TestGrammar<Token>>>()
  expect(countFirst.root()).toEqual(Option.some(count))
  expect(tokenFirst.root()).toEqual(Option.some(input))
})

const aliasSets = [
  {
    name: "record",
    build: () => define<Token, KindClass, { start: number; x: number }>()(
      ({ ref }) => ({ start: ref("x"), x: count }), "start",
    ),
  },
  {
    name: "list",
    build: () => listNumbers((ref) => [["start", ref("x")], ["x", count]], "start"),
  },
]

it.each(aliasSets)("calls detached lookup on a $name rule set", ({ build }) => {
  const { lookup } = build()
  expect(lookup("x")).toEqual(Option.some(count))
})

it.each(aliasSets)("calls detached root on a $name rule set", ({ build }) => {
  const { root } = build()
  expect(Option.flatMap(root(), resolve)).toEqual(Option.some(count))
})

it.each(aliasSets)("calls detached same on a $name owner", ({ build }) => {
  const { owner } = build()
  const { same } = owner
  expect(same(owner)).toBe(true)
  expect(same(build().owner)).toBe(false)
})

it.each(aliasSets)("calls detached resolve on a $name ref", ({ build }) => {
  const resolveDetached = (node: TestGrammar<number>) => Match.value(node).pipe(
    Match.tag("Ref", ({ resolve }) => resolve()),
    Match.orElse(() => Option.none<TestGrammar<number>>()),
  )
  expect(Option.flatMap(build().root(), resolveDetached))
    .toEqual(Option.some(count))
})

it("K18 gives each builder call a fresh owner shared with its refs", () => {
  const record = defineMixed(({ ref }) => ({
    count: ref("count"), input: ref("input"),
  }), "count")
  const list = listNumbers((ref) => [["x", ref("x")]], "x")
  expect(record.owner.same(record.owner)).toBe(true)
  expect(record.owner.same(makeRecord().owner)).toBe(false)
  expect(list.owner.same(makeList().owner)).toBe(false)
  expect(record.owner.same(list.owner)).toBe(false)
  expect(list.owner.same(record.owner)).toBe(false)
  const ownerOf = (node: Option.Option<TestGrammar<unknown>>) =>
    Option.getOrNull(Option.flatMap(node, referenceOwner))
  expect(ownerOf(record.root())).toBe(record.owner)
  expect(ownerOf(record.lookup("input"))).toBe(record.owner)
  expect(ownerOf(list.root())).toBe(list.owner)
})

it("K18 moved references keep their original owner and resolver", () => {
  const fixture = movedReferences()
  expect(Option.isSome(fixture)).toBe(true)
  Option.map(fixture, ({ bare, mapped, original, originalBody, otherBody }) => {
    const checkRef = (reference: TestGrammar<unknown>) => {
      expect(Option.getOrNull(referenceOwner(reference))).toBe(original.owner)
      expect(resolve(reference)).toEqual(Option.some(originalBody))
    }
    expect(bare.lookup("x")).toEqual(Option.some(otherBody))
    expect(mapped.lookup("x")).toEqual(Option.some(otherBody))
    expect(Option.map(bare.root(), checkRef)).toEqual(Option.some(undefined))
    const mapChild = (root: TestGrammar<number>) => Match.value(root).pipe(
      Match.tag("Map", ({ open }) => open(Option.some<TestGrammar<unknown>>)),
      Match.orElse(() => Option.none<TestGrammar<unknown>>()),
    )
    const child = Option.flatMap(mapped.root(), mapChild)
    expect(Option.map(child, checkRef)).toEqual(Option.some(undefined))
    const terminal = token("a")
    const readBare = (root: TestGrammar<number>) =>
      read(root, [terminal], bare.rules, 1)
    expect(Option.flatMap(bare.root(), readBare)).toEqual(Option.some([
      { value: 1, left: [] },
    ]))
  })
})

it("uses the first repeated name and reports absence for each access", () => {
  const last = pure(2)
  const rules = listNumbers((ref) => [
    ["x", count], ["alias", ref("x")], ["x", last], ["missing", ref("absent")],
  ], "x")
  expect(rules.lookup("x")).toEqual(Option.some(count))
  expect(rules.root()).toEqual(Option.some(count))
  expect(Option.flatMap(rules.lookup("alias"), resolve))
    .toEqual(Option.some(count))
  expect(rules.lookup("absent")).toEqual(Option.none())
  expect(Option.map(rules.lookup("missing"), resolve))
    .toEqual(Option.some(Option.none()))
  const missing = listNumbers(() => rules.rules, "absent")
  expect(missing.root()).toEqual(Option.none())
  expect(rules.rules.map(([name]) => name))
    .toEqual(["x", "alias", "x", "missing"])
  expect(Arr.get(rules.rules, 2)).toEqual(Option.some(["x", last]))
})

it("enumerates only array-index keys before other record keys", () => {
  const record = {
    x: count, 2: count, 1: count, "01": count, "4294967295": count,
  }
  const rules = define<Token, KindClass, {
    x: number; 2: number; 1: number; "01": number; "4294967295": number
  }>()(() => record, "x")
  const lookupZeroOne = rules.lookup("01")
  expect(lookupZeroOne).toEqual(Option.some(count))
  expect(rules.rules.map(([name]) => name))
    .toEqual(["1", "2", "x", "01", "4294967295"])
})

it("accepts own reserved keys and ignores inherited and symbol keys", () => {
  const symbol = Symbol("test")
  const special = define<Token, KindClass, {
    "": number; toString: number; __proto__: number; alias: number
  }>()(({ ref }) => ({
    "": count, toString: count, ["__proto__"]: count, [symbol]: count,
    alias: ref("__proto__"),
  }), "")
  expect(special.rules.map(([name]) => name))
    .toEqual(["", "toString", "__proto__", "alias"])
  expect(special.root()).toEqual(Option.some(count))
  expect(special.lookup("toString")).toEqual(Option.some(count))
  expect(special.lookup("__proto__")).toEqual(Option.some(count))
  expect(Option.flatMap(special.lookup("alias"), resolve))
    .toEqual(Option.some(count))

  interface ProtoRules { __proto__: number; alias: number }
  const literal = define<Token, KindClass, ProtoRules>()(
    ({ ref }) => ({ __proto__: count, alias: ref("__proto__") }), "__proto__",
  )
  expect(literal.rules.map(([name]) => name)).toEqual(["alias"])
  expect(literal.lookup("__proto__")).toEqual(Option.none())
  expect(literal.root()).toEqual(Option.none())
  expect(Option.map(literal.lookup("alias"), resolve))
    .toEqual(Option.some(Option.none()))
  expect(literal.lookup("toString")).toEqual(Option.none())

  class Inherited {
    readonly own = count
    get inherited() { return count }
  }
  interface InheritedRules { own: number; inherited: number }
  const inherited = define<Token, KindClass, InheritedRules>()(
    () => new Inherited(), "inherited",
  )
  expect(inherited.rules).toEqual([["own", count]])
  expect(inherited.lookup("inherited")).toEqual(Option.none())
  expect(inherited.root()).toEqual(Option.none())
})
