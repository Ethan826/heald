import { Option, Result } from "effect"
import { assert, expect, it } from "vitest"
import { makeChecked, type Table } from "../../src/domain/Checked.ts"
import { pure } from "../../src/domain/Grammar.ts"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import { fromList } from "../../src/domain/Rules.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { one, unit } from "../../src/domain/Tree.ts"
import { entry, id, natural, success } from "../catalog/expected.ts"
import { eAlgebra } from "./alphabet.ts"
import type { EKind, Token } from "./description.ts"
import { compareEmpty, compareOutcome, compareRows, compareWord } from "./k7-comparisons.ts"
import { kindSamples } from "./lookahead-batches.ts"
import type { TreeEnumeration } from "./source.ts"

type Class = KindClass<EKind>
type Conflict = Extract<Refusal<Token<EKind>, Class>, { _tag: "Conflict" }>
const alphabet = success(eAlgebra)
const [a] = kindSamples(["a"])
assert(a !== undefined)
const s = id("S")
const p = id("P")
const u = id("U")
const row = entry<Class>
const conflict = (node: NodeId): Conflict => ({
  _tag: "Conflict", node, left: zero, right: natural(1), kind: "firstFirst",
  shared: { terminalClass: alphabet.only(a), endOfInput: false },
  witness: { _tag: "Token", token: a }, hint: Option.none(),
})

const source = fromList<Token<EKind>, Class, number>(() => [["S", pure(0)]], "S")
const checked = makeChecked({
  algebra: alphabet, source, lowered: { start: s, nodes: [row(s, { _tag: "Pure" })] },
  nullable: [[s, true]], first: [[s, alphabet.empty]], epsilon: [[s, Option.some(unit())]],
  items: [[s, []]],
})

it("rejects a stage 3 list difference, unexpected success and unexpected refusal", () => {
  compareOutcome("case stage 3", [], Result.succeed(checked))
  for (const prefix of [[], [conflict(p)]]) {
    const expected = [...prefix, conflict(s)]
    compareOutcome("case stage 3", expected, Result.fail(expected))
    expect(() => compareOutcome("case stage 3", expected, Result.fail([...prefix, conflict(u)])))
      .toThrow(/case stage 3 refusal row .* expected .*Conflict/)
    expect(() => compareOutcome("case stage 3", expected, Result.succeed(checked)))
      .toThrow("case stage 3 expected a refusal")
    expect(() => compareOutcome("case stage 3", [], Result.fail(expected)))
      .toThrow("case stage 3 expected success")
  }
})

it("rejects a second derivation for any accepted word, including after a member", () => {
  const oneTree = { _tag: "Finite", trees: [unit()] } satisfies
    Parameters<typeof compareWord>[2]
  const twoTrees = { ...oneTree, trees: [unit(), one(unit())] }
  const wrong = () => compareWord("case word a", true, twoTrees)
  expect(wrong).toThrow("case word a expected at most one tree")
  expect(compareWord("case word empty", true, oneTree).member).toBe(true)
  expect(wrong).toThrow("case word a expected at most one tree")
  expect(compareWord("case word a", false, twoTrees).ambiguous).toBe(true)
})

const infinite = { _tag: "Infinite" } satisfies TreeEnumeration<never>
const tooMany = { _tag: "TooMany", count: 10_001n } satisfies TreeEnumeration<never>

it.each([infinite, tooMany])(
  "counts $_tag words as ambiguous and rejects them on accepted grammars", answer => {
    for (const prefix of [false, true]) {
      if (prefix) compareWord("case word empty", true, { _tag: "Finite", trees: [unit()] })
      expect(() => compareWord("case word a", true, answer))
        .toThrow("case word a expected at most one tree")
      expect(compareWord("case word a", false, answer)).toEqual({ member: true, ambiguous: true })
    }
  },
)

it("rejects missing, added or moved table rows and a missing start or RHS node", () => {
  for (const prefix of [[], [p]]) {
    const form: Lowered<Class> = { start: s,
      nodes: [...prefix, s, u].map(node => row(node, { _tag: "Pure" })) }
    const table = (...nodes: ReadonlyArray<NodeId>): Table<boolean> =>
      nodes.map(node => [node, true])
    const correct = table(...prefix, s, u)
    compareRows("case FIRST", form, correct)
    for (const wrong of [table(...prefix, s), table(...prefix, s, u, id("Extra")),
      table(...prefix, u, s)]) {
      expect(() => { compareRows("case FIRST", form, wrong) }).toThrow(/case FIRST row .* expected/)
    }
    expect(() => { compareRows("case FIRST", { ...form, start: id("Missing") }, correct) })
      .toThrow(/expected a row for .*Missing/)
    const open = { ...form, nodes: [...prefix.map(node => row(node, { _tag: "Pure" })),
      row(s, { _tag: "Map", child: id("Missing") }), row(u, { _tag: "Pure" })] }
    expect(() => { compareRows("case FIRST", open, correct) })
      .toThrow(/expected a row for .*Missing/)
  }
})

it("rejects a missing, extra or wrong empty tree, including after a right tree", () => {
  const empty = { _tag: "Finite", trees: [] } satisfies Parameters<typeof compareEmpty>[1]
  const wanted = { ...empty, trees: [unit()] }
  for (const prefix of [false, true]) {
    if (prefix) compareEmpty("case epsilon row P", wanted, Option.some(unit()))
    for (const inject of [
      () => compareEmpty("case epsilon row S", wanted, Option.none()),
      () => compareEmpty("case epsilon row S", empty, Option.some(unit())),
      () => compareEmpty("case epsilon row S", wanted, Option.some(one(unit()))),
    ]) expect(inject).toThrow("case epsilon row S expected the source empty trees")
  }
})

it("rejects an infinite empty-tree enumeration before or after a finite one", () => {
  for (const prefix of [false, true]) {
    if (prefix) compareEmpty("case epsilon row P", { _tag: "Finite", trees: [] }, Option.none())
    expect(() => compareEmpty("case epsilon row S", infinite, Option.none()))
      .toThrow("case epsilon row S expected a finite enumeration")
  }
})
