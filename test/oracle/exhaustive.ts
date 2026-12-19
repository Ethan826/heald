import { Array as Arr, Iterable } from "effect"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { EKind, Expr, GrammarDescription } from "./description.ts"

/** The original and reduced family E bounds (design 11.5). */
export type EBound = 3 | 4

/** Enumerate source trees up to the inclusive bound (design 11.5). */
export const expressionsE = (maximum: EBound): ReadonlyArray<Expr<EKind>> => {
  const levels = [leaves]
  let previous = leaves
  for (let size = 2; size <= maximum; size += 1) {
    const expressions = previous.flatMap(unaries)
    const smaller = levels.slice(0, -1)
    for (const [lefts, rights] of Arr.zip(smaller, [...smaller].reverse())) {
      for (const left of lefts) {
        for (const right of rights) {
          expressions.push(...binaries(left, right))
        }
      }
    }
    levels.push(expressions)
    previous = expressions
  }
  return Object.freeze(levels.flat())
}

/** Enumerate ordered one- and two-rule products (design 11.5). */
export const descriptionsE = (
  maximum: EBound,
): Iterable<GrammarDescription<EKind>> => {
  const expressions = expressionsE(maximum)
  const singles = Iterable.map(expressions, (body) =>
    grammar([Object.freeze(["0", body])]))
  const doubles = Iterable.flatMap(expressions, (left) =>
    Iterable.map(expressions, (right) => grammar([
      Object.freeze(["0", left]), Object.freeze(["1", right]),
    ])))
  return Iterable.appendAll(singles, doubles)
}

const grammar = (
  rules: GrammarDescription<EKind>["rules"],
): GrammarDescription<EKind> =>
  Object.freeze({ owner: 0, rules: Object.freeze(rules), start: "0" })

// Within size one, use the leaves below. At each greater size, visit
// preceding children in order, emitting Map, Alt, Star, Label for each.
// Then visit ascending left sizes and ordered child pairs, emitting Seq
// followed by Alt for each pair.
const leaves: ReadonlyArray<Expr<EKind>> = Object.freeze([
  Object.freeze({ _tag: "Term", kinds: Object.freeze<Array<EKind>>(["a"]) }),
  Object.freeze({ _tag: "Term", kinds: Object.freeze<Array<EKind>>(["b"]) }),
  Object.freeze({
    _tag: "Term", kinds: Object.freeze<Array<EKind>>(["a", "b"]),
  }),
  Object.freeze({ _tag: "Pure", value: Object.freeze({
    _tag: "Nat", value: zero,
  }) }),
  Object.freeze({ _tag: "Pure", value: Object.freeze({
    _tag: "Nat", value: succ(zero),
  }) }),
  Object.freeze({ _tag: "Ref", owner: 0, name: "0" }),
  Object.freeze({ _tag: "Ref", owner: 0, name: "1" }),
  Object.freeze({ _tag: "Ref", owner: 1, name: "0" }),
  Object.freeze({ _tag: "Ref", owner: 1, name: "1" }),
  Object.freeze({ _tag: "Alt", alternatives: Object.freeze([]) }),
])

const unaries = (source: Expr<EKind>): Array<Expr<EKind>> => [
  Object.freeze({ _tag: "Map", action: Object.freeze({
    _tag: "Tag", name: "m",
  }), source }),
  Object.freeze({ _tag: "Alt", alternatives: Object.freeze([source]) }),
  Object.freeze({ _tag: "Star", action: "list", source }),
  Object.freeze({ _tag: "Label", name: "L", source }),
]

const binaries = (
  left: Expr<EKind>, right: Expr<EKind>,
): Array<Expr<EKind>> => [
  Object.freeze({ _tag: "Seq", action: "pair", left, right }),
  Object.freeze({ _tag: "Alt", alternatives: Object.freeze([left, right]) }),
]
