import { Option } from "effect"
import { assert, expect, it } from "vitest"
import {
  Checked, makeChecked, type CheckedParts,
} from "../../src/domain/Checked.ts"
import type { Item } from "../../src/domain/Diagnostic.ts"
import { pure } from "../../src/domain/Grammar.ts"
import type { Lowered, Shape } from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import { define } from "../../src/domain/Rules.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { many, one, unit } from "../../src/domain/Tree.ts"

const id = () => ({ rule: "x", path: [zero, succ(zero)] })
const terminals = { members: ["a"] }
interface Class { readonly members: ReadonlyArray<string> }
const empty: Class = { members: [] }
const algebra: TerminalAlgebra<string, Class> = {
  empty,
  member: (members, value) => members.members.includes(value),
  only: (value) => ({ members: [value] }),
  union: (left, right) => ({
    members: [...new Set([...left.members, ...right.members])],
  }),
  intersection: (left, right) => ({
    members: left.members.filter(value => right.members.includes(value)),
  }),
  witness: (value) => Option.fromNullishOr(value.members[0]),
  equivalence: (left, right) =>
    left.members.every(value => right.members.includes(value))
    && right.members.every(value => left.members.includes(value)),
}
const source = define<string, Class, { x: number }>()(
  () => ({ x: pure(1) }), "x",
)
const tree = many([one(unit())])

const shapes = (): ReadonlyArray<Shape<Class>> => [
  { _tag: "Term", terminalClass: terminals },
  { _tag: "Pure" },
  { _tag: "Map", child: id() },
  { _tag: "Seq", left: id(), right: id() },
  { _tag: "Alt", children: [id(), id()] },
  { _tag: "Star", child: id() },
  { _tag: "Label", label: "label", child: id() },
  { _tag: "Ref", owner: source.owner, target: id() },
]

const fixture = (): CheckedParts<string, Class, number> => {
  const lowered: Lowered<Class> = {
    start: id(),
    nodes: shapes().map(shape => ({ id: id(), shape })),
  }
  const items: ReadonlyArray<Item<Class>> = [
    { _tag: "Class", terminalClass: terminals },
    { _tag: "Label", label: "label", node: id() },
    { _tag: "EndOfInput" },
  ]
  return {
    algebra, source, lowered,
    nullable: [[id(), true]],
    first: [[id(), terminals]],
    items: [[id(), items]],
    epsilon: [[id(), Option.some(tree)], [id(), Option.none()]],
  }
}

const retained = [algebra, source, source.owner, terminals, empty, tree,
  Option.none()]

// Visit every owned container, including each array entry and node path.
// Retained values are checked for identity without traversing user data.
const checkCopy = (input: unknown, output: unknown, path: string): void => {
  if (typeof input !== "object" || input === null
      || retained.some(value => value === input)) {
    expect(output, path).toBe(input)
    return
  }
  assert(typeof output === "object" && output !== null, path)
  expect(output, path).not.toBe(input)
  expect(Object.isFrozen(output), path).toBe(true)
  expect(Reflect.set(input, "probe", 1), path).toBe(true)
  expect(Reflect.set(output, "probe", 1), path).toBe(false)
  for (const key of Object.keys(input).filter(key => key !== "probe")) {
    const before: unknown = Reflect.get(input, key)
    const copied: unknown = Reflect.get(output, key)
    checkCopy(before, copied, path + "." + key)
    expect(Reflect.set(input, key, null), path + "." + key).toBe(true)
    expect(Reflect.set(output, key, null), path + "." + key).toBe(false)
    expect(Reflect.get(output, key), path + "." + key).toBe(copied)
  }
}

it("copies and freezes every lowered container and every shape", () => {
  const input = fixture()
  const checked = makeChecked(input)
  checkCopy(input.lowered, checked.lowered, "lowered")
})

const tables: ReadonlyArray<"nullable" | "first" | "items" | "epsilon"> =
  ["nullable", "first", "items", "epsilon"]
it.each(tables)(
  "copies and freezes every %s table container", (name) => {
    const input = fixture()
    const checked = makeChecked(input)
    checkCopy(input[name], checked[name], name)
  },
)

it("retains user data, rule set and epsilon trees by identity", () => {
  const input = fixture()
  const checked = makeChecked(input)
  expect(checked.algebra).toBe(algebra)
  expect(checked.source).toBe(source)
  expect(Reflect.set(algebra, "empty", empty)).toBe(true)
  expect(Reflect.set(terminals, "members", terminals.members)).toBe(true)
  expect(Reflect.set(terminals.members, 0, "a")).toBe(true)
  expect(Reflect.set(empty, "members", empty.members)).toBe(true)
  expect(Reflect.set(empty.members, "length", 0)).toBe(true)
  expect(Reflect.set(input, "algebra", null)).toBe(true)
  expect(checked.algebra).toBe(algebra)
  expect(Object.isFrozen(Option.none())).toBe(false)
  expect(checked.epsilon[0]?.[1]).toEqual(Option.some(tree))
  const entry = checked.epsilon[0]?.[1]
  assert(entry !== undefined && Option.isSome(entry))
  expect(entry.value).toBe(tree)
  expect(checked.epsilon[1]?.[1]).toBe(Option.none())
})

it("freezes the Checked class and prototype", () => {
  for (const value of [Checked, Checked.prototype]) {
    const copy = Object.defineProperties(
      {}, Object.getOwnPropertyDescriptors(value),
    )
    expect(Reflect.set(copy, "probe", 1)).toBe(true)
    expect(Reflect.set(value, "probe", 1)).toBe(false)
    expect(Object.isFrozen(value)).toBe(true)
  }
})
