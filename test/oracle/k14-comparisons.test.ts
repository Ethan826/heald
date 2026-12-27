import { Option } from "effect"
import { expect, it } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import type { ProductionSymbol } from "../../src/domain/Lowered.ts"
import { one, pick, two, unit, type Tree } from "../../src/domain/Tree.ts"
import { natural, symbol } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import type { RKind } from "./description.ts"
import { compareHints } from "./k14-comparisons.ts"
import { compareTrees, compareTreeTables } from "./k14-tree-comparisons.ts"
import {
  algebra, alt, cls, grammar, id, mapShape, pureShape, q, ref, row, seq, term,
} from "./span-support.ts"

type Form = ReturnType<typeof grammar>
type Trees = Table<Option.Option<Tree<never>>>
type Hint = Option.Option<ProductionSymbol<ReturnType<typeof cls>>>
const root = id("S")
const a = id("A")
const b = id("B")
const c = id("C")
const prefix = id("Prefix")
const none = Option.none()
const some = Option.some
const empty = unit()
const wrapped = one(empty)
const nullableOf = (form: Form) => {
  const oracle = derive(algebra, form, [])
  return (node: Parameters<typeof q>[0]) => oracle.has(q(node, 0, 0))
}

interface TreeFault {
  readonly name: string
  readonly form: Form
  readonly good: Trees
  readonly bad: Trees
  readonly row: number
}

const faults: ReadonlyArray<TreeFault> = [
  {
    name: "tree at a nonnullable node", form: grammar(root, row(root, term("a"))),
    good: [[root, none]], bad: [[root, some(empty)]], row: 0,
  },
  {
    name: "missing nullable tree", form: grammar(root, row(root, pureShape)),
    good: [[root, some(empty)]], bad: [[root, none]], row: 0,
  },
  {
    name: "wrong top case", form: grammar(root, row(root, pureShape)),
    good: [[root, some(empty)]], bad: [[root, some(wrapped)]], row: 0,
  },
  {
    name: "reversed parts", form: grammar(root, row(root, seq(a, b)),
      row(a, pureShape), row(b, mapShape(a))),
    good: [[root, some(two(empty, wrapped))], [a, some(empty)], [b, some(wrapped)]],
    bad: [[root, some(two(wrapped, empty))], [a, some(empty)], [b, some(wrapped)]],
    row: 0,
  },
  {
    name: "later nullable alternative", form: grammar(root, row(root, alt(a, b)),
      row(a, pureShape), row(b, pureShape)),
    good: [[root, some(pick(natural(0), empty))], [a, some(empty)], [b, some(empty)]],
    bad: [[root, some(pick(natural(1), empty))], [a, some(empty)], [b, some(empty)]],
    row: 0,
  },
  {
    name: "empty row omitted", form: grammar(root, row(root, term("a"))),
    good: [[root, none]], bad: [], row: 0,
  },
  {
    name: "row past the last node", form: grammar(root, row(root, pureShape)),
    good: [[root, some(empty)]], bad: [[root, some(empty)], [a, none]], row: 1,
  },
  {
    name: "equal trees at swapped ids", form: grammar(root, row(a, pureShape),
      row(b, pureShape)),
    good: [[a, some(empty)], [b, some(empty)]],
    bad: [[b, some(empty)], [a, some(empty)]], row: 0,
  },
  {
    name: "one object correct at only one node", form: grammar(root,
      row(root, seq(a, b)), row(a, pureShape), row(b, mapShape(a))),
    good: [[root, some(two(empty, wrapped))], [a, some(empty)], [b, some(wrapped)]],
    bad: [[root, some(two(empty, empty))], [a, some(empty)], [b, some(wrapped)]],
    row: 0,
  },
]

for (const fault of faults) {
  it(`detects ${fault.name} alone and after correct rows`, () => {
    for (const padding of [[], [row(prefix, pureShape)]]) {
      const form = grammar(root, ...padding, ...fault.form.nodes)
      const entries = padding.map(({ id }): Trees[number] => [id, some(empty)])
      const nullable = nullableOf(form)
      expect(() => compareTrees(fault.name, form, [...entries, ...fault.good],
        nullable, true)).not.toThrow()
      expect(() => compareTrees(fault.name, form, [...entries, ...fault.bad],
        nullable, true)).toThrow(
        `${fault.name} row ${String(padding.length + fault.row)}`)
    }
  })
}

const fullRoundTrees = (): Trees => [
  [id("S"), some(unit())], [id("A"), some(one(unit()))], [id("B"), none],
]

const tableFaults: ReadonlyArray<{
  readonly name: string
  readonly bad: Trees
  readonly message: string
}> = [
  {
    name: "different child below the same top case",
    bad: [[root, some(unit())], [a, some(one(wrapped))], [b, none]],
    message: "row 1 full rounds expected Unit",
  },
  {
    name: "missing tree",
    bad: [[root, some(unit())], [a, none], [b, none]],
    message: "row 1 full rounds expected a tree",
  },
  {
    name: "extra tree",
    bad: [[root, some(unit())], [a, some(one(unit()))], [b, some(unit())]],
    message: "row 2 full rounds expected no tree",
  },
  {
    name: "different id",
    bad: [[root, some(unit())], [c, some(one(unit()))], [b, none]],
    message: "row 1 full rounds ids differ",
  },
  {
    name: "extra row",
    bad: [...fullRoundTrees(), [c, none]],
    message: "row 3 full rounds ids differ",
  },
  {
    name: "omitted row",
    bad: [[root, some(unit())], [a, some(one(unit()))]],
    message: "row 2 full rounds ids differ",
  },
]

for (const { name, bad, message } of tableFaults) {
  it(`detects ${name} in full-round table comparison`, () => {
    const expected = fullRoundTrees()
    expect(() => {
      compareTreeTables(name, expected, fullRoundTrees())
    }).not.toThrow()
    expect(() => {
      compareTreeTables(name, expected, bad)
    }).toThrow(`${name} ${message}`)
  })
}

const hint = (...kinds: ReadonlyArray<RKind>): Hint =>
  some({ _tag: "Class", terminalClass: cls(...kinds) })

const choice = row(root, alt(a, b))
const shared = grammar(root, choice, row(a, term("a")), row(b, term("a")))

const hintFaults: ReadonlyArray<{
  readonly name: string
  readonly form: Form
  readonly good: Hint
  readonly bad: Hint
  readonly message: string
}> = [
  {
    name: "nullable symbol hinted", form: grammar(root, choice,
      row(a, ref(c)), row(b, ref(c)), row(c, pureShape)),
    good: none, bad: some(symbol(c)), message: "expected none, actual Node C",
  },
  {
    name: "hint omitted", form: shared, good: hint("a"), bad: none,
    message: "expected Class a, actual none",
  },
  {
    name: "second lead given for unequal leads",
    form: grammar(root, choice, row(a, term("a")), row(b, term("b"))),
    good: none, bad: hint("b"), message: "expected none, actual Class b",
  },
  {
    name: "wrong symbol in place of a hint", form: shared,
    good: hint("a"), bad: hint("b"), message: "expected Class a, actual Class b",
  },
]

for (const { name, form, good, bad, message } of hintFaults) {
  it(`detects ${name} and names the pair and both results`, () => {
    const nullable = nullableOf(form)
    expect(() => compareHints(name, algebra, form, nullable, () => good))
      .not.toThrow()
    expect(() => compareHints(name, algebra, form, nullable, () => bad))
      .toThrow(`${name} S pair (0, 1) ${message}`)
  })
}

it("detects when the first alternative's FIRST exceeds the hinted rule's", () => {
  const sharedRef = id("SharedRef")
  const suffixC = id("SuffixC")
  const suffixD = id("SuffixD")
  const form = grammar(root, row(root, alt(b, c)),
    row(b, seq(sharedRef, suffixC)), row(c, seq(sharedRef, suffixD)),
    row(sharedRef, ref(a)), row(a, pureShape),
    row(suffixC, term("c")), row(suffixD, term("d")))
  const name = "nullable lead with a terminal suffix"
  expect(() => compareHints(name, algebra, form, nullableOf(form), () => none))
    .not.toThrow()
  expect(() => compareHints(name, algebra, form, () => false, () => some(symbol(a))))
    .toThrow(`${name} S pair (0, 1) FIRST of B exceeds the hint's FIRST`)
})
