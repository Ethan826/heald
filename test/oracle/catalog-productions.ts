import type { NodeId, Production } from "../../src/domain/Lowered.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { classOf, id } from "../catalog/expected.ts"
import { sharingDepth, sharingRule } from "../catalog/sharing.ts"
import { classSymbol, expected, nodeSymbol } from "./evidence-support.ts"

// The productions of each catalog grammar, written by hand from its
// source and the lowering rules of design 10.3 (a choice gives one
// production per alternative, a repetition its stop then its repeat).
// They are never read from `productions` or from either oracle.

type P = Production<CodePointClass>

/** The class of exactly the listed characters, built one by one. */
const chars = (text: string): CodePointClass =>
  Array.from(text, (point) => classOf(point)).reduce(
    (all, next) => codePoints.union(all, next), codePoints.empty)

const at = (rule: string) => (...path: Array<number>) => id(rule, ...path)
const node = (target: NodeId) => nodeSymbol(target)
const cls = (text: string) => classSymbol(chars(text))
const one = (from: NodeId, ...to: Array<NodeId>): P =>
  expected(from, 0, ...to.map(node))
const leaf = (from: NodeId, text: string): P => expected(from, 0, cls(text))
const choice = (from: NodeId, ...to: Array<NodeId>): Array<P> =>
  to.map((child, index) => expected(from, index, node(child)))
const many = (from: NodeId, child: NodeId): Array<P> =>
  [expected(from, 0), expected(from, 1, node(child), node(from))]

/** Design 14.2's grammar (catalog `recursive`). */
export const recursiveProductions = (): ReadonlyArray<P> => {
  const s = at("S")
  const l = at("L")
  return [
    ...choice(s(), s(0), s(1)), one(s(0), s(0, 0), s(0, 1)),
    leaf(s(0, 0), "("), one(s(0, 1), s(0, 1, 0), s(0, 1, 1)),
    one(s(0, 1, 0), l()), leaf(s(0, 1, 1), ")"), leaf(s(1), "x"),
    ...choice(l(), l(0), l(1)), one(l(0), l(0, 0), l(0, 1)),
    one(l(0, 0), s()), one(l(0, 1), l()), expected(l(1), 0),
  ]
}

/** Examples.lean's gAR (catalog `optionalTail`). */
export const tailProductions = (): ReadonlyArray<P> => {
  const s = at("S")
  const r = at("R")
  return [
    one(s(), s(0), s(1)), leaf(s(0), "a"), one(s(1), r()),
    ...choice(r(), r(0), r(1)), expected(r(0), 0), leaf(r(1), "b"),
  ]
}

/** Design 5.2's numbers grammar (catalog `numbers`). */
export const numbersProductions = (): ReadonlyArray<P> => {
  const num = at("num")
  const list = at("list")
  const items = (...path: Array<number>) => list(1, 0, 0, 0, 0, ...path)
  const digits = "0123456789"
  return [
    one(num(), num(0)), one(num(0), num(0, 0), num(0, 1)),
    leaf(num(0, 0), digits), ...many(num(0, 1), num(0, 1, 0)),
    leaf(num(0, 1, 0), digits),
    one(list(), list(0), list(1)), leaf(list(0), "["),
    one(list(1), list(1, 0), list(1, 1)), one(list(1, 0), list(1, 0, 0)),
    ...choice(list(1, 0, 0), list(1, 0, 0, 0), list(1, 0, 0, 1)),
    one(list(1, 0, 0, 0), items()), one(items(), items(0), items(1)),
    one(items(0), num()), ...many(items(1), items(1, 0)),
    one(items(1, 0), items(1, 0, 0), items(1, 0, 1)),
    leaf(items(1, 0, 0), ","), one(items(1, 0, 1), num()),
    expected(list(1, 0, 0, 1), 0), leaf(list(1, 1), "]"),
  ]
}

/** `string(text)` at `from`: pure, then each character, left nested. */
const literal = (from: NodeId, first: string, second: string): Array<P> => {
  const inner = id(from.rule, ...from.path, 0)
  const pure = id(from.rule, ...from.path, 0, 0)
  const head = id(from.rule, ...from.path, 0, 1)
  const tail = id(from.rule, ...from.path, 1)
  return [one(from, inner, tail), one(inner, pure, head),
    expected(pure, 0), leaf(head, first), leaf(tail, second)]
}

const kEvent = (): Array<P> => {
  const k = at("kEvent")
  return [
    ...choice(k(), k(0), k(1)), one(k(0), k(0, 0)),
    ...literal(k(0, 0), "W", "P"), one(k(1), k(1, 0), k(1, 1)),
    ...literal(k(1, 0), "S", "B"), leaf(k(1, 1), "123H"),
  ]
}

const singles = (from: NodeId): Array<P> => {
  const star = id(from.rule, ...from.path, 1)
  const fielder = id(from.rule, ...from.path, 1, 0)
  return [one(from, id(from.rule, ...from.path, 0), star),
    leaf(id(from.rule, ...from.path, 0), "S"), ...many(star, fielder),
    leaf(fielder, "123456789")]
}

/** Design 14.1's first draft, with kEvent from 14.3. */
export const conflictingProductions = (): ReadonlyArray<P> => {
  const p = at("play")
  return [
    ...choice(p(), p(0), p(1), p(2)), ...singles(p(0)),
    one(p(1), p(1, 0)), leaf(p(1, 0), "K"),
    one(p(2), p(2, 0), p(2, 1)), leaf(p(2, 0), "K"),
    one(p(2, 1), p(2, 1, 0), p(2, 1, 1)), leaf(p(2, 1, 0), "+"),
    one(p(2, 1, 1), id("kEvent")), ...kEvent(),
  ]
}

/** Design 14.1's factored draft, with kEvent from 14.3. */
export const factoredProductions = (): ReadonlyArray<P> => {
  const p = at("play")
  const tail = (...path: Array<number>) => p(1, 1, ...path)
  return [
    ...choice(p(), p(0), p(1)), ...singles(p(0)),
    one(p(1), p(1, 0), tail()), leaf(p(1, 0), "K"),
    ...choice(tail(), tail(0), tail(1)), one(tail(0), tail(0, 0)),
    one(tail(0, 0), tail(0, 0, 0), tail(0, 0, 1)), leaf(tail(0, 0, 0), "+"),
    one(tail(0, 0, 1), id("kEvent")), expected(tail(1), 0), ...kEvent(),
  ]
}

/** K14b: `A0 = pure(0)` and `Ai = zip(ref(Ai-1), ref(Ai-1))`. */
export const sharingProductions = (): ReadonlyArray<P> => {
  const rules: Array<P> = [expected(id(sharingRule(0)), 0)]
  for (let level = 1; level <= sharingDepth; level += 1) {
    const a = at(sharingRule(level))
    const below = id(sharingRule(level - 1))
    rules.push(one(a(), a(0), a(1)), one(a(0), below), one(a(1), below))
  }
  return rules
}
