import { Match } from "effect"
import { assert, expect, it } from "vitest"
import { ids, shape, type Lowered } from "../../src/domain/Lowered.ts"
import { lower } from "../../src/features/lower.ts"
import { factoring } from "./factoring.ts"
import { id, success } from "./expected.ts"
import { sharing, sharingDepth, sharingRule } from "./sharing.ts"

const tagAt = <C>(lowered: Lowered<C>, rule: string, ...path: Array<number>) =>
  Match.value(shape(lowered, id(rule, ...path))).pipe(
    Match.tag("Some", ({ value }) => Match.valueTags(value, {
      Term: () => "Term", Pure: () => "Pure", Map: () => "Map",
      Seq: () => "Seq", Alt: (alt) => `Alt${String(alt.children.length)}`,
      Star: () => "Star", Label: () => "Label", Ref: () => "Ref",
    })),
    Match.tag("None", () => "absent"),
    Match.exhaustive,
  )

it("C8 lowers the first draft of 14.1 as its node table describes", () => {
  const lowered = lower(success(factoring()).conflicting)
  expect(lowered.start).toEqual(id("play"))
  expect(tagAt(lowered, "play")).toBe("Alt3")
  expect(tagAt(lowered, "play", 0)).toBe("Seq")
  expect(tagAt(lowered, "play", 0, 0)).toBe("Term")
  expect(tagAt(lowered, "play", 1)).toBe("Map")
  expect(tagAt(lowered, "play", 1, 0)).toBe("Term")
  expect(tagAt(lowered, "play", 2)).toBe("Seq")
  expect(tagAt(lowered, "play", 2, 0)).toBe("Term")
  expect(tagAt(lowered, "kEvent")).toBe("Alt2")
})

it("C8 lowers the factored draft with its optional at play/1/1", () => {
  const lowered = lower(success(factoring()).factored)
  expect(tagAt(lowered, "play")).toBe("Alt2")
  expect(tagAt(lowered, "play", 1)).toBe("Seq")
  expect(tagAt(lowered, "play", 1, 1)).toBe("Alt2")
  expect(tagAt(lowered, "play", 1, 1, 0)).toBe("Map")
  expect(tagAt(lowered, "play", 1, 1, 1)).toBe("Pure")
})

it("C8 lowers K14b's grammar to 61 nodes, A0 pure and each level a seq",
  () => {
    const lowered = lower(sharing())
    expect(ids(lowered)).toHaveLength(61)
    expect(lowered.start).toEqual(id(sharingRule(sharingDepth)))
    expect(tagAt(lowered, sharingRule(0))).toBe("Pure")
    for (let level = 1; level <= sharingDepth; level += 1) {
      const rule = sharingRule(level)
      assert(tagAt(lowered, rule) === "Seq")
      assert(tagAt(lowered, rule, 0) === "Ref")
      assert(tagAt(lowered, rule, 1) === "Ref")
    }
  })
