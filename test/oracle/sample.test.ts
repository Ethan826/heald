import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { familyE } from "./families.ts"
import { exprSize } from "./o1.ts"
import { familySize, idOf, pool } from "./o1-batches.ts"
import { sampleOrdinals, ranges, widths } from "./populations.ts"

it("the sample has the exact pinned membership and denominators", () => {
  const ordinals = sampleOrdinals
  const ids = ordinals.map(idOf)
  expect(ids).toHaveLength(10_914)
  expect(new Set(ids).size).toBe(10_914)
  expect(createHash("sha256").update(ids.join("\n"), "utf8").digest("hex"))
    .toBe("213fbdc1f5fec36b549428d00b992b33ad16db18eeb6c9add52879779cb849a7")
  for (const member of ["E:1:0", "E:1:409", "E:2:0:0", "E:2:1:15",
    "E:2:8:8", "E:2:409:407"]) expect(ids).toContain(member)
  for (const absent of ["E:2:0:1", "E:2:1:14", "E:2:409:409"]) {
    expect(ids).not.toContain(absent)
  }
  const first = new Set<number>()
  const second = new Set<number>()
  for (const ordinal of ordinals) {
    if (ordinal < pool) continue
    first.add(Math.floor((ordinal - pool) / pool))
    second.add((ordinal - pool) % pool)
  }
  expect(first.size).toBe(pool)
  expect(second.size).toBe(pool)
  const selected = new Set(ordinals)
  let rows = 0
  let cases = 0
  for (const [ordinal, item] of [...familyE()].entries()) {
    if (!selected.has(ordinal)) continue
    expect(item.id).toBe(idOf(ordinal))
    cases += 1
    for (const [, body] of item.grammar.rules) rows += exprSize(body)
  }
  expect([cases, rows]).toEqual([10_914, 61_124])
  expect([36 * cases, 220 * rows, 84 * cases])
    .toEqual([392_904, 13_447_280, 916_776])
  expect([31 * cases, 255 * cases, rows])
    .toEqual([338_334, 2_783_070, 61_124])
  expect(ordinals.every((ordinal) => ordinal < familySize)).toBe(true)
})

it("every sample batch partition tiles the pinned sample once", () => {
  for (const width of [widths.o1, widths.k10, widths.o3, widths.differential]) {
    expect(ranges(10_914, width).flatMap(([from, to]) =>
      sampleOrdinals.slice(from, to))).toEqual(sampleOrdinals)
  }
})
