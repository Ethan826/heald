import { Option, Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import { pure } from "../../src/domain/Grammar.ts"
import type { Lowered } from "../../src/domain/Lowered.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { many, one, unit, type Tree } from "../../src/domain/Tree.ts"
import { epsilonStep, epsilonTable } from "../../src/features/epsilon.ts"
import { lower } from "../../src/features/lower.ts"
import { nullableTable } from "../../src/features/nullable.ts"
import { classOf, id, success } from "../catalog/expected.ts"
import { recursive } from "../catalog/recursive.ts"
import { grammar, pureShape, ref, row, star, term } from "../oracle/span-support.ts"

const s = id("S")
const a = id("A")
const some = Option.some
const accept = () => true

const observeShape = <C>(form: Lowered<C>, position: number) => {
  let reads = 0
  const nodes = form.nodes.map((entry, index) => index !== position ? entry : {
    id: entry.id,
    get shape() {
      reads += 1
      return entry.shape
    },
  })
  return { form: { ...form, nodes }, reads: () => reads }
}

it("repeated output ids stabilize by row position in three rounds", () => {
  for (const size of [10, 100]) {
    const unused = Array.from({ length: size }, (_, index) =>
      row(id(`Unused${String(index)}`), pureShape))
    const counter = observeShape(grammar(s, row(a, pureShape),
      row(id("A"), ref(a)), ...unused), 1)
    nullableTable(counter.form)
    const before = counter.reads()
    const result = epsilonTable(counter.form)
    expect(result.slice(0, 2)).toEqual([[a, some(unit())], [a, some(one(unit()))]])
    const child = result[0]?.[1]
    const parent = result[1]?.[1]
    assert(child !== undefined && Option.isSome(child))
    assert(parent !== undefined && Option.isSome(parent))
    assert(Predicate.isTagged(parent.value, "One"))
    expect(parent.value.child).toBe(child.value)
    expect(counter.reads() - before).toBe(before + 3)
  }
})

const objects = <T>(roots: ReadonlyArray<Tree<T>>): number => {
  const pending = [...roots]
  const seen = new Set<Tree<T>>()
  for (const tree of pending) {
    if (seen.has(tree)) continue
    seen.add(tree)
    if (Predicate.isTagged(tree, "One") || Predicate.isTagged(tree, "Pick")) {
      pending.push(tree.child)
    }
    if (Predicate.isTagged(tree, "Two")) pending.push(tree.left, tree.right)
    if (Predicate.isTagged(tree, "Many")) pending.push(...tree.children)
  }
  return seen.size
}

it("K14 sharing reaches exactly 61 objects from all roots and from A20", () => {
  const names = Array.from({ length: 21 }, (_, index) => `A${String(index)}`)
  const form = lower(fromList<never, never, unknown>(reference =>
    names.map((name, index) => {
      const previous = names[index - 1]
      return [name, previous === undefined
        ? pure(0) : zip(reference(previous), reference(previous))]
    }), "A20"))
  const result = epsilonTable(form)
  expect(result).toHaveLength(61)
  const roots = result.map(([, entry]) => {
    assert(Option.isSome(entry))
    return entry.value
  })
  const top = result.find(([node]) => node.rule === "A20" && node.path.length === 0)
  assert(top !== undefined && Option.isSome(top[1]))
  expect(objects(roots)).toBe(61)
  expect(objects([top[1].value])).toBe(61)
})

it("reads the shape in each of four empty-tree rounds with either padding", () => {
  const source = lower(success(recursive()))
  for (const size of [10, 100]) {
    const unused = Array.from({ length: size }, (_, index) => ({
      id: id(`Unused${String(index)}`),
      shape: { _tag: "Term", terminalClass: codePointClass },
    } as const))
    const counter = observeShape({ ...source, nodes: [...source.nodes, ...unused] }, 11)
    epsilonStep(counter.form, accept, [])
    expect(counter.reads()).toBe(1)
    nullableTable(counter.form)
    const nullableReads = counter.reads() - 1
    epsilonTable(counter.form)
    expect(counter.reads() - 1 - nullableReads).toBe(nullableReads + 4)
  }
})

const codePointClass = classOf("a")

it.each([10, 100])("an empty repetition stabilizes in two rounds with %i unused rows",
  (size) => {
    const unused = Array.from({ length: size }, (_, index) =>
      row(id(`Unused${String(index)}`), term("b")))
    const counter = observeShape(grammar(s, row(s, star(a)), row(a, term("a")),
      ...unused), 0)
    nullableTable(counter.form)
    const nullableReads = counter.reads()
    const result = epsilonTable(counter.form)
    expect(result[0]).toEqual([s, some(many([]))])
    expect(counter.reads() - nullableReads).toBe(nullableReads + 2)
  })

it("a forty-rule reference chain gets a tree at every row", () => {
  const names = Array.from({ length: 40 }, (_, index) => id(`A${String(index)}`))
  const form = grammar(id("A0"), ...names.map((name, index) => {
    const target = names[index + 1]
    return row(name, target === undefined ? pureShape : ref(target))
  }))
  const result = epsilonTable(form)
  expect(result).toHaveLength(40)
  expect(result.every(([, tree]) => Option.isSome(tree))).toBe(true)
})
