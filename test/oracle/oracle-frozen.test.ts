import { Equivalence, Match, Option } from "effect"
import { assert, expect, it } from "vitest"
import type {
  Lowered, NodeId, Production,
} from "../../src/domain/Lowered.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { id, natural } from "../catalog/expected.ts"
import {
  derive, type SpanExpansion, type SpanQuery, type SpanWitness,
} from "./derive.ts"
import {
  checkWitnessTree, classSymbol, expected, expectProductions, nodeSymbol,
  reachable,
} from "./evidence-support.ts"
import { search } from "./search.ts"

// A lawful algebra whose classes and tokens are writable objects, so the
// test can see that the oracles leave the caller's values writable.
interface Letter { text: string }
interface Letters { texts: Array<string> }
const letters: TerminalAlgebra<Letter, Letters> = {
  member: (terminals, token) => terminals.texts.includes(token.text),
  only: (token) => ({ texts: [token.text] }),
  union: (left, right) =>
    ({ texts: [...new Set([...left.texts, ...right.texts])] }),
  intersection: (left, right) =>
    ({ texts: left.texts.filter((text) => right.texts.includes(text)) }),
  witness: (terminals) => Option.map(Option.fromNullishOr(
    terminals.texts[0]), (text) => ({ text })),
  empty: { texts: [] },
  equivalence: (left, right) =>
    Equivalence.Array(Equivalence.String)(
      [...left.texts].sort(), [...right.texts].sort()),
}

const s: NodeId = id("S")
const s0: NodeId = id("S", 0)
const s1: NodeId = id("S", 1)
const classA: Letters = { texts: ["a"] }
const lowered: Lowered<Letters> = {
  start: s,
  nodes: [
    { id: s, shape: { _tag: "Seq", left: s0, right: s1 } },
    { id: s0, shape: { _tag: "Term", terminalClass: classA } },
    { id: s1, shape: { _tag: "Star", child: s0 } },
  ],
}
const input: Array<Letter> = [{ text: "a" }, { text: "a" }]
const query: SpanQuery = { node: s, start: natural(0), end: natural(2) }

const frozenId = (node: NodeId) =>
  Object.isFrozen(node) && Object.isFrozen(node.path)

const frozenExpansion = <T, C>(expansion: SpanExpansion<T, C>): boolean => {
  const { query: own, production, children } = expansion
  const symbolsFrozen = production.rhs.every((symbol) =>
    Object.isFrozen(symbol) && Match.valueTags(symbol, {
      Class: () => true, Node: ({ node }) => frozenId(node),
    }))
  const childrenFrozen = children.every((child) =>
    Object.isFrozen(child) && Match.valueTags(child, {
      Token: ({ span }) => Object.isFrozen(span), Node: () => true,
    }))
  return Object.isFrozen(expansion) && Object.isFrozen(own)
    && frozenId(own.node) && Object.isFrozen(production)
    && frozenId(production.node) && Object.isFrozen(production.rhs)
    && symbolsFrozen && Object.isFrozen(children) && childrenFrozen
}

const writable = (value: object) => !Object.isFrozen(value)

it("returned evidence is frozen and the caller's values stay writable",
  () => {
    const table = derive(letters, lowered, input)
    const oracle = search(letters, lowered, input)
    expect(Object.isFrozen(table)).toBe(true)
    expect(Object.isFrozen(oracle)).toBe(true)
    expect(oracle.derives(query)).toBe(true)
    const found = table.witness(query)
    assert(Option.isSome(found))
    expect(Object.isFrozen(found)).toBe(true)
    const witnesses: ReadonlyArray<SpanWitness<Letter, Letters>> =
      reachable(found.value)
    expect(witnesses.every(frozenExpansion)).toBe(true)
    const rules: ReadonlyArray<Production<Letters>> = [
      expected(s, 0, nodeSymbol(s0), nodeSymbol(s1)),
      expected(s0, 0, classSymbol({ texts: ["a"] })),
      expected(s1, 0), expected(s1, 1, nodeSymbol(s0), nodeSymbol(s1)),
    ]
    expect(checkWitnessTree(letters, input, rules, found.value)).toBe(5)
    const expansions = table.expansions(query)
    expectProductions(letters, input, rules, rules.slice(0, 1), expansions)
    expect(expansions).toHaveLength(1)
    expect(Object.isFrozen(expansions)).toBe(true)
    expect(expansions.every(frozenExpansion)).toBe(true)
    expect(found.value.query.node).not.toBe(s)
    const reversed = { node: s, start: natural(1), end: natural(0) }
    expect(table.witness(reversed)).toBe(Option.none())
    const none = table.expansions(reversed)
    expect(none).toEqual([])
    expect(Object.isFrozen(none)).toBe(true)
    const control: Array<unknown> = []
    expect(Reflect.set(control, 0, "written")).toBe(true)
    expect(Reflect.set(none, 0, "written")).toBe(false)
    expect(none).toHaveLength(0)
    for (const value of [s, s.path, s0, s0.path, classA, classA.texts,
      lowered, lowered.nodes, input, ...input]) {
      expect(writable(value)).toBe(true)
    }
    expect(input).toEqual([{ text: "a" }, { text: "a" }])
  })
