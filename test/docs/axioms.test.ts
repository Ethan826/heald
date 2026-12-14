// The exactness checks of the axioms gate's inputs and report (task T02b,
// ruling C4, as amended by ruling R2), run directly on fixture texts, so
// the vendored gate's own diff never takes credit.
//
// The twelve theorems are the three laws, then the nine field accessors
// of Admissible and NamesSound, in declaration order (ruling R2).
//
// Facts:
// - theorems.txt is exactly the twelve names, in order, one per line.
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
  lawNames,
  projectionNames,
  reportErrors,
  theoremNames,
  theoremsErrors,
  theoremsText,
} from "../support/axioms.ts"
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

const [l7 = "", l9 = "", l13 = ""] = lawNames
const [sound = ""] = projectionNames
const last = projectionNames[projectionNames.length - 1] ?? ""
const agreed = ["propext", "Classical.choice", "Quot.sound"]

/** The accessors' lines of theorems.txt. */
const accessorLines = projectionNames.map((name) => `${name}\n`).join("")

/** The accessors' report entries, with no axioms. */
const accessorEntries = projectionNames.map((name) => entry(name, [])).join("")

describe("the twelve theorems", () => {
  it("are the three laws, then the nine accessors in declaration order (ruling R2)", () => {
    expect(theoremNames).toEqual([
      "Heald.L7_alt_comm_holds",
      "Heald.L9_alt_unit_holds",
      "Heald.L13_label_holds",
      "Heald.Admissible.sound",
      "Heald.Admissible.productive",
      "Heald.Admissible.reachable",
      "Heald.Admissible.noLeftRec",
      "Heald.Admissible.ll1",
      "Heald.NamesSound.names",
      "Heald.NamesSound.start",
      "Heald.NamesSound.refs",
      "Heald.NamesSound.owned",
    ])
  })
})

describe("theorems.txt", () => {
  it("passes the committed file, which is exactly the twelve theorems (the twin)", () => {
    expect(committed("proofs/heald/theorems.txt")).toBe(theoremsText)
    expect(theoremsErrors(committed("proofs/heald/theorems.txt"))).toEqual([])
  })

  it("fails on a duplicated line, which the vendored gate's sort -u would hide", () => {
    expect(theoremsErrors(`${l7}\n${l7}\n${l9}\n${l13}\n${accessorLines}`)).toEqual(
      expect.arrayContaining([`theorems.txt: line 2 is "${l7}"; expected "${l9}"`, `theorems.txt: line 13 is "${last}"; expected nothing`]),
    )
  })

  it("fails on a reordered list", () => {
    expect(theoremsErrors(`${l9}\n${l7}\n${l13}\n${accessorLines}`)).toEqual(
      expect.arrayContaining([`theorems.txt: line 1 is "${l9}"; expected "${l7}"`]),
    )
  })

  it("fails on a comment line, which the vendored gate would skip", () => {
    expect(theoremsErrors(`# the laws\n${theoremsText}`)).toEqual(
      expect.arrayContaining([`theorems.txt: line 1 is "# the laws"; expected "${l7}"`]),
    )
  })

  it("fails on the three laws alone, naming the first missing accessor", () => {
    expect(theoremsErrors(`${l7}\n${l9}\n${l13}\n`)).toEqual(
      expect.arrayContaining([`theorems.txt: line 4 is nothing; expected "${sound}"`]),
    )
  })
})

describe("Heald/Axioms.lean", () => {
  it("passes the committed file (the twin)", () => {
    expect(committed("proofs/heald/Heald/Axioms.lean")).toBe(axiomsFileText)
    expect(axiomsFileErrors(committed("proofs/heald/Heald/Axioms.lean"))).toEqual([])
  })

  it("fails on #print axioms of another name", () => {
    const changed = axiomsFileText.replace(`#print axioms ${l9}\n`, "#print axioms Heald.L9_alt_unit\n")
    expect(axiomsFileErrors(changed)).toEqual([
      `Heald/Axioms.lean: line 3 is "#print axioms Heald.L9_alt_unit"; expected "#print axioms ${l9}"`,
    ])
  })

  it("fails on an extra #check", () => {
    expect(axiomsFileErrors(`${axiomsFileText}#check ${l7}\n`)).toEqual([
      `Heald/Axioms.lean: line 14 is "#check ${l7}"; expected nothing`,
    ])
  })
})

describe("the axioms report", () => {
  const report = lawNames.map((name) => entry(name, agreed)).join("") + accessorEntries

  it("passes the committed report (the twin)", () => {
    expect(reportErrors(committed("proofs/heald/axioms-report.txt"))).toEqual([])
  })

  it("passes entries with fewer axioms, or none", () => {
    expect(reportErrors(entry(l7, ["propext"]) + entry(l9, []) + entry(l13, ["Quot.sound", "propext"]) + accessorEntries)).toEqual([])
  })

  it.each(["sorryAx", "Lean.ofReduceBool", "Classical.em"])("fails on an entry with the extra axiom %s, naming it", (axiom) => {
    expect(reportErrors(entry(l7, agreed) + entry(l9, [...agreed, axiom]) + entry(l13, agreed) + accessorEntries)).toEqual([
      `axioms report: ${l9} depends on ${axiom}, which is outside propext, Classical.choice, Quot.sound`,
    ])
  })

  it("fails on an accessor's entry with an extra axiom, naming it", () => {
    expect(reportErrors(report.replace(`'${last}' does not depend on any axioms\n`, entry(last, ["sorryAx"])))).toEqual([
      `axioms report: ${last} depends on sorryAx, which is outside propext, Classical.choice, Quot.sound`,
    ])
  })

  it("fails on a missing entry", () => {
    expect(reportErrors(entry(l7, agreed) + entry(l13, agreed) + accessorEntries)).toEqual([`axioms report: no entry for ${l9}`])
  })

  it("fails on the laws' entries alone, naming each missing accessor", () => {
    expect(reportErrors(lawNames.map((name) => entry(name, agreed)).join(""))).toEqual(
      projectionNames.map((name) => `axioms report: no entry for ${name}`),
    )
  })

  it("fails on an entry for a thirteenth theorem", () => {
    expect(reportErrors(report + entry("Heald.extra_law", []))).toEqual([
      "axioms report: line 13 is an entry for Heald.extra_law, which is not one of the twelve theorems",
    ])
  })

  it("fails on a duplicated entry", () => {
    expect(reportErrors(entry(l7, agreed) + report)).toEqual([`axioms report: 2 entries for ${l7}; expected 1`])
  })

  it("fails on reordered entries", () => {
    const reordered = [l9, l7, ...theoremNames.slice(2)]
    expect(reportErrors(entry(l9, agreed) + entry(l7, agreed) + entry(l13, agreed) + accessorEntries)).toEqual([
      `axioms report: its entries are in the order ${reordered.join(", ")}; expected ${theoremNames.join(", ")}`,
    ])
  })

  it.each([
    { line: `'${l7}' depends on axioms: [propext,\n  Quot.sound]`, number: 1 },
    { line: `${l7} depends on axioms: [propext]`, number: 1 },
    { line: "", number: 1 },
  ])("fails on a line it cannot read: $line", ({ line, number }) => {
    expect(reportErrors(`${line}\n${entry(l9, agreed)}${entry(l13, agreed)}${accessorEntries}`)[0]).toMatch(
      new RegExp(`^axioms report: line ${String(number)} cannot be read: `, "u"),
    )
  })

  it("fails on a report without a final newline", () => {
    expect(reportErrors(report.slice(0, -1))).toEqual(["axioms report: it does not end with a newline"])
  })
})
