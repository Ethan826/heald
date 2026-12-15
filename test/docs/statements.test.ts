// The statement test (task T02a, rulings C2 to C5).
//
// Facts:
// - The design's Statement blocks are exactly the ones the owner approved
//   at commit 273371e: test/support/statements.ts checks their raw text,
//   unnormalized, against proofs/heald/dossier/approved-statements.json
//   (count, order, header, line count, SHA-256). That module is the only
//   reader of approved text; the closure generator uses it too.
// - placement.json equals the placement C2's rule gives, computed here
//   from the verified blocks and the eleven overrides below, this test's
//   only table. The test never reads the design's 10.1, which the
//   baseline does not pin.
// - Each module under proofs/heald/Heald holds exactly C2's commands in
//   C2's order, each approved declaration equal to the approved text after
//   C3 and the listed syntax changes, compared after collapsing each run
//   of whitespace to one space. Heald.lean imports the seven modules and
//   nothing else, and no other file is there.
// - No `sorry`, `admit`, `native_decide`, `axiom`, `partial`, `unsafe`,
//   `implemented_by` or `extern` appears outside comments; the scan masks
//   comments only, so a token in any string counts. No file but
//   Heald/Attr.lean holds a string or character literal (ruling R8).
//   Heald/Attr.lean holds one documented `initialize` that registers the
//   tag `heald_exec` and does nothing else.
// - Every entry of syntax-changes.md has a reason and an exact, applied
//   change: applied in file order within the declaration it names (for a
//   `mutual` group, that member alone), each entry changes the text, its
//   before text matches exactly once, and its after text adds or removes
//   no command keyword, `in` or attribute. Any difference no entry covers
//   fails.
// - Each declaration's prefix, keyword and command keywords, read from
//   the module before any entry is applied, equal those of its approved
//   text (ruling R8).
// - A Statement block is a fence opened by "```lean" and closed by "```",
//   both at column 0, hashed over its raw lines. A `-- Statement.` line
//   the reader does not take as a block header fails, and so does any
//   `<!--` in the design, and any line outside code fences that starts,
//   after at most three spaces, with `<` (ruling R10, R2). Before any of
//   that, any control byte but LF fails the design, naming its line and
//   byte (ruling R14). Next, before the rest, the design fails on any
//   fence-like line but a column-0 line of exactly three backticks and an
//   ASCII info string, and on any character of category Zl, Zp, Cf, Co,
//   Cs or Cn, or Zs but U+0020, naming line and column (ruling R16).
// - A syntax-change entry's before text is counted with overlapping
//   matches, so `))` matches `)))` twice and fails (ruling R14).
// - The closure file has the header commands in order, each later
//   `variable` line once at its approved position, each theorem's
//   placeholder and comparison in order, and equals, byte for byte, the
//   canonical rendering from the verified inputs.
//
// Each counterexample in the task's table has a must-fail fixture below,
// built in memory from the repository's own files, outside
// proofs/heald/Heald. Each asserts the diagnostic it is meant to raise,
// and its defect-free twin passes: the repository itself, or for the
// syntax-change fixtures a twin with a valid entry applied.
//
// Blind spot: this test cannot see whether a listed change alters
// meaning. That is a review obligation (T02a, ruling C9): each reviewer
// reads every entry of syntax-changes.md, its declaration, and the
// module's commands around it. Whether each proposition is the type Lean
// gives the approved signature is checked by Lean, in proofs/check.sh
// (ruling C5), not here. This test splits modules into commands at a
// list of command words, which cannot know every command Lean or a
// library defines; so its command checks are an early hint that can fail
// a module but never pass one. The boundaries that decide are Lean's own:
// proofs/check.sh parses each file with Lean's frontend and
// test/support/commands.ts fails unless the commands are exactly C2's
// (ruling R10, R1).
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import { closureFile, closureInputs, closureLine, generate, inventoryOf, laterVariablesOf } from "../support/closure.ts"
import { forbiddenIn, normalize } from "../support/lean.ts"
import { compareParse } from "../support/commands.ts"
import { theoremNames } from "../support/axioms.ts"
import {
  approvedOf,
  axiomsModule,
  checkProject,
  contextOf,
  type Inputs,
  lawsModule,
  leanKind,
  literalErrors,
  modulePath,
  plansOf,
  propositionOf,
  readInputs,
} from "../support/modules.ts"
import { readText, readVerifiedBlocks } from "../support/statements.ts"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** The repository root. */
const root = process.cwd()

/** C2's eleven overrides of the header rule: each name and the module it goes to. */
const overrides: Readonly<Record<string, string>> = {
  Sym: "Heald/Lowered.lean",
  Prod: "Heald/Lowered.lean",
  "Shape.prods": "Heald/Lowered.lean",
  "Lowered.prods": "Heald/Lowered.lean",
  "Lowered.Closed": "Heald/Lowered.lean",
  Admissible: "Heald/Spec.lean",
  "Refusal.Holds": "Heald/Spec.lean",
  Viable: "Heald/Spec.lean",
  "Shape.rules": "Heald/Mathlib.lean",
  toCFG: "Heald/Mathlib.lean",
  DerivesK: "Heald/Mathlib.lean",
}

/** The repository's own inputs: the defect-free twin of every fixture. */
const base: Inputs = readInputs(root)

/** The findings for some inputs. */
const check = (inputs: Inputs): ReadonlyArray<string> => checkProject(inputs, overrides)

/** The text of a read input; a fixture needs its base to have read. */
const textOf = (text: Result.Result<string, string>): string => (Result.isSuccess(text) ? text.success : "")

/** Replaces the one occurrence of `from` in `text`; a fixture whose anchor is gone or repeated fails loudly. */
const replaceOnce = (text: string, from: string, to: string): string => {
  expect(text.split(from).length - 1, `fixture anchor ${JSON.stringify(from.slice(0, 50))}`).toBe(1)
  return text.split(from).join(to)
}

/** The inputs with one Lean file's text changed (a new path adds a file). */
const withSource = (inputs: Inputs, path: string, edit: (text: string) => string): Inputs => {
  const present = inputs.sources.some((source) => source.path === path)
  return {
    ...inputs,
    sources: present
      ? inputs.sources.map((source) =>
          source.path === path ? { path, text: Result.succeed(edit(textOf(source.text))) } : source,
        )
      : [...inputs.sources, { path, text: Result.succeed(edit("")) }],
  }
}

/** The inputs with the design changed. */
const withDesign = (inputs: Inputs, edit: (text: string) => string): Inputs => ({
  ...inputs,
  design: Result.succeed(edit(textOf(inputs.design))),
})

/** The inputs with placement.json changed. */
const withPlacement = (inputs: Inputs, edit: (text: string) => string): Inputs => ({
  ...inputs,
  placement: Result.succeed(edit(textOf(inputs.placement))),
})

/** The inputs with syntax-changes.md changed. */
const withChanges = (inputs: Inputs, edit: (text: string) => string): Inputs => ({
  ...inputs,
  changes: Result.succeed(edit(textOf(inputs.changes))),
})

/** Asserts that some finding contains each fragment. */
const expectFindings = (inputs: Inputs, ...fragments: ReadonlyArray<string>): void => {
  const findings = check(inputs)
  fragments.forEach((fragment) => {
    expect(findings, `expected a finding containing ${JSON.stringify(fragment)}`).toEqual(
      expect.arrayContaining([expect.stringContaining(fragment)]),
    )
  })
}

/** The whole fenced block, fences included, whose header starts with `header`. */
const blockOf = (design: string, header: string): string => {
  const start = design.indexOf(`\`\`\`lean\n${header}`)
  expect(start, `fixture block ${header}`).toBeGreaterThanOrEqual(0)
  const end = design.indexOf("\n```\n", start) + "\n```\n".length
  return design.slice(start, end)
}

/** Block headers the fixtures move around. */
const headers = {
  nullable: "-- Statement. Heald/Analysis.lean: nullable, productive, reachable",
  first: "-- Statement. Heald/Analysis.lean: FIRST and FOLLOW",
  items: "-- Statement. Heald/Analysis.lean: items, factoring hints",
} as const

const analysis = modulePath("Analysis")
const parser = modulePath("Parser")
const grammar = modulePath("Grammar")
const lowered = modulePath("Lowered")
const spec = modulePath("Spec")

/** `nullable` as Heald/Analysis.lean holds it. */
const nullableText = "@[heald_exec] def nullable (g : Lowered T K V) (n : NodeId) : Bool :=\n  (nullableTable g).valueAt false n\n\n"

/** `SSem` as Heald/Grammar.lean holds it. */
const ssemText = [
  "/-- What an expression denotes at the observation boundary of C12:",
  "each string it derives, with each value it yields for that string. -/",
  "def SSem {T K V : Type} (G : Grammar T K V) (kind : T → K) (e : Expr T K V) :",
  "    Set (List T × V) :=",
  "  {x | ∃ d, SValid G kind e d x.1 ∧ seval G e d = some x.2}",
  "",
  "",
].join("\n")

/** Inserts `text` just before a module's `end Heald`. */
const beforeEnd = (text: string) => (module: string): string => replaceOnce(module, "\nend Heald\n", `\n${text}\nend Heald\n`)

/** A syntax-change entry appended to the list, as Markdown. */
const declarationEntry = (fields: {
  readonly number?: number
  readonly block: number
  readonly declaration: string
  readonly reason: string
  readonly before: string
  readonly after: string
}): string =>
  [
    "",
    `### Change ${String(fields.number ?? 99)}`,
    "",
    "- Kind: declaration",
    `- Block: ${String(fields.block)}`,
    `- Declaration: \`${fields.declaration}\``,
    `- Reason: ${fields.reason}`,
    "",
    "Before:",
    "",
    "```lean",
    fields.before,
    "```",
    "",
    "After:",
    "",
    "```lean",
    fields.after,
    "```",
    "",
  ].join("\n")

/** An import entry appended to the list, as Markdown. */
const importEntry = (line: string, reason: string): string =>
  ["", "### Change 99", "", "- Kind: import", `- Module: \`${analysis}\``, `- Line: \`${line}\``, `- Reason: ${reason}`, ""].join("\n")

describe("the repository", () => {
  it("has no finding: the design matches the baseline, and proofs/heald holds the approved text as C2 to C4 require", () => {
    expect(check(base)).toEqual([])
  })
})

describe("the design against the approval baseline", () => {
  it("fails on a whitespace-only edit to a block, even with a matching edit in Lean", () => {
    const from = "  | [] => true\n  | .terminal _ :: _ => false"
    const to = "  | []  => true\n  | .terminal _ :: _ => false"
    const edited = withSource(withDesign(base, (d) => replaceOnce(d, from, to)), analysis, (m) => replaceOnce(m, from, to))
    expectFindings(edited, "Statement block 6: its text differs from the approved text (SHA-256)")
  })

  it("fails on an edited body, even with a matching edit in Lean", () => {
    const from = "4 * c.lowered.nodes.length * n + 2"
    const to = "4 * c.lowered.nodes.length * n + 3"
    const edited = withSource(withDesign(base, (d) => replaceOnce(d, from, to)), parser, (m) => replaceOnce(m, from, to))
    expectFindings(edited, "Statement block 13: its text differs from the approved text (SHA-256)")
  })

  it("fails on an added block", () => {
    const edited = withDesign(base, (d) => `${d}\n\`\`\`lean\n-- Statement. Heald/Spec.lean: added.\ndef added : Nat := 1\n\`\`\`\n`)
    expectFindings(edited, "the design has 14 Statement blocks; the baseline approves 13")
  })

  /** The text every fence-shape finding (ruling R16, a) carries. */
  const fenceShape =
    "a fence line other than a column-0 line of exactly three backticks and an ASCII info string; the design may hold no other fence"

  /** The fence-shape finding for a design line and the column where its fence characters start. */
  const fenceFinding = (line: number, column: number): string =>
    `design line ${String(line)}, column ${String(column)}: ${fenceShape}`

  /** The unusual-character finding (ruling R16, b) for a design line, column, code point and category. */
  const unusualFinding = (line: number, column: number, code: string, category: string): string =>
    `design line ${String(line)}, column ${String(column)}: character U+${code} (category ${category}); the design may hold no character of category Zl, Zp, Cf, Co, Cs or Cn, and no Zs but U+0020`

  const added = "-- Statement. Heald/Spec.lean: added.\ndef added : Nat := 1\n"
  const stray = 'a "-- Statement." line that is not the first line of a column-0 "```lean" fence'

  it.each([
    { fence: "four backticks", open: "````lean", close: "````" },
    { fence: "tildes", open: "~~~lean", close: "~~~" },
    { fence: "an indented fence with an info string after the language", open: "   ```lean title", close: "   ```" },
    { fence: "a longer closing fence", open: "```lean", close: "`````" },
  ])("fails on an added block in $fence, which the reader does not accept", ({ open, close }) => {
    const edited = withDesign(base, (d) => `${d}\n${open}\n${added}${close}\n`)
    expectFindings(edited, fenceShape)
  })

  it("fails on an added block whose fence is never closed", () => {
    const edited = withDesign(base, (d) => `${d}\n\`\`\`lean\n${added}`)
    expectFindings(edited, stray)
  })

  it("fails on a Statement header in a blockquoted fence, which the reader does not parse", () => {
    const edited = withDesign(base, (d) => `${d}\n> \`\`\`lean\n> -- Statement. Heald/Spec.lean: added.\n> def added : Nat := 1\n> \`\`\`\n`)
    expectFindings(edited, fenceShape)
  })

  it("fails on an approved block with one leading space added to every line, delimiters included", () => {
    const edited = withDesign(base, (d) => {
      const block = blockOf(d, headers.nullable)
      const indented = block.split("\n").map((line, index, all) => (index === all.length - 1 ? line : ` ${line}`)).join("\n")
      return replaceOnce(d, block, indented)
    })
    expectFindings(edited, fenceShape)
  })

  it("fails on an approved block wrapped in an HTML comment", () => {
    const edited = withDesign(base, (d) => {
      const block = blockOf(d, headers.nullable)
      return replaceOnce(d, block, `<!--\n${block}-->\n`)
    })
    expectFindings(edited, 'an HTML comment ("<!--"); the design may hold none')
  })

  it("fails on an HTML comment anywhere in the design", () => {
    expectFindings(withDesign(base, (d) => `${d}\n<!-- a note -->\n`), 'an HTML comment ("<!--"); the design may hold none')
  })

  const htmlBlock = 'a line outside code fences that starts with "<", which may open an HTML block; the design may hold none'

  it("fails on an approved block wrapped in <pre>...</pre>, an HTML block that hides it", () => {
    const edited = withDesign(base, (d) => {
      const block = blockOf(d, headers.nullable)
      return replaceOnce(d, block, `<pre>\n${block}</pre>\n`)
    })
    const findings = check(edited)
    const at = textOf(edited.design).split("\n").indexOf("<pre>") + 1
    expect(findings).toEqual(expect.arrayContaining([`design line ${String(at)}: ${htmlBlock}`]))
  })

  /** The control-byte finding for a design line, column and byte. */
  const controlFinding = (line: number, column: number, byte: string): string =>
    `design line ${String(line)}, column ${String(column)}: control byte 0x${byte}; the design may hold no control byte but LF`

  it("fails on a bare CR before <pre> and </pre> around block 6, the approved bytes kept, before any other check (ruling R14)", () => {
    const edited = withDesign(base, (d) => {
      const block = blockOf(d, headers.nullable)
      return replaceOnce(d, block, `\r<pre>\n${block}\r</pre>\n`)
    })
    const lines = textOf(edited.design).split("\n")
    const open = lines.indexOf("\r<pre>") + 1
    const close = lines.indexOf("\r</pre>") + 1
    expect(open).toBeGreaterThan(0)
    expect(close).toBeGreaterThan(open)
    const findings = check(edited)
    expect(findings).toEqual(expect.arrayContaining([controlFinding(open, 1, "0D"), controlFinding(close, 1, "0D")]))
    expect(findings.filter((finding) => finding.startsWith("design line"))).toEqual([
      controlFinding(open, 1, "0D"),
      controlFinding(close, 1, "0D"),
    ])
  })

  it.each([
    { name: "a tab", char: "\t", byte: "09" },
    { name: "a form feed", char: "\f", byte: "0C" },
    { name: "a NUL", char: "\u0000", byte: "00" },
    { name: "a DEL", char: "\u007f", byte: "7F" },
  ])("fails on $name in the design, naming its line and byte", ({ char, byte }) => {
    const edited = withDesign(base, (d) => `${d}\nsome${char}text\n`)
    const at = textOf(edited.design).split("\n").indexOf(`some${char}text`) + 1
    expect(check(edited)).toEqual(expect.arrayContaining([controlFinding(at, 5, byte)]))
  })

  it("fails on a tab inside approved block 6", () => {
    const edited = withDesign(base, (d) => replaceOnce(d, "  | [] => true\n  | .terminal _ :: _ => false", "  | [] =>\ttrue\n  | .terminal _ :: _ => false"))
    const at = textOf(edited.design).split("\n").indexOf("  | [] =>\ttrue") + 1
    expect(check(edited)).toEqual(expect.arrayContaining([controlFinding(at, 10, "09")]))
  })

  it.each(["<script>", "   <?php", "<![CDATA[", "<!DOCTYPE html>", "<div>", "<custom-tag>"])(
    "fails on a line outside fences that starts %s",
    (opener) => {
      expectFindings(withDesign(base, (d) => `${d}\n${opener}\n`), htmlBlock)
    },
  )

  it("passes a line that starts with < inside a code fence, and one indented four spaces (the twin)", () => {
    const edited = withDesign(base, (d) => `${d}\n\`\`\`text\n<pre>\n\`\`\`\n\n    <pre> as indented code\n`)
    expect(check(edited)).toEqual([])
  })

  it("fails on a four-backtick lean fence, though it is not a Statement block (ruling R16)", () => {
    const edited = withDesign(base, (d) => `${d}\n\`\`\`\`lean\n-- Sketch. not approval text\ndef sketch : Nat := 1\n\`\`\`\`\n`)
    expectFindings(edited, fenceShape)
  })

  it("fails on a lean fence that a longer fence of another language holds, since the longer fence is not allowed (ruling R16)", () => {
    const edited = withDesign(base, (d) => `${d}\n\`\`\`\`text\nA fence inside a fence is content:\n\`\`\`lean\n\`\`\`\n\`\`\`\`\n`)
    expectFindings(edited, fenceShape)
  })

  it("passes an added column-0 three-backtick fence with an info string of letters, digits, - and + (the twin)", () => {
    const edited = withDesign(base, (d) => `${d}\n\`\`\`c++-17\n-- Sketch. not approval text\n\`\`\`\n`)
    expect(check(edited)).toEqual([])
  })

  /** The design's last approved block, fences included, as committed. */
  const lastBlock = (design: string): string => {
    const start = design.lastIndexOf("```lean\n-- Statement.")
    expect(start, "fixture: the last approved block").toBeGreaterThanOrEqual(0)
    const end = design.indexOf("\n```\n", start) + "\n```\n".length
    return design.slice(start, end)
  }

  /** The design findings of some inputs, in order. */
  const designFindings = (inputs: Inputs): ReadonlyArray<string> => check(inputs).filter((finding) => finding.startsWith("design line"))

  /** The 1-based line of the first design line equal to `line`. */
  const lineOf = (inputs: Inputs, line: string): number => textOf(inputs.design).split("\n").indexOf(line) + 1

  it("fails on the reviewer's tilde fence with U+2028 in its info string around the last block, its bytes kept (ruling R16)", () => {
    const open = "~~~text\u2028more"
    const edited = withDesign(base, (d) => {
      const block = lastBlock(d)
      return replaceOnce(d, block, `${open}\n${block}~~~\n`)
    })
    expect(lastBlock(textOf(edited.design))).toBe(lastBlock(textOf(base.design)))
    const at = lineOf(edited, open)
    const close = lineOf(edited, "~~~")
    expect(at).toBeGreaterThan(0)
    expect(close).toBeGreaterThan(at)
    expect(designFindings(edited)).toEqual([
      unusualFinding(at, 8, "2028", "Zl"),
      fenceFinding(at, 1),
      fenceFinding(close, 1),
    ])
  })

  it("fails on the reviewer's list item with an indented ~~~ fence before the last approved fence, its bytes kept (ruling R16)", () => {
    const edited = withDesign(base, (d) => {
      const block = lastBlock(d)
      return replaceOnce(d, block, `- item\n\n  ~~~\n<pre>\n~~~\n${block}`)
    })
    expect(lastBlock(textOf(edited.design))).toBe(lastBlock(textOf(base.design)))
    const indented = lineOf(edited, "  ~~~")
    const close = lineOf(edited, "~~~")
    expect(indented).toBeGreaterThan(0)
    expect(close).toBe(indented + 2)
    expect(designFindings(edited)).toEqual([fenceFinding(indented, 3), fenceFinding(close, 1)])
  })

  it("fails on an indented backtick fence (ruling R16)", () => {
    const edited = withDesign(base, (d) => `${d}\n  \`\`\`text\nsome text\n  \`\`\`\n`)
    const lines = textOf(edited.design).split("\n")
    const first = lines.indexOf("  ```text") + 1
    const second = lines.lastIndexOf("  ```") + 1
    expect(designFindings(edited)).toEqual([fenceFinding(first, 3), fenceFinding(second, 3)])
  })

  it.each([
    { name: "a U+00A0", char: "\u00a0", code: "00A0", category: "Zs" },
    { name: "a U+200B", char: "\u200b", code: "200B", category: "Cf" },
    { name: "a U+2028", char: "\u2028", code: "2028", category: "Zl" },
  ])("fails on $name alone in the design, naming its line, column and category (ruling R16)", ({ char, code, category }) => {
    const edited = withDesign(base, (d) => `${d}\nsome${char}text\n`)
    const at = lineOf(edited, `some${char}text`)
    expect(at).toBeGreaterThan(0)
    expect(designFindings(edited)).toEqual([unusualFinding(at, 5, code, category)])
  })

  it("passes the design as it is: no unusual character and no fence but the allowed shape (the twin of ruling R16)", () => {
    expect(designFindings(base)).toEqual([])
    const blocks = readVerifiedBlocks(root)
    expect(Result.isSuccess(blocks) ? blocks.success.length : 0).toBe(13)
  })

  it("fails on a removed block", () => {
    const edited = withDesign(base, (d) => replaceOnce(d, blockOf(d, headers.items), ""))
    expectFindings(edited, "the design has 12 Statement blocks; the baseline approves 13", "Statement block 9: header is")
  })

  it("fails on a duplicated block", () => {
    const edited = withDesign(base, (d) => {
      const block = blockOf(d, headers.nullable)
      return replaceOnce(d, block, `${block}\n${block}`)
    })
    expectFindings(edited, "the design has 14 Statement blocks; the baseline approves 13", "Statement block 7: header is")
  })

  it("fails on reordered blocks", () => {
    const edited = withDesign(base, (d) => {
      const six = blockOf(d, headers.nullable)
      const seven = blockOf(d, headers.first)
      return replaceOnce(replaceOnce(d, six, "<six>"), seven, six).replace("<six>", seven)
    })
    expectFindings(edited, "Statement block 6: header is", "Statement block 7: header is")
  })
})

describe("placement", () => {
  it("fails on a declaration moved with a matching edit to placement.json", () => {
    const moved = withSource(
      withSource(base, analysis, (m) => replaceOnce(m, nullableText, "")),
      parser,
      beforeEnd(nullableText),
    )
    const edited = withPlacement(moved, (p) =>
      replaceOnce(p, '"name": "nullable",\n      "kind": "def",\n      "module": "Heald/Analysis.lean"', '"name": "nullable",\n      "kind": "def",\n      "module": "Heald/Parser.lean"'),
    )
    expectFindings(edited, "is nullable (block 6, def, Heald/Parser.lean")
  })

  it("fails on SSem moved to Lowered in 10.1, placement.json and Lean together", () => {
    const design = withDesign(base, (d) =>
      replaceOnce(
        replaceOnce(d, "`SValid`, `seval`, `SSem` |", "`SValid`, `seval` |"),
        "`Closed`, `Realized` |",
        "`Closed`, `Realized`, `SSem` |",
      ),
    )
    const moved = withSource(withSource(design, grammar, (m) => replaceOnce(m, ssemText, "")), lowered, beforeEnd(ssemText))
    const edited = withPlacement(moved, (p) =>
      replaceOnce(p, '"name": "SSem",\n      "kind": "def",\n      "module": "Heald/Grammar.lean"', '"name": "SSem",\n      "kind": "def",\n      "module": "Heald/Lowered.lean"'),
    )
    expectFindings(edited, "placement.json: entry 8 is SSem (block 1, def, Heald/Lowered.lean", "C2's rule gives SSem (block 1, def, Heald/Grammar.lean")
  })

  it("fails on a declaration in the wrong module", () => {
    const edited = withSource(withSource(base, analysis, (m) => replaceOnce(m, nullableText, "")), parser, beforeEnd(nullableText))
    expectFindings(edited, "nullable: in Heald/Parser.lean, but C2 places it in Heald/Analysis.lean")
  })

  it("fails on a declaration found only in a comment", () => {
    const edited = withSource(base, analysis, (m) => replaceOnce(m, nullableText, `/-\n${nullableText}-/\n\n`))
    expectFindings(edited, "nullable: missing from Heald/Analysis.lean")
  })
})

describe("the modules against the approved text", () => {
  it("fails on a body edited with no syntax-change entry", () => {
    const edited = withSource(base, parser, (m) => replaceOnce(m, "4 * c.lowered.nodes.length * n + 2", "4 * c.lowered.nodes.length * n + 3"))
    expectFindings(edited, "Heald/Parser.lean: fuelFor differs from the approved text")
  })

  it("fails on a weakened theorem statement", () => {
    const edited = withSource(base, spec, (m) => replaceOnce(m, "parse c kind w ≠ .stuck", "True"))
    expectFindings(edited, "Heald/Spec.lean: P1_parse_not_stuck differs from the approved text")
  })

  it("fails on reordered binders in a proposition", () => {
    const edited = withSource(base, spec, (m) =>
      replaceOnce(m, "(n : NodeId) (w : List T),\n    (∃ d, Valid g kind n d w)", "(w : List T) (n : NodeId),\n    (∃ d, Valid g kind n d w)"),
    )
    expectFindings(edited, "Heald/Spec.lean: G1_bridge differs from the approved text")
  })

  it("fails on a dropped instance binder in a proposition", () => {
    const edited = withSource(base, spec, (m) =>
      replaceOnce(m, "def L7_alt_comm : Prop :=\n  ∀ {T K V : Type} [DecidableEq K]", "def L7_alt_comm : Prop :=\n  ∀ {T K V : Type}"),
    )
    expectFindings(edited, "Heald/Spec.lean: L7_alt_comm differs from the approved text")
  })

  it("fails on an extra open command, declarations unchanged", () => {
    const edited = withSource(base, analysis, beforeEnd("open Classical\n"))
    expectFindings(edited, "Heald/Analysis.lean:", "a command C2 does not allow: `open Classical`")
  })

  it("fails on an indented extra local declaration, declarations unchanged", () => {
    const edited = withSource(base, analysis, beforeEnd('  local notation "ℕ₀" => Nat\n'))
    expectFindings(edited, 'a command C2 does not allow: `local notation "ℕ₀" => Nat`')
  })

  it("fails on an extra variable line, declarations unchanged", () => {
    const edited = withSource(base, analysis, beforeEnd("variable (n : Nat)\n"))
    expectFindings(edited, "Heald/Analysis.lean: its commands are not C2's")
  })

  it("fails on an indented extra variable line", () => {
    const edited = withSource(base, analysis, beforeEnd("    variable (n : Nat)\n"))
    expectFindings(edited, "Heald/Analysis.lean: its commands are not C2's")
  })

  it("fails on an extra module that nothing imports", () => {
    const edited = withSource(base, "Heald/Extra.lean", () => "import Heald.Spec\n")
    expectFindings(edited, "unexpected file proofs/heald/Heald/Extra.lean")
  })

  it("fails on an extra module that Heald.lean imports", () => {
    const edited = withSource(withSource(base, "Heald/Extra.lean", () => "import Heald.Spec\n"), "Heald.lean", (m) => `${m}import Heald.Extra\n`)
    expectFindings(edited, "unexpected file proofs/heald/Heald/Extra.lean", "Heald.lean: expected exactly")
  })

  it("fails on a third file beside the laws under Heald/Theorems (T02b, ruling C5)", () => {
    const edited = withSource(base, "Heald/Theorems/Extra.lean", () => "import Heald.Spec\n")
    expectFindings(edited, "unexpected file proofs/heald/Heald/Theorems/Extra.lean")
  })

  it("fails on Heald.lean without the import of the laws (T02b, ruling C5)", () => {
    const edited = withSource(base, "Heald.lean", (m) => replaceOnce(m, "import Heald.Theorems.Laws\n", ""))
    expectFindings(edited, "Heald.lean: expected exactly [import Heald.Attr; import Heald.Grammar; import Heald.Lowered; import Heald.Mathlib; import Heald.Analysis; import Heald.Parser; import Heald.Spec; import Heald.Theorems.Laws; import Heald.Examples]")
  })

  it("fails on Heald.lean importing the axioms file, which would put #print into every build of Heald", () => {
    const edited = withSource(base, "Heald.lean", (m) => `${m}import Heald.Axioms\n`)
    expectFindings(edited, "Heald.lean: expected exactly")
  })

  it("scans the laws for forbidden tokens like every other module", () => {
    const edited = withSource(base, lawsModule, beforeEnd("theorem probe : False := sorry\n"))
    expectFindings(edited, "Heald/Theorems/Laws.lean:", "forbidden token `sorry`")
  })

  it("fails when the attribute module declares something else", () => {
    const edited = withSource(base, modulePath("Attr"), beforeEnd("def extra : Nat := 1\n"))
    expectFindings(edited, "Heald/Attr.lean: its commands are not C2's")
  })

  const initializer = "initialize healdExecAttr : Lean.TagAttribute ←\n  Lean.registerTagAttribute `heald_exec\n"

  it("passes an attribute module whose doc comment and description are reworded (the twin)", () => {
    const edited = withSource(base, modulePath("Attr"), (m) =>
      replaceOnce(
        replaceOnce(m, "/-- `@[heald_exec]` marks", "/-- The attribute `@[heald_exec]` marks"),
        '"an executable definition in heald\'s correspondence inventory (design 11.2)"',
        '"reworded description"',
      ),
    )
    expect(check(edited)).toEqual([])
  })

  it("fails when the initializer registers another tag before heald_exec", () => {
    const edited = withSource(base, modulePath("Attr"), (m) =>
      replaceOnce(
        m,
        initializer,
        'initialize healdExecAttr : Lean.TagAttribute ← do\n  let _ ← Lean.registerTagAttribute `heald_other "another tag"\n  Lean.registerTagAttribute `heald_exec\n',
      ),
    )
    expectFindings(edited, "Heald/Attr.lean: its initializer is not exactly a doc comment and")
  })

  it("fails when the initializer has no doc comment", () => {
    const edited = withSource(base, modulePath("Attr"), (m) => m.replace(/\/-- `@\[heald_exec\]`[\s\S]*?-\/\n/u, "-- no doc comment\n"))
    expectFindings(edited, "Heald/Attr.lean: its initializer is not exactly a doc comment and")
  })
})

describe("syntax-change entries", () => {
  const entry = { block: 6, declaration: "productive", reason: "fixture", before: ".valueAt false n", after: ".valueAt (false) n" }
  const applied = (inputs: Inputs): Inputs =>
    withSource(inputs, analysis, (m) => replaceOnce(m, "(productiveTable g).valueAt false n", "(productiveTable g).valueAt (false) n"))

  it("passes a declaration entry that is exact and applied (the twin)", () => {
    expect(check(applied(withChanges(base, (c) => c + declarationEntry(entry))))).toEqual([])
  })

  it("fails on an entry with no reason", () => {
    expectFindings(applied(withChanges(base, (c) => c + declarationEntry({ ...entry, reason: "" }))), "syntax change 99 has no reason")
  })

  it("fails on a before text that is not in its declaration", () => {
    expectFindings(
      applied(withChanges(base, (c) => c + declarationEntry({ ...entry, before: ".valueAt true n" }))),
      "syntax change 99: its before text is not in productive",
    )
  })

  it("fails on a before text that matches more than once", () => {
    expectFindings(
      withChanges(base, (c) => c + declarationEntry({ ...entry, block: 6, declaration: "seqNullable", before: "seqNullable", after: "seqNullable'" })),
      "syntax change 99: its before text matches 2 times in seqNullable",
    )
  })

  it("fails on a before text whose matches overlap: `))` in Lowered.shape's `)))` (ruling R14)", () => {
    const overlapping = { block: 2, declaration: "Lowered.shape", reason: "fixture", before: "))", after: ") )" }
    const edited = withSource(withChanges(base, (c) => c + declarationEntry(overlapping)), lowered, (m) =>
      replaceOnce(m, "(p.1 = n)))", "(p.1 = n) ))"),
    )
    expectFindings(edited, "syntax change 99: its before text matches 2 times in Lowered.shape")
  })

  it("passes an entry for Lowered.shape whose before text matches once (the overlap fixture's twin)", () => {
    const once = { block: 2, declaration: "Lowered.shape", reason: "fixture", before: "n)))", after: "n) ))" }
    const edited = withSource(withChanges(base, (c) => c + declarationEntry(once)), lowered, (m) =>
      replaceOnce(m, "(p.1 = n)))", "(p.1 = n) ))"),
    )
    expect(check(edited)).toEqual([])
  })

  it("fails on an entry whose after text equals its before text", () => {
    expectFindings(
      withChanges(base, (c) => c + declarationEntry({ ...entry, after: entry.before })),
      "syntax change 99: it makes no change",
    )
  })

  it("passes two entries for one declaration applied in order, the second on the first's result (the twin)", () => {
    const second = { ...entry, number: 100, before: ".valueAt (false) n", after: ".valueAt (id false) n" }
    const inputs = withSource(withChanges(base, (c) => c + declarationEntry(entry) + declarationEntry(second)), analysis, (m) =>
      replaceOnce(m, "(productiveTable g).valueAt false n", "(productiveTable g).valueAt (id false) n"),
    )
    expect(check(inputs)).toEqual([])
  })

  it("fails on a second entry whose before text the first entry already replaced", () => {
    const second = { ...entry, number: 100, after: ".valueAt (id false) n" }
    expectFindings(
      applied(withChanges(base, (c) => c + declarationEntry(entry) + declarationEntry(second))),
      "syntax change 100: its before text is not in productive after the entries before it",
    )
  })

  const member = { block: 2, declaration: "lowerAlts", reason: "fixture", before: "| _, [] => []", after: "| _, ([]) => []" }
  const memberApplied = (inputs: Inputs): Inputs =>
    withSource(inputs, lowered, (m) => replaceOnce(m, "  | _, [] => []\n", "  | _, ([]) => []\n"))

  it("passes an entry that names the member of a mutual group it changes (the twin)", () => {
    expect(check(memberApplied(withChanges(base, (c) => c + declarationEntry(member))))).toEqual([])
  })

  it("fails on an entry that names one member of a mutual group and changes another", () => {
    expectFindings(
      memberApplied(withChanges(base, (c) => c + declarationEntry({ ...member, declaration: "lowerExpr" }))),
      "syntax change 99: its before text is not in lowerExpr",
    )
  })

  it("fails on an entry that is never applied", () => {
    expectFindings(
      withChanges(base, (c) => c + declarationEntry(entry)),
      "syntax change 99 is never applied in Heald/Analysis.lean (productive)",
    )
  })

  it("fails on an entry applied outside its declaration", () => {
    const outside = withSource(withChanges(base, (c) => c + declarationEntry(entry)), analysis, (m) =>
      replaceOnce(m, "(nullableTable g).valueAt false n", "(nullableTable g).valueAt (false) n"),
    )
    expectFindings(
      outside,
      "Heald/Analysis.lean: nullable differs from the approved text",
      "syntax change 99 is never applied in Heald/Analysis.lean (productive)",
    )
  })

  const option = "register_option heald.probe : Bool := { defValue := false }"
  const appendOption = (inputs: Inputs): Inputs =>
    withSource(inputs, analysis, (m) =>
      replaceOnce(m, "(productiveTable g).valueAt false n\n", `(productiveTable g).valueAt false n\n\n${option}\n`),
    )

  it("fails on an entry whose after text appends a command to its declaration", () => {
    const appended = { ...entry, after: `.valueAt false n\n\n${option}` }
    expectFindings(
      appendOption(withChanges(base, (c) => c + declarationEntry(appended))),
      "syntax change 99: its after text changes the command keywords: [] becomes [register_option]",
    )
  })

  it("fails on a command appended to a declaration, checked apart from its text", () => {
    expectFindings(appendOption(base), `Heald/Analysis.lean:123: a command C2 does not allow: \`${option}\``)
  })

  const signature = "@[heald_exec] def productive (g"
  const opened = (inputs: Inputs): Inputs =>
    withSource(inputs, analysis, (m) => replaceOnce(m, signature, `open Nat in\n${signature}`))

  it("fails on an entry that prefixes its declaration with open ... in", () => {
    const prefixed = { ...entry, before: signature, after: `open Nat in\n${signature}` }
    expectFindings(
      opened(withChanges(base, (c) => c + declarationEntry(prefixed))),
      "syntax change 99: its after text changes the command keywords: [@[, def] becomes [@[, def, in, open]",
    )
  })

  it("fails on a declaration prefixed with open ... in, checked apart from its text", () => {
    expectFindings(
      opened(base),
      "Heald/Analysis.lean:120: productive: its prefix and keyword are `open Nat in @[heald_exec]` `def`; approved `@[heald_exec]` `def`",
      "Heald/Analysis.lean:120: productive: its command keywords are [@[, def, in, open]; approved [@[, def]",
      "Heald/Analysis.lean: productive differs from the approved text",
    )
  })

  const line = "import Mathlib.Data.Finset.Basic"
  const withImport = (inputs: Inputs, count: number): Inputs =>
    withSource(inputs, analysis, (m) => replaceOnce(m, "import Heald.Mathlib\n", `import Heald.Mathlib\n${`${line}\n`.repeat(count)}`))

  it("passes an import entry whose module has its line once (the twin)", () => {
    expect(check(withImport(withChanges(base, (c) => c + importEntry(line, "fixture")), 1))).toEqual([])
  })

  it("fails on an import entry whose module lacks its line", () => {
    expectFindings(withChanges(base, (c) => c + importEntry(line, "fixture")), `syntax change 99: Heald/Analysis.lean lacks \`${line}\``)
  })

  it("fails on an import entry whose module has its line twice", () => {
    expectFindings(
      withImport(withChanges(base, (c) => c + importEntry(line, "fixture")), 2),
      `syntax change 99: Heald/Analysis.lean has \`${line}\` 2 times`,
    )
  })

  it("fails on an import entry whose line is not a Mathlib import", () => {
    expectFindings(withChanges(base, (c) => c + importEntry("import Lean.Data.HashMap", "fixture")), "is not a Mathlib import")
  })

  it("fails on an import entry with no reason", () => {
    expectFindings(withImport(withChanges(base, (c) => c + importEntry(line, "")), 1), "syntax change 99 has no reason")
  })
})

describe("forbidden tokens", () => {
  const tokens = ["sorry", "admit", "native_decide", "axiom", "partial", "unsafe", "implemented_by", "extern"] as const

  it.each(tokens)("fails on %s in a module, outside comments and strings", (token) => {
    expectFindings(withSource(base, spec, beforeEnd(`def probe := ${token}\n`)), `Heald/Spec.lean:`, `forbidden token \`${token}\``)
  })

  it("fails on sorry in Heald.lean", () => {
    expectFindings(withSource(base, "Heald.lean", (m) => `${m}def probe := sorry\n`), "Heald.lean:10: forbidden token `sorry`")
  })

  it("reports the token even when the command around it is also illegal", () => {
    expectFindings(
      withSource(base, spec, beforeEnd("axiom probe : False\n")),
      "forbidden token `axiom`",
      "a command C2 does not allow: `axiom probe : False`",
    )
  })

  it("does not count a token inside a comment (the twin)", () => {
    const findings = check(withSource(base, spec, beforeEnd("-- sorry\n/- admit -/\n/-- native_decide -/\n")))
    expect(findings.filter((finding) => finding.includes("forbidden token"))).toEqual([])
  })

  it("counts a token inside a plain string, and refuses the string", () => {
    expectFindings(
      withSource(base, spec, beforeEnd('def probe := "native_decide"\n')),
      "forbidden token `native_decide`",
      "a string or character literal; only Heald/Attr.lean may hold one",
    )
  })

  const interpolated = 'def probe : String := s!"{(sorry : Nat)}"\n'
  const raw = 'def probe : String := r#""sorry""#\n'

  it.each([
    { form: "an interpolated string", text: interpolated },
    { form: "a raw string", text: raw },
  ])("finds sorry inside $form, apart from the command check", ({ text }) => {
    expect(forbiddenIn(text)).toEqual([{ token: "sorry", line: 1 }])
  })

  it.each([
    { form: "an interpolated string", text: interpolated },
    { form: "a raw string", text: raw },
    { form: "a character literal", text: "def probe : Char := 'a'\n" },
  ])("refuses $form outside Heald/Attr.lean, apart from the command check", ({ text }) => {
    expect(literalErrors(spec, text)[0]).toBe("Heald/Spec.lean:1: a string or character literal; only Heald/Attr.lean may hold one")
    expect(literalErrors(modulePath("Attr"), text)).toEqual([])
  })

  it("passes a primed name and code with no literal (the twin)", () => {
    const text = "def probe' (x' : Nat) : Nat := x' + 1 -- \"sorry\"\n"
    expect(forbiddenIn(text)).toEqual([])
    expect(literalErrors(spec, text)).toEqual([])
  })

  it("reports a literal in a module through the statement test", () => {
    expectFindings(withSource(base, spec, beforeEnd("def probe : Char := 'a'\n")), "a string or character literal")
  })
})

describe("unreadable and empty inputs", () => {
  const cases = [
    { name: "the design", inputs: { ...base, design: Result.succeed("") }, finding: "docs/plans/2026-12-13-heald-design.md is empty" },
    { name: "the baseline", inputs: { ...base, baseline: Result.succeed(" \n") }, finding: "approved-statements.json is empty" },
    { name: "placement.json", inputs: { ...base, placement: Result.succeed("") }, finding: "placement.json is empty" },
    { name: "a module", inputs: withSource(base, spec, () => ""), finding: "proofs/heald/Heald/Spec.lean is empty" },
    { name: "an unreadable design", inputs: { ...base, design: Result.fail("cannot read the design") }, finding: "cannot read the design" },
    {
      name: "an unreadable module",
      inputs: { ...base, sources: base.sources.map((s) => (s.path === parser ? { path: s.path, text: Result.fail("cannot read Parser") } : s)) },
      finding: "cannot read Parser",
    },
  ]

  it.each(cases)("fails on $name", ({ inputs, finding }) => {
    expectFindings(inputs, finding)
  })

  it("reports a missing file as unreadable", () => {
    expect(readText(root, "proofs/heald/Heald/Missing.lean")).toEqual(
      Result.fail("cannot read proofs/heald/Heald/Missing.lean: it does not exist"),
    )
  })

  it("reports a missing module of C2 as unreadable", () => {
    expectFindings(
      { ...base, sources: base.sources.map((s) => (s.path === lowered ? { path: s.path, text: readText(root, "proofs/heald/Heald/Gone.lean") } : s)) },
      "cannot read proofs/heald/Heald/Gone.lean",
    )
  })
})

describe("C3's reference conversions", () => {
  const references = [
    {
      name: "H1_check_ok",
      text: "def H1_check_ok : Prop :=\n  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V),\n    (∃ c, check G = .ok c) ↔ Admissible G",
    },
    {
      name: "L7_alt_comm",
      text: "def L7_alt_comm : Prop :=\n  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)\n    (a b : Expr T K V),\n    SSem G kind (.alt [a, b]) = SSem G kind (.alt [b, a])",
    },
    {
      name: "A3n_first_needs_productive",
      text: "def A3n_first_needs_productive : Prop :=\n  ∃ (g : Lowered Bool Bool Unit) (n : NodeId) (k : Bool),\n    g.WF ∧ k ∈ first g n ∧ ¬ FirstSpec g n k",
    },
  ]

  it.each(references)("converts $name exactly as C3 writes it", ({ name, text }) => {
    const blocks = readVerifiedBlocks(root)
    const approved = Result.flatMap(blocks, approvedOf)
    const declaration = Result.isSuccess(approved)
      ? approved.success.declarations.find((d) => d.names.includes(name))
      : undefined
    expect(declaration).toBeDefined()
    const converted = declaration === undefined ? Result.fail("none") : propositionOf(declaration.text, declaration.ambient)
    expect(Result.map(converted, (t) => t.replace(/^\/--[\s\S]*?-\/ /u, ""))).toEqual(Result.succeed(normalize(text)))
  })
})

describe("the Lean-parser comparator on the files T02b adds (ruling C5)", () => {
  const context = contextOf(base, overrides)
  const plans = Result.isSuccess(context) ? plansOf(context.success) : Result.fail([])
  const planFor = (path: string) => (Result.isSuccess(plans) ? plans.success.get(path) : undefined)

  /** A Lean position, line from 1 and column in code points, of an offset in `text`. */
  const positionOf = (text: string, offset: number): ReadonlyArray<number> => {
    const before = text.slice(0, offset).split("\n")
    return [before.length, Array.from(before.at(-1) ?? "").length]
  }

  /** A parse as Lean's probe would report it: the header and each command, found in order in `text`. */
  const parsedOf = (path: string, text: string, header: string, commands: ReadonlyArray<readonly [string, string]>) => {
    const node = (kind: string, snippet: string, from: number) => {
      const at = text.indexOf(snippet, from)
      expect(at, `fixture snippet ${JSON.stringify(snippet.slice(0, 40))}`).toBeGreaterThanOrEqual(0)
      return { kind, range: [...positionOf(text, at), ...positionOf(text, at + snippet.length)], end: at + snippet.length }
    }
    const head = node(leanKind.header, header, 0)
    const nodes = commands.reduce<ReadonlyArray<{ readonly kind: string; readonly range: ReadonlyArray<number>; readonly end: number }>>(
      (found, [kind, snippet]) => [...found, node(kind, snippet, found.at(-1)?.end ?? head.end)],
      [],
    )
    return { path, header: head, commands: nodes, messages: [], complete: true }
  }

  /** The commands of a laws file: the namespace, each theorem up to its blank line, the end. */
  const lawsCommands = (text: string): ReadonlyArray<readonly [string, string]> => [
    [leanKind.namespace, "namespace Heald"],
    ...text
      .split("\n\n")
      .filter((chunk) => chunk.startsWith("theorem ") || chunk.startsWith("open "))
      .map((chunk): readonly [string, string] => [chunk.startsWith("open ") ? "Lean.Parser.Command.open" : leanKind.declaration, chunk.trimEnd()]),
    [leanKind.end, "end Heald"],
  ]

  const laws = textOf(base.sources.find((source) => source.path === lawsModule)?.text ?? Result.fail(""))
  const compareLaws = (text: string): ReadonlyArray<string> => {
    const plan = planFor(lawsModule)
    expect(plan).toBeDefined()
    return plan === undefined ? [] : compareParse(lawsModule, text, parsedOf(lawsModule, text, "import Heald.Spec", lawsCommands(text)), plan)
  }

  it("passes the committed laws file (the twin)", () => {
    expect(compareLaws(laws)).toEqual([])
  })

  it("fails on L7 stated as True", () => {
    const at = laws.indexOf("theorem L7_alt_comm_holds")
    const end = laws.indexOf("\n\ntheorem L9_alt_unit_holds")
    const edited = `${laws.slice(0, at)}theorem L7_alt_comm_holds : True := trivial${laws.slice(end)}`
    expect(compareLaws(edited)).toEqual([
      expect.stringContaining(
        "the command Lean parses as L7_alt_comm_holds is `theorem L7_alt_comm_holds : True := trivial`; C2 gives `theorem L7_alt_comm_holds : L7_alt_comm := <proof>`",
      ),
    ])
  })

  it("fails on an open command between the laws", () => {
    const edited = replaceOnce(laws, "\n\ntheorem L9_alt_unit_holds", "\n\nopen Classical\n\ntheorem L9_alt_unit_holds")
    expect(compareLaws(edited)).toEqual([
      expect.stringContaining("Lean parses command 3 as `Lean.Parser.Command.open`; C2 lists `Lean.Parser.Command.declaration` (L9_alt_unit_holds)"),
    ])
  })

  it("fails on an axioms file with a #check in place of a #print axioms", () => {
    const plan = planFor(axiomsModule)
    expect(plan).toBeDefined()
    const commands = theoremNames.map((name): readonly [string, string] =>
      name === "Heald.L9_alt_unit_holds" ? ["Lean.Parser.Command.check", `#check ${name}`] : [leanKind.printAxioms, `#print axioms ${name}`],
    )
    const text = `import Heald\n${commands.map(([, command]) => `${command}\n`).join("")}`
    const parsed = parsedOf(axiomsModule, text, "import Heald", commands)
    expect(plan === undefined ? [] : compareParse(axiomsModule, text, parsed, plan)).toEqual([
      expect.stringContaining("Lean parses command 2 as `Lean.Parser.Command.check`; C2 lists `Lean.Parser.Command.printAxioms`"),
    ])
  })
})

describe("the closure generator's inventory", () => {
  it("passes the repository's file, with a pair for each of the 56 theorems (the twin)", () => {
    const file = generate(root, [])
    expect(Result.isSuccess(file)).toBe(true)
    const text = Result.isSuccess(file) ? file.success : ""
    expect(text.split("\n").filter((l) => /^theorem \S+_closure : /u.test(l))).toHaveLength(56)
    expect(text).toContain(closureLine("L7_alt_comm"))
  })

  const inputs = closureInputs(root)
  const inventory = (edit: (file: string) => string): ReadonlyArray<string> => {
    const file = Result.flatMap(inputs, (i) => closureFile(i.approved, i.changes, []))
    expect(Result.isSuccess(inputs) && Result.isSuccess(file)).toBe(true)
    return Result.isSuccess(inputs) && Result.isSuccess(file) ? inventoryOf(inputs.success, edit(file.success)) : []
  }
  const later = Result.isSuccess(inputs) ? laterVariablesOf(inputs.success.approved) : []
  const block12 = later[0]?.text ?? "(none)"
  const variable2 = Result.isSuccess(inputs) ? inputs.success.approved.variable : "(none)"

  it("knows one later variable line, block 12's, and where it goes", () => {
    expect(later).toHaveLength(1)
    expect(block12).toBe("variable (G : Grammar T K V) (kind : T → K)")
  })

  it("passes the generated file as it is (the twin)", () => {
    expect(inventory((file) => file)).toEqual([])
  })

  it("fails when block 2's variable line is missing from the header", () => {
    expect(inventory((file) => replaceOnce(file, `\n\n${variable2}\n`, "\n"))).toEqual(
      expect.arrayContaining([expect.stringContaining(`inventory: header: command 3 is`)]),
    )
  })

  it("fails when block 12's variable line appears twice", () => {
    expect(inventory((file) => replaceOnce(file, `\n\n${block12}\n`, `\n\n${block12}\n\n${block12}\n`))).toEqual(
      expect.arrayContaining([`inventory: variable: \`${block12}\` appears 2 times after the header; expected once`]),
    )
  })

  it("fails when block 12's variable line is missing", () => {
    expect(inventory((file) => replaceOnce(file, `\n\n${block12}\n`, "\n"))).toEqual(
      expect.arrayContaining([`inventory: variable: \`${block12}\` appears 0 times after the header; expected once`]),
    )
  })

  it("fails when block 12's variable line moves away from its approved position", () => {
    expect(
      inventory((file) => replaceOnce(replaceOnce(file, `\n\n${block12}\n`, "\n"), `${variable2}\n`, `${variable2}\n\n${block12}\n`)),
    ).toEqual(expect.arrayContaining([expect.stringMatching(/^inventory: variable: `variable \(G : Grammar T K V\) \(kind : T → K\)` is not between \S+_closure and \S+_approved$/u)]))
  })

  const h1 = closureLine("H1_check_ok")
  const h1l = closureLine("H1l_check_lowered")

  it("fails when H1_check_ok_closure moves after H1l_check_lowered_closure", () => {
    const found = inventory((file) => replaceOnce(replaceOnce(file, `${h1}\n\n`, ""), `${h1l}\n`, `${h1l}\n\n${h1}\n`))
    expect(found).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^inventory: H1_check_ok: command \d+ is `theorem H1l_check_lowered_approved/u),
        expect.stringMatching(/^closure file: line \d+ differs from the canonical rendering: found "theorem H1l_check_lowered_approved/u),
      ]),
    )
  })

  it("fails when a command sits between H1_check_ok_approved and its comparison", () => {
    const option = "register_option heald.probe : Bool := { defValue := false }"
    const found = inventory((file) => replaceOnce(file, `${h1}\n`, `${option}\n\n${h1}\n`))
    expect(found).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^inventory: H1_check_ok: command \d+ is `register_option heald\.probe[^`]*`; expected `theorem H1_check_ok_closure /u),
        expect.stringMatching(/^closure file: line \d+ differs from the canonical rendering: found "register_option/u),
      ]),
    )
  })

  it("fails when a placeholder's signature differs from the verified text", () => {
    const found = inventory((file) => replaceOnce(file, "theorem L7_alt_comm_approved", "theorem L7_alt_comm_approved {W : Type}"))
    expect(found).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^inventory: L7_alt_comm: command \d+ is `theorem L7_alt_comm_approved \{W : Type\}/u),
        expect.stringMatching(/^closure file: line \d+ differs from the canonical rendering/u),
      ]),
    )
  })

  it("fails when a placeholder's proof is not sorry", () => {
    const found = inventory((file) => replaceOnce(file, `:= sorry\n\n${h1}`, `:= by trivial\n\n${h1}`))
    expect(found).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^inventory: H1_check_ok: command \d+ is `theorem H1_check_ok_approved/u),
        expect.stringMatching(/^closure file: line \d+ differs from the canonical rendering: found ".*:= by trivial"/u),
      ]),
    )
  })

  it("fails, naming the theorem, when one theorem's pair is left out", () => {
    const file = generate(root, ["L7_alt_comm"])
    expect(Result.isFailure(file) ? file.failure : []).toEqual(
      expect.arrayContaining([
        "inventory: L7_alt_comm: 0 L7_alt_comm_approved theorems; expected 1",
        "inventory: L7_alt_comm: 0 L7_alt_comm_closure theorems; expected 1",
      ]),
    )
  })
})
