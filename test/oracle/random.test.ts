import { Effect, Match } from "effect"
import { expect, it } from "@effect/vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import { controlled, ticket } from "./controlled.ts"
import type { Expr, RKind, Unary, Value } from "./description.ts"
import {
  descriptionR, expressionR, randomInput, referenceOwner,
} from "./random.ts"

const size = (expression: Expr<RKind>): number =>
  Match.valueTags(expression, {
    Term: () => 1, Pure: () => 1, Ref: () => 1,
    Map: ({ source }) => 1 + size(source),
    Label: ({ source }) => 1 + size(source),
    Star: ({ source }) => 1 + size(source),
    Seq: ({ left, right }) => 1 + size(left) + size(right),
    Alt: ({ alternatives }) => 1 + alternatives.reduce(
      (total, child) => total + size(child), 0),
  })

it.effect("selects precisely one foreign ticket", () => Effect.gen(function*() {
  const owners = []
  for (let index = 0; index < 20; index += 1) {
    owners.push(yield* controlled(referenceOwner(), [ticket(index, 20)]))
  }
  expect(owners).toEqual([1, ...Array.from({ length: 19 }, () => 0)])
}))

it.effect("forces all class subsets and all pure palette entries",
  () => Effect.gen(function*() {
    const classes = new Set<string>()
    for (let mask = 0; mask < 16; mask += 1) {
      const draws = [0, ...Array.from({ length: 4 }, (_, bit) =>
        (mask & (1 << bit)) === 0 ? 0 : 0.9)]
      const node = yield* controlled(expressionR(1), draws)
      const expected = ["a", "b", "c", "d"].filter((_, bit) =>
        (mask & (1 << bit)) !== 0)
      expect(node).toEqual({ _tag: "Term", kinds: expected })
      classes.add(JSON.stringify(node))
    }
    expect(classes.size).toBe(16)
    const first: Value<RKind> = { _tag: "Nat", value: zero }
    const second: Value<RKind> = { _tag: "Nat", value: succ(zero) }
    const values: ReadonlyArray<Value<RKind>> = [
      { _tag: "Null" }, first, second,
      { _tag: "Token", token: { kind: "a", payload: succ(zero) } },
      { _tag: "Pair", left: first, right: second },
      { _tag: "Tag", name: "m", value: first },
      { _tag: "List", values: [] },
      { _tag: "List", values: [second, first] },
    ]
    for (const [index, value] of values.entries()) {
      const expression = yield* controlled(expressionR(1), [
        ticket(1, 4), ticket(index, 8),
      ])
      expect(expression).toEqual({ _tag: "Pure", value })
      expect(yield* controlled(expressionR(2), [
        0, ticket(4, 5), ticket(index, 8), ...pureDraws,
      ])).toEqual({
        _tag: "Map", action: { _tag: "Const", value }, source: pure,
      })
    }
    expect(yield* controlled(expressionR(1), [0.9]))
      .toEqual({ _tag: "Alt", alternatives: [] })
    expect(yield* controlled(expressionR(1), [ticket(2, 4), 0.9, 0]))
      .toEqual({ _tag: "Ref", name: "2", owner: 1 })
    expect(yield* controlled(descriptionR(), [
      0, 0, ticket(2, 4), 0.9, 0, 0,
    ])).toEqual({
      owner: 0, start: "0", rules: [["0", {
        _tag: "Ref", name: "2", owner: 1,
      }]],
    })
  }))

it.effect("draws the full input length before independent kinds and payloads",
  () => Effect.gen(function*() {
    expect(yield* controlled(randomInput(), [0])).toEqual([])
    for (let length = 0; length <= 12; length += 1) {
      const input = yield* controlled(randomInput(), [
        ticket(length, 13), ...Array.from({ length: length * 2 }, () => 0),
      ])
      expect(input).toHaveLength(length)
    }
    const draws = [0.99, ...Array.from({ length: 12 }, (_, index) =>
      [ticket(index % 4, 4), ticket(index % 2, 2)]).flat()]
    expect(yield* controlled(randomInput(), draws)).toEqual(
      Array.from({ length: 12 }, (_, index) => ({
        kind: ["a", "b", "c", "d"][index % 4],
        payload: index % 2 === 0 ? zero : succ(zero),
      })))
  }))

const pure: Expr<RKind> = { _tag: "Pure", value: { _tag: "Null" } }
const pureDraws = [ticket(1, 4), 0]
const labelDraws = (budget: number): ReadonlyArray<number> =>
  budget === 1 ? pureDraws :
    [ticket(2, budget === 2 ? 4 : 5), ...labelDraws(budget - 1)]

const partitions = (total: number, arity: number):
  ReadonlyArray<ReadonlyArray<number>> => {
  if (arity === 1) return [[total]]
  return Array.from({ length: total - arity + 1 }, (_, index) =>
    partitions(total - index - 1, arity - 1).map((rest) =>
      [index + 1, ...rest])).flat()
}

const choiceDraws = (budget: number, parts: ReadonlyArray<number>) => {
  const remaining = budget - 1
  const draws = [ticket(3, budget === 2 ? 4 : 5),
    ticket(parts.length - 1, remaining)]
  let left = remaining
  for (const [index, part] of parts.entries()) {
    const children = parts.length - index
    if (children > 1) draws.push(ticket(part - 1, left - children + 1))
    draws.push(...labelDraws(part))
    left -= part
  }
  return draws
}

it.effect("gives every feasible constructor and exact positive split",
  () => Effect.gen(function*() {
    for (const budget of [2, 3, 4, 5, 6, 7, 8, 9, 10] as const) {
      const choices = budget === 2 ? 4 : 5
      const actions: ReadonlyArray<Unary<RKind>> = [
        { _tag: "Id" }, { _tag: "Tag", name: "m" },
        { _tag: "Fst" }, { _tag: "Snd" },
      ]
      for (const [index, action] of actions.entries()) {
        const mapped = yield* controlled(expressionR(budget), [
          0, ticket(index, 5), ...labelDraws(budget - 1),
        ])
        expect(size(mapped)).toBe(budget)
        expect(mapped).toMatchObject({ _tag: "Map", action })
      }
      for (const [index, action] of ["list", "count"].entries()) {
        const star = yield* controlled(expressionR(budget), [
          ticket(1, choices), ticket(index, 2), ...labelDraws(budget - 1),
        ])
        expect(size(star)).toBe(budget)
        expect(star).toMatchObject({ _tag: "Star", action })
      }
      const label = yield* controlled(expressionR(budget), labelDraws(budget))
      expect(label).toMatchObject({ _tag: "Label", name: "L" })
      expect(size(label)).toBe(budget)
      for (let arity = 1; arity < budget; arity += 1) {
        for (const parts of partitions(budget - 1, arity)) {
          const alt = yield* controlled(expressionR(budget),
            choiceDraws(budget, parts))
          expect(Match.value(alt).pipe(
            Match.tag("Alt", ({ alternatives }) => alternatives.map(size)),
            Match.orElse(() => []),
          )).toEqual(parts)
        }
      }
      for (let split = 1; split < budget - 1; split += 1) {
        for (const [index, action] of ["pair", "left", "right"].entries()) {
          const sequence = yield* controlled(expressionR(budget), [
            ticket(4, choices), ticket(split - 1, budget - 2),
            ticket(index, 3), ...labelDraws(split),
            ...labelDraws(budget - 1 - split),
          ])
          expect(Match.value(sequence).pipe(
            Match.tag("Seq", (node) =>
              [node.action, size(node.left), size(node.right)]),
            Match.orElse(() => []),
          )).toEqual([action, split, budget - 1 - split])
        }
      }
    }
  }))

it.effect("permits every start rule and each rule count",
  () => Effect.gen(function*() {
    for (let budget = 1; budget <= 10; budget += 1) {
      const description = yield* controlled(descriptionR(), [
        0, ticket(budget - 1, 10), ...labelDraws(budget), 0,
      ])
      expect(description.rules.map(([, body]) => size(body))).toEqual([budget])
    }
    for (let count = 1; count <= 3; count += 1) {
      for (let start = 0; start < count; start += 1) {
        const description = yield* controlled(descriptionR(), [
          ticket(count - 1, 3),
          ...Array.from({ length: count }, () => [0, ticket(1, 4), 0]).flat(),
          ticket(start, count),
        ])
        expect(description.rules).toHaveLength(count)
        expect(description.start).toBe(String(start))
      }
    }
  }))
