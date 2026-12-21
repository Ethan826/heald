import { expect, it } from "vitest"
import { familyE } from "./families.ts"
import { exprSize } from "./o1.ts"
import { idOf } from "./o1-batches.ts"
import { batches, groups } from "./o3-batches.ts"

it("O3 batches cover each case once at the pinned denominators", () => {
  let rows = 0
  let cases = 0
  let excluded = 0
  const ids = new Set<string>()
  for (const item of familyE()) {
    expect(item.id).toBe(idOf(cases))
    ids.add(item.id)
    const names = item.grammar.rules.map(([name]) => name)
    if (new Set(names).size !== names.length) excluded += 1
    for (const [, body] of item.grammar.rules) rows += exprSize(body)
    cases += 1
  }
  expect([cases, ids.size, excluded]).toEqual([168_510, 168_510, 0])
  expect([cases * 31, cases * 255, rows])
    .toEqual([5_223_810, 42_970_050, 960_570])
  const covered = []
  for (let group = 0; group < groups; group += 1) {
    for (const [index, [from, to]] of batches.entries()) {
      if (index % groups !== group) continue
      for (let ordinal = from; ordinal < to; ordinal += 1) covered.push(ordinal)
    }
  }
  expect(covered.length).toBe(cases)
  expect(new Set(covered).size).toBe(cases)
  expect(covered.sort((left, right) => left - right)).toEqual(
    Array.from({ length: cases }, (_, index) => index))
}, 60_000)
