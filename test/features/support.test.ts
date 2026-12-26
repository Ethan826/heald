import { Equivalence, Option, Predicate } from "effect"
import { assert, expect, it, vi } from "vitest"
import { productions } from "../../src/domain/Lowered.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import { lower } from "../../src/features/lower.ts"
import { blank, iterate, nodeOf, rounds } from "../../src/features/support.ts"
import { recursiveAnswers, tailAnswers } from "../catalog/analysis-expected.ts"
import { id, natural, success } from "../catalog/expected.ts"
import { optionalTail } from "../catalog/optional-tail.ts"
import { recursive } from "../catalog/recursive.ts"
import { cls, grammar, pureShape, row } from "../oracle/span-support.ts"

const cases = [
  ["14.2", lower(success(recursive())), recursiveAnswers, 13],
  ["optional tail", lower(success(optionalTail())), tailAnswers, 7],
] as const

for (const [name, lowered, rows, bound] of cases) {
  it(`K19 ${name} blank rows and round bound`, () => {
    const marker = { writable: true }
    for (const value of [true, marker]) {
      const table = blank(lowered, value)
      expect(table).toEqual(rows.map(([node]) => [node, value]))
      expect(Object.isFrozen(table)).toBe(true)
      expect(Reflect.set([...table], 0, undefined)).toBe(true)
      expect(Reflect.set(table, 0, undefined)).toBe(false)
      table.forEach((pair, position) => {
        expect(pair[0]).toBe(lowered.nodes[position]?.id)
        expect(pair[1]).toBe(value)
        expect(Object.isFrozen(pair)).toBe(true)
        expect(Reflect.set([...pair], 1, undefined)).toBe(true)
        expect(Reflect.set(pair, 1, undefined)).toBe(false)
      })
    }
    expect(Reflect.set(marker, "writable", false)).toBe(true)
    expect(rounds(lowered)).toBe(bound)
  })

  it(`K19 ${name} nodeOf extracts every nonterminal`, () => {
    let nodes = 0
    let classes = 0
    for (const { rhs } of productions(lowered)) {
      for (const symbol of rhs) {
        const result = nodeOf(symbol)
        if (Predicate.isTagged(symbol, "Node")) {
          assert(Option.isSome(result))
          expect(result.value).toBe(symbol.node)
          expect(Object.isFrozen(result)).toBe(true)
          expect(Reflect.set(result, "value", undefined)).toBe(false)
          expect(Reflect.set({ value: result.value }, "value", undefined))
            .toBe(true)
          nodes += 1
        } else {
          expect(result).toBe(Option.none())
          classes += 1
        }
      }
    }
    expect(nodes).toBeGreaterThan(0)
    expect(classes).toBeGreaterThan(0)
  })
}

it("blank and rounds on empty, singleton and repeated rows", () => {
  const node = id("S")
  const entry = row(node, pureShape)
  const empty = grammar(node)
  expect(blank(empty, 0)).toEqual([])
  expect(Object.isFrozen(blank(empty, 0))).toBe(true)
  expect(rounds(empty)).toBe(1)
  expect(rounds(grammar(node, entry))).toBe(2)
  expect(blank(grammar(node, entry, entry), true))
    .toEqual([[node, true], [node, true]])
})

it("nodeOf leaves shared none unfrozen for an empty class", () => {
  const none = nodeOf({ _tag: "Class", terminalClass: cls() })
  expect(none).toBe(Option.none())
  expect(Object.isFrozen(none)).toBe(false)
})

it("iterate at zero returns the initial identity and calls nothing", () => {
  const initial = { count: 0 }
  const step = vi.fn(() => ({ count: 1 }))
  const equivalent = vi.fn(() => false)
  expect(iterate(step, equivalent, zero, initial)).toBe(initial)
  expect(step).not.toHaveBeenCalled()
  expect(equivalent).not.toHaveBeenCalled()
})

it("iterate compares new before old and returns the old equivalent object",
  () => {
    const initial = { count: 0 }
    const next = { count: 0 }
    const step = vi.fn(() => next)
    const equivalent = vi.fn((left: typeof next, right: typeof initial) =>
      left.count === right.count)
    expect(iterate(step, equivalent, natural(13), initial)).toBe(initial)
    expect(step).toHaveBeenCalledExactlyOnceWith(initial)
    expect(equivalent).toHaveBeenCalledTimes(1)
    expect(equivalent.mock.calls[0]?.[0]).toBe(next)
    expect(equivalent.mock.calls[0]?.[1]).toBe(initial)
    expect(Reflect.set(initial, "count", 1)).toBe(true)
    expect(Reflect.set(next, "count", 2)).toBe(true)
  })

it("iterate takes exactly three changing steps and comparisons", () => {
  const step = vi.fn(succ)
  const equivalent = vi.fn(Equivalence.Number)
  expect(iterate(step, equivalent, natural(3), zero)).toBe(3)
  expect(step.mock.calls).toEqual([[0], [1], [2]])
  expect(equivalent.mock.calls).toEqual([[1, 0], [2, 1], [3, 2]])
})

it("iterate finds two on the third application and stops", () => {
  const step = vi.fn((value: number) => Math.min(value + 1, 2))
  expect(iterate(step, Equivalence.Number, natural(13), 0)).toBe(2)
  expect(step.mock.calls).toEqual([[0], [1], [2]])
})

it("iterate exhausts five alternating steps and returns the last", () => {
  const step = vi.fn((value: boolean) => !value)
  expect(iterate(step, Equivalence.Boolean, natural(5), false)).toBe(true)
  expect(step.mock.calls).toEqual([[false], [true], [false], [true], [false]])
})

it("iterate handles 100,000 changing rounds", () => {
  expect(iterate(succ, Equivalence.Number, natural(100_000), zero))
    .toBe(100_000)
})
