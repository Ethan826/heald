import { expect, it } from "vitest"
import { zero, succ } from "../../src/domain/Natural.ts"
import { tok, two } from "../../src/domain/Tree.ts"
import { natural } from "../catalog/expected.ts"
import { spanStore } from "./span-store.ts"
import { enumerateGraph, type TreeFact } from "./tree-graph.ts"
import { sequenceTree } from "./tree-building.ts"

const node = natural(8_192)
const empty: TreeFact = { node, start: zero, end: zero }
const one: TreeFact = { node, start: zero, end: succ(zero) }
const root: TreeFact = { node: zero, start: zero, end: succ(zero) }

it("source span facts keep exact three-coordinate keys", () => {
  const facts = spanStore<true>()
  facts.set(empty.node, empty.start, empty.end, true)
  expect(facts.get(one.node, one.start, one.end)).toBeUndefined()
  expect(facts.get(empty.node, empty.start, empty.end)).toBe(true)
  facts.set(one.node, one.start, one.end, true)
  expect(facts.get(root.node, root.start, root.end)).toBeUndefined()
})

it("successful span graph retains facts whose flat keys would collide", () => {
  const width = 2 ** 20
  const flat = (fact: TreeFact) =>
    (fact.node * width + fact.start) * width + fact.end
  expect(flat(empty)).toBe(flat(one))
  const result = enumerateGraph<string>(root, fact => fact.node === zero
    ? [{ dependencies: [empty, one], build: sequenceTree }]
    : [{ dependencies: [], build: () => tok(String(fact.end)) }])
  expect(result).toEqual({ _tag: "Finite", trees: [two(tok("0"), tok("1"))] })
})
