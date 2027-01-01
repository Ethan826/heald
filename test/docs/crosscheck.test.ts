// The CommonMark cross-check of the approved Statement blocks (task T02d).
//
// Facts:
// - commonmark 0.31.2, the CommonMark reference parser, finds exactly the
//   Statement code blocks that test/support/statements.ts verified: the
//   same count, and at each position the same content, byte for byte
//   (rulings C4, C6). Each is a top-level fenced block opened by exactly
//   "```lean" and closed by exactly "```", and no other line of the design
//   holds the marker `-- Statement.`.
// - The design uses only the node types of C5's census, and the
//   checker's `acceptedTypes` is exactly that set, read from its source
//   with the TypeScript parser (ruling C8).
// - test/support/commonmark.d.ts declares exactly C2's members, and each
//   holds at run time on every node of the design (ruling C3).
//
// Every fixture holds the extractor's result fixed (ruling C7): the
// approved blocks are read once from the unedited tree, and each fixture
// edits the design alone, or for the rows marked "extractor" the list
// alone. So each shows the parser catching the case by itself. Each
// must-fail fixture also runs its repaired counterpart, which passes.
// Lines are computed from the edited text with CommonMark's line split,
// never written as numbers.
//
// Blind spot: the check sees the design as commonmark 0.31.2 parses it.
// Control bytes, Unicode categories and the fence shapes of blocks without
// a marker are the extractor's (rulings R14, R16, C6), and are tested in
// test/docs/statements.test.ts.
import { describe, expect, it } from "@effect/vitest"
import { Predicate, Result, Schema } from "effect"
import * as commonmark from "commonmark"
import ts from "typescript"
import { crossCheck, crossCheckWith } from "../support/crosscheck.ts"
import { type Block, designPath, parseJson, readText, readVerifiedBlocks, stringField } from "../support/statements.ts"

/** The repository root; vitest runs from it. */
const root = process.cwd()

/** A line ending as CommonMark reads one: LF, CR LF or a bare CR (lib/blocks.js:54). */
const lineBreak = /\r\n|\n|\r/u

/** The design as committed. */
const designRead = readText(root, designPath)
const design = Result.isSuccess(designRead) ? designRead.success : ""

/** The extractor's verified blocks of the unedited tree, read once. */
const verifiedRead = readVerifiedBlocks(root)
const approved: ReadonlyArray<Block> = Result.isSuccess(verifiedRead) ? verifiedRead.success : []

/** The 1-based CommonMark line of an offset in `text`. */
const lineAt = (text: string, offset: number): number => text.slice(0, offset).split(lineBreak).length

/** Every offset at which `needle` occurs in `text`. */
const occurrences = (text: string, needle: string): ReadonlyArray<number> => {
  const found: Array<number> = []
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) found.push(at)
  return found
}

/** The line of the one occurrence of `needle` in `text`; a fixture whose anchor is gone or repeated fails loudly. */
const lineOf = (text: string, needle: string): number => {
  expect(occurrences(text, needle), `fixture anchor ${JSON.stringify(needle.slice(0, 60))}`).toHaveLength(1)
  return lineAt(text, text.indexOf(needle))
}

/** Replaces the one occurrence of `from` in `text`. */
const replaceOnce = (text: string, from: string, to: string): string => {
  expect(occurrences(text, from), `fixture anchor ${JSON.stringify(from.slice(0, 60))}`).toHaveLength(1)
  return text.split(from).join(to)
}

/** Verified block `k`, from 1. */
const blockAt = (k: number): Block => {
  const block = approved[k - 1]
  expect(block, `verified block ${String(k)}`).toBeDefined()
  return block ?? { index: k, header: "", text: "" }
}

/** A verified block as the design writes it, fences included. */
const fenceOf = (block: Block): string => `\`\`\`lean\n${block.text}\`\`\`\n`

/** The opening lines of every occurrence of each block's fence in `text`, in order. */
const startsOf = (text: string, blocks: ReadonlyArray<Block>): ReadonlyArray<number> =>
  [...blocks.flatMap((block) => occurrences(text, fenceOf(block)).map((offset) => lineAt(text, offset)))].sort((a, b) => a - b)

/** The opening line of verified block `k` in the design as committed. */
const startOf = (k: number): number => {
  const starts = startsOf(design, [blockAt(k)])
  expect(starts, `the opening line of block ${String(k)}`).toHaveLength(1)
  return starts[0] ?? 0
}

/** The design's Statement blocks other than those numbered in `left`, in the edited text. */
const startsWithout = (text: string, ...left: ReadonlyArray<number>): ReadonlyArray<number> =>
  startsOf(text, approved.filter((block) => !left.includes(block.index)))

// The findings, as C4 words them.
const refused = (line: number, type: string): string =>
  `commonmark line ${String(line)}: a ${type} node, which the cross-check does not accept`
const stray = (line: number): string =>
  `commonmark line ${String(line)}: a line holding "-- Statement." that is not the first content line of a Statement code block`
const where = (k: number, line: number): string => `Statement code block ${String(k)} (commonmark line ${String(line)})`
const nested = (k: number, line: number, type: string): string =>
  `${where(k, line)}: it sits inside a ${type}; a Statement block is top-level`
const indented = (k: number, line: number): string =>
  `${where(k, line)}: it is an indented code block; a Statement block is fenced`
const infoIs = (k: number, line: number, info: string): string =>
  `${where(k, line)}: its info string is "${info}"; a Statement block's is "lean"`
const opening = (k: number, line: number): string => `${where(k, line)}: its opening line is not exactly "\`\`\`lean"`
const closing = (k: number, line: number): string => `${where(k, line)}: its closing line is not exactly "\`\`\`"`
const count = (lines: ReadonlyArray<number>, verified: number): string =>
  lines.length === 0
    ? `the parser finds 0 Statement code blocks; the extractor verified ${String(verified)}`
    : `the parser finds ${String(lines.length)} Statement code blocks, at commonmark lines ${lines.join(", ")}; the extractor verified ${String(verified)}`
const content = (k: number, line: number): string => `${where(k, line)}: its content differs from verified block ${String(k)}`

/** One input to the cross-check. */
interface Case {
  readonly design: string
  readonly verified: ReadonlyArray<Block>
}

/** The unedited tree: the repaired counterpart of every appended or inserted fixture. */
const base: Case = { design, verified: approved }

/** The design with text appended, the list unchanged. */
const appended = (suffix: string): Case => ({ design: `${design}${suffix}`, verified: approved })

/** The design edited, the list unchanged. */
const edited = (edit: (text: string) => string): Case => ({ design: edit(design), verified: approved })

/** The line, in the design with `suffix` appended, of the one line of `suffix` that starts with `text`. */
const appendedLine = (suffix: string, text: string): number => {
  const at = suffix.indexOf(`\n${text}`)
  expect(occurrences(suffix, `\n${text}`), `fixture anchor ${JSON.stringify(text)}`).toHaveLength(1)
  return lineAt(`${design}${suffix}`, design.length + at + 1)
}

/**
 * Asserts the exact findings of a must-fail case, at least one, and that
 * its repaired counterpart, the same input with the defect undone, has none.
 */
const mustFail = (failing: Case, repaired: Case, findings: ReadonlyArray<string>): void => {
  expect(findings.length, "a must-fail fixture predicts at least one finding").toBeGreaterThan(0)
  expect(crossCheck(failing.design, failing.verified)).toEqual(findings)
  expect(crossCheck(repaired.design, repaired.verified), "the repaired counterpart").toEqual([])
}

/** The 15 opening lines of the design as committed. */
const committedStarts = startsOf(design, approved)

/** An added Statement block's content lines. */
const addedBody = "-- Statement. Heald/Spec.lean: added.\ndef added : Nat := 1\n"

/** An added block appended in a fence opened by `open` and closed by `close`, after a blank line. */
const addedIn = (open: string, close: string): string => `\n${open}\n${addedBody}${close}\n`

describe("the extractor's verified blocks", () => {
  it("are read from the unedited tree: 15 of them", () => {
    expect(verifiedRead).toEqual(Result.succeed(expect.any(Array)))
    expect(approved).toHaveLength(15)
    expect(committedStarts).toHaveLength(15)
  })
})

describe("the cross-check on the design as it is", () => {
  it("passes", () => {
    expect(crossCheck(design, approved)).toEqual([])
  })
})

describe("added, hidden and reshaped Statement blocks (ruling C7)", () => {
  it("fails on an added block at the end: count", () => {
    const suffix = addedIn("```lean", "```")
    const at = appendedLine(suffix, "```lean\n-- Statement. Heald/Spec.lean: added.")
    mustFail(appended(suffix), base, [count([...committedStarts, at], 15)])
  })

  it.each([
    { fence: "four backticks", open: "````lean", close: "````" },
    { fence: "tildes", open: "~~~lean", close: "~~~" },
  ])("fails on a block added in $fence: opening, count", ({ open, close }) => {
    const suffix = addedIn(open, close)
    const at = appendedLine(suffix, open)
    mustFail(appended(suffix), base, [opening(16, at), count([...committedStarts, at], 15)])
  })

  // C7 predicted info, opening and count here. The parser differs (ruling
  // C10): the fence, indented three spaces, joins the design's last list
  // item, whose content is indented two; the next line, at column 0, does
  // not continue the item, so the item and its empty fence end there and
  // the marker line becomes a top-level paragraph.
  it("fails on a block appended in a fence indented three spaces, with text after lean: marker", () => {
    const suffix = addedIn("   ```lean title", "   ```")
    mustFail(appended(suffix), base, [stray(appendedLine(suffix, "-- Statement. Heald/Spec.lean: added."))])
  })

  it("fails on the same fence before the design's first line, outside any list: info, opening, count", () => {
    const failing: Case = { design: `${addedIn("   ```lean title", "   ```").slice(1)}\n${design}`, verified: approved }
    const at = lineOf(failing.design, "   ```lean title")
    mustFail(failing, base, [infoIs(1, at, "lean title"), opening(1, at), count([at, ...startsOf(failing.design, approved)], 15)])
  })

  it("fails on a block added with a longer closing fence: closing, count", () => {
    const suffix = addedIn("```lean", "`````")
    const at = appendedLine(suffix, "```lean\n-- Statement. Heald/Spec.lean: added.")
    mustFail(appended(suffix), base, [closing(16, at), count([...committedStarts, at], 15)])
  })

  it("fails on a block added and never closed: closing, count", () => {
    const suffix = `\n\`\`\`lean\n${addedBody}`
    const at = appendedLine(suffix, "```lean\n-- Statement. Heald/Spec.lean: added.")
    mustFail(appended(suffix), base, [closing(16, at), count([...committedStarts, at], 15)])
  })

  it("fails on a block added in a block quote: census, top level, opening, count", () => {
    const suffix = "\n> ```lean\n> -- Statement. Heald/Spec.lean: added.\n> def added : Nat := 1\n> ```\n"
    const at = appendedLine(suffix, "> ```lean")
    mustFail(appended(suffix), base, [
      refused(at, "block_quote"),
      nested(16, at, "block_quote"),
      opening(16, at),
      count([...committedStarts, at], 15),
    ])
  })

  it("fails on block 6 with one space before every line, delimiters included: opening", () => {
    const failing = edited((d) => {
      const block = fenceOf(blockAt(6))
      const spaced = block.split("\n").map((line, index, all) => (index === all.length - 1 ? line : ` ${line}`)).join("\n")
      return replaceOnce(d, block, spaced)
    })
    mustFail(failing, base, [opening(6, lineOf(failing.design, ` \`\`\`lean\n ${blockAt(6).header}\n`))])
  })

  it.each([
    { name: "an HTML comment", open: "<!--", close: "-->" },
    { name: "<pre>", open: "<pre>", close: "</pre>" },
  ])("fails on block 6 in $name: census, marker, count", ({ open, close }) => {
    const failing = edited((d) => replaceOnce(d, fenceOf(blockAt(6)), `${open}\n${fenceOf(blockAt(6))}${close}\n`))
    mustFail(failing, base, [
      refused(lineOf(failing.design, `${open}\n\`\`\`lean`), "html_block"),
      stray(lineOf(failing.design, `${blockAt(6).header}\n`)),
      count(startsWithout(failing.design, 6), 15),
    ])
  })

  it("fails on an HTML comment alone: census", () => {
    const suffix = "\n<!-- a note -->\n"
    mustFail(appended(suffix), base, [refused(appendedLine(suffix, "<!-- a note -->"), "html_block")])
  })

  it("fails on a bare CR before <pre> and </pre> around block 6, at CommonMark's lines", () => {
    const failing = edited((d) => replaceOnce(d, fenceOf(blockAt(6)), `\r<pre>\n${fenceOf(blockAt(6))}\r</pre>\n`))
    const pre = lineOf(failing.design, "<pre>\n```lean")
    expect(pre, "a bare CR ends a line, so <pre> is a line after the CR").toBe(failing.design.split("\n").indexOf("\r<pre>") + 2)
    mustFail(failing, base, [
      refused(pre, "html_block"),
      stray(lineOf(failing.design, `${blockAt(6).header}\n`)),
      count(startsWithout(failing.design, 6), 15),
    ])
  })

  it("fails on a tab inside block 6: content", () => {
    const failing = edited((d) => replaceOnce(d, "  | [] => true\n  | .terminal _ :: _ => false", "  | [] =>\ttrue\n  | .terminal _ :: _ => false"))
    mustFail(failing, base, [content(6, startOf(6))])
  })

  it.each(["<script>", "   <?php", "<![CDATA[", "<!DOCTYPE html>", "<div>", "<custom-tag>"])(
    "fails on an HTML block opened by %s: census",
    (opener) => {
      const suffix = `\n${opener}\n`
      mustFail(appended(suffix), base, [refused(appendedLine(suffix, opener), "html_block")])
    },
  )

  it("fails on a tilde fence with U+2028 in its info string around the last block: marker, count", () => {
    const open = "~~~text more"
    const failing = edited((d) => replaceOnce(d, fenceOf(blockAt(15)), `${open}\n${fenceOf(blockAt(15))}~~~\n`))
    mustFail(failing, base, [stray(lineOf(failing.design, `${blockAt(15).header}\n`)), count(startsWithout(failing.design, 15), 15)])
  })

  it("fails on a list item with an indented ~~~ fence, then <pre>, before the last block: census, marker, count", () => {
    const failing = edited((d) => replaceOnce(d, fenceOf(blockAt(15)), `- item\n\n  ~~~\n<pre>\n~~~\n${fenceOf(blockAt(15))}`))
    mustFail(failing, base, [
      refused(lineOf(failing.design, "<pre>\n~~~"), "html_block"),
      stray(lineOf(failing.design, `${blockAt(15).header}\n`)),
      count(startsWithout(failing.design, 15), 15),
    ])
  })

  it("fails on block 9 removed: count", () => {
    const failing = edited((d) => replaceOnce(d, fenceOf(blockAt(9)), ""))
    const starts = startsOf(failing.design, approved)
    expect(starts).toHaveLength(14)
    mustFail(failing, base, [count(starts, 15)])
  })

  it("fails on block 6 duplicated: count", () => {
    const failing = edited((d) => replaceOnce(d, fenceOf(blockAt(6)), `${fenceOf(blockAt(6))}\n${fenceOf(blockAt(6))}`))
    const starts = startsOf(failing.design, approved)
    expect(starts).toHaveLength(16)
    mustFail(failing, base, [count(starts, 15)])
  })

  it("fails on blocks 6 and 7 swapped: content 6, 7", () => {
    const six = fenceOf(blockAt(6))
    const seven = fenceOf(blockAt(7))
    const failing = edited((d) => replaceOnce(replaceOnce(d, six, "<six>"), seven, six).replace("<six>", seven))
    const starts = startsOf(failing.design, approved)
    expect(starts).toHaveLength(15)
    mustFail(failing, base, [content(6, starts[5] ?? 0), content(7, starts[6] ?? 0)])
  })

  it("fails on a whitespace edit in block 6: content", () => {
    const failing = edited((d) => replaceOnce(d, "  | [] => true\n  | .terminal _ :: _ => false", "  | []  => true\n  | .terminal _ :: _ => false"))
    mustFail(failing, base, [content(6, startOf(6))])
  })

  it("fails on a body edit in block 13: content", () => {
    const failing = edited((d) => replaceOnce(d, "4 * c.lowered.nodes.length * n + 2", "4 * c.lowered.nodes.length * n + 3"))
    mustFail(failing, base, [content(13, startOf(13))])
  })

  it("fails on a NUL inside block 6, which CommonMark reads as U+FFFD: content", () => {
    const failing = edited((d) => replaceOnce(d, "  | [] => true\n  | .terminal _ :: _ => false", "  | [] => tr\u0000ue\n  | .terminal _ :: _ => false"))
    expect(failing.design.includes("\uFFFD"), "the design holds no U+FFFD").toBe(false)
    mustFail(failing, base, [content(6, startOf(6))])
  })

  it("fails on a block added in a list item, indented two spaces: top level, opening, count", () => {
    const suffix = `\n- item\n\n  \`\`\`lean\n  -- Statement. Heald/Spec.lean: added.\n  def added : Nat := 1\n  \`\`\`\n`
    const at = appendedLine(suffix, "  ```lean")
    mustFail(appended(suffix), base, [nested(16, at, "item"), opening(16, at), count([...committedStarts, at], 15)])
  })

  it("fails on a block added three containers deep: census, top level, opening, count", () => {
    const suffix = "\n> - > ```lean\n>   > -- Statement. X\n>   > ```\n"
    const at = appendedLine(suffix, "> - > ```lean")
    mustFail(appended(suffix), base, [
      refused(at, "block_quote"),
      refused(at, "block_quote"),
      nested(16, at, "block_quote"),
      opening(16, at),
      count([...committedStarts, at], 15),
    ])
  })

  it("fails on a block added as indented code before the design's first line: indented, count", () => {
    const failing: Case = { design: `    ${addedBody.split("\n").join("\n    ").trimEnd()}\n\n${design}`, verified: approved }
    const at = lineOf(failing.design, "    -- Statement. Heald/Spec.lean: added.")
    mustFail(failing, base, [indented(1, at), count([at, ...startsOf(failing.design, approved)], 15)])
  })
})

describe("the marker outside a Statement block's first content line (ruling C4, finding 2)", () => {
  it("fails on the marker in an HTML attribute in a paragraph: census twice, marker", () => {
    const suffix = '\nA note <span title="-- Statement. x">here</span>.\n'
    const at = appendedLine(suffix, "A note <span")
    mustFail(appended(suffix), base, [refused(at, "html_inline"), refused(at, "html_inline"), stray(at)])
  })

  it("reports inline HTML on a paragraph's second line at the paragraph's first line", () => {
    const suffix = "\nA note on the first line\nand <span>x</span> on the second.\n"
    const at = appendedLine(suffix, "A note on the first line")
    expect(appendedLine(suffix, "and <span>")).toBe(at + 1)
    mustFail(appended(suffix), base, [refused(at, "html_inline"), refused(at, "html_inline")])
  })

  it.each([
    { name: "in a code span, mid-line", suffix: "\nA note with `-- Statement. x` in a code span.\n", line: "A note with" },
    { name: "after other text in a text fence", suffix: "\n```text\nprefix -- Statement. example\n```\n", line: "prefix -- Statement." },
    { name: "after a tab in a text fence", suffix: "\n```text\n\t-- Statement. x\n```\n", line: "\t-- Statement." },
    { name: "after two spaces in a text fence", suffix: "\n```text\n  -- Statement. x\n```\n", line: "  -- Statement." },
    { name: "on the second line of a lean fence whose first is blank", suffix: "\n```lean\n\n-- Statement. x\n```\n", line: "-- Statement. x" },
  ])("fails on the marker $name: marker", ({ suffix, line }) => {
    mustFail(appended(suffix), base, [stray(appendedLine(suffix, line))])
  })

  it("fails once for each later marker line of an added block: marker, marker, count", () => {
    const suffix = "\n```lean\n-- Statement. A\ndef a : Nat := 1\n-- Statement. B\ndef b : Nat := 2\n-- Statement. C\n```\n"
    const at = appendedLine(suffix, "```lean\n-- Statement. A")
    mustFail(appended(suffix), base, [
      stray(appendedLine(suffix, "-- Statement. B")),
      stray(appendedLine(suffix, "-- Statement. C")),
      count([...committedStarts, at], 15),
    ])
  })
})

describe("line endings, the empty design and a parser that throws", () => {
  it("fails on the empty design with exactly the zero count", () => {
    mustFail({ design: "", verified: approved }, base, [count([], 15)])
  })

  it("numbers CR LF lines as an LF-only count does: census", () => {
    const lf = `${design}\n<!-- x -->\n`
    const failing: Case = { design: lf.replaceAll("\n", "\r\n"), verified: approved }
    const at = lineOf(failing.design, "<!-- x -->")
    expect(at).toBe(lf.split("\n").indexOf("<!-- x -->") + 1)
    mustFail(failing, { design: design.replaceAll("\n", "\r\n"), verified: approved }, [refused(at, "html_block")])
  })

  it("gives exactly one named finding when the parser throws", () => {
    const throwing = (input: string): commonmark.Node => new commonmark.Parser().parse(`${decodeURIComponent("%")}${input}`)
    expect(Result.try({ try: () => crossCheckWith(throwing)(design, approved), catch: () => "the cross-check threw" })).toEqual(
      Result.succeed(["commonmark could not parse the design"]),
    )
    expect(crossCheckWith((input) => new commonmark.Parser().parse(input))(design, approved), "the repaired counterpart").toEqual([])
  })
})

describe("the extractor's list edited, the design held fixed", () => {
  it("fails on block 6's text with one space added: content", () => {
    const changed = approved.map((block) => (block.index === 6 ? { ...block, text: block.text.replace("\n", " \n") } : block))
    mustFail({ design, verified: changed }, base, [content(6, startOf(6))])
  })

  it("fails on block 15 left out: count", () => {
    mustFail({ design, verified: approved.slice(0, 14) }, base, [count(committedStarts, 14)])
  })

  it("fails on blocks 6 and 7 swapped: content 6, 7", () => {
    const swapped = approved.map((block) => (block.index === 6 ? blockAt(7) : block.index === 7 ? blockAt(6) : block))
    mustFail({ design, verified: swapped }, base, [content(6, startOf(6)), content(7, startOf(7))])
  })
})

describe("near misses (ruling C7)", () => {
  it.each([
    { name: "the design with every LF made CR LF", text: () => design.replaceAll("\n", "\r\n") },
    { name: "<pre> in a text fence, and as indented code", text: () => `${design}\n\`\`\`text\n<pre>\n\`\`\`\n\n    <pre> as indented code\n` },
    { name: "the marker without its period in a code span, mid-line", text: () => `${design}\nA note with \`-- Statement x\` in a code span.\n` },
    { name: "a text fence whose first line is -- Statements", text: () => `${design}\n\`\`\`text\n-- Statements are approved in 10.8\n\`\`\`\n` },
    { name: "a four-backtick lean fence holding -- Sketch.", text: () => `${design}\n\`\`\`\`lean\n-- Sketch. not approval text\ndef sketch : Nat := 1\n\`\`\`\`\n` },
    { name: "a four-backtick text fence holding a lean fence", text: () => `${design}\n\`\`\`\`text\nA fence inside a fence is content:\n\`\`\`lean\n\`\`\`\n\`\`\`\`\n` },
    { name: "a c++-17 fence", text: () => `${design}\n\`\`\`c++-17\n-- Sketch. not approval text\n\`\`\`\n` },
    { name: "an indented backtick text fence", text: () => `${design}\n  \`\`\`text\nsome text\n  \`\`\`\n` },
  ])("passes $name", ({ text }) => {
    expect(crossCheck(text(), approved)).toEqual([])
  })
})

/** Every event of a walk over `document`, driven until `next()` returns null. */
const eventsOf = (document: commonmark.Node): ReadonlyArray<commonmark.NodeWalkerEvent> => {
  const walker = document.walker()
  const events: Array<commonmark.NodeWalkerEvent> = []
  for (let event = walker.next(); event !== null; event = walker.next()) events.push(event)
  return events
}

/** The nodes of `document`, each once, on its entering event. */
const nodesOf = (document: commonmark.Node): ReadonlyArray<commonmark.Node> =>
  eventsOf(document).flatMap((event) => (event.entering ? [event.node] : []))

/** The design as the parser reads it. */
const designNodes = nodesOf(new commonmark.Parser().parse(design))

/** C5's census: each node type of the design and its count. */
const census: Readonly<Record<string, number>> = {
  code: 3458,
  code_block: 33,
  document: 1,
  heading: 106,
  item: 179,
  list: 48,
  paragraph: 509,
  softbreak: 2480,
  text: 7432,
}

/** Each count in `values`, by value. */
const tally = (values: ReadonlyArray<string>): Readonly<Record<string, number>> =>
  values.reduce<Record<string, number>>((counts, value) => ({ ...counts, [value]: (counts[value] ?? 0) + 1 }), {})

/** The string elements of `acceptedTypes` as test/support/crosscheck.ts declares it, or why they cannot be read. */
const acceptedTypesOf = (source: string): Result.Result<ReadonlyArray<string>, string> => {
  const file = ts.createSourceFile("crosscheck.ts", source, ts.ScriptTarget.Latest, true)
  const found: Array<ts.VariableDeclaration> = []
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(file) === "acceptedTypes") found.push(node)
    ts.forEachChild(node, visit)
  }
  visit(file)
  const declaration = found[0]
  if (found.length !== 1 || declaration === undefined) return Result.fail(`${String(found.length)} declarations of acceptedTypes`)
  const list = declaration.parent
  const isConst = ts.isVariableDeclarationList(list) && (list.flags & ts.NodeFlags.Const) !== 0
  if (!isConst || declaration.type?.getText(file) !== "ReadonlyArray<string>") {
    return Result.fail("acceptedTypes is not declared as const acceptedTypes: ReadonlyArray<string>")
  }
  const initializer = declaration.initializer
  if (initializer === undefined || !ts.isArrayLiteralExpression(initializer)) return Result.fail("acceptedTypes is not an array literal")
  const strings = initializer.elements.flatMap((element) => (ts.isStringLiteral(element) ? [element.text] : []))
  return strings.length === initializer.elements.length ? Result.succeed(strings) : Result.fail("acceptedTypes holds something other than a string literal")
}

describe("the scan is not vacuous (ruling C8)", () => {
  const codeBlocks = designNodes.filter((node) => node.type === "code_block")
  const statements = codeBlocks.filter((node) => (node.literal ?? "").startsWith("-- Statement."))

  it("finds 33 fenced code blocks and no indented one, with their info strings", () => {
    expect(codeBlocks).toHaveLength(33)
    expect(codeBlocks.filter((node) => node.info === null)).toHaveLength(0)
    expect(tally(codeBlocks.map((node) => node.info ?? "(indented)"))).toEqual({ lean: 15, ts: 10, text: 6, json: 1, toml: 1 })
  })

  it("finds 15 Statement code blocks, the 15th opening with the rounds of repeatSteps, and the extractor verified 15", () => {
    expect(statements).toHaveLength(15)
    expect((statements[14]?.literal ?? "").split("\n")[0]).toBe("-- Statement. Heald/Spec.lean: stopping the rounds of `repeatSteps`.")
    expect(approved).toHaveLength(15)
  })

  it("walks 14,246 entering events, each type as often as C5's census says", () => {
    expect(designNodes).toHaveLength(14246)
    expect(tally(designNodes.map((node) => node.type))).toEqual(census)
  })

  it("reads acceptedTypes from the checker, an array literal of strings equal to the design's types both ways", () => {
    const source = readText(root, "test/support/crosscheck.ts")
    const accepted = Result.flatMap(source, acceptedTypesOf)
    const used = [...new Set(designNodes.map((node) => node.type))].sort()
    expect(Result.map(accepted, (types) => [...types].sort())).toEqual(Result.succeed(used))
  })
})

/** A positive integer, as each slot of a position holds. */
const isPositiveInteger = (value: unknown): boolean => Predicate.isNumber(value) && Number.isInteger(value) && value > 0

/**
 * A position as the parser gives one: an array of exactly two slots, each
 * read by its index and each a positive integer. Reading each slot by index,
 * rather than with `every`, which skips holes, refuses a sparse array.
 */
const isPosition = (value: unknown): boolean => {
  if (!Array.isArray(value) || value.length !== 2) return false
  const line: unknown = Reflect.get(value, 0)
  const column: unknown = Reflect.get(value, 1)
  return Object.hasOwn(value, 0) && Object.hasOwn(value, 1) && isPositiveInteger(line) && isPositiveInteger(column)
}

/** A node's source positions: undefined, or an array of exactly two slots, each a position. */
const isSourcepos = (value: unknown): boolean => {
  if (value === undefined) return true
  if (!Array.isArray(value) || value.length !== 2) return false
  const start: unknown = Reflect.get(value, 0)
  const end: unknown = Reflect.get(value, 1)
  return Object.hasOwn(value, 0) && Object.hasOwn(value, 1) && isPosition(start) && isPosition(end)
}

/** A parameter of a declared method or constructor, as the text of its syntax nodes. */
interface Parameter {
  readonly modifiers: ReadonlyArray<string>
  readonly rest: boolean
  readonly name: string
  readonly optional: boolean
  readonly type: string
  readonly initializer: string
}

/**
 * One member C2 declares, as the text of its syntax nodes: its modifiers;
 * the tokens it carries, `?` for optional, `*` for a generator, `!` for a
 * definite assignment, `{}` for a body, and `= ...` for a property's
 * initializer; its type parameters; its
 * parameters; and its type or return type.
 */
interface Member {
  readonly kind: "property" | "method" | "constructor"
  readonly name: string
  readonly modifiers: ReadonlyArray<string>
  readonly tokens: ReadonlyArray<string>
  readonly typeParameters: ReadonlyArray<string>
  readonly parameters: ReadonlyArray<Parameter>
  readonly type: string
}

/** The set of nodes a walk produced, so that a node reference is checked by identity. */
type Walked = ReadonlySet<unknown>

/** Where a member's value was read: the node that owns it, if any, and every node of the walk. */
interface Context {
  readonly owner: NodeShape | undefined
  readonly walked: Walked
}

/** A declared member and what its runtime value must satisfy on a node or an event. */
interface Checked extends Member {
  readonly holds: (value: unknown, context: Context) => boolean
}

const parameter = (name: string, type: string): Parameter => ({ modifiers: [], rest: false, name, optional: false, type, initializer: "" })
const property = (name: string, type: string, holds: Checked["holds"]): Checked => ({
  kind: "property",
  name,
  modifiers: ["readonly"],
  tokens: [],
  typeParameters: [],
  parameters: [],
  type,
  holds,
})
const method = (name: string, parameters: ReadonlyArray<Parameter>, type: string, holds: Checked["holds"]): Checked => ({
  kind: "method",
  name,
  modifiers: [],
  tokens: [],
  typeParameters: [],
  parameters,
  type,
  holds,
})

/**
 * A value the parser's own `Node` constructor built, which the module exports
 * (`lib/index.js`). It is the witness that a value is a node, independent of
 * any walk: a plain object that copies a node's fields is not an instance.
 */
const isParserNode: (value: unknown) => boolean = Schema.is(Schema.instanceOf(commonmark.Node))

/** A node reference: a node the parser built, by the independent witness, and one of the walk's nodes, by identity. */
const isWalkedNode: Checked["holds"] = (value, { walked }) => isParserNode(value) && walked.has(value)

/** C2's members of `Node`, each with its runtime test. */
const nodeMembers: ReadonlyArray<Checked> = [
  property("type", "string", Predicate.isString),
  property("parent", "Node | null", (value, context) => (context.owner?.type === "document" ? value === null : isWalkedNode(value, context))),
  property("literal", "string | null", (value) => value === null || Predicate.isString(value)),
  property("destination", "string | null", (value) =>
    value === null || Predicate.isString(value)),
  property("info", "string | null", (value) => value === null || Predicate.isString(value)),
  property("sourcepos", "readonly [Position, Position] | undefined", isSourcepos),
  method("walker", [], "NodeWalker", Predicate.isFunction),
]

/** C2's members of `NodeWalkerEvent`, each with its runtime test. */
const eventMembers: ReadonlyArray<Checked> = [property("entering", "boolean", Predicate.isBoolean), property("node", "Node", isWalkedNode)]

/** The member of `members` named `name`, for the probes of its runtime test. */
const memberNamed = (members: ReadonlyArray<Checked>, name: string): Checked | undefined => members.find((member) => member.name === name)

/** One declaration of the module, as the syntax tree gives it. */
interface Declared {
  readonly name: string
  readonly kind: string
  readonly modifiers: ReadonlyArray<string>
  readonly typeParameters: ReadonlyArray<string>
  readonly heritage: ReadonlyArray<string>
  readonly type: string
  readonly members: ReadonlyArray<Member>
}

/** The member's own fields, without its runtime test. */
const syntaxOf = ({ kind, name, modifiers, tokens, typeParameters, parameters, type }: Member): Member => ({
  kind,
  name,
  modifiers,
  tokens,
  typeParameters,
  parameters,
  type,
})

/** A declaration of C2 with no modifiers, type parameters or heritage clauses. */
const declaration = (name: string, kind: string, type: string, members: ReadonlyArray<Member>): Declared => ({
  name,
  kind,
  modifiers: [],
  typeParameters: [],
  heritage: [],
  type,
  members,
})

/** C2's declarations, by name and kind, with each member's signature text. */
const c2Declarations: ReadonlyArray<Declared> = [
  declaration("Position", "type", "readonly [number, number]", []),
  declaration("Node", "class", "", [
    {
      kind: "constructor",
      name: "constructor",
      modifiers: [],
      tokens: [],
      typeParameters: [],
      parameters: [parameter("nodeType", "string"), { ...parameter("sourcepos", "readonly [Position, Position]"), optional: true }],
      type: "",
    },
    ...nodeMembers.map(syntaxOf),
  ]),
  declaration("NodeWalkerEvent", "interface", "", eventMembers.map(syntaxOf)),
  declaration("NodeWalker", "interface", "", [syntaxOf(method("next", [], "NodeWalkerEvent | null", Predicate.isFunction))]),
  declaration("Parser", "class", "", [
    { kind: "constructor", name: "constructor", modifiers: [], tokens: [], typeParameters: [], parameters: [], type: "" },
    syntaxOf(method("parse", [parameter("input", "string")], "Node", Predicate.isFunction)),
  ]),
]

/** The text of each modifier `node` carries. */
const modifiersOf = (file: ts.SourceFile, node: ts.Node): ReadonlyArray<string> =>
  (ts.canHaveModifiers(node) ? (ts.getModifiers(node) ?? []) : []).map((modifier) => modifier.getText(file))

/** The text of each type parameter, constraint and default included. */
const typeParametersOf = (file: ts.SourceFile, typeParameters: ts.NodeArray<ts.TypeParameterDeclaration> | undefined): ReadonlyArray<string> =>
  (typeParameters ?? []).map((typeParameter) => typeParameter.getText(file))

/** Each parameter, as the text of its syntax nodes: modifiers, `...`, name, `?`, type and initializer. */
const parametersOf = (file: ts.SourceFile, parameters: ts.NodeArray<ts.ParameterDeclaration>): ReadonlyArray<Parameter> =>
  parameters.map((declared) => ({
    modifiers: modifiersOf(file, declared),
    rest: declared.dotDotDotToken !== undefined,
    name: declared.name.getText(file),
    optional: declared.questionToken !== undefined,
    type: declared.type?.getText(file) ?? "(no type)",
    initializer: declared.initializer?.getText(file) ?? "",
  }))

/** The tokens a member carries: `?`, `*`, `!`, `{}` for a body, and a property's initializer. */
const tokensOf = (file: ts.SourceFile, member: ts.TypeElement | ts.ClassElement): ReadonlyArray<string> => [
  ...((ts.isPropertySignature(member) || ts.isPropertyDeclaration(member) || ts.isMethodSignature(member) || ts.isMethodDeclaration(member)) &&
  member.questionToken !== undefined
    ? ["?"]
    : []),
  ...(ts.isMethodDeclaration(member) && member.asteriskToken !== undefined ? ["*"] : []),
  ...((ts.isMethodDeclaration(member) || ts.isPropertyDeclaration(member)) && member.exclamationToken !== undefined ? ["!"] : []),
  ...(ts.isPropertyDeclaration(member) && member.initializer !== undefined ? [`= ${member.initializer.getText(file)}`] : []),
  ...((ts.isMethodDeclaration(member) || ts.isConstructorDeclaration(member)) && member.body !== undefined ? ["{}"] : []),
]

/** A member of an interface or class, as the text of its syntax nodes. */
const memberOf = (file: ts.SourceFile, member: ts.TypeElement | ts.ClassElement): Member => {
  const modifiers = modifiersOf(file, member)
  const tokens = tokensOf(file, member)
  if (ts.isPropertySignature(member) || ts.isPropertyDeclaration(member)) {
    return { kind: "property", name: member.name.getText(file), modifiers, tokens, typeParameters: [], parameters: [], type: member.type?.getText(file) ?? "(no type)" }
  }
  if (ts.isMethodSignature(member) || ts.isMethodDeclaration(member)) {
    return {
      kind: "method",
      name: member.name.getText(file),
      modifiers,
      tokens,
      typeParameters: typeParametersOf(file, member.typeParameters),
      parameters: parametersOf(file, member.parameters),
      type: member.type?.getText(file) ?? "(no type)",
    }
  }
  if (ts.isConstructorDeclaration(member)) {
    return {
      kind: "constructor",
      name: "constructor",
      modifiers,
      tokens,
      typeParameters: typeParametersOf(file, member.typeParameters),
      parameters: parametersOf(file, member.parameters),
      type: member.type?.getText(file) ?? "",
    }
  }
  return { kind: "property", name: `(a ${ts.SyntaxKind[member.kind]})`, modifiers, tokens, typeParameters: [], parameters: [], type: member.getText(file) }
}

/** The text of each heritage clause, such as `extends Base`. */
const heritageOf = (file: ts.SourceFile, clauses: ts.NodeArray<ts.HeritageClause> | undefined): ReadonlyArray<string> =>
  (clauses ?? []).map((clause) => clause.getText(file))

/** One statement of the module block, as the text of its syntax nodes. */
const declaredStatementOf = (file: ts.SourceFile, inner: ts.Statement): Declared => {
  const modifiers = modifiersOf(file, inner)
  if (ts.isTypeAliasDeclaration(inner)) {
    return { name: inner.name.text, kind: "type", modifiers, typeParameters: typeParametersOf(file, inner.typeParameters), heritage: [], type: inner.type.getText(file), members: [] }
  }
  if (ts.isInterfaceDeclaration(inner) || ts.isClassDeclaration(inner)) {
    return {
      name: inner.name?.text ?? "(anonymous)",
      kind: ts.isInterfaceDeclaration(inner) ? "interface" : "class",
      modifiers,
      typeParameters: typeParametersOf(file, inner.typeParameters),
      heritage: heritageOf(file, inner.heritageClauses),
      type: "",
      members: inner.members.map((member) => memberOf(file, member)),
    }
  }
  return { name: "(other)", kind: ts.SyntaxKind[inner.kind], modifiers, typeParameters: [], heritage: [], type: inner.getText(file), members: [] }
}

/**
 * The declarations inside `declare module "commonmark"`, as the text of their
 * syntax nodes. The wrapper must be exactly C2's: a module declaration named
 * `"commonmark"` whose only modifier is `declare`, with a block body. Any
 * other top-level statement, that wrapper without `declare` included, reads
 * as one entry outside the module, carrying its modifiers.
 */
const declaredOf = (source: string): ReadonlyArray<Declared> => {
  const file = ts.createSourceFile("commonmark.d.ts", source, ts.ScriptTarget.Latest, true)
  return file.statements.flatMap((statement) => {
    const modifiers = modifiersOf(file, statement)
    return ts.isModuleDeclaration(statement) &&
      modifiers.length === 1 &&
      modifiers[0] === "declare" &&
      statement.name.getText(file) === '"commonmark"' &&
      statement.body !== undefined &&
      ts.isModuleBlock(statement.body)
      ? statement.body.statements.map((inner) => declaredStatementOf(file, inner))
      : [{ name: "(outside the module)", kind: ts.SyntaxKind[statement.kind], modifiers, typeParameters: [], heritage: [], type: statement.getText(file), members: [] }]
  })
}

/**
 * The declared members of a node as a structural shape, which a plain object
 * can have as well as a node the parser built. The walk check takes events of
 * this shape, so that a probe can hand it a plain object, and decides at run
 * time, through the witness, whether each node is one the parser built.
 */
interface NodeShape {
  readonly type: string
  readonly parent: NodeShape | null
  readonly literal: string | null
  readonly destination: string | null
  readonly info: string | null
  readonly sourcepos: commonmark.Node["sourcepos"]
  walker(): ShapeWalker
}

/** An event of a walk over node shapes. */
interface ShapeEvent {
  readonly entering: boolean
  readonly node: NodeShape
}

/** A walk over node shapes; `commonmark.NodeWalker` is one. */
interface ShapeWalker {
  next(): ShapeEvent | null
}

/** What a walk driven to null gives: its entering events, whether `next()` is null again after the end, and every member that fails its runtime test. */
interface Walk {
  readonly entered: number
  readonly nullAgain: boolean
  readonly problems: ReadonlyArray<string>
}

/** Drives `walker` until `next()` returns null and checks every declared member of each event and each entered node. */
const checkWalk = (walker: ShapeWalker): Walk => {
  const events: Array<ShapeEvent> = []
  for (let event = walker.next(); event !== null; event = walker.next()) events.push(event)
  const nullAgain = walker.next() === null
  const entered = events.filter((event) => event.entering).map((event) => event.node)
  const walked: Walked = new Set<unknown>(entered)
  const problems = events.flatMap((event) => [
    ...eventMembers.flatMap((member) => {
      const value: unknown = Reflect.get(event, member.name)
      return member.holds(value, { owner: undefined, walked }) ? [] : [`event: ${member.name}`]
    }),
    ...(event.entering
      ? nodeMembers.flatMap((member) => {
          const value: unknown = Reflect.get(event.node, member.name)
          return member.holds(value, { owner: event.node, walked }) ? [] : [`${event.node.type}: ${member.name}`]
        })
      : []),
  ])
  return { entered: entered.length, nullAgain, problems }
}

/** A plain object with each declared field of `node`, read through its getters, and the given parent; its walker is empty. */
const plainCopy = (node: NodeShape, parent: NodeShape | null): NodeShape => ({
  type: node.type,
  parent,
  literal: node.literal,
  destination: node.destination,
  info: node.info,
  sourcepos: node.sourcepos,
  walker: () => ({ next: () => null }),
})

/**
 * `walker`, with the node of its first entering `text` event replaced by what
 * `replace` gives for that node. Counts the replacements in `replaced`.
 */
const substitutingWalker = (walker: ShapeWalker, replace: (node: NodeShape) => NodeShape, replaced: Array<string>): ShapeWalker => ({
  next: () => {
    const event = walker.next()
    if (event === null || !event.entering || event.node.type !== "text" || replaced.length > 0) return event
    replaced.push(event.node.type)
    return { entering: true, node: replace(event.node) }
  },
})

/** The code blocks of a parsed text. */
const codeBlocksOf = (text: string): ReadonlyArray<commonmark.Node> =>
  nodesOf(new commonmark.Parser().parse(text)).filter((node) => node.type === "code_block")

describe("test/support/commonmark.d.ts against the installed package (ruling C3)", () => {
  it("package.json pins commonmark exactly at 0.31.2 among the devDependencies", () => {
    const manifest = Result.flatMap(readText(root, "package.json"), (text) => parseJson(text, "package.json"))
    expect(Result.map(manifest, (json) => stringField(Predicate.isObject(json) ? json.devDependencies : undefined, "commonmark"))).toEqual(
      Result.succeed("0.31.2"),
    )
  })

  it("the installed commonmark is version 0.31.2", () => {
    const path = "node_modules/commonmark/package.json"
    const manifest = Result.flatMap(readText(root, path), (text) => parseJson(text, path))
    expect(Result.map(manifest, (json) => stringField(json, "version"))).toEqual(Result.succeed("0.31.2"))
  })

  it("the module exports exactly HtmlRenderer, Node, Parser, Renderer and XmlRenderer", () => {
    expect(Object.keys(commonmark).sort()).toEqual(["HtmlRenderer", "Node", "Parser", "Renderer", "XmlRenderer"])
  })

  it("walking the design to null gives 14,246 entering events, then null again, and every declared member holds", () => {
    expect(checkWalk(new commonmark.Parser().parse(design).walker())).toEqual({ entered: 14246, nullAgain: true, problems: [] })
  })

  it("the node witness is the runtime Node constructor: a parsed node is an instance, a plain copy is not", () => {
    const nodes = nodesOf(new commonmark.Parser().parse("A paragraph.\n"))
    expect(nodes.map((node) => [node.type, isParserNode(node)])).toEqual([
      ["document", true],
      ["paragraph", true],
      ["text", true],
    ])
    expect(nodes.map((node) => isParserNode(plainCopy(node, node.parent)))).toEqual([false, false, false])
  })

  it.each([
    { name: "its real parent", plainParent: false, problems: ["event: node"] },
    { name: "a plain parent", plainParent: true, problems: ["event: node", "text: parent"] },
  ])("refuses a plain object as the node of an entering event, with $name", ({ plainParent, problems }) => {
    const document = new commonmark.Parser().parse(design)
    // The unwrapped walk is sound, so the substitution alone moves the result.
    expect(checkWalk(document.walker())).toEqual({ entered: 14246, nullAgain: true, problems: [] })
    const replaced: Array<string> = []
    const parentOf = (node: NodeShape): NodeShape | null =>
      plainParent && node.parent !== null ? plainCopy(node.parent, node.parent.parent) : node.parent
    const walk = checkWalk(substitutingWalker(document.walker(), (node) => plainCopy(node, parentOf(node)), replaced))
    expect(replaced).toEqual(["text"])
    expect(walk).toEqual({ entered: 14246, nullAgain: true, problems })
  })

  // A real node from a second parse of other text is an instance of the
  // runtime Node constructor, so the witness alone accepts it; only walk
  // membership can refuse it. Entering the foreign `text` node puts that node
  // in the walk's set, so the event check accepts it, and the refusal comes
  // from its parent, the foreign paragraph, which the walk never enters.
  it.each([
    {
      name: "the node of an entering event",
      replace: (foreignText: NodeShape) => (): NodeShape => foreignText,
      problems: ["text: parent"],
    },
    {
      name: "the parent of an entering event's node",
      replace: (foreignText: NodeShape) =>
        (node: NodeShape): NodeShape =>
          plainCopy(node, foreignText.parent),
      problems: ["event: node", "text: parent"],
    },
  ])("refuses a node from a separate parse as $name", ({ replace, problems }) => {
    const document = new commonmark.Parser().parse(design)
    const walkSet: Walked = new Set<unknown>(nodesOf(document))
    const foreignText = nodesOf(new commonmark.Parser().parse("Other text.\n")).find((node) => node.type === "text")
    const foreignParagraph = foreignText?.parent
    // The foreign values are real nodes, which the witness accepts, and lie outside the walk.
    expect([foreignText, foreignParagraph].map((node) => [node?.type, isParserNode(node), walkSet.has(node)])).toEqual([
      ["text", true, false],
      ["paragraph", true, false],
    ])
    // The unwrapped walk is sound, so the substitution alone moves the result.
    expect(checkWalk(document.walker())).toEqual({ entered: 14246, nullAgain: true, problems: [] })
    const replaced: Array<string> = []
    const walk = foreignText === undefined ? undefined : checkWalk(substitutingWalker(document.walker(), replace(foreignText), replaced))
    expect(replaced).toEqual(["text"])
    expect(walk).toEqual({ entered: 14246, nullAgain: true, problems })
  })

  // An exit event's node is never entered, so it does not join the walk's set,
  // and a real node from a second parse there is refused by walk membership
  // alone: the witness accepts it, and an exit event's node has no member check.
  it("refuses a node from a separate parse as the node of a paragraph exit event", () => {
    const document = new commonmark.Parser().parse(design)
    const walkSet: Walked = new Set<unknown>(nodesOf(document))
    const foreignParagraph = nodesOf(new commonmark.Parser().parse("Other text.\n")).find((node) => node.type === "paragraph")
    // The foreign value is a real node, which the witness accepts, and lies outside the walk.
    expect([foreignParagraph?.type, isParserNode(foreignParagraph), walkSet.has(foreignParagraph)]).toEqual(["paragraph", true, false])
    // The unwrapped walk is sound, so the substitution alone moves the result.
    expect(checkWalk(document.walker())).toEqual({ entered: 14246, nullAgain: true, problems: [] })
    const replaced: Array<string> = []
    const inner = document.walker()
    const exitSubstituting: ShapeWalker = {
      next: () => {
        const event = inner.next()
        if (foreignParagraph === undefined || event === null || event.entering || event.node.type !== "paragraph" || replaced.length > 0) return event
        replaced.push(event.node.type)
        return { entering: false, node: foreignParagraph }
      },
    }
    const walk = checkWalk(exitSubstituting)
    expect(replaced).toEqual(["paragraph"])
    expect(walk).toEqual({ entered: 14246, nullAgain: true, problems: ["event: node"] })
  })

  it("reads a link destination from the installed parser", () => {
    const document = new commonmark.Parser().parse("[label](./target.md)")
    const links = nodesOf(document).filter((node) => node.type === "link")
    expect(links.map((node) => node.destination)).toEqual(["./target.md"])
    expect(document.destination).toBeNull()
  })

  it("a node reference must be a node of the walk, and a position two integer slots with no hole", () => {
    const nodes = nodesOf(new commonmark.Parser().parse("A paragraph.\n"))
    const walked: Walked = new Set<unknown>(nodes)
    const text = nodes.find((node) => node.type === "text")
    const paragraph = nodes.find((node) => node.type === "paragraph")
    const parent = memberNamed(nodeMembers, "parent")
    const eventNode = memberNamed(eventMembers, "node")
    const sourcepos = memberNamed(nodeMembers, "sourcepos")
    const holds = (member: Checked | undefined, value: unknown, owner: commonmark.Node | undefined): boolean | undefined =>
      member?.holds(value, { owner, walked })
    const twoHoles = new Array<unknown>(2)
    const oneHole = new Array<unknown>(2)
    oneHole[0] = 1
    expect([text?.parent === paragraph, holds(parent, paragraph, text), holds(eventNode, paragraph, undefined)]).toEqual([true, true, true])
    expect([holds(parent, { type: "paragraph" }, text), holds(eventNode, { type: "paragraph" }, undefined)]).toEqual([false, false])
    expect(holds(sourcepos, [[1, 1], [1, 12]], paragraph)).toBe(true)
    expect([
      holds(sourcepos, twoHoles, paragraph),
      holds(sourcepos, [twoHoles, twoHoles], paragraph),
      holds(sourcepos, [[1, 1], oneHole], paragraph),
      holds(sourcepos, [[1, 1], [1, 1.5]], paragraph),
      holds(sourcepos, [[1, 1], [1, 0]], paragraph),
    ]).toEqual([false, false, false, false, false])
  })

  it("an indented code block's info is null, and a bare fence's is the empty string", () => {
    const indentedBlocks = codeBlocksOf("    indented\n")
    expect(indentedBlocks.map((node) => [node.info, node.literal])).toEqual([[null, "indented\n"]])
    const fenced = codeBlocksOf("```\nx\n```\n")
    expect(fenced.map((node) => [node.info, node.literal])).toEqual([["", "x\n"]])
  })

  it("declares exactly C2's declarations and signatures, read from the syntax tree", () => {
    const source = readText(root, "test/support/commonmark.d.ts")
    expect(Result.map(source, declaredOf)).toEqual(Result.succeed(c2Declarations))
  })

  it.each([
    { name: "an optional parameter", from: "parse(input: string)", to: "parse(input?: string)" },
    { name: "a method type parameter", from: "parse(input: string)", to: "parse<T>(input: string)" },
    { name: "a rest parameter", from: "parse(input: string)", to: "parse(...input: string)" },
    { name: "a parameter initializer", from: "parse(input: string)", to: 'parse(input: string = "")' },
    { name: "a widened parameter type", from: "parse(input: string)", to: "parse(input: string | number)" },
    { name: "an optional method", from: "parse(input: string)", to: "parse?(input: string)" },
    { name: "a constructor parameter", from: "constructor()", to: "constructor(options?: object)" },
    { name: "a constructor type parameter", from: "constructor()", to: "constructor<T>()" },
    { name: "a class type parameter", from: "class Parser {", to: "class Parser<T> {" },
    { name: "an interface type parameter", from: "interface NodeWalkerEvent {", to: "interface NodeWalkerEvent<T> {" },
    { name: "Node as an interface", from: "  class Node {", to: "  interface Node {" },
    { name: "a required sourcepos in Node's constructor", from: "sourcepos?: readonly", to: "sourcepos: readonly" },
    { name: "a dropped Node constructor parameter", from: "constructor(nodeType: string, ", to: "constructor(" },
    { name: "a definite-assignment property", from: "readonly type: string", to: "readonly type!: string" },
    { name: "a property initializer", from: "readonly type: string", to: 'readonly type: string = "text"' },
    { name: "a heritage clause", from: "interface NodeWalker {", to: "interface NodeWalker extends Iterable<Node> {" },
    { name: "an optional property", from: "readonly info: string | null", to: "readonly info?: string | null" },
    { name: "a dropped readonly", from: "readonly info: string | null", to: "info: string | null" },
    { name: "an exported declaration", from: "  class Parser {", to: "  export class Parser {" },
    { name: "a module wrapper without declare", from: 'declare module "commonmark" {', to: 'module "commonmark" {' },
  ])("refuses $name in the declaration", ({ from, to }) => {
    const source = readText(root, "test/support/commonmark.d.ts")
    expect(Result.map(source, (text) => text.split(from).length)).toEqual(Result.succeed(2))
    // The reader is sound on the unedited file, so the edit alone moves the read.
    const unedited = Result.map(source, declaredOf)
    expect(unedited).toEqual(Result.succeed(c2Declarations))
    const edited = Result.map(source, (text) => declaredOf(text.replace(from, to)))
    expect(Result.isSuccess(edited)).toBe(true)
    expect(edited).not.toEqual(unedited)
    expect(edited).not.toEqual(Result.succeed(c2Declarations))
  })
})
