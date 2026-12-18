import { Option } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import {
  Checked, makeChecked, valueAt, nullableOf, firstOf, itemsOf, epsilonOf,
  type CheckedParts, type Table,
} from "../../src/domain/Checked.ts"
import { as } from "../../src/domain/Derived.ts"
import type { Item } from "../../src/domain/Diagnostic.ts"
import { pure, terminal } from "../../src/domain/Grammar.ts"
import { nodeId, type Lowered, type NodeId } from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import { define } from "../../src/domain/Rules.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { one, unit } from "../../src/domain/Tree.ts"
import { token, type Token, type KindClass } from "../support/source.ts"

const first = succ(zero)
const root = nodeId("x", [])
const other = nodeId("empty", [])
const missing = nodeId("missing", [])
const terminals: KindClass = ["a"]
const otherTerminals: KindClass = ["b"]
const empty: KindClass = []
const algebra: TerminalAlgebra<Token, KindClass> = {
  empty,
  member: (members, value) => members.includes(value.kind),
  only: (value) => [value.kind],
  union: (left, right) => [...new Set([...left, ...right])],
  intersection: (left, right) => left.filter(kind => right.includes(kind)),
  witness: (members) => {
    const kind = members[0]
    return kind === undefined ? Option.none() : Option.some(token(kind))
  },
  equivalence: (left, right) => left.every(kind => right.includes(kind))
    && right.every(kind => left.includes(kind)),
}
const build = define<Token, KindClass, { start: number; x: number }>()
const body = as(terminal<Token, KindClass>(terminals), 1)
const source = build(({ ref }) => ({ start: ref("x"), x: body }), "start")
const replacement = build(({ ref }) => ({ start: ref("x"), x: pure(0) }),
  "start")
const tree = one(unit())
const items: ReadonlyArray<Item<KindClass>> = [
  { _tag: "Class", terminalClass: terminals },
]
const otherItems: ReadonlyArray<Item<KindClass>> = [
  { _tag: "Label", label: "other", node: other },
]
const lowered: Lowered<KindClass> = {
  start: nodeId("start", []),
  nodes: [
    { id: root, shape: { _tag: "Map", child: nodeId("x", [zero]) } },
    { id: nodeId("x", [zero]), shape: { _tag: "Term",
      terminalClass: terminals } },
    { id: nodeId("start", []), shape: { _tag: "Ref",
      owner: source.owner, target: root } },
  ],
}
const parts = (): CheckedParts<Token, KindClass, number> => ({
  source, algebra, lowered,
  nullable: [[root, false], [other, true]],
  first: [[root, terminals], [other, otherTerminals]],
  items: [[root, items], [other, otherItems]],
  epsilon: [[root, Option.none()], [other, Option.some(tree)]],
})

it("returns the first structurally equal entry after a distractor", () => {
  const id = nodeId("x", [zero, first])
  const table: Table<string> = [
    [nodeId("other", [zero, first]), "distractor"],
    [id, "first"], [nodeId("x", [zero, first]), "last"],
  ]
  expect(valueAt("fallback", table, nodeId("x", [zero, first])))
    .toBe("first")
})

it("returns fallback for absent rules and differing paths", () => {
  const table: Table<string> = [[nodeId("x", [zero, first]), "entry"]]
  const absent = [
    nodeId("other", [zero, first]),
    nodeId("x", [zero, first, zero]),
    nodeId("x", [first, zero]),
    nodeId("missing", []),
  ]
  for (const id of absent) {
    expect(valueAt("fallback", table, id)).toBe("fallback")
  }
})

it("preserves present false and undefined entries", () => {
  expect(valueAt(true, [[root, false]], root)).toBe(false)
  expect(valueAt<string | undefined>("fallback", [[root, undefined]], root))
    .toBeUndefined()
})

it("reads the four present entries from their own tables", () => {
  const checked = makeChecked(parts())
  expect(nullableOf(checked, other)).toBe(true)
  expect(firstOf(checked, other)).toBe(otherTerminals)
  expect(itemsOf(checked, other)).toEqual(otherItems)
  const epsilon = epsilonOf(checked, other)
  assert(Option.isSome(epsilon))
  expect(epsilon.value).toBe(tree)
})

it("uses Lean's defaults for an absent node", () => {
  const checked = makeChecked({
    ...parts(), nullable: [[other, true], [root, false]],
    epsilon: [[other, Option.some(tree)], [root, Option.none()]],
  })
  expect(nullableOf(checked, missing)).toBe(false)
  expect(firstOf(checked, missing)).toBe(empty)
  const absent = itemsOf(checked, missing)
  expect(absent).toEqual([])
  expect(Reflect.set(absent, 0, items[0])).toBe(false)
  expect(Object.isFrozen(absent)).toBe(true)
  expect(epsilonOf(checked, missing)).toBe(Option.none())
})

type Grammar = Checked<Token, KindClass, number>
type Attempt = (checked: Grammar) => boolean
const fieldWrites: ReadonlyArray<readonly [string, Attempt]> = [
  ["source", checked => Reflect.set(checked, "source", replacement)],
  ["algebra", checked => Reflect.set(checked, "algebra", null)],
  ["lowered", checked => Reflect.set(checked, "lowered", null)],
  ["nullable", checked => Reflect.set(checked, "nullable", [])],
  ["first", checked => Reflect.set(checked, "first", [])],
  ["items", checked => Reflect.set(checked, "items", [])],
  ["epsilon", checked => Reflect.set(checked, "epsilon", [])],
  ["node list", checked => Reflect.set(checked.lowered.nodes, 0,
    { id: root, shape: { _tag: "Pure" } })],
  ["FIRST pair", checked => Reflect.set(checked.first, 0, [root, empty])],
  ["FIRST slot", checked => {
    const pair = checked.first[0]
    assert(pair !== undefined)
    return Reflect.set(pair, 1, empty)
  }],
]

it.each(fieldWrites)("K20 refuses %s writes (M77, M78)", (_, write) => {
  const checked = makeChecked(parts())
  expect(write(checked)).toBe(false)
  expect(checked.source.lookup("x")).toEqual(Option.some(body))
  expect(checked.source).toBe(source)
  expect(checked.lowered).toEqual(lowered)
  expect(nullableOf(checked, root)).toBe(false)
  expect(firstOf(checked, root)).toBe(terminals)
  expect(itemsOf(checked, root)).toEqual(items)
  expect(epsilonOf(checked, root)).toBe(Option.none())
})

it("has an opaque Checked type, accepts record rules and returns C", () => {
  expectTypeOf<CheckedParts<Token, KindClass, number>>()
    .not.toExtend<Grammar>()
  expectTypeOf(source).toExtend<Grammar["source"]>()
  const checked = makeChecked(parts())
  expectTypeOf(firstOf(checked, root)).toEqualTypeOf<KindClass>()
  expectTypeOf<Parameters<typeof firstOf<Token, KindClass, number>>[1]>()
    .toEqualTypeOf<NodeId>()
  expectTypeOf<typeof Checked>().not.toExtend<
    new (...args: ReadonlyArray<never>) => Grammar
  >()
})
