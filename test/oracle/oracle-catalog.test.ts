import { Option } from "effect"
import { assert, expect, it } from "vitest"
import {
  nodeId, type Lowered, type Production,
} from "../../src/domain/Lowered.ts"
import { lower } from "../../src/features/lower.ts"
import { codePointsOf } from "../../src/format/codePoint.ts"
import {
  codePoints, type CodePointClass,
} from "../../src/format/codePoints.ts"
import { natural, success } from "../catalog/expected.ts"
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
  sharing, sharingDepth, sharingMembers, sharingNonmembers, sharingRule,
} from "../catalog/sharing.ts"
import {
  conflictingProductions, factoredProductions, numbersProductions,
  recursiveProductions, sharingProductions, tailProductions,
} from "./catalog-productions.ts"
import { derive } from "./derive.ts"
import {
  checkExpansion, checkWitnessTree, expected, expectProductions, nodeSymbol,
  reachable,
} from "./evidence-support.ts"
import { search } from "./search.ts"
import { q } from "./span-support.ts"
import { checkReuse } from "./reuse-differential.ts"

interface Entry {
  readonly name: string
  readonly lowered: Lowered<CodePointClass>
  readonly rules: ReadonlyArray<Production<CodePointClass>>
  readonly members: ReadonlyArray<string>
  readonly nonmembers: ReadonlyArray<string>
}

const texts = (members: ReadonlyArray<{ readonly text: string }>) =>
  members.map(({ text }) => text)
const drafts = success(factoring())
const catalog: ReadonlyArray<Entry> = [
  { name: "14.2 recursive", lowered: lower(success(recursive())),
    rules: recursiveProductions(),
    members: texts(recursiveMembers), nonmembers: recursiveNonmembers },
  { name: "optional tail", lowered: lower(success(optionalTail())),
    rules: tailProductions(),
    members: texts(tailMembers), nonmembers: tailNonmembers },
  { name: "5.2 numbers", lowered: lower(success(numbers())),
    rules: numbersProductions(),
    members: texts(numbersMembers), nonmembers: numbersNonmembers },
  { name: "14.1 first draft", lowered: lower(drafts.conflicting),
    rules: conflictingProductions(),
    members: factoringMembers, nonmembers: factoringNonmembers },
  { name: "14.1 factored", lowered: lower(drafts.factored),
    rules: factoredProductions(),
    members: factoringMembers, nonmembers: factoringNonmembers },
  { name: "K14b sharing", lowered: lower(sharing()),
    rules: sharingProductions(),
    members: sharingMembers, nonmembers: sharingNonmembers },
]

const distinctIds = (lowered: Lowered<CodePointClass>) =>
  lowered.nodes.map(({ id }) => id).filter((id, index, all) =>
    all.findIndex((other) => other.rule === id.rule
      && other.path.join() === id.path.join()) === index)

for (const [index, entry] of catalog.entries()) {
  it(`O3 differential catalog [${String(index)}, ${String(index + 1)})`, () => {
    const started = Date.now()
    const inputs = [...entry.members, ...entry.nonmembers].map((text) =>
      success(codePointsOf(text)))
    const prefixes = inputs.flatMap((input) => Array.from(
      { length: input.length + 1 }, (_, end) => input.slice(0, end)))
    checkReuse(entry.lowered, codePoints, prefixes, inputs,
      (input) => input.join(","))
    process.stdout.write(`O3 differential catalog [${String(index)}, `
      + `${String(index + 1)}): ${String(Date.now() - started)} ms\n`)
  }, 60_000)
}

it("every catalog membership holds in both oracles, which agree", () => {
  let inputs = 0
  let queries = 0
  for (const { name, lowered, rules, members, nonmembers } of catalog) {
    const nodes = distinctIds(lowered)
    for (const [text, member] of [
      ...members.map((m) => [m, true] as const),
      ...nonmembers.map((m) => [m, false] as const),
    ]) {
      inputs += 1
      const input = success(codePointsOf(text))
      const m = input.length
      const table = derive(codePoints, lowered, input)
      const oracle = search(codePoints, lowered, input)
      const whole = q(lowered.start, 0, m)
      expect([name, text, table.has(whole), oracle.derives(whole)])
        .toEqual([name, text, member, member])
      const found = table.witness(whole)
      if (Option.isSome(found)) {
        checkWitnessTree(codePoints, input, rules, found.value)
      }
      for (const expansion of table.expansions(whole)) {
        checkExpansion(codePoints, input, rules, expansion)
      }
      for (const node of nodes) {
        for (let start = 0; start <= m; start += 1) {
          for (let end = start; end <= m; end += 1) {
            queries += 1
            const query = q(node, start, end)
            const has = table.has(query)
            const each = table.expansions(query)
            for (const expansion of each) {
              checkExpansion(codePoints, input, rules, expansion)
            }
            const answers = [has, Option.isSome(table.witness(query)),
              each.length > 0, oracle.derives(query)]
            if (!answers.every((answer) => answer === has)) {
              expect([name, text, node, start, end, answers]).toBe("agree")
            }
          }
        }
      }
    }
  }
  expect([catalog.length, inputs, queries]).toEqual([6, 43, 8048])
}, 60_000)

it("K14b's empty derivation shares 61 witnesses from round 41", () => {
  const lowered = lower(sharing())
  const table = derive(codePoints, lowered, [])
  const top = table.witness(q(nodeId(sharingRule(sharingDepth), []), 0, 0))
  assert(Option.isSome(top))
  expect(top.value.round).toBe(natural(2 * sharingDepth + 1))
  expect(reachable(top.value)).toHaveLength(61)
  const rules = sharingProductions()
  expect(rules).toHaveLength(61)
  expect(checkWitnessTree(codePoints, [], rules, top.value)).toBe(61)
  const level = (n: number, ...path: Array<number>) =>
    nodeId(sharingRule(n), path.map(natural))
  expectProductions(codePoints, [], rules, [
    expected(level(sharingDepth), 0, nodeSymbol(level(sharingDepth, 0)),
      nodeSymbol(level(sharingDepth, 1))),
  ], table.expansions(q(level(sharingDepth), 0, 0)))
  expectProductions(codePoints, [], rules, [expected(level(0), 0)],
    table.expansions(q(level(0), 0, 0)))
  expect(search(codePoints, lowered, []).derives(
    q(lowered.start, 0, 0))).toBe(true)
})
