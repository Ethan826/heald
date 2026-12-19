import { assert, expect, it } from "vitest"
import type { NodeId, Production } from "../../src/domain/Lowered.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { natural } from "../catalog/expected.ts"
import { derive, type SpanWitness } from "./derive.ts"
import type { RKind, Token } from "./description.ts"
import {
  checkWitnessTree, classSymbol, expected, expectProductions, first,
  nodeChildren, nodeSymbol, tokenChildren, witnessOf,
} from "./evidence-support.ts"
import {
  algebra, alt, cls, grammar, id, pureShape, q, ref, row, seq, star, term,
  tok, word,
} from "./span-support.ts"

type C = KindClass<RKind>
type W = SpanWitness<Token<RKind>, C>

const s = id("S")
const a = id("A")
const b = id("B")

it("a choice's witness records the alternative it took", () => {
  const g = grammar(s, row(s, alt(id("S", 0), id("S", 1), id("S", 2))),
    row(id("S", 0), term("a")), row(id("S", 1), term("b")),
    row(id("S", 2), term("c")))
  const input = word("c")
  const w = witnessOf(derive(algebra, g, input), s, 0, 1)
  expect(w.production.index).toBe(natural(2))
  checkWitnessTree(algebra, input, [
    expected(s, 0, nodeSymbol(id("S", 0))),
    expected(s, 1, nodeSymbol(id("S", 1))),
    expected(s, 2, nodeSymbol(id("S", 2))),
    expected(id("S", 0), 0, classSymbol(cls("a"))),
    expected(id("S", 1), 0, classSymbol(cls("b"))),
    expected(id("S", 2), 0, classSymbol(cls("c"))),
  ], w)
  const child = first(nodeChildren(w))
  expect(child.query.node).toEqual(id("S", 2))
  expect(tokenChildren(child)).toEqual([input[0]])
})

it("many(a) on aa repeats twice and stops, over consecutive spans", () => {
  const g = grammar(s, row(s, star(id("S", 0))), row(id("S", 0), term("a")))
  const input = word("aa")
  const top = witnessOf(derive(algebra, g, input), s, 0, 2)
  expect(checkWitnessTree(algebra, input, [
    expected(s, 0), expected(s, 1, nodeSymbol(id("S", 0)), nodeSymbol(s)),
    expected(id("S", 0), 0, classSymbol(cls("a"))),
  ], top)).toBe(5)
  const chain: Array<readonly [number, number, number]> = []
  let current: W | undefined = top
  while (current !== undefined) {
    const { production, query } = current
    chain.push([production.index, query.start, query.end])
    const children: ReadonlyArray<W> = nodeChildren(current)
    expect(children.map((child) => child.query.node)).toEqual(
      children.length === 0 ? [] : [id("S", 0), s])
    current = children[1]
  }
  expect(chain).toEqual([[1, 0, 2], [1, 1, 2], [0, 2, 2]])
})

it("seq(ε, a) and seq(a, ε) divide at opposite endpoints", () => {
  const g = grammar(s, row(s, seq(id("S", 0), id("S", 1))),
    row(id("S", 0), pureShape), row(id("S", 1), term("a")),
    row(a, seq(id("A", 0), id("A", 1))),
    row(id("A", 0), term("a")), row(id("A", 1), pureShape))
  const input = word("a")
  const table = derive(algebra, g, input)
  const spans = (w: W) => nodeChildren(w).map(
    (child) => [child.query.start, child.query.end])
  expect(spans(witnessOf(table, s, 0, 1))).toEqual([[0, 0], [0, 1]])
  expect(spans(witnessOf(table, a, 0, 1))).toEqual([[0, 1], [1, 1]])
  const rules: ReadonlyArray<Production<C>> = [
    expected(s, 0, nodeSymbol(id("S", 0)), nodeSymbol(id("S", 1))),
    expected(id("S", 0), 0), expected(id("S", 1), 0, classSymbol(cls("a"))),
    expected(a, 0, nodeSymbol(id("A", 0)), nodeSymbol(id("A", 1))),
    expected(id("A", 0), 0, classSymbol(cls("a"))), expected(id("A", 1), 0),
  ]
  expect(checkWitnessTree(algebra, input, rules, witnessOf(table, s, 0, 1)))
    .toBe(3)
  expect(checkWitnessTree(algebra, input, rules, witnessOf(table, a, 0, 1)))
    .toBe(3)
})

it("equal tokens with different payloads keep their own objects", () => {
  const g = grammar(s, row(s, term("a")))
  const input = [tok("a", 0), tok("a", 1)]
  const table = derive(algebra, g, input)
  expect(tokenChildren(witnessOf(table, s, 0, 1))).toEqual([input[0]])
  expect(first(tokenChildren(witnessOf(table, s, 0, 1)))).toBe(input[0])
  expect(first(tokenChildren(witnessOf(table, s, 1, 2)))).toBe(input[1])
  expect(table.has(q(s, 0, 2))).toBe(false)
  const rules = [expected(s, 0, classSymbol(cls("a")))]
  for (const start of [0, 1]) {
    expectProductions(algebra, input, rules, rules,
      table.expansions(q(s, start, start + 1)))
  }
})

it("first rounds follow the chain, and children are strictly earlier", () => {
  const chain = grammar(s, row(s, ref(a)), row(a, ref(b)), row(b, term("a")))
  const one = word("a")
  const table = derive(algebra, chain, one)
  expect(witnessOf(table, b, 0, 1).round).toBe(natural(1))
  expect(witnessOf(table, a, 0, 1).round).toBe(natural(2))
  expect(witnessOf(table, s, 0, 1).round).toBe(natural(3))
  expect(checkWitnessTree(algebra, one, [
    expected(s, 0, nodeSymbol(a)), expected(a, 0, nodeSymbol(b)),
    expected(b, 0, classSymbol(cls("a"))),
  ], witnessOf(table, s, 0, 1))).toBe(3)
  const cyclic = grammar(s, row(s, ref(a)),
    row(a, alt(id("A", 0), id("A", 1))), row(id("A", 0), ref(s)),
    row(id("A", 1), star(id("A", 1, 0))), row(id("A", 1, 0), ref(a)))
  const input = word("")
  const nullable = derive(algebra, cyclic, input)
  const rules: ReadonlyArray<Production<C>> = [
    expected(s, 0, nodeSymbol(a)),
    expected(a, 0, nodeSymbol(id("A", 0))),
    expected(a, 1, nodeSymbol(id("A", 1))),
    expected(id("A", 0), 0, nodeSymbol(s)),
    expected(id("A", 1), 0),
    expected(id("A", 1), 1, nodeSymbol(id("A", 1, 0)), nodeSymbol(id("A", 1))),
    expected(id("A", 1, 0), 0, nodeSymbol(a)),
  ]
  for (const node of [s, a, id("A", 0), id("A", 1), id("A", 1, 0)]) {
    checkWitnessTree(algebra, input, rules, witnessOf(nullable, node, 0, 0))
  }
})

it("expansions keep every alternative, whichever witness came first", () => {
  const g = grammar(s, row(s, alt(id("S", 0), id("S", 1))),
    row(id("S", 0), ref(a)), row(id("S", 1), term("a")), row(a, term("a")))
  const input = word("a")
  const table = derive(algebra, g, input)
  expect(witnessOf(table, s, 0, 1).production.index).toBe(natural(1))
  const found = table.expansions(q(s, 0, 1))
  expect(found.map((e) => e.production.index)).toEqual([0, 1])
  const rules = [
    expected(s, 0, nodeSymbol(id("S", 0))),
    expected(s, 1, nodeSymbol(id("S", 1))),
    expected(id("S", 0), 0, nodeSymbol(a)),
    expected(id("S", 1), 0, classSymbol(cls("a"))),
    expected(a, 0, classSymbol(cls("a"))),
  ]
  expectProductions(algebra, input, rules, rules.slice(0, 2), found)
  for (const expansion of found) {
    for (const child of nodeChildren(expansion)) {
      checkWitnessTree(algebra, input, rules, child)
    }
  }
  const viaA = first(nodeChildren(first(found)))
  expect(nodeChildren(viaA).map((w) => w.query.node)).toEqual([a])
})

it("expansions list every division in ascending order", () => {
  const g = grammar(s, row(s, seq(id("S", 0), id("S", 1))),
    row(id("S", 0), star(id("S", 0, 0))), row(id("S", 0, 0), term("a")),
    row(id("S", 1), star(id("S", 1, 0))), row(id("S", 1, 0), term("a")))
  const input = word("aa")
  const found = derive(algebra, g, input).expansions(q(s, 0, 2))
  expect(found.map((e) => nodeChildren(e).map((w) => w.query.end)))
    .toEqual([[0, 2], [1, 2], [2, 2]])
  const many = (node: NodeId, child: NodeId): Array<Production<C>> => [
    expected(node, 0), expected(node, 1, nodeSymbol(child), nodeSymbol(node)),
  ]
  const rules: ReadonlyArray<Production<C>> = [
    expected(s, 0, nodeSymbol(id("S", 0)), nodeSymbol(id("S", 1))),
    ...many(id("S", 0), id("S", 0, 0)), ...many(id("S", 1), id("S", 1, 0)),
    expected(id("S", 0, 0), 0, classSymbol(cls("a"))),
    expected(id("S", 1, 0), 0, classSymbol(cls("a"))),
  ]
  const [top] = rules
  assert(top !== undefined)
  expectProductions(algebra, input, rules, [top, top, top], found)
})
