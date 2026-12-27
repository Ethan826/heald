import { Option, Predicate } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import { zip } from "../../src/domain/Derived.ts"
import { label, many, map, oneOf, pure } from "../../src/domain/Grammar.ts"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import { succ, zero, type Natural } from "../../src/domain/Natural.ts"
import { fromList } from "../../src/domain/Rules.ts"
import {
  many as trees, one, pick, tok, two, unit, type Tree,
} from "../../src/domain/Tree.ts"
import { epsilonStep, epsilonTable } from "../../src/features/epsilon.ts"
import { lower } from "../../src/features/lower.ts"
import { blank, repeatSteps, rounds } from "../../src/features/support.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"
import { id, natural, success } from "../catalog/expected.ts"
import { recursive } from "../catalog/recursive.ts"
import {
  alt, grammar, mapShape, pureShape, ref, row, seq, star, term,
} from "../oracle/span-support.ts"

type Entries<T> = Table<Option.Option<Tree<T>>>
const s = id("S")
const r = id("R")
const a = id("A")
const b = id("B")
const c = id("C")
const none = Option.none()
const some = Option.some
const accept = () => true
const reject = () => false

it("repeatSteps preserves the zero input, repeats identity, and is stack safe", () => {
  const initial = { value: 0 }
  let calls = 0
  const identity = (value: typeof initial) => {
    calls += 1
    return value
  }
  expect(repeatSteps(identity, zero, initial)).toBe(initial)
  expect(calls).toBe(0)
  expect(repeatSteps(identity, natural(3), initial)).toBe(initial)
  expect(calls).toBe(3)
  expect(repeatSteps(succ, natural(100_000), zero)).toBe(100_000)
  expect(Object.isFrozen(initial)).toBe(false)
})

it("repeatSteps takes 13 and 7 rounds on the correspondence examples", () => {
  const small = grammar(s, row(s, seq(a, b)), row(a, term("a")), row(b, ref(r)),
    row(r, alt(c, id("D"))), row(c, pureShape), row(id("D"), term("b")))
  expect(repeatSteps(succ, rounds(lower(success(recursive()))), zero)).toBe(13)
  expect(repeatSteps(succ, rounds(small), zero)).toBe(7)
})

it("K14 chain reads the previous round in both rule orders", () => {
  const form = grammar(s, row(s, ref(r)), row(r, pureShape))
  const first = epsilonStep(form, accept, blank(form, none))
  expect(first).toEqual([[s, none], [r, some(unit())]])
  const child = first[1]?.[1]
  assert(child !== undefined && Option.isSome(child))
  const second = epsilonStep(form, accept, first)
  const parent = second[0]?.[1]
  assert(parent !== undefined && Option.isSome(parent))
  assert(Predicate.isTagged(parent.value, "One"))
  expect(parent.value.child).toBe(child.value)
  expect(epsilonTable(form)).toEqual([[s, some(one(unit()))], [r, some(unit())]])
  expect(epsilonTable(grammar(s, row(r, pureShape), row(s, ref(r)))))
    .toEqual([[r, some(unit())], [s, some(one(unit()))]])
})

it("gives the empty trees of every row in a nested choice", () => {
  const form = lower(fromList<CodePoint, CodePointClass, unknown>(reference => {
    const pair = label(zip(reference("R"), many(success(char("b")))), "pair")
    return [
      ["S", oneOf<CodePoint, CodePointClass, unknown>(
        success(char("a")), map(pair, value => value),
      )],
      ["R", pure(0)],
    ]
  }, "S"))
  const refTree = one(unit())
  const starTree = trees([])
  const seqTree = two(refTree, starTree)
  expect(epsilonTable(form)).toEqual([
    [s, some(pick(natural(1), one(one(seqTree))))],
    [id("S", 0), none],
    [id("S", 1), some(one(one(seqTree)))],
    [id("S", 1, 0), some(one(seqTree))],
    [id("S", 1, 0, 0), some(seqTree)],
    [id("S", 1, 0, 0, 0), some(refTree)],
    [id("S", 1, 0, 0, 1), some(starTree)],
    [id("S", 1, 0, 0, 1, 0), none],
    [r, some(unit())],
  ])
})

it("a sequence uses both previous children by identity in order", () => {
  const form = grammar(s, row(s, seq(a, b)))
  const left = tok("left")
  const right = trees([tok("right")])
  const result = epsilonStep(form, accept, [[a, some(left)], [b, some(right)]])
  const parent = result[0]?.[1]
  assert(parent !== undefined && Option.isSome(parent))
  assert(Predicate.isTagged(parent.value, "Two"))
  expect(parent.value.left).toBe(left)
  expect(parent.value.right).toBe(right)
  expect(epsilonStep(form, accept, [[a, some(left)], [b, none]])).toEqual([[s, none]])
  expect(epsilonStep(form, accept, [[a, none], [b, some(right)]])).toEqual([[s, none]])
})

it("a choice commits to the first nullable position before reading its tree", () => {
  const form = grammar(s, row(s, alt(a, b, c)))
  const child = unit()
  const previous: Entries<never> = [[a, none], [b, some(child)], [c, some(child)]]
  expect(epsilonStep(form, accept, previous)).toEqual([[s, none]])
  expect(epsilonStep(form, node => node !== a && node !== b, previous))
    .toEqual([[s, some(pick(natural(2), child))]])
  expect(epsilonStep(form, node => node !== a, previous))
    .toEqual([[s, some(pick(natural(1), child))]])
})

it("a repeated id in the previous table uses the first row including none", () => {
  const form = grammar(s, row(s, ref(a)))
  const child = unit()
  const absent = epsilonStep(form, accept, [[a, none], [id("A"), some(child)]])
  expect(absent).toEqual([[s, none]])
  const found = epsilonStep(form, accept, [[a, some(child)], [id("A"), none]])
  const parent = found[0]?.[1]
  assert(parent !== undefined && Option.isSome(parent))
  assert(Predicate.isTagged(parent.value, "One"))
  expect(parent.value.child).toBe(child)
})

it("a nullable map reads its previous child even when the test refuses it", () => {
  const form = grammar(s, row(s, mapShape(a)), row(a, pureShape))
  const child = unit()
  const result = epsilonStep(form, node => node === s, [[a, some(child)]])
  expect(result).toEqual([[s, some(one(child))], [a, none]])
  const parent = result[0]?.[1]
  assert(parent !== undefined && Option.isSome(parent))
  assert(Predicate.isTagged(parent.value, "One"))
  expect(parent.value.child).toBe(child)
})

it("the nullable test gates Pure and Star, while Term and empty Alt stay empty",
  () => {
    const form = grammar(s, row(a, pureShape), row(b, star(a)),
      row(c, term("a")), row(s, alt()))
    expect(epsilonStep(form, reject, [])).toEqual([
      [a, none], [b, none], [c, none], [s, none],
    ])
    expect(epsilonStep(form, accept, [])).toEqual([
      [a, some(unit())], [b, some(trees([]))], [c, none], [s, none],
    ])
  })

it("a cyclic first nullable branch can stay empty; undefined targets do too",
  () => {
    const form = grammar(s, row(s, alt(a, b)), row(a, ref(s)), row(b, pureShape))
    expect(epsilonTable(form)).toEqual([[s, none], [a, none], [b, some(unit())]])
    expect(epsilonTable(grammar(s, row(s, ref(r))))).toEqual([[s, none]])
  })

it("14.2 has empty trees at exactly four of its twelve rows", () => {
  const selected = pick(natural(1), unit())
  expect(epsilonTable(lower(success(recursive())))).toEqual([
    [s, none], [id("S", 0), none], [id("S", 0, 0), none], [id("S", 0, 1), none],
    [id("S", 0, 1, 0), some(one(selected))], [id("S", 0, 1, 1), none],
    [id("S", 1), none], [id("L"), some(selected)], [id("L", 0), none],
    [id("L", 0, 0), none], [id("L", 0, 1), some(one(selected))],
    [id("L", 1), some(unit())],
  ])
})

it("freezes new tables, pairs and Options and leaves inputs untouched", () => {
  const form = grammar(s, row(s, ref(a)), row(a, pureShape))
  const token = { label: "caller token" }
  const tree = tok(token)
  const entry = some(tree)
  const pair: Entries<typeof token>[number] = [a, entry]
  const previous = [pair]
  const noneWasFrozen = Object.isFrozen(none)
  for (const table of [epsilonStep(form, accept, previous), epsilonTable(form)]) {
    expect(Object.isFrozen(table)).toBe(true)
    const [parent, child] = table
    assert(parent !== undefined && child !== undefined)
    for (const value of [parent, child, parent[1], child[1]]) {
      expect(Object.isFrozen(value)).toBe(true)
    }
    expect(parent[0]).toBe(s)
  }
  expect(previous).toEqual([[a, some(tree)]])
  expect(pair[1]).toBe(entry)
  assert(Option.isSome(entry))
  expect(entry.value).toBe(tree)
  for (const value of [previous, pair, entry, s, s.path, token, form.nodes]) {
    expect(Object.isFrozen(value)).toBe(false)
  }
  expect(Object.isFrozen(none)).toBe(noneWasFrozen)
})

const formWithTerminal = grammar(s, row(s, term("a")), row(a, pureShape))

it.each([
  {
    name: "a step that rejects the row",
    run: () => epsilonStep(formWithTerminal, reject, []),
  },
  {
    name: "a step that accepts the terminal",
    run: () => epsilonStep(formWithTerminal, accept, []),
  },
  { name: "the final table", run: () => epsilonTable(formWithTerminal) },
])("freezes a pair without a tree in $name", ({ run }) => {
  const pair = run()[0]
  expect(pair).toEqual([s, none])
  expect(Object.isFrozen(pair)).toBe(true)
})

it("empty-tree signatures preserve Natural and readonly table types", () => {
  expectTypeOf(repeatSteps).toEqualTypeOf<<V>(step: (value: V) => V,
    count: Natural, initial: V) => V>()
  expectTypeOf(epsilonStep).toEqualTypeOf<<T, C>(form: Lowered<C>,
    nullable: (node: NodeId) => boolean, previous: Entries<T>) => Entries<T>>()
  expectTypeOf(epsilonTable).toEqualTypeOf<<C>(form: Lowered<C>) => Entries<never>>()
})
