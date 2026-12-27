import { Option, Predicate } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import { zip } from "../../src/domain/Derived.ts"
import { label, oneOf, pure } from "../../src/domain/Grammar.ts"
import type {
  Lowered, NodeId, ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import { fromList } from "../../src/domain/Rules.ts"
import type { KindClass, TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { factorHint, leads } from "../../src/features/factorHint.ts"
import { lower } from "../../src/features/lower.ts"
import { nullable } from "../../src/features/nullable.ts"
import { char } from "../../src/format/chars.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { entry, id, natural, success, symbol, term as pointTerm, token }
  from "../catalog/expected.ts"
import { factoring } from "../catalog/factoring.ts"
import type { RKind } from "../oracle/description.ts"
import {
  algebra, alt, cls, grammar, labelShape, mapShape, pureShape, ref, row,
  seq, star, term,
} from "../oracle/span-support.ts"

const s = id("S")
const a = id("A")
const b = id("B")
const x = id("X")
const y = id("Y")
const k = id("K")
const reject = () => false
const accept = () => true
const pair = (left: number, right: number) =>
  ({ left: natural(left), right: natural(right) })
const terminal = (...kinds: ReadonlyArray<RKind>): ProductionSymbol<KindClass<RKind>> =>
  ({ _tag: "Class", terminalClass: cls(...kinds) })
const hint = (form: ReturnType<typeof grammar>, left = 0, right = 1) =>
  factorHint(algebra, form, node => nullable(form, node), s, pair(left, right))

it("spends one unit of fuel per shape, including the terminal", () => {
  const form = grammar(s, row(s, mapShape(x)), row(x, labelShape(y)),
    row(y, seq(a, b)), row(a, term("a")))
  const short = grammar(s, row(s, mapShape(a)), row(a, term("a")))
  for (const [source, node, fuel] of [
    [form, a, 1], [short, s, 2], [form, s, 4],
  ] as const) {
    expect(leads(source, natural(fuel), node)).toEqual(Option.some(terminal("a")))
    expect(leads(source, natural(fuel - 1), node)).toEqual(Option.none())
  }
})

it("keeps empty classes and references to defined and undefined targets", () => {
  const form = grammar(s, row(s, term()), row(a, ref(k)), row(b, ref(x)),
    row(k, term("a")))
  expect(leads(form, natural(1), s)).toEqual(Option.some(terminal()))
  expect(leads(form, natural(10), a)).toEqual(Option.some(symbol(k)))
  expect(leads(form, natural(10), b)).toEqual(Option.some(symbol(x)))
})

it("stops at non-leading shapes, missing ids, and a fuel-bounded cycle", () => {
  const form = grammar(s, row(s, pureShape), row(a, alt(b)), row(b, star(k)),
    row(k, seq(s, y)), row(y, term("a")), row(x, mapShape(x)))
  for (const node of [s, a, b, k, id("missing")]) {
    expect(leads(form, natural(10), node)).toEqual(Option.none())
  }
  const purePrefix = lower(fromList(() => [
    ["S", zip(pure(0), success(char("a")))],
  ], "S"))
  expect(leads(purePrefix, natural(10), s)).toEqual(Option.none())
  let reads = 0
  const cycle: Lowered<never> = { start: x, nodes: [{
    id: x,
    get shape() {
      reads += 1
      return { _tag: "Map", child: x } as const
    },
  }] }
  expect(leads(cycle, natural(100_000), x)).toEqual(Option.none())
  expect(reads).toBe(100_000)
})

it.each([alt(y), star(y)])("stops at $_tag even over a terminal", (shape) => {
  const form = grammar(s, row(s, shape), row(y, term("a")))
  expect(leads(form, natural(2), s)).toEqual(Option.none())
})

it("14.1 play hints only at alternatives 1 and 2", () => {
  const form = lower(success(factoring()).conflicting)
  const nodes = form.nodes.map(({ id: node, shape }) => {
    if (node.rule === "play" && node.path.length === 2 &&
      node.path[0] === 2 && node.path[1] === 0) {
      return entry(node, pointTerm("K"))
    }
    return { id: node, shape }
  })
  const separate = { ...form, nodes }
  const find = (left: number, right: number) => factorHint(codePoints, separate,
    node => nullable(separate, node), id("play"), pair(left, right))
  expect(find(1, 2)).toEqual(Option.some(token("K")))
  expect(find(0, 1)).toEqual(Option.none())
  expect(find(0, 2)).toEqual(Option.none())
})

it("K15 labelLead looks through a labeled sequence", () => {
  const letter = () => success(char("K"))
  const choice = oneOf(label(zip(letter(), success(char("x"))), "kx"),
    zip(letter(), success(char("y"))))
  const labeled = lower(fromList(() => [["play", choice]], "play"))
  expect(factorHint(codePoints, labeled, reject, id("play"), pair(0, 1)))
    .toEqual(Option.some(token("K")))
})

it("K15 differentRules compares the rule ids rather than their FIRST sets", () => {
  const form = (target: NodeId) => grammar(s, row(s, alt(x, y)),
    row(x, ref(a)), row(y, ref(target)), row(a, term("a")), row(b, term("a")))
  expect(hint(form(b))).toEqual(Option.none())
  const decorated = { ...id("A"), extra: true }
  expect(hint(form(decorated))).toEqual(Option.some(symbol(a)))
})

it("rejects overlapping classes and a class paired with a rule", () => {
  const form = (right: Parameters<typeof row>[1]) => grammar(s,
    row(s, alt(x, y)), row(x, term("a", "b")), row(y, right),
    row(a, term("a", "b")))
  expect(hint(form(term("b", "c")))).toEqual(Option.none())
  expect(hint(form(ref(a)))).toEqual(Option.none())
})

it("K15 nullableShared rejects a shared nullable rule with either suffix", () => {
  const form = (target: Parameters<typeof row>[1], longer: boolean) =>
    grammar(s, row(s, alt(x, y)), row(x, seq(id("left"), id("first"))),
      row(y, seq(id("right"), id("second"))), row(id("left"), ref(a)),
      row(id("right"), ref(id("A"))), row(a, target),
      row(id("first"), longer ? term("c") : pureShape),
      row(id("second"), longer ? seq(id("first"), k) : pureShape),
      row(k, term("d")))
  for (const longer of [false, true]) {
    expect(hint(form(pureShape, longer))).toEqual(Option.none())
    expect(hint(form(term("a"), longer))).toEqual(Option.some(symbol(a)))
  }
})

it("keeps the left operand's class and id objects in either order", () => {
  const first = { _tag: "Term", terminalClass: cls("a") } as const
  const second = { _tag: "Term", terminalClass: cls("a") } as const
  const otherA = id("A")
  const choice = row(s, alt(x, y))
  const classes = grammar(s, choice, row(x, first), row(y, second))
  const refs = grammar(s, choice, row(x, ref(a)), row(y, ref(otherA)))
  expect(first.terminalClass).not.toBe(second.terminalClass)
  expect(a).not.toBe(otherA)
  for (const [left, right, expectedClass, expectedId] of [
    [0, 1, first.terminalClass, a], [1, 0, second.terminalClass, otherA],
  ] as const) {
    const classHint = hint(classes, left, right)
    const nodeHint = hint(refs, left, right)
    assert(Option.isSome(classHint) && Predicate.isTagged(classHint.value, "Class"))
    assert(Option.isSome(nodeHint) && Predicate.isTagged(nodeHint.value, "Node"))
    expect(classHint.value.terminalClass).toBe(expectedClass)
    expect(nodeHint.value.node).toBe(expectedId)
  }
})

it("uses supplied nullability for a shared rule and never for a class", () => {
  const choice = row(s, alt(x, y))
  const refs = (target: Parameters<typeof row>[1]) =>
    grammar(s, choice, row(x, ref(a)), row(y, ref(a)), row(a, target))
  const classes = grammar(s, choice, row(x, term("a")), row(y, term("a")))
  expect(factorHint(algebra, refs(term("a")), accept, s, pair(0, 1)))
    .toEqual(Option.none())
  expect(factorHint(algebra, classes, accept, s, pair(0, 1)))
    .toEqual(Option.some(terminal("a")))
  expect(factorHint(algebra, refs(pureShape), reject, s, pair(0, 1)))
    .toEqual(Option.some(symbol(a)))
})

it("rejects missing leads, choices and positions, but allows equal positions", () => {
  const form = grammar(s, row(s, alt(x, y)), row(x, term("a")),
    row(y, term("a")), row(a, alt()), row(b, alt(k, id("P"))),
    row(k, pureShape), row(id("P"), pureShape))
  for (const [node, indices] of [[b, pair(0, 1)], [id("absent"), pair(0, 1)],
    [x, pair(0, 1)], [a, pair(0, 1)], [s, pair(2, 1)], [s, pair(0, 2)],
  ] as const) {
    expect(factorHint(algebra, form, reject, node, indices)).toBe(Option.none())
  }
  expect(hint(form, 0, 0)).toEqual(Option.some(terminal("a")))
})

it("freezes hint and lead wrappers while preserving caller class and id", () => {
  const terminalClass = { hasA: true }
  const wrapped: TerminalAlgebra<"a", typeof terminalClass> = {
    empty: { hasA: false }, only: () => ({ hasA: true }),
    member: value => value.hasA,
    union: (left, right) => ({ hasA: left.hasA || right.hasA }),
    intersection: (left, right) => ({ hasA: left.hasA && right.hasA }),
    witness: value => value.hasA ? Option.some("a") : Option.none(),
    equivalence: (left, right) => left.hasA === right.hasA,
  }
  const form: Lowered<typeof terminalClass> = { start: s, nodes: [
    entry(s, { _tag: "Alt", children: [x, y] }),
    entry(x, { _tag: "Term", terminalClass }),
    entry(y, { _tag: "Term", terminalClass }),
  ] }
  const open = grammar(s, row(s, ref(a)))
  const none = Option.none()
  const wasFrozen = Object.isFrozen(none)
  for (const result of [leads(form, natural(1), x),
    factorHint(wrapped, form, reject, s, pair(0, 1))]) {
    assert(Option.isSome(result) && Predicate.isTagged(result.value, "Class"))
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.value)).toBe(true)
    expect(result.value.terminalClass).toBe(terminalClass)
  }
  const node = leads(open, natural(1), s)
  assert(Option.isSome(node) && Predicate.isTagged(node.value, "Node"))
  expect(Object.isFrozen(node)).toBe(true)
  expect(Object.isFrozen(node.value)).toBe(true)
  expect(node.value.node).toBe(a)
  expect(Object.isFrozen(a)).toBe(false)
  expect(Object.isFrozen(terminalClass)).toBe(false)
  expect(leads(open, natural(0), s)).toBe(none)
  expect(Object.isFrozen(none)).toBe(wasFrozen)
})

it("hint signatures use Natural and readonly symbols", () => {
  expectTypeOf(leads).toEqualTypeOf<<C>(form: Lowered<C>, fuel: Natural,
    node: NodeId) => Option.Option<ProductionSymbol<C>>>()
  expectTypeOf(factorHint).toEqualTypeOf<<T, C>(alphabet: TerminalAlgebra<T, C>,
    form: Lowered<C>, nullable: (node: NodeId) => boolean, node: NodeId,
    alternatives: { readonly left: Natural; readonly right: Natural },
  ) => Option.Option<ProductionSymbol<C>>>()
})
