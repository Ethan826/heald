import { Option } from "effect"
import { expect, it } from "vitest"
import type { Lowered, ProductionSymbol } from "../../src/domain/Lowered.ts"
import { representatives } from "../../src/domain/TerminalAlgebra.ts"
import { first, firstSeq, firstTable } from "../../src/features/first.ts"
import { follow, followOf, followTable } from "../../src/features/follow.ts"
import { id, symbol } from "../catalog/expected.ts"

const alphabet = representatives<string>((left, right) => left === right)
type Class = typeof alphabet.empty
const a = id("A")
const b = id("B")
const s = id("S")
const left = id("left")
const right = id("right")
const clsA = alphabet.only("a")
const clsB = alphabet.only("b")
const aRow = { id: a, shape: { _tag: "Term", terminalClass: clsA } } as const
const bRow = { id: b, shape: { _tag: "Term", terminalClass: clsB } } as const

for (const [earlier, later, witness] of [[a, b, "a"], [b, a, "b"]] as const) {
  it(`first and follow keep production witness ${witness}`, () => {
    const choice: Lowered<Class> = { start: s, nodes: [
      { id: s, shape: { _tag: "Alt", children: [earlier, later] } },
      aRow, bRow,
    ] }
    expect(alphabet.witness(first(alphabet, choice, s)))
      .toEqual(Option.some(witness))
    const target = id("target")
    const form: Lowered<Class> = { start: s, nodes: [
      { id: s, shape: { _tag: "Alt", children: [left, right] } },
      { id: left, shape: { _tag: "Seq", left: target, right: earlier } },
      { id: right, shape: { _tag: "Seq", left: target, right: later } },
      { id: target, shape: { _tag: "Pure" } }, aRow, bRow,
    ] }
    const result = follow(alphabet, form, target)
    expect(alphabet.witness(result.terminalClass)).toEqual(Option.some(witness))
    expect(alphabet.member(result.terminalClass, "a")).toBe(true)
    expect(alphabet.member(result.terminalClass, "b")).toBe(true)
  })
}

it("earlier nullable symbols and suffix FIRST win the witness", () => {
  const read = () => clsB
  const firstOf = (node: typeof a) => node === b ? clsB : clsA
  expect(alphabet.witness(firstSeq(alphabet, () => true, firstOf,
    [symbol(b), symbol(a)]))).toEqual(Option.some("b"))
  const inherited = { terminalClass: clsA, endOfInput: true }
  const result = followOf(alphabet, { first: read, nullable: () => true },
    inherited, [symbol(a), symbol(b)])
  const earlier = result[0]?.[1]
  expect(earlier?.endOfInput).toBe(true)
  expect(alphabet.witness(earlier?.terminalClass ?? alphabet.empty))
    .toEqual(Option.some("b"))
})

const writableAlgebra = (onUnion: () => void = () => undefined) => {
  const wrap = (value: Class) => ({ value })
  return {
    empty: wrap(alphabet.empty),
    only: (token: string) => wrap(alphabet.only(token)),
    member: (set: ReturnType<typeof wrap>, token: string) =>
      alphabet.member(set.value, token),
    union: (first: ReturnType<typeof wrap>,
      second: ReturnType<typeof wrap>) => {
      onUnion()
      return wrap(alphabet.union(first.value, second.value))
    },
    intersection: (first: ReturnType<typeof wrap>,
      second: ReturnType<typeof wrap>) =>
      wrap(alphabet.intersection(first.value, second.value)),
    equivalence: (first: ReturnType<typeof wrap>,
      second: ReturnType<typeof wrap>) =>
      alphabet.equivalence(first.value, second.value),
    witness: (set: ReturnType<typeof wrap>) => alphabet.witness(set.value),
  }
}

it("equivalent fresh classes let both tables return before the bound", () => {
  let unions = 0
  const algebra = writableAlgebra(() => { unions += 1 })
  const terminalClass = algebra.only("a")
  const nodes = Array.from({ length: 12 }, (_, index) => ({
    id: id(`terminal${String(index)}`),
    shape: { _tag: "Term", terminalClass } as const,
  }))
  const form = { start: s, nodes: [
    { id: s, shape: { _tag: "Alt", children: [a] } } as const,
    { id: a, shape: { _tag: "Pure" } } as const, ...nodes,
  ] }
  expect(firstTable(algebra, form)).toHaveLength(14)
  const firstUnions = unions
  expect(firstUnions).toBeGreaterThan(0)
  expect(firstUnions).toBeLessThan(100)
  unions = 0
  expect(follow(algebra, form, a).endOfInput).toBe(true)
  expect(unions).toBeGreaterThan(firstUnions)
  expect(unions).toBeLessThan(firstUnions + 12)
})

const refusesWrite = (
  target: object, writable: object, property: string, value: unknown,
) => {
  const previous: unknown = Reflect.get(target, property)
  expect(Object.isFrozen(target)).toBe(true)
  expect(Reflect.set(target, property, value)).toBe(false)
  expect(Reflect.get(target, property)).toBe(previous)
  expect(Reflect.set(writable, property, value)).toBe(true)
}

it("returned containers are frozen and supplied values stay writable", () => {
  const algebra = writableAlgebra()
  const callerClass = algebra.only("a")
  const original = callerClass.value
  const inherited = { terminalClass: callerClass, endOfInput: true }
  const rhs: ReadonlyArray<ProductionSymbol<typeof callerClass>> = [symbol(a)]
  const form = { start: s, nodes: [
    { id: s, shape: { _tag: "Map", child: a } } as const,
    { id: a, shape: { _tag: "Term", terminalClass: callerClass } } as const,
  ] }
  const table = firstTable(algebra, form)
  refusesWrite(table, [...table], "length", 0)
  for (const pair of table) refusesWrite(pair, [...pair], "0", b)
  expect(table.map(([node]) => node)).toEqual([s, a])
  expect(table.every(([, value]) => algebra.member(value, "a"))).toBe(true)
  const expected = followTable(algebra, form)
  const missing = follow(algebra, form, id("absent"))
  refusesWrite(missing, { ...missing }, "endOfInput", true)
  expect(missing.endOfInput).toBe(false)
  const contributed = followOf(algebra, {
    nullable: () => false, first: () => algebra.empty,
  }, inherited, rhs)
  expect(contributed).toHaveLength(1)
  for (const entries of [expected, contributed]) {
    refusesWrite(entries, [...entries], "length", 0)
    for (const pair of entries) {
      refusesWrite(pair, [...pair], "0", b)
      refusesWrite(pair[1], { ...pair[1] }, "endOfInput", false)
      expect(pair[1].endOfInput).toBe(true)
    }
  }
  expect(contributed).toEqual([[a, inherited]])
  expect(callerClass.value).toBe(original)
  expect(inherited.terminalClass).toBe(callerClass)
  expect(inherited.endOfInput).toBe(true)
  expect(Reflect.set(inherited, "endOfInput", true)).toBe(true)
  expect(Reflect.set(callerClass, "value", original)).toBe(true)
  expect(inherited).toEqual({ terminalClass: callerClass, endOfInput: true })
  expect(algebra.member(callerClass, "a")).toBe(true)
})
