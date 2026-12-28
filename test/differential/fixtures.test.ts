import { readFileSync } from "node:fs"
import { Result } from "effect"
import { assert, expect, it } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import { kinds } from "../../src/domain/TerminalAlgebra.ts"
import type { RKind, Token } from "../oracle/description.ts"
import { buildResult } from "./result.ts"
import { readCase, readResult, writeCase, writeResult } from "./wire.ts"

const lines = (file: string) => {
  const path = `test/differential/fixtures/${file}.jsonl`
  const entries = readFileSync(path, "utf8").split("\n")
  expect(entries.pop()).toBe("")
  return entries
}

const cases = lines("cases")
const results = lines("results")
const names = [
  // R can start with b or be empty, so the a node gets b and inherits end of input from S.
  // R picks its first branch's unit tree, and the reference to R wraps that pick in one.
  "tail",
  // A's pure production supplies unit to its one-wrapped reference, whose nullability
  // exposes the inner sequence's left call back to S. The trailing a reaches FOLLOW(S)
  // through the S reference, and FIRST(S) puts b in FOLLOW of the reference to A.
  "cycle",
  // The two D definitions cause a duplicate, owner 1 and the absent X cause both reference
  // refusals, and the missing S causes the start refusal.
  "names",
  // S is reachable and gets end of input because it is the start, but the empty choice has
  // no production to make it productive or nullable.
  "dead",
  // U's pure production makes it productive and gives it a unit tree, but nothing calls U,
  // so it is unreachable and its FOLLOW is empty.
  "unreachable",
  // Both alternatives predict a and lead with the same nonnullable A, so the hint names A.
  // Their empty suffixes carry end of input from S through the references to A.
  "node-hint",
  // The first two alternatives predict b and begin with the same class, so that class is the hint.
  // The items visit the branches in order and keep only the first b item before a.
  "class-hint",
  // The following terminal puts a in the choice's FOLLOW, so both branches predict a.
  // The choice picks its first branch's unit tree.
  "first-follow",
  // Both pure branches inherit the start's end of input and predict it because they are nullable.
  // Neither begins with a symbol, and the choice picks the first branch's unit tree.
  "follow-follow",
  // Only the label with FIRST b contributes an item, and the choice picks its one wrapper
  // around the body's empty branch. The repeat can left-call itself because its body is
  // nullable, and its empty tree takes zero iterations.
  "labels-repeat",
  // Only S is reached and gets end of input because its pure production calls no other rule.
  // Pure nodes give unit, maps wrap their child's unit in one, sequences pair two units,
  // and repeats take zero iterations.
  "actions",
  // The rows share the start ID and its end-of-input seed. Each row takes FIRST and its
  // item from its own terminal production, a for the first row and b for the second.
  "duplicate",
  // The terminal production supplies both members to FIRST and one class item,
  // each written in the case's b-before-a order.
  "class-order",
]

const samples: Record<RKind, Token<RKind>> = {
  a: { kind: "a", payload: zero }, b: { kind: "b", payload: zero },
  c: { kind: "c", payload: zero }, d: { kind: "d", payload: zero },
}

it("pairs every fixture with an independently named case", () => {
  expect(cases).toHaveLength(names.length)
  expect(results).toHaveLength(names.length)
})

for (const [index, name] of names.entries()) {
  it(`writes the hand-written ${name} case and result byte for byte`, () => {
    const caseText = cases[index]
    const resultText = results[index]
    assert(caseText !== undefined && resultText !== undefined)
    const value = readCase(caseText)
    assert(Result.isSuccess(value), JSON.stringify(value))
    const { id, kinds: alphabet, grammar } = value.success
    expect(id).toBe(name)
    expect(writeCase(value.success)).toBe(caseText)
    const algebra = kinds<Token<RKind>, RKind>({
      kinds: alphabet, samples, kindOf: (token) => token.kind,
    })
    assert(Result.isSuccess(algebra))
    const result = buildResult(id, grammar, algebra.success)
    assert(Result.isSuccess(result))
    expect(writeResult(alphabet, result.success)).toBe(resultText)
    expect(readResult(alphabet, resultText)).toEqual(result)
  })
}

it("writes an unsorted repeated class in the case's b-before-a order", () => {
  const original = {
    id: "class-order", kinds: ["b", "a", "c", "d"],
    grammar: {
      owner: 0, start: "S", rules: [["S", { _tag: "Term", kinds: ["a", "b", "a"] }]],
    },
  } satisfies Parameters<typeof writeCase>[0]
  const text = writeCase(original)
  expect(text).toBe(cases.at(-1))
  expect(readCase(text)).toEqual(Result.succeed({
    ...original,
    grammar: {
      ...original.grammar, rules: [["S", { _tag: "Term", kinds: ["b", "a"] }]],
    },
  }))
})
