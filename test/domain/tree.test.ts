import { expect, it } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import {
  many, one, pick, tok, two, unit, type Tree,
} from "../../src/domain/Tree.ts"

const token = { text: "a" }
const leaf: Tree<typeof token> = { _tag: "Tok", token }
const empty: Tree<never> = { _tag: "Unit" }

it("records the matched token by identity", () => {
  const tree = tok(token)
  expect(tree).toEqual(leaf)
  expect(Reflect.get(tree, "token")).toBe(token)
  expect(Reflect.set(token, "text", "a")).toBe(true)
})

it("records the empty derivation", () => {
  expect(unit()).toEqual(empty)
})

it("records one child by identity", () => {
  const tree = one(leaf)
  expect(tree).toEqual({ _tag: "One", child: leaf })
  expect(Reflect.get(tree, "child")).toBe(leaf)
})

it("records two children in order, preserving sharing", () => {
  const tree = two(leaf, empty)
  expect(tree).toEqual({ _tag: "Two", left: leaf, right: empty })
  expect(Reflect.get(tree, "left")).toBe(leaf)
  expect(Reflect.get(tree, "right")).toBe(empty)
  expect(Reflect.get(one(leaf), "child")).toBe(leaf)
  expect(Reflect.set(leaf, "token", token)).toBe(true)
})

it("records the alternative index and child", () => {
  const tree = pick(succ(zero), leaf)
  expect(tree).toEqual({ _tag: "Pick", index: 1, child: leaf })
  expect(Reflect.get(tree, "child")).toBe(leaf)
})

it("records all repetition children in order, with repeats or none", () => {
  const tree = many([leaf, leaf, empty])
  expect(tree).toEqual({ _tag: "Many", children: [leaf, leaf, empty] })
  expect(tree.children[0]).toBe(leaf)
  expect(tree.children[1]).toBe(leaf)
  expect(tree.children[2]).toBe(empty)
  expect(many([])).toEqual({ _tag: "Many", children: [] })
})

it.each([
  { name: "Tok", build: () => tok(token) },
  { name: "Unit", build: () => unit() },
  { name: "One", build: () => one(leaf) },
  { name: "Two", build: () => two(leaf, empty) },
  { name: "Pick", build: () => pick(succ(zero), leaf) },
  { name: "Many", build: () => many([leaf, empty]) },
])("freezes the $name record", ({ build }) => {
  const tree = build()
  expect(Reflect.set({ ...tree }, "_tag", "Other")).toBe(true)
  expect(Reflect.set(tree, "_tag", "Other")).toBe(false)
  expect(Object.isFrozen(tree)).toBe(true)
})

it("freezes a copy of the repetition list, including an empty list", () => {
  const source: Array<Tree<typeof token>> = [leaf, leaf]
  const tree = many(source)
  for (const list of [tree.children, many([]).children]) {
    expect(Reflect.set([...list], 0, empty)).toBe(true)
    expect(Reflect.set(list, 0, empty)).toBe(false)
    expect(Object.isFrozen(list)).toBe(true)
  }
  expect(Reflect.set(source, 0, empty)).toBe(true)
  expect(tree.children).toEqual([leaf, leaf])
})
it.todo("planted")
