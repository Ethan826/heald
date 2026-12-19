import { Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { oneOf, pure } from "../../src/domain/Grammar.ts"
import {
  productions, type Lowered, type NodeId,
} from "../../src/domain/Lowered.ts"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { string } from "../../src/format/chars.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { lower } from "../../src/features/lower.ts"
import { classOf, id, prod, success, symbol } from "./expected.ts"

const size = 4096
const timeout = 30000

const checkPath = (actual: NodeId, path: ReadonlyArray<Natural>) => {
  expect(actual.rule).toBe("S")
  expect(actual.path.length).toBe(path.length)
  expect(actual.path.every((part, index) => part === path[index])).toBe(true)
}

it("lowers a 4096-scalar literal in complete preorder", () => {
  const started = Date.now()
  const source = success(string("a".repeat(size - 1) + "b"))
  const result = lower(fromList(() => [["S", source]], "S"))
  expect(result.nodes).toHaveLength(2 * size + 1)
  const a = classOf("a")
  const b = classOf("b")
  for (let index = 0; index < size; index++) {
    const node = result.nodes[index]
    assert(node !== undefined && Predicate.isTagged("Seq")(node.shape),
      `sequence at ${String(index)}`)
    const path: Array<Natural> = Array.from({ length: index }, () => zero)
    checkPath(node.id, path)
    checkPath(node.shape.left, [...path, zero])
    checkPath(node.shape.right, [...path, succ(zero)])
  }
  const empty = result.nodes[size]
  assert(empty !== undefined && Predicate.isTagged("Pure")(empty.shape))
  checkPath(empty.id, Array.from({ length: size }, () => zero))
  for (let index = 0; index < size; index++) {
    const node = result.nodes[size + 1 + index]
    assert(node !== undefined && Predicate.isTagged("Term")(node.shape),
      `terminal at ${String(index)}`)
    const path = [...Array.from({ length: size - 1 - index }, () => zero),
      succ(zero)]
    checkPath(node.id, path)
    expect(codePoints.equivalence(node.shape.terminalClass,
      index === size - 1 ? b : a)).toBe(true)
  }
  process.stdout.write(
    `Deep literal test (ms): ${String(Date.now() - started)}\n`,
  )
}, timeout)

it("lowers a 4096-alternative choice with every production identity", () => {
  const started = Date.now()
  const alternatives = Array.from({ length: size }, (_, index) => pure(index))
  const result = lower(fromList(() => [["S", oneOf(...alternatives)]], "S"))
  expect(result.nodes).toHaveLength(size + 1)
  const root = result.nodes[0]
  assert(root !== undefined && Predicate.isTagged("Alt")(root.shape))
  expect(root.id).toEqual(id("S"))
  const children = alternatives.map((_, index) => id("S", index))
  expect(root.shape.children).toEqual(children)
  expect(result.nodes.slice(1)).toEqual(children.map(child => ({
    id: child, shape: { _tag: "Pure" },
  })))
  expect(productions(result)).toEqual([
    ...children.map((child, index) => prod(id("S"), index, symbol(child))),
    ...children.map(child => prod(child, 0)),
  ])
  process.stdout.write(
    `Wide choice test (ms): ${String(Date.now() - started)}\n`,
  )
}, timeout)

it("lowers a 100000-alternative choice without exhausting the stack", () => {
  const started = Date.now()
  const count = 100_000
  const alternatives = Array.from({ length: count }, (_, index) => pure(index))
  const source = fromList(() => [["S", oneOf(...alternatives)]], "S")
  let result: Lowered<never> | undefined
  expect(() => { result = lower(source) }).not.toThrow()
  assert(result !== undefined)
  expect(result.nodes).toHaveLength(count + 1)
  const root = result.nodes[0]
  assert(root !== undefined && Predicate.isTagged("Alt")(root.shape))
  expect(root.id).toEqual(id("S"))
  expect(root.shape.children).toHaveLength(count)
  expect(root.shape.children.every((child, index) =>
    child.rule === "S" && child.path.length === 1 && child.path[0] === index,
  )).toBe(true)
  expect(result.nodes[count]).toEqual({
    id: id("S", count - 1), shape: { _tag: "Pure" },
  })
  process.stdout.write(
    `Stack safety test (ms): ${String(Date.now() - started)}\n`,
  )
}, timeout)
