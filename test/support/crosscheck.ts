// The CommonMark cross-check of the approved Statement blocks (task T02d).
//
// test/support/statements.ts is the one reader of approved text. It tracks
// fences by hand and refuses Markdown outside the subset the design uses.
// This module is the second line of defense the owner ruled for on
// 2026-12-14 (docs/backlog.md): it parses the design with commonmark
// 0.31.2, the CommonMark reference parser, and fails unless the parser
// sees exactly the Statement code blocks the extractor verified. It
// returns findings only and never text, so nothing can take approved text
// from here. Each finding names what it found and its line (ruling C4):
//
// 1. Census: a node of a type outside `acceptedTypes`, the types the
//    design uses (ruling C5). An HTML block, a block quote, inline HTML or
//    any type this check has not seen fails closed.
// 2. Marker: a line of the design that holds `-- Statement.` anywhere and
//    is not the first content line of a Statement code block; one finding
//    per line. This covers prose, code spans, HTML, a marker after other
//    text or a tab, and lines inside other code blocks.
// 3. Shape: a Statement code block, a `code_block` whose literal starts
//    with the marker, that sits inside a container, is indented, has an
//    info string other than `lean`, or is not opened by exactly "```lean"
//    and closed by exactly "```" on the design's own lines. The closing
//    line is checked only after an exact opener: then the block ends on a
//    line of at most three spaces, three or more backticks and trailing
//    spaces or tabs (lib/blocks.js:403-413, :903-906), or on a content
//    line when its container or the document ends (:204, :967), and that
//    line is never a lone "```". After any other opener a lone "```" can
//    be content, so the opening finding is the diagnostic.
// 4. Count: the parser's number of Statement code blocks differs from the
//    extractor's.
// 5. Content: when the counts agree, the K-th Statement code block's
//    literal differs from the K-th verified block's text, compared as
//    JavaScript strings with no normalization (ruling C6). A fenced
//    block's literal is its content lines, each followed by LF, less up
//    to the opening fence's indentation (lib/blocks.js:92, :416-421,
//    :436-444); verified text is the lines between the fences, each
//    followed by LF. At column 0 the two agree exactly.
//
// Lines are 1-based and split as CommonMark splits them: LF, CR LF and a
// bare CR each end a line (lib/blocks.js:54). A block node's line is its
// `sourcepos` start line; an inline node's is that of its nearest
// ancestor with one, which for a node in a paragraph is the paragraph's
// first line.
//
// Census (ruling C5): commonmark 0.31.2 on the design of 2026-12-25 gives
// 14,159 entering events: text 7,381; code 3,449; softbreak 2,459;
// paragraph 507; item 179; heading 104; list 48; code_block 31; document
// 1. The 31 code blocks are all fenced: 13 `lean`, 10 `ts`, 6 `text`, 1
// `json` and 1 `toml`. 13 of them are Statement code blocks, and the
// design has exactly 13 lines holding the marker, each the first content
// line of one.
//
// Blind spots: this check does not look at control bytes, Unicode
// categories, or the fence shapes of code blocks that hold no marker;
// those are the extractor's (rulings R14, R16). In particular CommonMark
// reads a NUL as U+FFFD before it builds a literal (lib/blocks.js:783-786),
// so the literal model above holds only on input without NUL, which the
// extractor refuses (ruling C6). The check trusts commonmark 0.31.2 as the
// reference implementation of CommonMark 0.31.2: a defect in it is a
// defect here.
import { Result } from "effect"
import { Parser, type Node } from "commonmark"
import type { Block } from "./statements.ts"

/** The node types the design uses (ruling C5); any other type is a census finding. */
const acceptedTypes: ReadonlyArray<string> = ["code", "code_block", "document", "heading", "item", "list", "paragraph", "softbreak", "text"]

/** The marker that opens every approved block. */
const marker = "-- Statement."

/** A line ending as CommonMark reads one (lib/blocks.js:54). */
const lineBreak = /\r\n|\n|\r/u

/** The only opening line a Statement code block may have. */
const statementOpen = "```lean"

/** The only closing line a Statement code block may have. */
const statementClose = "```"

/**
 * Every node of `document`, each once, on its entering event, in document
 * order. The walker visits a finite tree and returns null after the
 * document's leaving event (lib/node.js:28-57), so the loop ends.
 */
const nodesOf = (document: Node): ReadonlyArray<Node> => {
  const walker = document.walker()
  const nodes: Array<Node> = []
  for (let event = walker.next(); event !== null; event = walker.next()) {
    if (event.entering) nodes.push(event.node)
  }
  return nodes
}

/**
 * A node's line: its own `sourcepos` start line, or for an inline node
 * that of its nearest ancestor with one. The walk up follows `parent`,
 * which ends at the document, whose `sourcepos` is always set.
 */
const lineOf = (node: Node): number => {
  for (let at: Node | null = node; at !== null; at = at.parent) {
    if (at.sourcepos !== undefined) return at.sourcepos[0][0]
  }
  return 0
}

/** A Statement code block: a code block whose literal's first line starts with the marker. */
const isStatement = (node: Node): boolean => node.type === "code_block" && (node.literal ?? "").startsWith(marker)

/** The design's line of a Statement code block's first content line: after the fence when fenced, the start line when indented. */
const firstContentLine = (node: Node): number => lineOf(node) + (node.info === null ? 0 : 1)

/** The shape findings of the K-th Statement code block, in C4's order. */
const shapeOf = (lines: ReadonlyArray<string>, node: Node, k: number): ReadonlyArray<string> => {
  const start = lineOf(node)
  const where = `Statement code block ${String(k)} (commonmark line ${String(start)})`
  const parent = node.parent
  const nested = parent === null || parent.type === "document" ? [] : [`${where}: it sits inside a ${parent.type}; a Statement block is top-level`]
  if (node.info === null) return [...nested, `${where}: it is an indented code block; a Statement block is fenced`]
  const info = node.info === "lean" ? [] : [`${where}: its info string is "${node.info}"; a Statement block's is "lean"`]
  const openedExactly = lines[start - 1] === statementOpen
  const end = node.sourcepos === undefined ? 0 : node.sourcepos[1][0]
  const shape = openedExactly
    ? lines[end - 1] === statementClose
      ? []
      : [`${where}: its closing line is not exactly "${statementClose}"`]
    : [`${where}: its opening line is not exactly "${statementOpen}"`]
  return [...nested, ...info, ...shape]
}

/** The findings for the parsed design, in C4's order. */
const findingsOf = (design: string, verified: ReadonlyArray<Block>, document: Node): ReadonlyArray<string> => {
  const lines = design.split(lineBreak)
  const nodes = nodesOf(document)
  const census = nodes
    .filter((node) => !acceptedTypes.includes(node.type))
    .map((node) => ({ line: lineOf(node), type: node.type }))
    .sort((a, b) => a.line - b.line)
    .map(({ line, type }) => `commonmark line ${String(line)}: a ${type} node, which the cross-check does not accept`)
  const statements = nodes.filter(isStatement)
  const headers = new Set(statements.map(firstContentLine))
  const strays = lines.flatMap((line, index) =>
    line.includes(marker) && !headers.has(index + 1)
      ? [`commonmark line ${String(index + 1)}: a line holding "${marker}" that is not the first content line of a Statement code block`]
      : [],
  )
  const shapes = statements.flatMap((node, position) => shapeOf(lines, node, position + 1))
  const starts = statements.map(lineOf)
  const countFindings =
    statements.length === verified.length
      ? []
      : statements.length === 0
        ? [`the parser finds 0 Statement code blocks; the extractor verified ${String(verified.length)}`]
        : [
            `the parser finds ${String(statements.length)} Statement code blocks, at commonmark lines ${starts.join(", ")}; the extractor verified ${String(verified.length)}`,
          ]
  const contents =
    statements.length === verified.length
      ? statements.flatMap((node, position) =>
          node.literal === verified[position]?.text
            ? []
            : [
                `Statement code block ${String(position + 1)} (commonmark line ${String(lineOf(node))}): its content differs from verified block ${String(position + 1)}`,
              ],
        )
      : []
  return [...census, ...strays, ...shapes, ...countFindings, ...contents]
}

/**
 * The cross-check with a given parser: the findings for `design` against
 * the extractor's `verified` blocks, empty when the parser sees exactly
 * those blocks (rulings C4 to C6). A parser that throws gives exactly the
 * one finding `commonmark could not parse the design`.
 */
export const crossCheckWith =
  (parse: (input: string) => Node) =>
  (design: string, verified: ReadonlyArray<Block>): ReadonlyArray<string> =>
    Result.match(
      Result.try({ try: () => parse(design), catch: () => "commonmark could not parse the design" }),
      {
        onFailure: (failure) => [failure],
        onSuccess: (document) => findingsOf(design, verified, document),
      },
    )

/** The cross-check with commonmark 0.31.2's parser, a new one for each call. */
export const crossCheck = crossCheckWith((input) => new Parser().parse(input))
