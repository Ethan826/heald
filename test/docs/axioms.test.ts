// The exactness checks of the axioms gate's inputs and report (task T02b,
// ruling C4, as amended by ruling R2; task T02e, ruling C3), run directly
// on fixture texts, so the vendored gate's own diff never takes credit.
//
// The theorem list starts with the theorems the proof modules prove, then the
// nine field accessors of Admissible and NamesSound, in declaration order (ruling
// R2), then the fifteen kernel controls of Heald.Examples, in the order
// of proofs/heald/dossier/controls-required.txt (T02e, ruling C3).
//
// Facts:
// - theorems.txt contains exactly the required names, in order, one per line.
// - Heald/Axioms.lean is exactly `import Heald` and one `#print axioms`
//   line per theorem, in order.
// - A report holds exactly one entry per theorem, in order, each within
//   propext, Classical.choice and Quot.sound; any other axiom, and any
//   line the check cannot read, fails, naming it.
//
// Each must-fail fixture asserts its own message; the committed files are
// the passing twins.
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import {
  axiomsFileErrors,
  axiomsFileText,
  controlNames,
  lawNames,
  projectionNames,
  reportErrors,
  theoremNames,
  theoremsErrors,
  theoremsText,
} from "../support/axioms.ts"
import { listedTheorems, proofModules } from "../support/proofs.ts"
import { readText } from "../support/statements.ts"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** A committed file's text; a missing one fails the test that reads it. */
const committed = (path: string): string => {
  const text = readText(process.cwd(), path)
  expect(Result.isSuccess(text), path).toBe(true)
  return Result.isSuccess(text) ? text.success : ""
}

/** One report line for a theorem and its axioms, as `#print axioms` writes it. */
const entry = (name: string, axioms: ReadonlyArray<string>): string =>
  axioms.length === 0 ? `'${name}' does not depend on any axioms\n` : `'${name}' depends on axioms: [${axioms.join(", ")}]\n`

// Owner ruling R18(3): every place, count and name below except the
// written-out theorem list is derived from the table of
// test/support/proofs.ts, so a proof module added to it breaks none.

/** The first two theorems the table lists, and the proposition the second proves. */
const [first = "", second = ""] = lawNames
const secondProposition = `Heald.${listedTheorems(proofModules)[1]?.proposition ?? ""}`
const [sound = ""] = projectionNames
const last = projectionNames[projectionNames.length - 1] ?? ""
const agreed = ["propext", "Classical.choice", "Quot.sound"]

/** The fifteen controls, in order (T02e, ruling C1). */
const controls = Result.isSuccess(controlNames) ? controlNames.success : []
const [r1 = ""] = controls
const r6 = "Heald.Examples.R6_leftRecursion"
const r7 = "Heald.Examples.R7_conflict"
const lastControl = controls[controls.length - 1] ?? ""

/** The 1-based line of a theorem in theorems.txt; Heald/Axioms.lean has one line more, `import Heald`, before them. */
const lineOf = (name: string): number => theoremNames.indexOf(name) + 1

/** The listed theorems' lines of theorems.txt. */
const lawLines = lawNames.map((name) => `${name}\n`).join("")

/** The listed theorems' report entries, within the agreed axioms, but `name`'s with `axioms`. */
const lawEntriesWith = (name: string, axioms: ReadonlyArray<string>): string =>
  lawNames.map((law) => entry(law, law === name ? axioms : agreed)).join("")

/** The accessors' lines of theorems.txt. */
const accessorLines = projectionNames.map((name) => `${name}\n`).join("")

/** The accessors' report entries, with no axioms. */
const accessorEntries = projectionNames.map((name) => entry(name, [])).join("")

/** The controls' report entries, within the agreed axioms. */
const controlEntries = controls.map((name) => entry(name, agreed)).join("")

describe("the required theorems", () => {
  it("lists the proof modules' theorems, the nine accessors in declaration order (R2), then the fifteen controls (T02e, C3)", () => {
    expect(controlNames).toEqual(Result.succeed(controls))
    expect(theoremNames).toEqual([
      "Heald.L7_alt_comm_holds",
      "Heald.L9_alt_unit_holds",
      "Heald.L13_label_holds",
      "Heald.G3_lower_wf_holds",
      "Heald.G3c_lower_closed_holds",
      "Heald.G2_lower_holds",
      "Heald.G1_bridge_holds",
      "Heald.G1_language_holds",
      "Heald.G4_lift_holds",
      "Heald.A1_nullable_holds",
      "Heald.A2_productive_holds",
      "Heald.A2r_reachable_holds",
      "Heald.A3_first_complete_holds",
      "Heald.A4_first_sound_holds",
      "Heald.A3n_first_needs_productive_holds",
      "Heald.I1_index_holds",
      "Heald.A7_items_holds",
      "Heald.A5_follow_holds",
      "Heald.I2_repeat_stops_holds",
      "Heald.A6s_leftCycles_sound_holds",
      "Heald.A6c_leftCycles_cover_holds",
      "Heald.A6_leftCycles_none_holds",
      "Heald.H1_check_ok_holds",
      "Heald.H1l_check_lowered_holds",
      "Heald.H1c_check_closed_holds",
      "Heald.H2_refusals_hold_holds",
      "Heald.H2c_conflicts_complete_holds",
      "Heald.H2n_nonproductive_complete_holds",
      "Heald.H2l_leftRecursion_reported_holds",
      "Heald.H3_factorHint_sound_holds",
      "Heald.H3k_hint_firstFirst_holds",
      "Heald.U1_unambiguous_holds",
      "Heald.P2_parse_sound_holds",
      "Heald.P1_parse_not_stuck_holds",
      "Heald.P1f_fuel_holds",
      "Heald.P1p_prefix_not_stuck_holds",
      "Heald.P3_parse_complete_holds",
      "Heald.Admissible.sound",
      "Heald.Admissible.productive",
      "Heald.Admissible.reachable",
      "Heald.Admissible.noLeftRec",
      "Heald.Admissible.ll1",
      "Heald.NamesSound.names",
      "Heald.NamesSound.start",
      "Heald.NamesSound.refs",
      "Heald.NamesSound.owned",
      "Heald.Examples.R1_duplicateRule",
      "Heald.Examples.R2_undefinedRule",
      "Heald.Examples.R3_undefinedStart",
      "Heald.Examples.R4_nonproductive",
      "Heald.Examples.R5_unreachableRule",
      "Heald.Examples.R6_leftRecursion",
      "Heald.Examples.R7_conflict",
      "Heald.Examples.R8_foreignReference",
      "Heald.Examples.Closed_A2r",
      "Heald.Examples.Closed_A5",
      "Heald.Examples.P2_values_differ",
      "Heald.Examples.P5_end_and_terminal",
      "Heald.Examples.Realized_identity",
      "Heald.Examples.Realized_unit",
      "Heald.Examples.Admissible_aR",
    ])
  })
})

describe("theorems.txt", () => {
  it("passes the committed file with exactly the required theorems (the twin)", () => {
    expect(committed("proofs/heald/theorems.txt")).toBe(theoremsText)
    expect(theoremsErrors(committed("proofs/heald/theorems.txt"))).toEqual([])
  })

  it("fails on a duplicated line, which the vendored gate's sort -u would hide", () => {
    expect(theoremsErrors(`${first}\n${theoremsText}`)).toEqual(
      expect.arrayContaining([
        `theorems.txt: line 2 is "${first}"; expected "${second}"`,
        `theorems.txt: line ${String(theoremNames.length + 1)} is "${lastControl}"; expected nothing`,
      ]),
    )
  })

  it("fails on a reordered list", () => {
    const reordered = theoremsText.replace(`${first}\n${second}\n`, `${second}\n${first}\n`)
    expect(reordered).not.toBe(theoremsText)
    expect(theoremsErrors(reordered)).toEqual(expect.arrayContaining([`theorems.txt: line 1 is "${second}"; expected "${first}"`]))
  })

  it("fails on a comment line, which the vendored gate would skip", () => {
    expect(theoremsErrors(`# the laws\n${theoremsText}`)).toEqual(
      expect.arrayContaining([`theorems.txt: line 1 is "# the laws"; expected "${first}"`]),
    )
  })

  it("fails on the listed theorems alone, naming the first missing accessor", () => {
    expect(theoremsErrors(lawLines)).toEqual(
      expect.arrayContaining([`theorems.txt: line ${String(lineOf(sound))} is nothing; expected "${sound}"`]),
    )
  })

  it("fails on the listed theorems and accessors alone, naming the first missing control", () => {
    expect(theoremsErrors(`${lawLines}${accessorLines}`)).toEqual(
      expect.arrayContaining([`theorems.txt: line ${String(lineOf(r1))} is nothing; expected "${r1}"`]),
    )
  })

  it("fails on two controls swapped", () => {
    const swapped = theoremsText.replace(`${r6}\n${r7}\n`, `${r7}\n${r6}\n`)
    expect(swapped).not.toBe(theoremsText)
    expect(theoremsErrors(swapped)).toEqual([
      `theorems.txt: line ${String(lineOf(r6))} is "${r7}"; expected "${r6}"`,
      `theorems.txt: line ${String(lineOf(r7))} is "${r6}"; expected "${r7}"`,
    ])
  })
})

describe("Heald/Axioms.lean", () => {
  it("passes the committed file (the twin)", () => {
    expect(committed("proofs/heald/Heald/Axioms.lean")).toBe(axiomsFileText)
    expect(axiomsFileErrors(committed("proofs/heald/Heald/Axioms.lean"))).toEqual([])
  })

  it("fails on #print axioms of another name, the proposition in place of its theorem", () => {
    const changed = axiomsFileText.replace(`#print axioms ${second}\n`, `#print axioms ${secondProposition}\n`)
    expect(changed).not.toBe(axiomsFileText)
    expect(axiomsFileErrors(changed)).toEqual([
      `Heald/Axioms.lean: line ${String(lineOf(second) + 1)} is "#print axioms ${secondProposition}"; expected "#print axioms ${second}"`,
    ])
  })

  it("fails on an extra #check", () => {
    expect(axiomsFileErrors(`${axiomsFileText}#check ${first}\n`)).toEqual([
      `Heald/Axioms.lean: line ${String(theoremNames.length + 2)} is "#check ${first}"; expected nothing`,
    ])
  })

  it("fails on the #print axioms lines of R6 and R7 swapped (axioms_swapped)", () => {
    const text = committed("proofs/heald/Heald/Axioms.lean")
    const swapped = text.replace(`#print axioms ${r6}\n#print axioms ${r7}\n`, `#print axioms ${r7}\n#print axioms ${r6}\n`)
    expect(swapped).not.toBe(text)
    expect(axiomsFileErrors(swapped)).toEqual([
      `Heald/Axioms.lean: line ${String(lineOf(r6) + 1)} is "#print axioms ${r7}"; expected "#print axioms ${r6}"`,
      `Heald/Axioms.lean: line ${String(lineOf(r7) + 1)} is "#print axioms ${r6}"; expected "#print axioms ${r7}"`,
    ])
  })
})

describe("the axioms report", () => {
  const report = lawNames.map((name) => entry(name, agreed)).join("") + accessorEntries + controlEntries

  it("passes the committed report (the twin)", () => {
    expect(reportErrors(committed("proofs/heald/axioms-report.txt"))).toEqual([])
  })

  it("passes entries with fewer axioms, or none", () => {
    const fewer: ReadonlyArray<ReadonlyArray<string>> = [["propext"], [], ["Quot.sound", "propext"]]
    expect(
      reportErrors(lawNames.map((name, index) => entry(name, fewer[index % fewer.length] ?? [])).join("") + accessorEntries + controlEntries),
    ).toEqual([])
  })

  it.each(["sorryAx", "Lean.ofReduceBool", "Classical.em"])("fails on an entry with the extra axiom %s, naming it", (axiom) => {
    expect(reportErrors(lawEntriesWith(second, [...agreed, axiom]) + accessorEntries + controlEntries)).toEqual([
      `axioms report: ${second} depends on ${axiom}, which is outside propext, Classical.choice, Quot.sound`,
    ])
  })

  it("fails on an accessor's entry with an extra axiom, naming it", () => {
    expect(reportErrors(report.replace(`'${last}' does not depend on any axioms\n`, entry(last, ["sorryAx"])))).toEqual([
      `axioms report: ${last} depends on sorryAx, which is outside propext, Classical.choice, Quot.sound`,
    ])
  })

  it("fails on a control's entry with a native axiom, naming it", () => {
    const native = `${r6}._native.decide.ax_1_1`
    expect(reportErrors(report.replace(entry(r6, agreed), entry(r6, [...agreed, native])))).toEqual([
      `axioms report: ${r6} depends on ${native}, which is outside propext, Classical.choice, Quot.sound`,
    ])
  })

  it("fails on a missing entry", () => {
    const without = report.replace(entry(second, agreed), "")
    expect(without).not.toBe(report)
    expect(reportErrors(without)).toEqual([`axioms report: no entry for ${second}`])
  })

  it("fails on a control missing from the report", () => {
    const without = report.replace(entry(r6, agreed), "")
    expect(without).not.toBe(report)
    expect(reportErrors(without)).toEqual([`axioms report: no entry for ${r6}`])
  })

  it("fails on the laws' entries alone, naming each missing accessor and control", () => {
    expect(reportErrors(lawNames.map((name) => entry(name, agreed)).join(""))).toEqual(
      [...projectionNames, ...controls].map((name) => `axioms report: no entry for ${name}`),
    )
  })

  it("fails on an entry for a theorem past the last", () => {
    expect(reportErrors(report + entry("Heald.extra_law", []))).toEqual([
      `axioms report: line ${String(theoremNames.length + 1)} is an entry for Heald.extra_law, which is not one of the ${String(theoremNames.length)} theorems`,
    ])
  })

  it("fails on a duplicated entry", () => {
    expect(reportErrors(entry(first, agreed) + report)).toEqual([`axioms report: 2 entries for ${first}; expected 1`])
  })

  it("fails on reordered entries", () => {
    const reordered = [second, first, ...theoremNames.slice(2)]
    expect(reordered.slice(2)).toEqual(theoremNames.slice(2))
    expect(reportErrors(reordered.map((name) => entry(name, agreed)).join(""))).toEqual([
      `axioms report: its entries are in the order ${reordered.join(", ")}; expected ${theoremNames.join(", ")}`,
    ])
  })

  it.each([
    { line: `'${first}' depends on axioms: [propext,\n  Quot.sound]`, number: 1 },
    { line: `${first} depends on axioms: [propext]`, number: 1 },
    { line: "", number: 1 },
  ])("fails on a line it cannot read: $line", ({ line, number }) => {
    expect(reportErrors(`${line}\n${report.replace(entry(first, agreed), "")}`)[0]).toMatch(
      new RegExp(`^axioms report: line ${String(number)} cannot be read: `, "u"),
    )
  })

  it("fails on a report without a final newline", () => {
    expect(reportErrors(report.slice(0, -1))).toEqual(["axioms report: it does not end with a newline"])
  })
})
