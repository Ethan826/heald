// The literal rule for Heald/Examples.lean (task T02e, ruling C6), and the
// file's literals and comments against the approved appendix (owner ruling
// R1 of T02e), which the task of the control Admissible_aR now holds.
//
// Facts:
// - Heald/Examples.lean alone may hold a double-quoted string of one or
//   more ASCII letters and a character literal of one ASCII letter, and
//   nothing else; any other literal there fails, naming its line.
// - The scoped rule does not reach an approved module: the same literal
//   in Heald/Spec.lean fails with the rule of T02a's ruling R8.
// - Whether a string is interpolated is the syntax kind Lean's parser
//   gives it (coordinator ruling R13), never the character before its
//   quote: `render! "S"` passes the text scan, and the command
//   comparator's `literalProblems` refuses `interpolatedStrKind` in
//   Heald/Examples.lean whatever the spacing, with a fixture in
//   proofs/check.sh for each spacing and a twin after `render!`.
// - The appendix of the task, read as Heald/Examples.lean, has no literal
//   finding.
//
// The statement pin, which holds the committed file to the appendix's
// commands byte for byte, each theorem up to its proof's `:=` (coordinator
// rulings R10 and R16), compares spans Lean's parser gives, so it runs in
// the controls stage of `bun run proofs` (proofs/controls.sh, `pin`), with
// its twins and must-fail cases; test/docs/controls.test.ts tests the same
// code on a stand-in parse.
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import { appendixOf } from "../support/controls.ts"
import { interpolatedForms, literalKind, literalProblems, plainForms } from "../support/commands.ts"
import { mask, normalize } from "../support/lean.ts"
import { examplesModule, literalErrors, modulePath } from "../support/modules.ts"
import { readText } from "../support/statements.ts"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

const spec = modulePath("Spec")
const taskPath = "docs/plans/2026-12-27-control-task.md"

/** A committed file's text; a missing one fails the test that reads it. */
const committed = (path: string): string => {
  const text = readText(process.cwd(), path)
  expect(Result.isSuccess(text), path).toBe(true)
  return Result.isSuccess(text) ? text.success : ""
}

/** The one `lean` block under the task's heading "Appendix: the controls as probed", read as the controls stage reads it. */
const appendix = (): string => {
  const block = appendixOf(committed(taskPath))
  expect(Result.isSuccess(block), "the appendix's one lean block").toBe(true)
  return Result.isSuccess(block) ? block.success : ""
}

describe("the literal rule of Heald/Examples.lean", () => {
  it("passes a character literal in Heald/Examples.lean and refuses the same one in Heald/Spec.lean", () => {
    const text = "def probe : Char := 'a'\n"
    expect(literalErrors(examplesModule, text)).toEqual([])
    expect(literalErrors(spec, text)).toEqual(["Heald/Spec.lean:1: a string or character literal; only Heald/Attr.lean may hold one"])
  })

  it('passes "S" and \'x\' in Heald/Examples.lean (the twin)', () => {
    expect(literalErrors(examplesModule, 'def probe : List String := ["S", "XY"]\ndef other : Char := \'x\'\n')).toEqual([])
  })

  it.each([
    { form: "an escape", literal: '"S\\n"' },
    { form: "a digit", literal: '"ab1"' },
    { form: "a space", literal: '"a b"' },
    { form: "a string glued to `s!`", literal: 's!"S"' },
    { form: "a raw string", literal: 'r"S"' },
    { form: "an empty string", literal: '""' },
    { form: "a non-ASCII letter", literal: '"Sé"' },
    { form: "a character escape", literal: "'\\n'" },
    { form: "a digit character", literal: "'1'" },
  ])("refuses $form in Heald/Examples.lean, naming its line", ({ literal }) => {
    const findings = literalErrors(examplesModule, `def first : Nat := 0\ndef probe := ${literal}\n`)
    expect(findings).toHaveLength(1)
    expect(findings[0]).toMatch(/^Heald\/Examples\.lean:2: a literal other than a double-quoted run of ASCII letters or a single-quoted ASCII letter: /u)
  })

  it('passes "S" after `(`, `,`, `some` and a comment, spaced or not (the twin)', () => {
    const text = 'def probe := ("S", "T")\ndef other := ( "S" , "T" )\ndef more := some "S"\ndef last := /- c -/ "S"\n'
    expect(literalErrors(examplesModule, text)).toEqual([])
  })

  it('passes a plain "S" after whitespace that follows an identifier ending in `!` (coordinator ruling R13)', () => {
    const text = 'def probe (render! : String → String) := render! "S"\ndef other (render! : String → String) := render!\n  "S"\n'
    expect(literalErrors(examplesModule, text)).toEqual([])
  })
})

/**
 * Lean's side of the literal rule (coordinator ruling R13): whether a
 * string is interpolated is the syntax kind Lean's parser gives it, which
 * the command comparator reads. The stand-in nodes here are what
 * proofs/tools/Commands.lean reports; proofs/check.sh runs the same rule
 * on Lean's parse of each interpolated_* fixture, which must fail, and of
 * each plain_* twin, which must pass.
 */
describe("the literal kinds Lean parses", () => {
  /** A literal node over the first occurrence of `piece` on line 2 of `text`. */
  const node = (text: string, kind: string, piece: string): { readonly kind: string; readonly range: ReadonlyArray<number> } => {
    const line = text.split("\n")[1] ?? ""
    const column = Array.from(line.slice(0, line.indexOf(piece))).length
    return { kind, range: [2, column, 2, column + Array.from(piece).length] }
  }
  const text = 'def first : Nat := 0\ndef probe := s! "S"\n'

  it("refuses an interpolated string in Heald/Examples.lean by its kind, naming the line", () => {
    expect(literalProblems(examplesModule, text, [node(text, literalKind.interpolated, '"S"')])).toEqual([
      'Heald/Examples.lean:2: Lean parses `interpolatedStrKind`, an interpolated string: `"S"`; Heald/Examples.lean may hold only plain literals',
    ])
  })

  it('passes a `str` literal "S" in Heald/Examples.lean, whatever stands before it (the twin)', () => {
    expect(literalProblems(examplesModule, text, [node(text, literalKind.string, '"S"')])).toEqual([])
  })

  it("refuses a `str` literal other than a run of ASCII letters, and one in any module but Attr", () => {
    const raw = 'def first : Nat := 0\ndef probe := r"S"\n'
    expect(literalProblems(examplesModule, raw, [node(raw, literalKind.string, 'r"S"')])).toHaveLength(1)
    expect(literalProblems(modulePath("Spec"), text, [node(text, literalKind.string, '"S"')])).toEqual([
      "Heald/Spec.lean:2: Lean parses a `str` literal; only Heald/Attr.lean may hold one",
    ])
    expect(literalProblems(modulePath("Attr"), text, [node(text, literalKind.interpolated, '"S"')])).toEqual([])
  })

  it("fails closed, naming the file, when Lean could not list the literals or places one outside the text", () => {
    expect(literalProblems(examplesModule, text, undefined)).toEqual(["Heald/Examples.lean: Lean's parse does not list its literals"])
    expect(literalProblems(examplesModule, text, [{ kind: literalKind.string, range: [9, 0, 9, 3] }])).toEqual([
      "Heald/Examples.lean: Lean's parse places a `str` literal outside the text",
    ])
  })

  it("lists a literal fixture for each spacing of the interpolation token, and a twin after render!", () => {
    expect(Object.values(interpolatedForms)).toEqual(['s!"T"', 's! "T"', 'm! "T"', 'f! "T"', 's!\n    "T"','s! /- c -/ "T"', 's!/- c -/"T"', 's! -- c\n    "T"'])
    expect(Object.values(plainForms)).toEqual(['render! "T"'])
  })

  it("refuses a raw string with a hash in Heald/Examples.lean", () => {
    expect(literalErrors(examplesModule, 'def probe := r#"S"#\n')[0]).toMatch(/^Heald\/Examples\.lean:1: a literal other than/u)
  })
})

describe("Heald/Examples.lean and the approved appendix", () => {
  it("finds no literal in the appendix read as Heald/Examples.lean", () => {
    expect(literalErrors(examplesModule, appendix())).toEqual([])
  })

  it("finds no literal in the committed Heald/Examples.lean", () => {
    expect(literalErrors(examplesModule, committed(`proofs/heald/${examplesModule}`))).toEqual([])
  })

  it("holds comments only as whole lines, which the appendix lacks", () => {
    const examples = committed(`proofs/heald/${examplesModule}`)
    expect(appendix()).not.toMatch(/^--/mu)
    expect(normalize(mask(examples).text)).toBe(normalize(mask(examples.replace(/^--.*$/gmu, "")).text))
  })

  it("fails closed, naming the task, when the appendix has no lean block or two", () => {
    const heading = "\n## Appendix: the controls as probed\n"
    expect(appendixOf("no heading\n")).toEqual(Result.fail(`${taskPath}: no heading "Appendix: the controls as probed"`))
    expect(appendixOf(`intro${heading}text\n`)).toEqual(Result.fail(`${taskPath}: the appendix has 0 lean blocks; expected one`))
    expect(appendixOf(`intro${heading}\`\`\`lean\na\n\`\`\`\n\`\`\`lean\nb\n\`\`\`\n`)).toEqual(Result.fail(`${taskPath}: the appendix has 2 lean blocks; expected one`))
    expect(appendixOf(`intro${heading}\`\`\`lean\na\n\`\`\`\n`)).toEqual(Result.succeed("a\n"))
  })
})
