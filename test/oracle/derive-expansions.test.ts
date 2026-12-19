import { Match } from "effect"
import { expect, it } from "vitest"
import type { Production } from "../../src/domain/Lowered.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import type { RKind } from "./description.ts"
import {
  checkExpansion, checkWitnessTree, classSymbol, expected, expectProductions,
  first, nodeChildren, nodeSymbol, reachable, tokenChildren, witnessOf,
} from "./evidence-support.ts"
import {
  algebra, alt, cls, grammar, id, pureShape, q, ref, row, seq, term,
  undefinedAlgebra, undefinedGrammar, word,
} from "./span-support.ts"

type C = KindClass<RKind>

const s = id("S")
const a = id("A")
const b = id("B")

it("expansions keep production order, duplicate rows and repeats", () => {
  const onlyA = cls("a")
  const both = cls("a", "b")
  const g = grammar(s, row(s, { _tag: "Term", terminalClass: onlyA }),
    row(s, { _tag: "Term", terminalClass: both }),
    row(b, seq(a, a)), row(a, pureShape))
  const input = word("a")
  const table = derive(algebra, g, input)
  const rules: ReadonlyArray<Production<C>> = [
    expected(s, 0, classSymbol(cls("a"))),
    expected(s, 0, classSymbol(cls("a", "b"))),
    expected(b, 0, nodeSymbol(a), nodeSymbol(a)), expected(a, 0),
  ]
  expectProductions(algebra, input, rules, rules.slice(0, 2),
    table.expansions(q(s, 0, 1)))
  expectProductions(algebra, input, rules, rules.slice(2, 3),
    table.expansions(q(b, 1, 1)))
  expectProductions(algebra, input, rules, rules.slice(3),
    table.expansions(q(a, 1, 1)))
  const classes = table.expansions(q(s, 0, 1)).map((e) =>
    e.production.rhs.map((symbol) => Match.valueTags(symbol, {
      Class: ({ terminalClass }): C | undefined => terminalClass,
      Node: () => undefined,
    })))
  expect(classes).toHaveLength(2)
  expect(first(first(classes))).toBe(onlyA)
  expect(first(classes[1] ?? [])).toBe(both)
  const [left, right] = nodeChildren(first(table.expansions(q(b, 1, 1))))
  expect(left).toBe(right)
  expect(left).toBe(witnessOf(table, a, 1, 1))
  expect(table.expansions(q(s, 0, 0))).toEqual([])
})

it("an expansion leads back to its own fact through a cycle", () => {
  const g = grammar(s, row(s, alt(id("S", 0), id("S", 1))),
    row(id("S", 0), ref(s)), row(id("S", 1), term("a")))
  const input = word("a")
  const table = derive(algebra, g, input)
  const own = witnessOf(table, s, 0, 1)
  const rules = [
    expected(s, 0, nodeSymbol(id("S", 0))),
    expected(s, 1, nodeSymbol(id("S", 1))),
    expected(id("S", 0), 0, nodeSymbol(s)),
    expected(id("S", 1), 0, classSymbol(cls("a"))),
  ]
  const all = table.expansions(q(s, 0, 1))
  expectProductions(algebra, input, rules, rules.slice(0, 2), all)
  expect(checkWitnessTree(algebra, input, rules, own)).toBe(2)
  const viaCycle = first(all)
  expect(viaCycle.production.index).toBe(natural(0))
  const throughRef = first(nodeChildren(viaCycle))
  expect(first(nodeChildren(throughRef))).toBe(own)
})

it("an undefined token is a token, not an absence", () => {
  const input = [undefined, "x"]
  const table = derive(undefinedAlgebra, undefinedGrammar, input)
  expect(table.has(q(s, 0, 1))).toBe(true)
  expect(table.has(q(s, 1, 2))).toBe(false)
  const found = witnessOf(table, s, 0, 1)
  expect(found.children).toHaveLength(1)
  expect(tokenChildren(found)).toEqual([undefined])
  expect(reachable(found)).toHaveLength(1)
  const rules = [expected(s, 0, classSymbol(undefinedAlgebra.only(undefined)))]
  checkExpansion(undefinedAlgebra, input, rules, found)
  expectProductions(undefinedAlgebra, input, rules, rules,
    table.expansions(q(s, 0, 1)))
})
