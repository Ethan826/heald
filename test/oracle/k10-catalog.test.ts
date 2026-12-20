import { Option, Predicate } from "effect"
import { assert, expect, it } from "vitest"
import { lower } from "../../src/features/lower.ts"
import { codePointsOf, type CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import type { RuleSet } from "../../src/domain/Rules.ts"
import { success } from "../catalog/expected.ts"
import {
  factoring, factoringMembers, factoringNonmembers,
} from "../catalog/factoring.ts"
import {
  numbers, numbersMembers, numbersNonmembers,
} from "../catalog/numbers.ts"
import {
  optionalTail, tailMembers, tailNonmembers,
} from "../catalog/optional-tail.ts"
import {
  recursive, recursiveMembers, recursiveNonmembers,
} from "../catalog/recursive.ts"
import {
  sharing, sharingMembers, sharingNonmembers,
} from "../catalog/sharing.ts"
import { derive } from "./derive.ts"
import { compareQuery } from "./k10-compare.ts"
import { sourceOracle } from "./source.ts"

type Rules = RuleSet<CodePoint, CodePointClass, unknown, unknown>

const check = (rules: Rules, text: string, member: boolean) => {
  const input = success(codePointsOf(text))
  const source = sourceOracle(codePoints, rules, input)
  const lowered = lower(rules)
  const table = derive(codePoints, lowered, input)
  const result = compareQuery(source, lowered, table, input, source.start,
    lowered.start)
  expect(result.member).toBe(member)
  return source
}

const catalog = (
  rules: Rules, members: ReadonlyArray<{ text: string; value: unknown }>,
  nonmembers: ReadonlyArray<string>,
) => {
  for (const { text, value } of members) {
    const oracle = check(rules, text, true)
    const outcome = oracle.trees(oracle.start)
    assert(Predicate.isTagged("Finite")(outcome))
    expect(outcome.trees).toHaveLength(1)
    for (const tree of outcome.trees) {
      expect(oracle.value({ node: oracle.start, tree }))
        .toEqual(Option.some(value))
    }
  }
  for (const text of nonmembers) check(rules, text, false)
}

it("K10 recursive catalog", () => {
  catalog(success(recursive()), recursiveMembers, recursiveNonmembers)
})

it("K10 optional-tail catalog", () => {
  catalog(success(optionalTail()), tailMembers, tailNonmembers)
})

it("K10 numbers catalog", () => {
  catalog(success(numbers()), numbersMembers, numbersNonmembers)
})

it("K10 both factoring catalog drafts", () => {
  const { conflicting, factored } = success(factoring())
  const members = [
    { text: "K", value: { _tag: "Strikeout" } },
    { text: "K+WP", value: { _tag: "StrikeoutPlus",
      event: { _tag: "WildPitch" } } },
    { text: "K+SB2", value: { _tag: "StrikeoutPlus",
      event: { _tag: "StolenBase", base: 50 } } },
    { text: "S8", value: { _tag: "Single", fielders: [56] } },
  ]
  expect(members.map(({ text }) => text)).toEqual(factoringMembers)
  catalog(conflicting, members, factoringNonmembers)
  catalog(factored, members, factoringNonmembers)
})

it("K10 sharing catalog", () => {
  const rules = sharing()
  for (const text of sharingMembers) check(rules, text, true)
  for (const text of sharingNonmembers) check(rules, text, false)
}, 60_000)
