import { Predicate } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import type { Item } from "../../src/domain/Diagnostic.ts"
import { label, oneOf, pure } from "../../src/domain/Grammar.ts"
import type {
  Lowered, NodeId, ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import { fromList } from "../../src/domain/Rules.ts"
import {
  representatives, type KindClass, type TerminalAlgebra,
} from "../../src/domain/TerminalAlgebra.ts"
import { items, itemsSeq, itemsTable } from "../../src/features/items.ts"
import { lower } from "../../src/features/lower.ts"
import { char } from "../../src/format/chars.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { classOf, id, success, symbol } from "../catalog/expected.ts"
import { recursive } from "../catalog/recursive.ts"
import type { RKind } from "../oracle/description.ts"
import {
  algebra, alt, cls, grammar, labelShape, pureShape, ref, row, seq, term,
} from "../oracle/span-support.ts"

type Class = KindClass<RKind>
const a = id("A")
const b = id("B")
const p = id("P")
const r = id("R")
const s = id("S")
const u = id("U")
const x = id("X")
const y = id("Y")
const letter = success(char("a"))
const labeled = lower(fromList(() => [["S", label(letter, "L")]], "S"))
const classItem = <C>(terminalClass: C): Item<C> =>
  ({ _tag: "Class", terminalClass })
const shown = (...kinds: ReadonlyArray<RKind>) => classItem(cls(...kinds))
const named = (node: NodeId, label = "L"): Item<never> =>
  ({ _tag: "Label", node, label })
const terminal = (...kinds: ReadonlyArray<RKind>): ProductionSymbol<Class> =>
  ({ _tag: "Class", terminalClass: cls(...kinds) })

it("label shows only itself at the root and a class at the child", () => {
  expect(itemsTable(codePoints, labeled)).toEqual([
    [s, [named(s)]], [id("S", 0), [classItem(classOf("a"))]],
  ])
})

it("empty labels and classes have no items", () => {
  const tail = lower(fromList(() => [["S", label(pure(0), "tail")]], "S"))
  const emptyChoice = grammar(s, row(s, labelShape(a)), row(a, alt()))
  const emptyClass = grammar(s, row(s, term()))
  expect(itemsTable(codePoints, tail)).toEqual([[s, []], [id("S", 0), []]])
  expect(itemsTable(algebra, emptyChoice)).toEqual([[s, []], [a, []]])
  expect(itemsTable(algebra, emptyClass)).toEqual([[s, []]])
})

it("items pass nullable prefixes and stop at nonnullable ones", () => {
  const prefix = row(s, seq(a, b))
  const nullable = grammar(s, prefix, row(a, alt(p, x)),
    row(p, pureShape), row(x, term("a")), row(b, term("b")))
  const nonnullable = grammar(s, prefix, row(a, term("a")), row(b, term("b")))
  expect(items(algebra, nullable, s)).toEqual([shown("a"), shown("b")])
  expect(items(algebra, nonnullable, s)).toEqual([shown("a")])
})

it("nullable labels preserve the following class, including empty labels",
  () => {
    const prefix = row(s, seq(a, b))
    const nullable = grammar(s, prefix, row(a, labelShape(u)),
      row(u, alt(p, x)), row(p, pureShape), row(x, term("a")),
      row(b, term("b")))
    const empty = grammar(s, prefix, row(a, labelShape(p)),
      row(p, pureShape), row(b, term("b")))
    expect(items(algebra, nullable, s)).toEqual([named(a), shown("b")])
    expect(items(algebra, empty, s)).toEqual([shown("b")])
  })

it("itemsSeq stops at an empty class or a nonnullable node with no items",
  () => {
    expect(itemsSeq(algebra, () => true, () => [shown("a")],
      [symbol(a), terminal(), terminal("b")])).toEqual([shown("a")])
    expect(itemsSeq(algebra, () => false, () => [],
      [symbol(a), terminal("b")])).toEqual([])
  })

it("ordered choice keeps first items and preserves overlapping classes",
  () => {
    const left = success(char("b"))
    const form = lower(fromList(() => [["S", oneOf(left, letter, left)]], "S"))
    expect(items(codePoints, form, s)).toEqual([
      classItem(classOf("b")), classItem(classOf("a")),
    ])
    const overlapping = grammar(s, row(s, alt(a, b)),
      row(a, term("a", "b")), row(b, term("b")))
    expect(items(algebra, overlapping, s))
      .toEqual([shown("a", "b"), shown("b")])
  })

it("equivalent representative classes keep the first class by identity",
  () => {
    const rep = representatives<string>((left, right) => left === right)
    const value = rep.union(rep.only("a"), rep.only("b"))
    const reversed = rep.union(rep.only("b"), rep.only("a"))
    const [item, ...rest] = itemsSeq(rep, () => true,
      node => [classItem(node === a ? value : reversed)],
      [symbol(a), symbol(b)])
    expect(rest).toEqual([])
  assert(item !== undefined && Predicate.isTagged(item, "Class"))
    expect(item.terminalClass).toBe(value)
  })

it("labels compare by text and node, including ids built apart", () => {
  const form = lower(fromList(() => [["S", oneOf(label(letter, "L"),
    label(success(char("b")), "L"))]], "S"))
  expect(items(codePoints, form, s)).toEqual([
    named(id("S", 0)), named(id("S", 1)),
  ])
  const first = named(a)
  expect(itemsSeq(algebra, () => true,
    node => [node === a ? first : named(id("A"))], [symbol(a), symbol(b)]))
    .toEqual([first])
})

it("repeated ids keep their shapes and read FIRST from the first row", () => {
  const otherA = id("A")
  const form = grammar(s, row(a, term("a")), row(otherA, labelShape(p)),
    row(p, pureShape), row(r, ref(a)), row(u, ref(x)))
  expect(itemsTable(algebra, form)).toEqual([
    [a, [shown("a")]], [otherA, [named(otherA)]],
    [p, []], [r, [shown("a")]], [u, []],
  ])
})

it("section 14.2 has twelve rows of exact ordered items", () => {
  const opening = classItem(classOf("("))
  const closing = classItem(classOf(")"))
  const atom = classItem(classOf("x"))
  const both = [opening, atom]
  expect(itemsTable(codePoints, lower(success(recursive())))).toEqual([
    [s, both], [id("S", 0), [opening]], [id("S", 0, 0), [opening]],
    [id("S", 0, 1), [...both, closing]], [id("S", 0, 1, 0), both],
    [id("S", 0, 1, 1), [closing]], [id("S", 1), [atom]],
    [id("L"), both], [id("L", 0), both], [id("L", 0, 0), both],
    [id("L", 0, 1), both], [id("L", 1), []],
  ])
})

it("oscillating item orders stop at the sixth round", () => {
  const form = grammar(a, row(a, alt(b, x)), row(b, alt(a, y)),
    row(x, term("a")), row(y, term("b")), row(u, pureShape))
  expect(itemsTable(algebra, form)).toEqual([
    [a, [shown("a"), shown("b")]], [b, [shown("b"), shown("a")]],
    [x, [shown("a")]], [y, [shown("b")]], [u, []],
  ])
})

it("items looks up the label root by a separately built id", () => {
  expect(items(codePoints, labeled, id("S"))).toEqual([named(s)])
})

it("items at an absent id is empty", () => {
  expect(items(codePoints, labeled, x)).toEqual([])
})

it("new item lists, pairs and items are frozen without freezing inputs",
  () => {
    const callerItem = named(a)
    const callerItems = [callerItem]
    const scanned = itemsSeq(algebra, () => true, () => callerItems,
      [symbol(a), terminal("b")])
    expect(Object.isFrozen(scanned)).toBe(true)
    expect(scanned[0]).toBe(callerItem)
    expect(Object.isFrozen(callerItem)).toBe(false)
    expect(Object.isFrozen(callerItems)).toBe(false)
    const [, created] = scanned
    assert(created !== undefined)
    expect(Object.isFrozen(created)).toBe(true)
    const form = grammar(a, row(a, labelShape(b)), row(b, term("b")))
    const table = itemsTable(algebra, form)
    expect(Object.isFrozen(table)).toBe(true)
    expect(table).toHaveLength(2)
    for (const pair of table) {
      expect(Object.isFrozen(pair)).toBe(true)
      expect(Object.isFrozen(pair[1])).toBe(true)
      for (const item of pair[1]) expect(Object.isFrozen(item)).toBe(true)
    }
    expect(Object.isFrozen(items(algebra, form, x))).toBe(true)
    expect(Object.isFrozen(form)).toBe(false)
    expect(Object.isFrozen(a)).toBe(false)
  })

it("itemsSeq reads 100,000 nullable nodes and then a class", () => {
  const nodes = Array.from({ length: 100_000 }, () => symbol(a))
  const own = [shown("a")]
  expect(itemsSeq(algebra, () => true, () => own,
    [...nodes, terminal("b"), terminal("c")])).toEqual([shown("a"), shown("b")])
})

it("item signatures return readonly data", () => {
  type Items<C> = ReadonlyArray<Item<C>>
  expectTypeOf(itemsSeq).toEqualTypeOf<<T, C>(
    algebra: TerminalAlgebra<T, C>, nullable: (node: NodeId) => boolean,
    itemsOf: (node: NodeId) => Items<C>,
    rhs: ReadonlyArray<ProductionSymbol<C>>,
  ) => Items<C>>()
  expectTypeOf(itemsTable).toEqualTypeOf<<T, C>(
    algebra: TerminalAlgebra<T, C>, form: Lowered<C>,
  ) => Table<Items<C>>>()
  expectTypeOf(items).toEqualTypeOf<<T, C>(
    algebra: TerminalAlgebra<T, C>, form: Lowered<C>, node: NodeId,
  ) => Items<C>>()
})
