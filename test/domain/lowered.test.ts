import { Option } from "effect"
import { expect, it } from "vitest"
import {
  childOf, ids, nodeId, nodeIdEquivalence, productions, shape,
  shapeProductions, type Lowered, type Production, type Shape,
} from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import { Owner } from "../../src/domain/Owner.ts"

const first = succ(zero)
const second = succ(first)
const root = { rule: "root", path: [] }
const left = { rule: "root", path: [zero] }
const right = { rule: "root", path: [first] }
const target = { rule: "other", path: [] }
const otherChild = { rule: "other", path: [first] }

it("equates independently built ids, including empty paths", () => {
  const original = nodeId("root", [zero, first, second])
  const equal = nodeId("root", [zero, first, second])
  expect(original).not.toBe(equal)
  expect(nodeIdEquivalence(original, equal)).toBe(true)
  expect(nodeIdEquivalence(nodeId("root", []), nodeId("root", [])))
    .toBe(true)
})

it("distinguishes rule, path order, proper prefix and inner index", () => {
  const original = nodeId("root", [zero, first, second])
  const different = [
    nodeId("other", [zero, first, second]),
    nodeId("root", [first, zero, second]),
    nodeId("root", [zero, first]),
    nodeId("root", [zero, zero, second]),
  ]
  for (const candidate of different) {
    expect(candidate).not.toEqual(original)
    expect(nodeIdEquivalence(original, candidate)).toBe(false)
    expect(nodeIdEquivalence(candidate, original)).toBe(false)
  }
})

it("appends the child index without changing the parent", () => {
  const parent = nodeId("root", [zero, first])
  expect(childOf(parent, second)).toEqual({ rule: "root", path: [0, 1, 2] })
  expect(parent).toEqual({ rule: "root", path: [0, 1] })
})

const terminalClass = { members: ["a"] }
const emptyClass = { members: [] }
const owner = Owner.make()
type Class = typeof terminalClass

interface ProductionCase {
  readonly name: string
  readonly source: Shape<Class>
  readonly want: ReadonlyArray<Production<Class>>
}

const cases: ReadonlyArray<ProductionCase> = [
  { name: "Term", source: { _tag: "Term", terminalClass }, want: [
    { node: root, index: zero, rhs: [{ _tag: "Class", terminalClass }] },
  ] },
  { name: "empty Term", source: { _tag: "Term", terminalClass: emptyClass },
    want: [{ node: root, index: zero, rhs: [
      { _tag: "Class", terminalClass: emptyClass },
    ] }] },
  { name: "Pure", source: { _tag: "Pure" },
    want: [{ node: root, index: zero, rhs: [] }] },
  { name: "Map", source: { _tag: "Map", child: left }, want: [
    { node: root, index: zero, rhs: [{ _tag: "Node", node: left }] },
  ] },
  { name: "Seq", source: { _tag: "Seq", left, right }, want: [
    { node: root, index: zero, rhs: [
      { _tag: "Node", node: left }, { _tag: "Node", node: right },
    ] },
  ] },
  { name: "Alt", source: { _tag: "Alt", children: [left, right] }, want: [
    { node: root, index: zero, rhs: [{ _tag: "Node", node: left }] },
    { node: root, index: first, rhs: [{ _tag: "Node", node: right }] },
  ] },
  { name: "empty Alt", source: { _tag: "Alt", children: [] }, want: [] },
  { name: "repeated Alt", source: { _tag: "Alt", children: [left, left] },
    want: [
      { node: root, index: zero, rhs: [{ _tag: "Node", node: left }] },
      { node: root, index: first, rhs: [{ _tag: "Node", node: left }] },
    ] },
  { name: "Star", source: { _tag: "Star", child: left }, want: [
    { node: root, index: zero, rhs: [] },
    { node: root, index: first, rhs: [
      { _tag: "Node", node: left }, { _tag: "Node", node: root },
    ] },
  ] },
  { name: "Label", source: { _tag: "Label", child: left, label: "name" },
    want: [{ node: root, index: zero, rhs: [{ _tag: "Node", node: left }] }] },
  { name: "Ref", source: { _tag: "Ref", owner, target }, want: [
    { node: root, index: zero, rhs: [{ _tag: "Node", node: target }] },
  ] },
]

it.each(cases)("gives $name its ordered productions", ({ source, want }) => {
  expect(shapeProductions(root, source)).toEqual(want)
})

const firstShape: Shape<Class> = { _tag: "Star", child: left }
const otherShape: Shape<Class> = { _tag: "Term", terminalClass }
const lastShape: Shape<Class> = { _tag: "Pure" }
const lowered: Lowered<Class> = {
  start: root,
  nodes: [
    { id: target, shape: otherShape },
    { id: root, shape: firstShape },
    { id: left, shape: { _tag: "Alt", children: [] } },
    { id: root, shape: lastShape },
    { id: otherChild, shape: otherShape },
  ],
}

it("looks up the first structurally equal id, including its rule", () => {
  const query = nodeId("root", [])
  expect(query).not.toBe(root)
  expect(Option.getOrNull(shape(lowered, query))).toBe(firstShape)
  expect(Option.getOrNull(shape(lowered, nodeId("other", []))))
    .toBe(otherShape)
})

it("returns none when only another rule has the requested path", () => {
  expect(Option.getOrNull(shape(lowered, nodeId("other", [first]))))
    .toBe(otherShape)
  expect(shape(lowered, nodeId("root", [first]))).toEqual(Option.none())
})

it("lists all ids in node order, including repeats", () => {
  expect(ids(lowered)).toEqual([target, root, left, root, otherChild])
  expect(ids({ start: root, nodes: [] })).toEqual([])
})

it("lists all productions in node and alternative order", () => {
  expect(productions(lowered)).toEqual([
    { node: target, index: zero, rhs: [{ _tag: "Class", terminalClass }] },
    { node: root, index: zero, rhs: [] },
    { node: root, index: first, rhs: [
      { _tag: "Node", node: left }, { _tag: "Node", node: root },
    ] },
    { node: root, index: zero, rhs: [] },
    { node: otherChild, index: zero, rhs: [
      { _tag: "Class", terminalClass },
    ] },
  ])
  expect(productions({ start: root, nodes: [] })).toEqual([])
})

const frozen = (value: object, key: PropertyKey, replacement: unknown) => {
  expect(Reflect.set({ ...value }, key, replacement)).toBe(true)
  expect(Reflect.set(value, key, replacement)).toBe(false)
  expect(Object.isFrozen(value)).toBe(true)
}

it("freezes node ids and copies their paths", () => {
  const path = [zero, first]
  const parent = nodeId("root", path)
  frozen(parent, "rule", "other")
  frozen(parent.path, 0, second)
  expect(Reflect.set(path, 0, second)).toBe(true)
  expect(parent.path).toEqual([0, 1])
  const child = childOf(parent, second)
  frozen(child, "rule", "other")
  frozen(child.path, 0, second)
})

it.each(cases)("freezes $name production arrays, records and symbols",
  ({ source, want }) => {
    const output = shapeProductions(root, source)
    frozen(output, 0, null)
    expect(output).toHaveLength(want.length)
    for (const production of output) {
      frozen(production, "node", target)
      frozen(production.rhs, 0, null)
      expect(production.node).toBe(root)
      for (const symbol of production.rhs) {
        frozen(symbol, "_tag", "Other")
      }
    }
  })

it("preserves passed-in classes and nodes by identity", () => {
  const mutableClass = { members: ["a"] }
  const terminal = shapeProductions(root, {
    _tag: "Term", terminalClass: mutableClass,
  })
  expect(terminal.flatMap(entry => entry.rhs)).toEqual([
    { _tag: "Class", terminalClass: mutableClass },
  ])
  for (const entry of terminal) {
    for (const symbol of entry.rhs) {
      expect(symbol).toHaveProperty("terminalClass", mutableClass)
      expect(Reflect.get(symbol, "terminalClass")).toBe(mutableClass)
    }
  }
  expect(Reflect.set(mutableClass, "members", ["b"])).toBe(true)
  const result = shapeProductions(root, { _tag: "Map", child: left })
  for (const entry of result) {
    expect(entry.node).toBe(root)
    for (const symbol of entry.rhs) {
      expect(Reflect.get(symbol, "node")).toBe(left)
    }
  }
  expect(Reflect.set(root, "rule", "root")).toBe(true)
  expect(Reflect.set(left, "rule", "root")).toBe(true)
})

it("freezes the lists returned by ids and productions", () => {
  frozen(ids(lowered), 0, target)
  frozen(productions(lowered), 0, null)
  frozen(ids({ start: root, nodes: [] }), 0, target)
  frozen(productions({ start: root, nodes: [] }), 0, null)
  expect(ids(lowered)[0]).toBe(target)
})
