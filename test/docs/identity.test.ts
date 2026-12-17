// The probe texts of the identity check (task T02g, ruling C2; review
// mxqen3iy-asz9hj F1, owner ruling R18), checked here without Lean.
//
// Facts:
// - The real probe, as `identity.ts --probe` prints it, gives the argument
//   `(checkRead := true)` exactly once, at the end of the
//   `HealdIdentity.run` call itself, so the comparison with the search
//   receives the very constants the check judges (owner ruling R13).
// - No fixture probe gives it: neither a copy of Laws.lean nor a fixture of
//   generated.txt, written as proofs/check.sh writes it.
// - The rule bites: the real probe with the argument removed, or with it
//   on a line apart from the call, fails it.
// - The probe helper_rows (task P-a0, ruling C2) holds each of its
//   twenty-one rows once and calls HealdIdentity.helperRows once, never the
//   check's run; one row judges a synthetic partial definition. It also
//   holds each of its ten generated-name rows once (owner ruling R18(2)),
//   which accept a name under a theorem listed in the row's module and
//   refuse it in any other module, and refuse the theorem itself.
// - The fixture second_module (owner ruling R18(1)) is the twin, checked
//   against the real table with a second module appended and a copy of
//   generated.txt with one row in that module.
// - The real-mode fixture import_table is the real probe with only the
//   imports of Heald.Theorems.Laws changed in its table, and without the
//   argument.
// - The tables of import_table and misplaced are expressions over
//   HealdIdentity.proofModules; neither writes out a real entry.
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import {
  commandProbe,
  fixtureGenerated,
  fixtureGeneratedOf,
  fixtureOf,
  fixtures,
  generatedFixtures,
  generatedRows,
  helperRows,
  helperRowsProbe,
  realFixtureOf,
  realFixtures,
  secondModule,
  secondTheorem,
  tableOverrides,
} from "../support/identity.ts"
import { listedTheorems, proofModules } from "../support/proofs.ts"
import { readText } from "../support/statements.ts"

const checkRead = "(checkRead := true)"
const runCall = "HealdIdentity.run (← Lean.getEnv)"

/** The text of a probe, or a line that fails every rule below, naming why. */
const textOf = (probe: Result.Result<string, string>): string =>
  Result.isSuccess(probe) ? probe.success : `not written: ${probe.failure}`

/** The lines of `text` that call HealdIdentity.run. */
const runLines = (text: string): ReadonlyArray<string> => text.split("\n").filter((line) => line.includes(runCall))

/** Whether `text` gives the argument exactly once, at the end of its one HealdIdentity.run call. */
const argumentOnRun = (text: string): boolean => {
  const calls = runLines(text)
  return text.split(checkRead).length === 2 && calls.length === 1 && calls.every((line) => line.endsWith(` ${checkRead}`))
}

describe("the identity probes (owner ruling R18)", () => {
  const real = textOf(commandProbe(process.cwd(), ""))
  const lawFixtures = Object.keys(fixtures).map((name): readonly [string, string] => [name, textOf(fixtureOf(process.cwd(), name))])
  const listFixtures = Object.keys(generatedFixtures).map((name): readonly [string, string] => [
    name,
    textOf(commandProbe(process.cwd(), `../.tmp/generated-${name}.txt`)),
  ])
  const tableFixtures = Object.keys(realFixtures).map((name): readonly [string, string] => [name, textOf(realFixtureOf(process.cwd(), name))])

  it("the real probe gives the argument once, on the HealdIdentity.run call itself", () => {
    expect(argumentOnRun(real)).toBe(true)
  })

  it.each([...lawFixtures, ...listFixtures, ...tableFixtures])("the fixture probe %s calls HealdIdentity.run once, without the argument", (_name, text) => {
    expect([runLines(text).length, text.split(checkRead).length - 1]).toEqual([1, 0])
  })

  it("covers every fixture", () => {
    expect([lawFixtures.length, listFixtures.length, tableFixtures.length, Object.keys(fixtureGenerated).length]).toEqual([17, 11, 1, 4])
  })

  it("keeps the constructor with a declaration range in the real generated list", () => {
    const generated = textOf(readText(process.cwd(), "proofs/heald/dossier/generated.txt"))
    expect(generated.split("\n")).toContain("Heald.Grammar Heald.Expr.term")
  })

  // Owner ruling R18(1): second_module checks the twin of the first proof
  // module against the real table with a second module appended, and a
  // copy of generated.txt with one row in that module. Its module and
  // theorem are names no real entry has, so the copy declares neither.
  it("writes second_module as the twin, with a second module appended to the real table and its own generated.txt", () => {
    const text = textOf(fixtureOf(process.cwd(), "second_module"))
    const twin = textOf(fixtureOf(process.cwd(), "twin"))
    const table = tableOverrides.second_module ?? ""
    expect(text.replace(` (table := ${table})`, "").replace('"../.tmp/generated-second_module.txt"', '"dossier/generated.txt"')).toBe(twin)
    expect(table).toContain("HealdIdentity.proofModules ++ [")
    expect(table).toContain(`module := \`${secondModule}, imports := (HealdIdentity.proofModules.getLast?.map (·.module)).toList`)
    expect(table.match(/module := /gu) ?? []).toHaveLength(1)
    expect(fixtureGenerated.second_module).toEqual([`${secondModule} ${secondTheorem}._simp_1_1`])
    expect([
      proofModules.some((entry) => entry.module === secondModule),
      listedTheorems(proofModules).some((theorem) => `Heald.${theorem.name}` === secondTheorem),
    ]).toEqual([false, false])
  })

  it("writes second_module's generated.txt as the committed list with its one row added, sorted", () => {
    const committed = textOf(readText(process.cwd(), "proofs/heald/dossier/generated.txt")).split("\n").slice(0, -1)
    const copy = textOf(fixtureGeneratedOf(process.cwd(), "second_module")).split("\n")
    const row = `${secondModule} ${secondTheorem}._simp_1_1`
    expect(copy.at(-1)).toBe("")
    expect(copy.slice(0, -1).filter((line) => line !== row)).toEqual(committed)
    expect(copy.filter((line) => line === row)).toHaveLength(1)
    const lines = copy.slice(0, -1)
    expect(lines.slice(1).every((line, index) => (lines[index] ?? "") < line)).toBe(true)
  })

  // Review mxqngnxn-l8y1ks F5: the real-mode fixture is the real probe,
  // imports and code, with only its table changed. Review mxqolm1b-ppvvfd
  // F4: that table is an expression over Identity.lean's own
  // HealdIdentity.proofModules, which rewrites only the imports of
  // Heald.Theorems.Laws, so it cannot drift from the real table.
  it("writes import_table as the real probe with the real table, only the imports of Heald.Theorems.Laws rewritten", () => {
    const [, text = ""] = tableFixtures[0] ?? []
    const table = realFixtures.import_table ?? ""
    expect(text.replace(` (table := ${table})`, "")).toBe(real.replace(" (checkRead := true)", ""))
    expect(table).toBe(
      "(HealdIdentity.proofModules.map (fun m => if m.module == `Heald.Theorems.Laws then { m with imports := m.imports.map (fun i => if i == `Heald.Spec then `Heald.Grammar else i) } else m))",
    )
  })

  // Review mxqolm1b-ppvvfd F4: no override writes out the table. Each
  // reads HealdIdentity.proofModules and writes no list of theorems and no
  // entry for a real module; misplaced's one written entry is the module it
  // adds, whose theorems it takes from the real table.
  it.each([
    ["import_table", realFixtures.import_table ?? ""],
    ["misplaced", tableOverrides.misplaced ?? ""],
  ])("writes the table of %s as an expression over HealdIdentity.proofModules, writing out no real entry", (_name, table) => {
    expect(table).toContain("HealdIdentity.proofModules")
    expect(table).not.toMatch(/theorems := \[|module := `Heald\.Theorems\.Laws/u)
    expect(table.match(/module := /gu) ?? []).toHaveLength(table.includes("`Heald.Theorems.Other") ? 1 : 0)
  })

  it("writes the probe helper_rows with every row once, and no run of the check (task P-a0, ruling C2)", () => {
    const text = textOf(helperRowsProbe(process.cwd()))
    expect([runLines(text).length, text.split("HealdIdentity.helperRows (← Lean.getEnv)").length - 1]).toEqual([0, 1])
    expect(helperRows.map((row) => text.split(`label := ${JSON.stringify(row.label)},`).length - 1)).toEqual(helperRows.map(() => 1))
    expect(helperRows.length).toBe(21)
    expect(generatedRows.map((row) => text.split(`label := ${JSON.stringify(row.label)},`).length - 1)).toEqual(generatedRows.map(() => 1))
    expect(generatedRows.length).toBe(10)
  })

  // Owner ruling R18(2): the generated-name rows show both directions. A
  // name under a theorem listed in the row's module is accepted; the same
  // name in a module that does not list it, and the theorem itself, are not.
  it("holds generated-name rows that accept a name under a listed theorem in its module and refuse it elsewhere", () => {
    const answers = Object.fromEntries(generatedRows.map((row) => [row.label, row.expected ?? "refused"]))
    expect(answers).toEqual({
      "generated: under a listed theorem, in its module": "Heald.L7_alt_comm_holds",
      "generated: private, under a listed theorem, in its module": "Heald.L7_alt_comm_holds",
      "generated: under an approved declaration": "Heald.seval",
      "generated: under an approved declaration, in a proof module": "Heald.seval",
      "generated: under a listed theorem, in a module that does not list it": "refused",
      "generated: under a listed theorem, in Heald.Spec": "refused",
      "generated: the listed theorem itself": "refused",
      "generated: an approved declaration itself": "refused",
      "generated: a near name": "refused",
      "generated: under nothing": "refused",
    })
  })

  // Review mxqngnxn-l8y1ks F5: exactly one row judges a synthetic definition
  // with partial safety, and it expects the rule's own partial branch.
  it("marks one row, a definition, as partial, expecting the refusal of a partial constant", () => {
    expect(helperRows.filter((row) => row.markPartial).map((row) => [row.info, row.expected])).toEqual([
      ["HealdIdentity.Rows.rowDefinition", "it is partial"],
    ])
  })

  it.each([
    ["the argument removed", real.split(` ${checkRead}`).join("")],
    ["the argument on a line apart from the call", real.split(` ${checkRead}`).join("").replace(/\n$/u, `\n-- ${checkRead}\n`)],
    ["the argument given twice", real.replace(checkRead, `${checkRead} ${checkRead}`)],
  ])("refuses the real probe with %s (must-fail)", (_case, text) => {
    expect(argumentOnRun(text)).toBe(false)
  })
})
