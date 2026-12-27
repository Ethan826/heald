import { expect, it } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import type { Item } from "../../src/domain/Diagnostic.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { id } from "../catalog/expected.ts"
import type { RKind } from "./description.ts"
import { compareCycles, compareItems } from "./cycle-items-comparisons.ts"
import {
  algebra, alt, cls, grammar, labelShape, pureShape, ref, row, term,
} from "./span-support.ts"

const a = id("A")
const b = id("B")
const c = id("C")
const d = id("D")
const s = id("S")
const z = id("Z")
const u = id("U")
const v = id("V")

const group = [
  row(z, alt(a, d)), row(a, ref(b)), row(b, ref(c)), row(c, ref(z)),
  row(d, ref(z)),
]
const earlier = [row(s, ref(s))]
const cycleCases = [
  { name: "invented first edge", cycle: [z, c],
    message: /invented first edge leader Z has no edge Z to C/ },
  { name: "false closing edge", cycle: [z, a],
    message: /false closing edge leader Z has no edge A to Z/ },
  { name: "reversed cycle", cycle: [z, c, b, a] },
  { name: "missing group", cycle: [] },
  { name: "longer true cycle", cycle: [z, a, b, c] },
  { name: "true cycle from nonleader", cycle: [d, z] },
]

for (const { name, cycle, message } of cycleCases) {
  it(`K8 rejects ${name} alone and after a correct cycle`, () => {
    const reported = cycle.length === 0 ? [] : [cycle]
    for (const [form, actual, correct] of [
      [grammar(z, ...group), reported, [[z, d]]],
      [grammar(s, ...earlier, ...group), [[s], ...reported], [[s], [z, d]]],
    ] as const) {
      expect(() => compareCycles(name, algebra, form, correct)).not.toThrow()
      expect(() => compareCycles(name, algebra, form, actual))
        .toThrow(message ?? new RegExp(`${name}.*(?:node|leader) Z`))
    }
  })
}

it("K8 refuses duplicate graph rows", () => {
  expect(() => compareCycles("duplicate rows", algebra,
    grammar(s, row(s, pureShape), row(id("S"), pureShape)), []))
    .toThrow(/duplicate rows.*node S/)
})

type Class = KindClass<RKind>
type Rows = Table<ReadonlyArray<Item<Class>>>
const classA: Item<Class> = { _tag: "Class", terminalClass: cls("a") }
const classB: Item<Class> = { _tag: "Class", terminalClass: cls("b") }
const labelA: Item<Class> = { _tag: "Label", node: b, label: "L" }
const end: Item<Class> = { _tag: "EndOfInput" }
const form = grammar(s, row(s, pureShape), row(a, term("a")),
  row(b, labelShape(a)), row(u, pureShape), row(v, pureShape))
const first: Table<Class> = [
  [s, cls()], [a, cls("a")], [b, cls("a")], [u, cls()], [v, cls()],
]
const correct: Rows = [
  [s, []], [a, [classA]], [b, [labelA]], [u, []], [v, []],
]
const after = (list: ReadonlyArray<Item<Class>>): Rows => [
  [s, []], [a, list], [b, [labelA]], [u, []], [v, []],
]
const itemCases: ReadonlyArray<{
  readonly name: string
  readonly row: number
  readonly actual: Rows
}> = [
  { name: "missing item", row: 1, actual: after([]) },
  { name: "extra item", row: 1, actual: after([classA, classB]) },
  { name: "repeated item", row: 1, actual: after([classA, classA]) },
  { name: "opened label", row: 2, actual: [
    [s, []], [a, [classA]], [b, [classA]], [u, []], [v, []],
  ] },
  { name: "end of input", row: 1, actual: after([classA, end]) },
  { name: "omitted empty row", row: 4, actual: correct.slice(0, -1) },
  { name: "extra row", row: 5, actual: [...correct, [z, []]] },
  { name: "swapped equal rows", row: 3, actual: [
    [s, []], [a, [classA]], [b, [labelA]], [v, []], [u, []],
  ] },
]
for (const { name, row, actual } of itemCases) {
  it(`A7 rejects ${name} after correct rows`, () => {
    expect(() => compareItems(name, algebra, form, correct, first, true))
      .not.toThrow()
    expect(() => compareItems(name, algebra, form, actual, first, true))
      .toThrow(new RegExp(`${name}.*row ${String(row)}\\b`))
  })
}

it("A7 checks row structure even when the oracle finds a cycle", () => {
  expect(() => compareItems("cyclic structure", algebra,
    grammar(s, row(s, ref(s)), row(a, pureShape)), [[s, []]], [], false))
    .toThrow(/cyclic structure.*row 1.*A/)
})
