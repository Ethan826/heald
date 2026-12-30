// The TypeScript side of the controls stage (task T02e, rulings C2 to C5):
// the required list's namespace rule, and the verdicts proofs/controls.sh
// asks test/support/controls.ts for, checked on texts here so that a
// verdict that passes everything is caught without Lean.
//
// Facts:
// - dossier/controls-required.txt names only controls under
//   Heald.Examples, through T02c's readRequired (controls_namespace; the
//   committed list is the twin).
// - A must-fail fixture holds only when its log has each expected
//   diagnostic exactly, no other, and no Lean error but the check's one;
//   native's two fragments must be in one diagnostic.
// - A statement fixture holds only when T02c's hashing and comparison name
//   exactly R6's digest as changed.
// - m6 and m47 hold only when every located error is `decide`'s, in the
//   staged copy of Analysis.lean, inside the theorem named.
// - changed_digit's copy differs from the original in exactly one hex
//   digit of R6's line.
// - Every fixture edit and every m6 or m47 span comes from Lean's parse
//   (coordinator ruling R13): a declaration's range, the range of its name
//   and the range of its value. The tests here use a stand-in parse of a
//   small text; the stage runs the same code on Lean's parse of the
//   committed file and of five variants of R6's proof.
// - A fixture that replaces R6's proof makes the same copy whatever that
//   proof is: a column-0 line or block comment between `by` and `decide`,
//   `apply Eq.symm` then `decide`, `by` in column 0 after `:=`, or `by
//   rfl`. A changed-statement fixture proves its own proposition and keeps
//   no step of the source's proof. The m6, m47 and m_twin copies prove
//   each theorem with their own `by decide`, so a `by rfl` proof of R6
//   still makes an m6 copy that can fail only by decide.
// - A range is exactly four integer coordinates; a placement fails closed,
//   naming the file, when Lean cannot give it, when a declaration's name
//   and value do not lie in order inside it, when a command starts inside
//   the one before it, or when it lacks R6.
// - The statement pin compares the parts Lean's spans cut: the header,
//   each command whole, each theorem up to its value's `:=`.
// - A probe's exit status, as proofs/probes.sh records it, is a decimal
//   number or a failure: an empty or missing status is never read as 0
//   (task T02g, ruling C1).
// - The real probe runs the shared read of Modules.lean before the tools,
//   and compares its read with the search once (task T02g, ruling C2).
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import {
  controlsRequiredPath,
  examplesHeader,
  diagnosticsIn,
  digestProblems,
  digitFixture,
  exitStatusOf,
  failureProblems,
  focusedCopy,
  locatedProblems,
  locatedSource,
  locatedSpanProblems,
  pinDifference,
  pinnedOf,
  pinResults,
  type PlacedSource,
  type Placement,
  placementFromJson,
  placementOf,
  probeOf,
  readControls,
  repeatFixture,
  spanProblems,
} from "../support/controls.ts"
import { compareJson } from "../support/commands.ts"
import { leanKind, type Plan } from "../support/modules.ts"
import {
  declarationCommandKind,
  malformedParse,
  type Node,
  onlySource,
  type Parsed,
  plainCommandKinds,
  readParses,
  refusal,
  spanIn,
  theoremKind,
} from "../support/parse.ts"
import { readText } from "../support/statements.ts"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** A committed file's text; a missing one fails the test that reads it. */
const committed = (path: string): string => {
  const text = readText(process.cwd(), path)
  expect(Result.isSuccess(text), path).toBe(true)
  return Result.isSuccess(text) ? text.success : ""
}

const list = committed(controlsRequiredPath)
const r6 = "Heald.Examples.R6_leftRecursion"

/** The header of the small texts below, which stand in for Heald/Examples.lean. */
const standInHeader = "import Heald.Parser"
/** `placementOf` for a text with the stand-in's header. */
const placeStandIn = (text: string, path: string, parsed: Parsed): Result.Result<Placement, string> => placementOf(text, path, parsed, standInHeader)
/** `placementFromJson` for a text with the stand-in's header. */
const readStandIn = (text: string, path: string, json: string, jsonPath: string): Result.Result<Placement, string> =>
  placementFromJson(text, path, json, jsonPath, standInHeader)

describe("dossier/controls-required.txt", () => {
  it("reads the committed list: fifteen controls under Heald.Examples (the twin)", () => {
    const names = readControls(list)
    expect(Result.isSuccess(names)).toBe(true)
    expect(Result.isSuccess(names) ? names.success : []).toHaveLength(15)
  })

  it.each([
    { name: "Heald.R3_undefinedStart" },
    { name: "Heald.ExamplesR3_undefinedStart" },
    { name: "Heald.Theorems.R3_undefinedStart" },
  ])("fails on $name, a name outside Heald.Examples (controls_namespace)", ({ name }) => {
    const copy = list.replace("Heald.Examples.R3_undefinedStart\n", `${name}\n`)
    expect(copy).not.toBe(list)
    expect(readControls(copy)).toEqual(Result.fail(`dossier/controls-required.txt: line 3 is ${name}, which is not under Heald.Examples`))
  })

  it("fails on a repeated line with readRequired's message (the reader the stage's controls_list_wiring runs through)", () => {
    expect(readControls(repeatFixture(list))).toEqual(
      Result.fail("dossier/controls-required.txt: line 2 repeats line 1: Heald.Examples.R1_duplicateRule"),
    )
  })
})

// Task T02g, ruling C1: the stage reads each probe's status from the file
// proofs/probes.sh writes, and passes it to --verdict as text.
describe("a probe's exit status", () => {
  it.each(["0", "1", "3", "134"])("reads %s as a number (twin)", (text) => {
    expect(exitStatusOf(text)).toEqual(Result.succeed(Number(text)))
  })

  it.each(["", "none", " 0", "0\n", "-1", "1.5", "0x1"])("refuses %j, which is not a decimal number", (text) => {
    expect(exitStatusOf(text)).toEqual(
      Result.fail(`the exit status ${JSON.stringify(text)} is not a number; the probe did not run to its end`),
    )
  })
})

// Task T02g, ruling C2: the real probe puts Modules.lean before the tools
// and runs the comparison with the search once, as an argument of runAll,
// so that it receives the very value runAll judges (owner ruling R13).
describe("the real controls probe", () => {
  const probe = probeOf("real", "tmp", controlsRequiredPath)
  const text = Result.isSuccess(probe) ? probe.success : ""

  it("puts the shared read before the traversal and the five checks", () => {
    const modules = text.indexOf("namespace HealdFunctions.Modules\n")
    const functions = text.indexOf("namespace HealdFunctions\n")
    const controls = text.indexOf("namespace HealdControls\n")
    expect([modules >= 0, functions > modules, controls > functions]).toEqual([true, true, true])
  })

  // Owner ruling R13: the comparison is an argument of runAll itself, so it
  // receives the very constants the checks judge.
  it("compares what runAll judges with the search once, as an argument of runAll", () => {
    expect(text.split("(checkRead := true)").length).toBe(2)
    const calls = text.split("\n").filter((line) => line.includes("HealdControls.runAll "))
    expect(calls.map((line) => line.trimStart().startsWith("HealdControls.runAll ") && line.endsWith(" (checkRead := true)"))).toEqual([true])
  })
})

describe("a must-fail fixture's verdict", () => {
  const line = `controls: ${r6} is required by dossier/controls-required.txt but is not a public theorem of Heald.Examples`
  const expected = [{ kind: "exact", line }] as const
  const located = (message: string): string => `/tmp/Examples.lean:300:0: error: ${message}`

  it("holds when the log has the diagnostic, as Lean prints and repeats it (the twin)", () => {
    const log = `${line}\n${located(line)}\n`
    expect(diagnosticsIn(log)).toEqual([line])
    expect(failureProblems("deleted", log, expected)).toEqual([])
  })

  it("fails when the log lacks the diagnostic", () => {
    expect(failureProblems("deleted", `${located("unknown constant")}\n`, expected)).toEqual([
      "controls: deleted: an error that is not the check's: /tmp/Examples.lean:300: unknown constant",
      "controls: deleted: Lean reported 0 errors from the check; expected one",
      "controls: deleted: its log holds 0 distinct diagnostics; expected 1",
      `controls: deleted: its log lacks ${JSON.stringify(line)}`,
    ])
  })

  it("fails when the log also has another diagnostic", () => {
    const other = "controls: Heald.Examples.gR6 is declared in Heald.Examples but no control's type or value reaches it"
    expect(failureProblems("deleted", `${line}\n${other}\n${located(line)}\n${other}\n`, expected)).toEqual([
      "controls: deleted: its log holds 2 distinct diagnostics; expected 1",
      `controls: deleted: a diagnostic it does not expect: ${other}`,
    ])
  })

  it("fails on the diagnostic with a suffix", () => {
    const suffixed = `${line}, and more`
    expect(failureProblems("deleted", `${suffixed}\n${located(suffixed)}\n`, expected)).toEqual([
      `controls: deleted: its log lacks ${JSON.stringify(line)}`,
      `controls: deleted: a diagnostic it does not expect: ${suffixed}`,
    ])
  })

  it("fails when an unrelated Lean error, named or not, comes with the diagnostic", () => {
    const log = `${line}\n${located(line)}\n/tmp/Examples.lean:12:4: error(lean.unknownIdentifier): Unknown identifier \`gR6\`\n`
    expect(failureProblems("deleted", log, expected)).toEqual([
      "controls: deleted: an error that is not the check's: /tmp/Examples.lean:12: Unknown identifier `gR6`",
    ])
  })

  it("fails when the check's error is reported twice", () => {
    expect(failureProblems("deleted", `${located(line)}\n${located(line)}\n`, expected)).toEqual([
      "controls: deleted: Lean reported 2 errors from the check; expected one",
    ])
  })

  describe("for native", () => {
    const native = [{ kind: "axiom", control: r6, fragment: "_native" }] as const
    const axiomLine = (axiom: string): string =>
      `controls: ${r6} depends on the axiom ${axiom}, which is not propext, Classical.choice or Quot.sound`

    it("holds when one diagnostic names R6 and a _native axiom (the twin)", () => {
      const diagnostic = axiomLine("Heald.Examples.R6_leftRecursion._native.decide.ax_1_1")
      expect(failureProblems("native", `${diagnostic}\n${located(diagnostic)}\n`, native)).toEqual([])
    })

    it("fails when the axiom named is not _native, though another line holds _native", () => {
      const diagnostic = axiomLine("Lean.ofReduceBool")
      const log = `${diagnostic}\n${located(diagnostic)}\n_native appears here\n`
      expect(failureProblems("native", log, native)).toEqual([
        `controls: native: its log lacks the axioms check's line for ${r6} with an axiom whose name holds "_native"`,
        `controls: native: a diagnostic it does not expect: ${diagnostic}`,
      ])
    })

    it("fails when the _native axiom belongs to another control", () => {
      const diagnostic = `controls: Heald.Examples.R7_conflict depends on the axiom R7._native.decide.ax_1_1, which is not propext, Classical.choice or Quot.sound`
      expect(failureProblems("native", `${located(diagnostic)}\n`, native)).toHaveLength(2)
    })
  })

  it("holds for the kernel's prefix with the kernel's message after it, and fails on the bare prefix", () => {
    const start = `controls: the kernel rejects ${r6}:`
    const kernel = [{ kind: "prefix", start }] as const
    const full = `${start} (kernel) declaration type mismatch`
    expect(failureProblems("kernel", `${located(full)}\n  more\n`, kernel)).toEqual([])
    expect(failureProblems("kernel", `${located(start)}\n`, kernel)).toHaveLength(2)
  })
})

describe("a statement fixture's digest verdict", () => {
  const text = (name: string, body: string): { readonly name: string; readonly text: string } => ({ name, text: body })
  const r5 = "Heald.Examples.R5_unreachableRule"
  const before = [text(r5, "five"), text(r6, "six")]

  it("holds when T02c's comparison names exactly R6's digest as changed (the twin)", () => {
    expect(digestProblems("reversed", before, [text(r5, "five"), text(r6, "six reversed")], "a.json", "b.json")).toEqual([])
  })

  it("fails when no digest changed", () => {
    expect(digestProblems("reversed", before, before, "a.json", "b.json")).toEqual([
      `controls: reversed: the digests that changed are []; expected exactly [${r6}]`,
    ])
  })

  it("fails when another digest changed too", () => {
    expect(digestProblems("reversed", before, [text(r5, "five changed"), text(r6, "six reversed")], "a.json", "b.json")[0]).toBe(
      `controls: reversed: the digests that changed are [${r5}, ${r6}]; expected exactly [${r6}]`,
    )
  })
})

/**
 * A stand-in for Lean's parse of a small text of Examples.lean, for the
 * TypeScript side alone: the header, each command's range, and for each
 * declaration its name and the ranges of its name and its value, as
 * proofs/tools/Commands.lean reports them. The stage runs the same code on
 * Lean's own parse of the committed file and its variants.
 */
const mini = {
  head: "import Heald.Parser\n\nnamespace Heald.Examples\n\n",
  declarations: [
    "abbrev G := Grammar Char Char Nat",
    "def gR1 : G := one",
    "def gR6 : G := six",
    "def cycleOf : CheckResult → Option (List NodeId) := project",
    "theorem R6_leftRecursion :\n    cycleOf (check gR6) = some [] ",
    "def gR7 : G := seven",
    "theorem R7_conflict : conflictOf (check gR7) = none := by decide",
    "def gR8 : G := eight",
  ],
} as const

/** The text of the small Examples.lean with R6's value `value`. */
const miniText = (value: string): string =>
  `${mini.head}${mini.declarations.map((d) => (d.startsWith("theorem R6_leftRecursion") ? `${d}${value}` : d)).join("\n")}\n\nend Heald.Examples\n`

/** Lean's position of an offset: a line from 1 and a column in code points from 0. */
const position = (text: string, offset: number): ReadonlyArray<number> => {
  const lines = text.slice(0, offset).split("\n")
  return [lines.length, Array.from(lines.at(-1) ?? "").length]
}

/** The range Lean would report for `[start, end)`. */
const rangeOf = (text: string, start: number, end: number): ReadonlyArray<number> => [...position(text, start), ...position(text, end)]

/** The stand-in parse of `text`, a miniText, as the JSON Commands.lean writes: one entry, with R6's whole range ending at `r6End` when given. */
const miniJson = (text: string, r6End?: number): ReadonlyArray<Record<string, unknown>> => {
  const header = { kind: "Lean.Parser.Module.header", range: rangeOf(text, 0, "import Heald.Parser".length) }
  const namespaceAt = text.indexOf("namespace")
  const declarations = mini.declarations.map((d) => {
    const start = text.indexOf(d.slice(0, 20))
    const name = d.split(/\s+/u)[1] ?? ""
    const end = d.startsWith("theorem R6_leftRecursion") ? (r6End ?? text.indexOf("\ndef gR7")) : start + d.length
    const value = text.indexOf(":=", start + d.indexOf(name) + name.length)
    return {
      variant: "declaration",
      kind: "Lean.Parser.Command.declaration",
      range: rangeOf(text, start, end),
      name,
      declaration: d.startsWith("theorem") ? theoremKind : d.startsWith("abbrev") ? "Lean.Parser.Command.abbrev" : "Lean.Parser.Command.definition",
      id: rangeOf(text, start + d.indexOf(name), start + d.indexOf(name) + name.length),
      value: rangeOf(text, value, end),
    }
  })
  const endAt = text.indexOf("end Heald.Examples")
  const commands = [
    { variant: "plain", kind: "Lean.Parser.Command.namespace", range: rangeOf(text, namespaceAt, namespaceAt + "namespace Heald.Examples".length) },
    ...declarations,
    { variant: "plain", kind: "Lean.Parser.Command.end", range: rangeOf(text, endAt, endAt + "end Heald.Examples".length) },
  ]
  return [{ path: "Examples.lean", header, commands, literals: [], messages: [], complete: true }]
}

/**
 * The stand-in parse of `text` as `readParses` reads it, or a failed test.
 * With `r6End`, R6's span and value end there, as a line rule would end
 * them: `readParses` refuses that parse, since the rest of R6 then lies
 * in no command, so it is built from the read parse by hand, for the
 * stage's own span checks downstream.
 */
const miniParse = (text: string, r6End?: number): Parsed => {
  const decoded = readParses(JSON.stringify(miniJson(text)), "parse.json", onlySource("Examples.lean", text))
  expect(Result.isFailure(decoded) ? decoded.failure : "decoded").toBe("decoded")
  const [parsed] = Result.isSuccess(decoded) ? decoded.success : []
  expect(parsed).toBeDefined()
  const read = parsed ?? { path: "", header: { kind: "", range: undefined }, commands: [], literals: [], messages: [], complete: false }
  if (r6End === undefined) return read
  const cut = readParses(JSON.stringify(miniJson(text, r6End)), "parse.json", onlySource("Examples.lean", text))
  expect(Result.isFailure(cut) ? cut.failure : "read").toMatch(/^parse\.json: Lean's parse of Examples\.lean places code in no command, between command 6 and command 7: /u)
  const ending = (range: ReadonlyArray<number> | undefined): ReadonlyArray<number> => [...(range ?? []).slice(0, 2), ...position(text, r6End)]
  return {
    ...read,
    commands: read.commands.map((command) =>
      command.name === "R6_leftRecursion" ? { ...command, range: ending(command.range), value: ending(command.value) } : command,
    ),
  }
}

/** The placement of a miniText under its stand-in parse, or a failed test. */
const placed = (text: string, r6End?: number): Placement => {
  const placement = placeStandIn(text, "Examples.lean", miniParse(text, r6End))
  expect(Result.isSuccess(placement)).toBe(true)
  return Result.isSuccess(placement) ? placement.success : { header: { start: 0, end: 0 }, commands: [], declarations: [], end: { start: 0, end: 0 } }
}

const values = {
  committed: ":= by decide",
  line_comment: ":= by\n-- a comment in column 0\n  decide",
  block_comment: ":= by\n/- a comment in column 0 -/\n  decide",
  symm: ":= by\n  apply Eq.symm\n  decide",
  by_column_zero: ":=\nby\n  decide",
  rfl: ":= by rfl",
} as const

/** Each value's mini text with its stand-in placement. */
const placedSources = (): Readonly<Record<string, PlacedSource>> =>
  Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { text: miniText(value), placement: placed(miniText(value)) }]))

describe("Lean's placement of Examples.lean", () => {
  const text = miniText(values.line_comment)
  /** The second command of a parse, `abbrev G`. */
  const secondOf = (p: Parsed): Node => p.commands[1] ?? { kind: "missing", range: undefined }

  it("reads R6 from its first token through the last token Lean gives it, a column-0 comment included", () => {
    const r6Placed = placed(text).declarations.find((d) => d.name === "R6_leftRecursion")
    expect(r6Placed === undefined ? "" : text.slice(r6Placed.start, r6Placed.end)).toBe(`${mini.declarations[4]}${values.line_comment}`)
    expect(r6Placed === undefined ? "" : text.slice(r6Placed.value.start, r6Placed.value.end)).toBe(values.line_comment)
  })

  it.each([
    { label: "a parser message", change: (p: Parsed): Parsed => ({ ...p, messages: ["unexpected token"] }), message: "Examples.lean: Lean's parser: unexpected token" },
    { label: "an incomplete parse", change: (p: Parsed): Parsed => ({ ...p, complete: false }), message: "Examples.lean: Lean's parse did not reach the end of the input" },
    {
      label: "a range outside the text",
      change: (p: Parsed): Parsed => ({ ...p, commands: [...p.commands.slice(0, 1), { ...secondOf(p), range: [900, 0, 901, 0] }, ...p.commands.slice(2)] }),
      message: "Examples.lean: Lean's parse places command 2 outside the text",
    },
    {
      label: "a declaration without its value's range",
      change: (p: Parsed): Parsed => ({ ...p, commands: [...p.commands.slice(0, 1), { ...secondOf(p), value: undefined }, ...p.commands.slice(2)] }),
      message: "Examples.lean: Lean's parse places command 2, G, without the range of its name or its value",
    },
    { label: "no end command last", change: (p: Parsed): Parsed => ({ ...p, commands: p.commands.slice(0, -1) }), message: "Examples.lean: Lean's parse does not end with an `end` command" },
  ])("fails closed, naming the file, on $label", ({ change, message }) => {
    expect(placeStandIn(text, "Examples.lean", change(miniParse(text)))).toEqual(Result.fail(message))
  })

  describe("the parse output's shape, decoded by one strict Schema (mxot9xw4-h1dmmw F1, ruling R23)", () => {
    const jsonPath = "proofs/.tmp/parse.json"
    const malformed = `${malformedParse(jsonPath)}: `
    const examplesPlan: Plan = { imports: ["import Heald.Parser"], commands: [] }

    /** Whether `value` is a JSON object (not null, not an array). */
    const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)
    /** The stand-in parse output of `text`, built afresh, with its one entry edited. */
    const entryEdited = (edit: (entry: Record<string, unknown>) => unknown): unknown => miniJson(text).map((entry) => edit({ ...entry }))
    /** The entry without `key`. */
    const omitted = (entry: Record<string, unknown>, key: string): Record<string, unknown> => Object.fromEntries(Object.entries(entry).filter(([k]) => k !== key))
    /** The stand-in output with the command at `index` (the namespace is 0, `abbrev G` 1) edited; the edit must reach a command. */
    const commandEdited = (index: number, edit: (command: Record<string, unknown>) => unknown): unknown =>
      entryEdited((entry) => {
        const commands: ReadonlyArray<unknown> = Array.isArray(entry.commands) ? entry.commands : []
        const target = commands[index]
        expect(isRecord(target)).toBe(true)
        return { ...entry, commands: commands.map((command, i) => (i === index && isRecord(command) ? edit({ ...command }) : command)) }
      })

    /** What the controls stage's reader gives `json`, written as JSON text. */
    const stage = (json: unknown): Result.Result<Placement, string> => readStandIn(text, "Examples.lean", JSON.stringify(json), jsonPath)
    /** What the command comparator's reader gives `json`, written as JSON text. */
    const comparator = (json: unknown): ReadonlyArray<string> => compareJson("Examples.lean", text, JSON.stringify(json), jsonPath, examplesPlan)

    /** Asserts both consumers fail closed on `json` with one decode failure that names the file, the same from each. */
    const failsThroughBoth = (json: unknown): void => {
      const placed = stage(json)
      const compared = comparator(json)
      const failure = Result.isFailure(placed) ? placed.failure : "the stage read it"
      expect(failure.startsWith(malformed), failure).toBe(true)
      expect(compared).toEqual([failure])
    }

    it("reads the genuine stand-in parse through both consumers (the twin)", () => {
      expect(Result.isSuccess(stage(miniJson(text)))).toBe(true)
      expect(comparator(miniJson(text))[0]).toBe("Examples.lean:3: Lean parses command 1 as `Lean.Parser.Command.namespace`; C2 lists only 0 commands")
    })

    it("reads `commands: []` as no commands, not as a malformed field (the twin)", () => {
      const bare = "import Heald.Parser\n"
      const empty = [{ path: "Bare.lean", header: { kind: "Lean.Parser.Module.header", range: [1, 0, 1, 19] }, commands: [], literals: [], messages: [], complete: true }]
      expect(compareJson("Bare.lean", bare, JSON.stringify(empty), jsonPath, examplesPlan)).toEqual([])
      expect(readStandIn(bare, "Bare.lean", JSON.stringify(empty), jsonPath)).toEqual(Result.fail("Bare.lean: Lean's parse does not end with an `end` command"))
    })

    it("reports a command the plan lacks when `commands` holds it, as the review's open Nat case (the twin)", () => {
      const opened = "import Heald.Parser\nopen Nat\n"
      const json = [
        {
          path: "Opened.lean",
          header: { kind: "Lean.Parser.Module.header", range: [1, 0, 1, 19] },
          commands: [{ variant: "plain", kind: "Lean.Parser.Command.open", range: [2, 0, 2, 8] }],
          literals: [],
          messages: [],
          complete: true,
        },
      ]
      expect(compareJson("Opened.lean", opened, JSON.stringify(json), jsonPath, examplesPlan)).toEqual([
        "Opened.lean:2: Lean parses command 1 as `Lean.Parser.Command.open`; C2 lists only 0 commands",
      ])
    })

    it("reads a well-formed message and reports it through both consumers (the twin)", () => {
      const json = entryEdited((entry) => ({ ...entry, messages: ["unexpected token"] }))
      expect(stage(json)).toEqual(Result.fail("Examples.lean: Lean's parser: unexpected token"))
      expect(comparator(json)).toEqual(["Examples.lean: Lean's parser: unexpected token"])
    })

    const fields = ["path", "header", "commands", "literals", "messages", "complete"] as const
    it.each(fields.flatMap((field) => [
      { field, label: "omitted", edit: (entry: Record<string, unknown>): unknown => omitted(entry, field) },
      { field, label: "null", edit: (entry: Record<string, unknown>): unknown => ({ ...entry, [field]: null }) },
      { field, label: "an object", edit: (entry: Record<string, unknown>): unknown => ({ ...entry, [field]: {} }) },
      { field, label: "a number", edit: (entry: Record<string, unknown>): unknown => ({ ...entry, [field]: 42 }) },
    ]))("fails closed through both consumers when `$field` is $label", ({ edit }) => {
      failsThroughBoth(entryEdited(edit))
    })

    it.each([
      { label: "the output an object", json: {} },
      { label: "the output null", json: null },
      { label: "an entry null", json: [null] },
      { label: "an entry with a field Commands.lean does not write", json: entryEdited((entry) => ({ ...entry, extra: true })) },
      { label: "a number among the messages", json: entryEdited((entry) => ({ ...entry, messages: [42] })) },
      { label: "a string in place of the messages", json: entryEdited((entry) => ({ ...entry, messages: "x" })) },
      { label: "a number after a message", json: entryEdited((entry) => ({ ...entry, messages: ["unexpected token", 42] })) },
      { label: "an empty message", json: entryEdited((entry) => ({ ...entry, messages: [""] })) },
      { label: "an empty path", json: entryEdited((entry) => ({ ...entry, path: "" })) },
      { label: "a string for complete", json: entryEdited((entry) => ({ ...entry, complete: "true" })) },
      { label: "the header without its kind", json: entryEdited((entry) => ({ ...entry, header: { range: [1, 0, 1, 19] } })) },
      { label: "the header without its range", json: entryEdited((entry) => ({ ...entry, header: { kind: "Lean.Parser.Module.header" } })) },
      { label: "a literal without its range", json: entryEdited((entry) => ({ ...entry, literals: [{ kind: "str" }] })) },
      { label: "a literal with a null range", json: entryEdited((entry) => ({ ...entry, literals: [{ kind: "str", range: null }] })) },
    ])("fails closed through both consumers on $label", ({ json }) => {
      failsThroughBoth(json)
    })

    it.each([
      { label: "a plain command without its kind", index: 0, edit: (command: Record<string, unknown>): unknown => omitted(command, "kind") },
      { label: "a plain command without its range", index: 0, edit: (command: Record<string, unknown>): unknown => omitted(command, "range") },
      { label: "a plain command with a number for its kind", index: 0, edit: (command: Record<string, unknown>): unknown => ({ ...command, kind: 42 }) },
      { label: "a plain command with an empty kind", index: 0, edit: (command: Record<string, unknown>): unknown => ({ ...command, kind: "" }) },
      { label: "a plain command with a null range", index: 0, edit: (command: Record<string, unknown>): unknown => ({ ...command, range: null }) },
      { label: "a command that is null", index: 0, edit: (): unknown => null },
      { label: "a command that is an array", index: 0, edit: (): unknown => [] },
      ...(["name", "declaration", "id", "value"] as const).flatMap((field) => [
        { label: `a declaration without its ${field}`, index: 1, edit: (command: Record<string, unknown>): unknown => omitted(command, field) },
        { label: `a declaration with a null ${field}`, index: 1, edit: (command: Record<string, unknown>): unknown => ({ ...command, [field]: null }) },
        { label: `a declaration with a number for its ${field}`, index: 1, edit: (command: Record<string, unknown>): unknown => ({ ...command, [field]: 7 }) },
      ]),
      { label: "a declaration with a field Commands.lean does not write", index: 1, edit: (command: Record<string, unknown>): unknown => ({ ...command, extra: 1 }) },
    ])("fails closed through both consumers on $label", ({ index, edit }) => {
      failsThroughBoth(commandEdited(index, edit))
    })

    /** A command without the four fields only the `declaration` variant has. */
    const bare = (command: Record<string, unknown>): Record<string, unknown> =>
      Object.fromEntries(Object.entries(command).filter(([k]) => !["name", "declaration", "id", "value"].includes(k)))

    it.each([
      { label: "a declaration with all four declaration fields removed", index: 1, edit: bare },
      {
        label: "a bare declaration tagged plain", index: 1,
        edit: (c: Record<string, unknown>): unknown =>
          ({ ...bare(c), variant: "plain" }),
      },
      {
        label: "a bare declaration tagged type", index: 1,
        edit: (c: Record<string, unknown>): unknown =>
          ({ ...bare(c), variant: "type" }),
      },
      {
        label: "a bare declaration with no tag", index: 1,
        edit: (c: Record<string, unknown>): unknown =>
          omitted(bare(c), "variant"),
      },
      { label: "a declaration without its tag", index: 1, edit: (c: Record<string, unknown>): unknown => omitted(c, "variant") },
      { label: "a declaration with an unknown tag", index: 1, edit: (c: Record<string, unknown>): unknown => ({ ...c, variant: "other" }) },
      { label: "a declaration with a null tag", index: 1, edit: (c: Record<string, unknown>): unknown => ({ ...c, variant: null }) },
      { label: "a declaration tagged plain with its fields", index: 1, edit: (c: Record<string, unknown>): unknown => ({ ...c, variant: "plain" }) },
      {
        label: "a declaration with a bogus kind", index: 1,
        edit: (c: Record<string, unknown>): unknown =>
          ({ ...c, declaration: "bogus" }),
      },
      {
        label: "a declaration with an inductive kind", index: 1,
        edit: (c: Record<string, unknown>): unknown =>
          ({ ...c, declaration: "Lean.Parser.Command.inductive" }),
      },
      { label: "a declaration whose command kind is bogus", index: 1, edit: (c: Record<string, unknown>): unknown => ({ ...c, kind: "bogus" }) },
      { label: "a declaration whose command kind is a namespace", index: 1, edit: (c: Record<string, unknown>): unknown => ({ ...c, kind: "Lean.Parser.Command.namespace" }) },
      {
        label: "a type command whose declaration kind is a theorem",
        index: 1,
        edit: (c: Record<string, unknown>): unknown => ({ ...bare(c), variant: "type", declaration: "Lean.Parser.Command.theorem" }),
      },
      { label: "a type command with a bogus declaration kind", index: 1, edit: (c: Record<string, unknown>): unknown => ({ ...bare(c), variant: "type", declaration: "bogus" }) },
      {
        label: "a type command with a name",
        index: 1,
        edit: (c: Record<string, unknown>): unknown => ({ ...bare(c), variant: "type", declaration: "Lean.Parser.Command.inductive", name: "G" }),
      },
      {
        label: "a type command of another command kind",
        index: 1,
        edit: (c: Record<string, unknown>): unknown => ({ ...bare(c), variant: "type", kind: "Lean.Parser.Command.namespace", declaration: "Lean.Parser.Command.inductive" }),
      },
      { label: "a plain command with a declaration kind", index: 0, edit: (c: Record<string, unknown>): unknown => ({ ...c, kind: "Lean.Parser.Command.declaration" }) },
      {
        label: "a plain command with a declaration's own kind",
        index: 0,
        edit: (c: Record<string, unknown>): unknown => ({ ...c, kind: "Lean.Parser.Command.theorem" }),
      },
      { label: "a plain command with an unknown kind", index: 0, edit: (c: Record<string, unknown>): unknown => ({ ...c, kind: "bogus" }) },
      {
        label: "a plain command with a declaration field",
        index: 0,
        edit: (c: Record<string, unknown>): unknown => ({ ...c, declaration: "Lean.Parser.Command.theorem" }),
      },
      { label: "a plain command without its tag", index: 0, edit: (c: Record<string, unknown>): unknown => omitted(c, "variant") },
      { label: "a plain command with an unknown tag", index: 0, edit: (c: Record<string, unknown>): unknown => ({ ...c, variant: "bogus" }) },
      { label: "a plain command tagged declaration", index: 0, edit: (c: Record<string, unknown>): unknown => ({ ...c, variant: "declaration" }) },
    ])("fails closed through both consumers on $label (mxozfqlt-ss4swa F1)", ({ index, edit }) => {
      failsThroughBoth(commandEdited(index, edit))
    })

    it("reads a type command, an inductive with only its declaration kind, through both consumers (the twin)", () => {
      const json = commandEdited(1, (c) => ({ ...bare(c), variant: "type", declaration: "Lean.Parser.Command.inductive" }))
      const placement = stage(json)
      expect(Result.isSuccess(placement) ? "placed" : placement.failure).toBe("placed")
      expect(Result.isSuccess(placement) ? placement.success.declarations.map((d) => d.name) : []).not.toContain("G")
      expect(comparator(json)[0]).toBe("Examples.lean:3: Lean parses command 1 as `Lean.Parser.Command.namespace`; C2 lists only 0 commands")
    })

    it("lists, as plain kinds and the declaration kind, every command kind C2's comparator plans", () => {
      const planned = Object.entries(leanKind).filter(([key]) => key !== "header" && key !== "declaration").map(([, kind]) => kind)
      expect(planned.filter((kind) => !plainCommandKinds.some((plain) => plain === kind))).toEqual([])
      expect(leanKind.declaration).toBe(declarationCommandKind)
    })

    it.each([
      { label: "a non-number among five entries", range: [1, "junk", 0, 1, 19] },
      { label: "five numbers", range: [1, 0, 1, 19, 0] },
      { label: "three numbers", range: [1, 0, 1] },
      { label: "a numeric string", range: [1, 0, 1, "19"] },
      { label: "an object", range: { 0: 1, 1: 0, 2: 1, 3: 19 } },
    ])("fails closed through both consumers on a header range of $label", ({ range }) => {
      failsThroughBoth(entryEdited((entry) => ({ ...entry, header: { kind: "Lean.Parser.Module.header", range } })))
    })

    it.each([
      { label: "a fractional column", range: [1, 0, 1, 19.5], number: "19.5" },
      { label: "a fractional line", range: [1.5, 0, 1, 19], number: "1.5" },
      { label: "a negative column", range: [1, -1, 1, 19], number: "-1" },
    ])("fails closed through both consumers on a header range of $label, by how the raw JSON writes the number (ruling R29, item 3)", ({ range, number }) => {
      const raw = JSON.stringify(entryEdited((entry) => ({ ...entry, header: { kind: "Lean.Parser.Module.header", range } })))
      const message = `${jsonPath}: Lean's parse writes the number ${number}; every number in it must be a plain non-negative integer of at most 9007199254740991`
      expect(readStandIn(text, "Examples.lean", raw, jsonPath)).toEqual(Result.fail(refusal(message, raw)))
      expect(compareJson("Examples.lean", text, raw, jsonPath, examplesPlan)).toEqual([refusal(message, raw)])
    })

    /** Asserts both consumers, given the raw JSON text `raw`, fail closed with exactly `message`. */
    const rawFailsWith = (raw: string, message: string): void => {
      expect(readStandIn(text, "Examples.lean", raw, jsonPath)).toEqual(Result.fail(refusal(message, raw)))
      expect(compareJson("Examples.lean", text, raw, jsonPath, examplesPlan)).toEqual([refusal(message, raw)])
    }
    /** The genuine stand-in parse as JSON text. */
    const genuine = JSON.stringify(miniJson(text))
    /** `genuine` with `anchor`, which must occur exactly once, replaced by `replacement`. */
    const rawEdited = (anchor: string, replacement: string): string => {
      expect(genuine.split(anchor).length).toBe(2)
      return genuine.replace(anchor, replacement)
    }

    describe("repeated keys in the raw JSON (mxp108sr-9jxiy1 F1, ruling R28)", () => {
      it("reads the genuine raw parse through both consumers (the twin)", () => {
        expect(Result.isSuccess(readStandIn(text, "Examples.lean", genuine, jsonPath))).toBe(true)
        expect(compareJson("Examples.lean", text, genuine, jsonPath, examplesPlan)[0]).toBe(
          "Examples.lean:3: Lean parses command 1 as `Lean.Parser.Command.namespace`; C2 lists only 0 commands",
        )
      })

      it("fails closed through both consumers on the review's repeated `messages`, which JSON.parse would read as no message", () => {
        rawFailsWith(
          rawEdited('"messages":[]', '"messages":["Lean logged an error"],"messages":[]'),
          `${jsonPath}: item 1 repeats the key "messages"; JSON.parse would keep only the last`,
        )
      })

      it("fails closed through both consumers on a key repeated inside a command object", () => {
        rawFailsWith(
          rawEdited('"kind":"Lean.Parser.Command.namespace"', '"kind":"Lean.Parser.Command.open","kind":"Lean.Parser.Command.namespace"'),
          `${jsonPath}: an object at depth 4 repeats the key "kind"; JSON.parse would keep only the last`,
        )
      })
    })

    describe("every span checked against its source (mxp108sr-9jxiy1 F2, ruling R28)", () => {
      const lineCount = text.split("\n").length
      const parse = miniParse(text)
      const at = `${jsonPath}: Lean's parse of Examples.lean places`
      /** The range a decoded field holds, or a failed test. */
      const decodedRange = (range: ReadonlyArray<number> | undefined): ReadonlyArray<number> => {
        expect(range).toBeDefined()
        return range ?? []
      }
      const r6 = 5
      const r6Value = decodedRange(parse.commands[r6]?.value)
      const r6Range = decodedRange(parse.commands[r6]?.range)
      const gR1Id = decodedRange(parse.commands[2]?.id)
      const abbrevRange = decodedRange(parse.commands[1]?.range)
      /** A range as the reader's messages show it. */
      const shown = (range: ReadonlyArray<number>): string => `[${range.join(", ")}]`
      /** The stand-in output, as JSON text, with command `index` edited. */
      const commandRaw = (index: number, edit: (command: Record<string, unknown>) => unknown): string => JSON.stringify(commandEdited(index, edit))
      /** The stand-in output, as JSON text, with `literals` set. */
      const literalsRaw = (literals: ReadonlyArray<unknown>): string => JSON.stringify(entryEdited((entry) => ({ ...entry, literals })))

      const pastEnd = [lineCount + 1, 0, lineCount + 1, 3]
      const valuePastEnd = [r6Value[0] ?? 0, r6Value[1] ?? 0, lineCount + 2, 0]
      const lacks = (line: number): string => `on line ${String(line)}, which the text lacks: its lines are 1 to ${String(lineCount)}`

      it.each([
        {
          label: "a name range on line 0",
          raw: (): string => commandRaw(r6, (c) => ({ ...c, id: [0, 0, 0, 5] })),
          message: `${at} the name of command 6 at [0, 0, 0, 5] ${lacks(0)}`,
        },
        {
          label: "a value range past the end of the source",
          raw: (): string => commandRaw(r6, (c) => ({ ...c, value: valuePastEnd })),
          message: `${at} the value of command 6 at ${shown(valuePastEnd)} ${lacks(lineCount + 2)}`,
        },
        {
          label: "a literal past the end of the source",
          raw: (): string => literalsRaw([{ kind: "str", range: pastEnd }]),
          message: `${at} literal 1 at ${shown(pastEnd)} ${lacks(lineCount + 1)}`,
        },
        {
          label: "a header past the end of the source",
          raw: (): string => JSON.stringify(entryEdited((entry) => ({ ...entry, header: { kind: "Lean.Parser.Module.header", range: pastEnd } }))),
          message: `${at} the header at ${shown(pastEnd)} ${lacks(lineCount + 1)}`,
        },
        {
          label: "a column past its line's length",
          raw: (): string => commandRaw(0, (c) => ({ ...c, range: [3, 0, 3, 99] })),
          message: `${at} command 1 at [3, 0, 3, 99] at column 99 of line 3, past its 24 code points`,
        },
        {
          label: "a start after its end",
          raw: (): string => commandRaw(0, (c) => ({ ...c, range: [3, 10, 3, 2] })),
          message: `${at} command 1 at [3, 10, 3, 2] with its start after its end`,
        },
        {
          label: "a name range outside its declaration",
          raw: (): string => commandRaw(r6, (c) => ({ ...c, id: gR1Id })),
          message: `${at} the name of command 6 at ${shown(gR1Id)}, outside the command at ${shown(r6Range)}`,
        },
        {
          label: "a value range outside its declaration",
          raw: (): string => commandRaw(2, (c) => ({ ...c, value: r6Value })),
          message: `${at} the value of command 3 at ${shown(r6Value)}, outside the command at ${shown(decodedRange(parse.commands[2]?.range))}`,
        },
        {
          label: "overlapping commands",
          raw: (): string => commandRaw(2, (c) => ({ ...c, range: abbrevRange })),
          message: `${at} command 3 at ${shown(abbrevRange)}, which starts before the end of command 2`,
        },
        {
          label: "a command that starts inside the header",
          raw: (): string => commandRaw(0, (c) => ({ ...c, range: [1, 7, 3, 24] })),
          message: `${at} command 1 at [1, 7, 3, 24], which starts before the end of the header`,
        },
        {
          label: "a literal inside no command",
          raw: (): string => literalsRaw([{ kind: "str", range: [1, 0, 1, 6] }]),
          message: `${at} literal 1 at [1, 0, 1, 6], inside no command`,
        },
      ])("fails closed through both consumers on $label", ({ raw, message }) => {
        rawFailsWith(raw(), message)
      })

      it("reads a literal inside a command through both consumers (the twin)", () => {
        // gR1's value `one` as `"S"`, of the same length, so every range of the stand-in parse still fits.
        const quoted = text.replace("def gR1 : G := one", 'def gR1 : G := "S"')
        const at = quoted.indexOf('"S"')
        const raw = literalsRaw([{ kind: "str", range: rangeOf(quoted, at, at + 3) }])
        expect(Result.isSuccess(readStandIn(quoted, "Examples.lean", raw, jsonPath))).toBe(true)
        expect(compareJson("Examples.lean", quoted, raw, jsonPath, examplesPlan)).toEqual([
          "Examples.lean:3: Lean parses command 1 as `Lean.Parser.Command.namespace`; C2 lists only 0 commands",
          "Examples.lean:6: Lean parses a `str` literal; only Heald/Attr.lean may hold one",
        ])
      })

      it("fails closed through both consumers on a `str` literal whose span covers a name", () => {
        rawFailsWith(literalsRaw([{ kind: "str", range: gR1Id }]), `${at} literal 1 at ${shown(gR1Id)}, whose text "gR1" is not a \`str\` literal`)
      })

      it("fails closed on an entry whose source the reader was not given", () => {
        const raw = JSON.stringify(entryEdited((entry) => ({ ...entry, path: "Other.lean" })))
        rawFailsWith(raw, `${jsonPath}: Lean's parse has an entry for Other.lean, which the reader did not ask for`)
      })
    })
  })

  describe("ranges and their order (mxoq8twc-21pe7h F3)", () => {
    const parse = miniParse(text)
    const header = "Examples.lean: Lean does not parse its header as `import Heald.Parser`"

    it("places no text whose header is not the one expected, though Lean read it as a header", () => {
      expect(placementOf(text, "Examples.lean", parse, examplesHeader)).toEqual(
        Result.fail("Examples.lean: Lean does not parse its header as `import Heald.Theorems.Tables`"),
      )
    })

    it("places no span at a fractional position given by hand, which truncation would read as the header", () => {
      expect(placeStandIn(text, "Examples.lean", { ...parse, header: { ...parse.header, range: [1, 0.5, 1, 19] } })).toEqual(Result.fail(header))
      expect(spanIn(text, [1, 0.5, 1, 19])).toBeUndefined()
      expect(spanIn(text, [1, 0, 1, 19])).toEqual({ start: 0, end: 19 })
    })

    /** `parse` with R6's name and value ranges replaced. */
    const r6With = (id: ReadonlyArray<number>, value: ReadonlyArray<number>): Parsed => ({
      ...parse,
      commands: parse.commands.map((command) => (command.name === "R6_leftRecursion" ? { ...command, id, value } : command)),
    })
    const r6Index = parse.commands.findIndex((command) => command.name === "R6_leftRecursion") + 1
    const notInOrder = `Examples.lean: Lean's parse places command ${String(r6Index)}, R6_leftRecursion, with the range of its name or its value not in order inside the declaration`
    const endAt = text.indexOf("end Heald.Examples")

    it("fails closed when a declaration's name and value point into the import and the end command", () => {
      expect(r6Index).toBeGreaterThan(0)
      expect(placeStandIn(text, "Examples.lean", r6With(rangeOf(text, 7, 12), rangeOf(text, endAt, endAt + 3)))).toEqual(Result.fail(notInOrder))
    })

    it("fails closed when a declaration's value lies before its name, or its name in another declaration", () => {
      const r6 = parse.commands[r6Index - 1]
      const r6Start = text.indexOf("theorem R6_leftRecursion")
      const valueAt = text.indexOf(":=", r6Start)
      expect(r6?.id).toBeDefined()
      expect(placeStandIn(text, "Examples.lean", r6With(r6?.id ?? [], rangeOf(text, r6Start, r6Start + 7)))).toEqual(Result.fail(notInOrder))
      const gR6At = text.indexOf("gR6 : G")
      expect(placeStandIn(text, "Examples.lean", r6With(rangeOf(text, gR6At, gR6At + 3), rangeOf(text, valueAt, text.indexOf("\ndef gR7"))))).toEqual(
        Result.fail(notInOrder),
      )
    })

    it("fails closed when a command starts inside the command before it or inside the header", () => {
      const second = secondOf(parse)
      const firstStart = text.indexOf("namespace")
      const abbrevEnd = text.indexOf("abbrev G") + mini.declarations[0].length
      const overlapping = { ...parse, commands: parse.commands.map((command, index) => (index === 1 ? { ...second, range: rangeOf(text, firstStart + 3, abbrevEnd) } : command)) }
      expect(placeStandIn(text, "Examples.lean", overlapping)).toEqual(
        Result.fail("Examples.lean: Lean's parse places command 2 before the end of the header or the command before it"),
      )
      const intoHeader = { ...parse, commands: [{ kind: "Lean.Parser.Command.namespace", range: rangeOf(text, 7, firstStart + 24) }, ...parse.commands.slice(1)] }
      expect(placeStandIn(text, "Examples.lean", intoHeader)).toEqual(
        Result.fail("Examples.lean: Lean's parse places command 1 before the end of the header or the command before it"),
      )
    })

    it("fails closed when a declaration lacks its declaration kind", () => {
      const without = { ...parse, commands: parse.commands.map((command, index) => (index === 1 ? { ...command, declaration: undefined } : command)) }
      expect(placeStandIn(text, "Examples.lean", without)).toEqual(Result.fail("Examples.lean: Lean's parse places command 2, G, without its declaration kind"))
    })
  })

  it("fails closed, naming the file, when R6 is not among the declarations", () => {
    const placement = placed(text)
    const without = { ...placement, declarations: placement.declarations.filter((d) => d.name !== "R6_leftRecursion") }
    expect(focusedCopy("deleted", text, without)).toEqual(
      Result.fail("proofs/heald/Heald/Examples.lean: Lean's parse has 0 declarations named R6_leftRecursion; expected one"),
    )
  })
})

describe("the fixtures that replace R6's proof, under any proof the statement pin accepts", () => {
  const sources = placedSources()
  const committedText = miniText(values.committed)
  const statement = mini.declarations[4]

  /** The copy a fixture makes from a source, or the failure's message in its place. */
  const copyOf = (name: string, source: string): string => {
    const found = sources[source]
    return found === undefined
      ? `NO SOURCE ${source}`
      : Result.match(focusedCopy(name, found.text, found.placement), { onSuccess: (copy) => copy, onFailure: (error) => `FAILED: ${error}` })
  }

  it.each(Object.keys(values))("each makes its fixture from the %s source, with its own proof", (source) => {
    const r6Text = `${statement}${values.committed}`
    expect(copyOf("deleted", source)).toBe(committedText.replace(r6Text, ""))
    expect(copyOf("native", source)).toBe(committedText.replace(r6Text, `${statement}:= by decide +native`))
    expect(copyOf("vacuous", source)).toBe(committedText.replace(r6Text, "theorem R6_leftRecursion : True := trivial"))
    expect(copyOf("weakened", source)).toBe(committedText.replace(r6Text, "theorem R6_leftRecursion :\n    cycleOf (check gR6) ≠ none := by decide"))
    expect(copyOf("reversed", source)).toBe(
      committedText.replace(r6Text, 'theorem R6_leftRecursion :\n    some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩] = cycleOf (check gR6) := by decide'),
    )
    expect(copyOf("projection", source)).toBe(
      committedText
        .replace(r6Text, `${statement}:= by decide`)
        .replace(
          "def cycleOf : CheckResult → Option (List NodeId) := project",
          'def cycleOf : CheckResult → Option (List NodeId) := fun _ => some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩]',
        ),
    )
  })

  it("keeps no step of the source's proof in a changed-statement fixture (the symm source)", () => {
    ;["weakened", "reversed", "vacuous", "projection", "native", "deleted"].forEach((name) => {
      expect(copyOf(name, "symm")).not.toContain("apply Eq.symm")
    })
  })

  it("keeps R6's proof, renamed, in renamed", () => {
    expect(copyOf("renamed", "line_comment")).toBe(
      miniText(values.line_comment).replace("theorem R6_leftRecursion :", "theorem R6_leftRecursion_renamed :"),
    )
  })

  it("adds the extra declarations around the end command Lean places", () => {
    expect(copyOf("unreached_outside", "symm")).toBe(`${miniText(values.symm).slice(0, -1)}\n\ndef Heald.strayHelper : Nat := 0\n`)
    expect(copyOf("extra_theorem", "symm")).toBe(miniText(values.symm).replace("\nend Heald.Examples", "\ntheorem Extra_control : True := trivial\n\nend Heald.Examples"))
  })

  it("adds a declaration under a tool's namespace after the end command, in the source the snapshot records (mxot9xw4-h1dmmw F2)", () => {
    expect(copyOf("unreached_tool_namespace", "symm")).toBe(`${miniText(values.symm).slice(0, -1)}\n\ndef HealdControls.strayHelper : Nat := 0\n`)
    expect(copyOf("extra_tool_namespace", "symm")).toBe(`${miniText(values.symm).slice(0, -1)}\n\ntheorem HealdFunctions.Stray : True := trivial\n`)
  })

  it("passes spans when every replacing fixture makes the same copy from every source (the twin)", () => {
    expect(spanProblems(sources)).toEqual([])
  })

  it("fails spans when R6's span ends before a column-0 comment, as a line rule would end it", () => {
    const text = miniText(values.line_comment)
    const early = { ...sources, line_comment: { text, placement: placed(text, text.indexOf("\n-- a comment")) } }
    expect(spanProblems(early)).toContain("controls: spans: deleted from the line_comment copy differs from deleted from the committed file")
  })
})

/**
 * The statement pin (coordinator rulings R10 and R16) on stand-in parses:
 * the stage runs the same `pinnedOf` and `pinResults` on Lean's parse of
 * the committed file, its variants, the appendix and each pin case.
 */
describe("the statement pin by Lean's spans", () => {
  const sources = placedSources()
  const pinOf = (text: string): ReadonlyArray<string> => pinnedOf(text, placed(text))
  const base = miniText(values.committed)

  it("pins the header, each command whole and each theorem up to its value's `:=`", () => {
    expect(pinOf(base)).toEqual([
      "import Heald.Parser",
      "namespace Heald.Examples",
      ...mini.declarations.map((d) => (d.startsWith("theorem R7") ? "theorem R7_conflict : conflictOf (check gR7) = none " : d)),
      "end Heald.Examples",
    ])
  })

  it.each(Object.keys(values))("pins the %s proof of R6 as the committed one (the twin; by_column_zero is `by` in column 0 after `:=`)", (name) => {
    const found = sources[name]
    expect(found === undefined ? [] : pinnedOf(found.text, found.placement)).toEqual(pinOf(base))
  })

  it.each([
    { label: "R6's statement with one space added", edit: (t: string) => t.replace("= some []", "=  some []") },
    { label: "R6's statement reversed", edit: (t: string) => t.replace("cycleOf (check gR6) = some []", "some [] = cycleOf (check gR6)") },
    { label: "another body of cycleOf", edit: (t: string) => t.replace(":= project", ":= projecT") },
    { label: "R7's statement changed", edit: (t: string) => t.replace("= none :=", "= nonE :=") },
  ])("pins something else for $label (the stand-in parse keeps each command's length)", ({ edit }) => {
    const changed = edit(miniText(values.by_column_zero))
    expect(changed).not.toBe(miniText(values.by_column_zero))
    expect(pinDifference(pinOf(base), pinOf(changed))).toHaveLength(1)
  })

  it("names the first part that differs", () => {
    expect(pinDifference(["a", "b"], ["a", "c", "d"])).toEqual(['3 pinned parts against 2; part 2 is "c" where the appendix has "b"'])
    expect(pinDifference(["a"], ["a"])).toEqual([])
  })

  it("holds for the committed file and every variant when they pin the appendix's parts, and fails on a missing source", () => {
    const results = pinResults({ ...sources, appendix: { text: base, placement: placed(base) } })
    expect(results.filter((result) => result.line.startsWith("pin: the "))).toEqual(
      Object.keys(values).map((name) => ({ line: `pin: the ${name} source pins the appendix's statements and definitions byte for byte`, holds: true })),
    )
    expect(results.filter((result) => !result.line.startsWith("pin: the ")).every((result) => !result.holds && /^pin: no pin_\S+ source$/u.test(result.line))).toBe(true)
    expect(pinResults(sources)).toEqual([{ line: "pin: no appendix source", holds: false }])
  })

  it("fails for the committed file when it differs from the appendix", () => {
    const changed = base.replace("= some []", "=  some []")
    const [first] = pinResults({ ...sources, committed: { text: changed, placement: placed(changed) }, appendix: { text: base, placement: placed(base) } })
    expect(first?.holds).toBe(false)
    expect(first?.line).toMatch(/^pin: the committed source differs from the appendix: 11 pinned parts against 11; part 7 is /u)
  })
})

describe("the verdict of m6 and m47", () => {
  const decided = "Tactic `decide` proved that the proposition"
  const path = "/t/controls-m6/Heald/Analysis.lean"
  const analysis = "import Heald.Grammar\n\nnamespace Heald\n\ndef leftHeads := 0\n\nend Heald\n"
  const text = miniText(values.line_comment)
  const built = locatedSource(analysis, text, placed(text), [], "R6_leftRecursion")
  const source = Result.isSuccess(built) ? built.success.source : ""
  const span = Result.isSuccess(built) && built.success.span !== undefined ? built.success.span : { start: 0, end: 0 }
  /** Lean's location of the first occurrence of `piece` after R6's first line in the assembled module. */
  const at = (piece: string): string => {
    const offset = source.indexOf(piece, source.indexOf("theorem R6_leftRecursion"))
    expect(offset).toBeGreaterThan(0)
    const [line = 0, column = 0] = position(source, offset)
    return `${path}:${String(line)}:${String(column)}`
  }

  it("assembles Analysis.lean, then G up to gR1, then gR6 up to gR8, each theorem proved by its own `by decide`, with R6's span moved with its block", () => {
    expect(Result.isSuccess(built)).toBe(true)
    const committedText = miniText(values.committed)
    expect(source).toBe(
      `${analysis}\nnamespace Heald.Examples\n\nabbrev G := Grammar Char Char Nat\n${committedText.slice(committedText.indexOf("def gR6"), committedText.indexOf("def gR8"))}end Heald.Examples\n`,
    )
    expect(source.slice(span.start, span.end)).toBe(`${mini.declarations[4]}:= by decide`)
    expect(source).not.toContain("-- a comment")
  })

  it.each(Object.keys(values))("makes the same copy and span from the %s source, so a `by rfl` proof of R6 still fails only by decide (mxoq8twc-21pe7h F2)", (name) => {
    const found = placedSources()[name]
    expect(found).toBeDefined()
    const copy = found === undefined ? Result.fail("no source") : locatedSource(analysis, found.text, found.placement, [], "R6_leftRecursion")
    expect(copy).toEqual(built)
  })

  /** A stand-in Analysis.lean that holds the anchors of the M6 and M47 edits. */
  const anchored = `${analysis}  | .nonterminal m :: rest => m :: (if N m then leftHeads N rest else [])\n  (firstSeq N F q.rhs).image some ∪ (if seqNullable N q.rhs then Fo q.lhs else ∅)\n`

  it("passes the located spans check when every source makes the same m6, m47 and m_twin copy (the twin)", () => {
    expect(locatedSpanProblems(anchored, placedSources())).toEqual([])
  })

  it("fails the located spans check when R6's value is cut before its tactic, so the source's proof would remain", () => {
    const cutText = miniText(values.line_comment)
    const cut = { ...placedSources(), line_comment: { text: cutText, placement: placed(cutText, cutText.indexOf("\n-- a comment")) } }
    const problems = locatedSpanProblems(anchored, cut)
    expect(problems).toContain("controls: spans: m6 from the line_comment copy differs from m6 from the committed file")
    expect(problems).toContain("controls: spans: m47 from the line_comment copy differs from m47 from the committed file")
  })

  it("holds when decide's error is on R6's own `by decide` (the twin)", () => {
    expect(locatedProblems("m6", path, source, `${at("decide\ndef gR7")}: error: ${decided}\n  x\nis false\n`, "R6_leftRecursion", span)).toEqual([])
  })

  it("fails when the error is in another file, though at a position inside R6's span", () => {
    expect(locatedProblems("m6", path, source, `${at("decide\ndef gR7").replace(path, "/t/controls-m6/Heald/Other.lean")}: error: ${decided}\n`, "R6_leftRecursion", span)).toHaveLength(1)
  })

  it("fails on decide's error when R6's span is cut before its proof", () => {
    const cut = { start: span.start, end: source.indexOf(":= by decide", span.start) }
    expect(locatedProblems("m6", path, source, `${at("decide\ndef gR7")}: error: ${decided}\n`, "R6_leftRecursion", cut)).toHaveLength(1)
  })

  it("fails when the error is outside R6", () => {
    expect(locatedProblems("m6", path, source, `${at("def gR7")}: error: ${decided}\n`, "R6_leftRecursion", span)).toHaveLength(1)
  })

  it("fails when the error is not decide's", () => {
    expect(locatedProblems("m6", path, source, `${at("decide\ndef gR7")}: error: unknown identifier 'check'\n`, "R6_leftRecursion", span)).toHaveLength(1)
  })

  it("fails when Lean reported no located error", () => {
    expect(locatedProblems("m6", path, source, "uncaught exception\n", "R6_leftRecursion", span)).toEqual(["controls: m6: Lean reported no located error"])
  })

  it("fails closed when R6 is not between gR6 and gR8", () => {
    const placement = placed(text)
    const moved = { ...placement, declarations: placement.declarations.map((d) => (d.name === "R6_leftRecursion" ? { ...d, start: 0 } : d)) }
    expect(locatedSource(analysis, text, moved, [], "R6_leftRecursion")).toEqual(Result.fail("proofs/heald/Heald/Examples.lean: R6_leftRecursion is not between gR6 and gR8"))
  })
})

describe("changed_digit's copy", () => {
  it("differs from controls.txt in exactly one character, a hex digit of R6's line", () => {
    const text = `Heald.Examples.R5_unreachableRule ${"a".repeat(64)}\n${r6} ${"0".repeat(64)}\n`
    const copy = digitFixture(text)
    expect(copy).toEqual(Result.succeed(`Heald.Examples.R5_unreachableRule ${"a".repeat(64)}\n${r6} 1${"0".repeat(63)}\n`))
  })
})
