import { Result } from "effect"
import { assert, expect, it, vi } from "vitest"
import { nodeId } from "../../src/domain/Lowered.ts"
import { nullableTable } from "../../src/features/nullable.ts"
import { eAlgebra } from "../oracle/alphabet.ts"
import type { EKind, GrammarDescription } from "../oracle/description.ts"
import { buildResult } from "./result.ts"

vi.mock(import("../../src/features/nullable.ts"), { spy: true })

const grammar: GrammarDescription<EKind> = {
  owner: 0, rules: [["S", { _tag: "Term", kinds: ["a"] }]], start: "S",
}

it("refuses an analysis row belonging to a different node", () => {
  assert(Result.isSuccess(eAlgebra))
  vi.mocked(nullableTable).mockReturnValueOnce([[nodeId("T", []), false]])
  expect(buildResult("wrong-row", grammar, eAlgebra.success))
    .toEqual(Result.fail({ _tag: "WrongAnalysisRow", index: 0 }))
})

it("refuses a table with more rows than lowered nodes", () => {
  assert(Result.isSuccess(eAlgebra))
  const id = nodeId("S", [])
  vi.mocked(nullableTable).mockReturnValueOnce([[id, false], [id, false]])
  expect(buildResult("extra-row", grammar, eAlgebra.success))
    .toEqual(Result.fail({ _tag: "ExtraAnalysisRow", index: 1 }))
})
