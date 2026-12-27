// The one reader of approved text (task T02a, ruling C4).
//
// The owner approved the design's Statement blocks at commit 273371e
// (design ruling 14), and blocks 14 and 15, the statements I1 and
// I2, on 2026-12-26.
// proofs/heald/dossier/approved-statements.json pins them by hash: each block's index, header line, line count and SHA-256,
// hashed over the text between the fences exactly as committed. This
// module reads the design's fenced `lean` blocks whose first line starts
// `-- Statement.`, checks their raw text, unnormalized, against that
// baseline (count, order, header, line count, hash), and returns the
// blocks only when every check passes. The statement test and the closure
// generator take approved text from here and from nowhere else.
//
// The reader accepts only the Markdown the approval uses, and fails
// closed on anything else (ruling R8). At 273371e every approved block is
// a fence opened by the line "```lean" and closed by the line "```", both
// at column 0, and the design has no HTML comment. So:
//
// - A Statement block is a fence whose opening line is exactly "```lean",
//   whose closing line is exactly "```", and whose first content line
//   starts `-- Statement.`. Its text is the raw lines between the two
//   delimiters, nothing stripped, and that is what is hashed.
// - Fences are tracked by CommonMark 0.31.2, section 4.5 (three or more
//   backticks or tildes, indented at most three spaces, closed by a fence
//   of the same character at least as long, or by the end of the
//   document), only so that a line inside another fence is content.
// - Any line elsewhere whose text, after blockquote or list markers and
//   indentation, starts `-- Statement.` fails the design (ruling R7): an
//   indented, tilde, longer or unclosed fence, or one in a blockquote or
//   list, is a Statement block this reader does not accept.
// - Any `<!--` in the design fails it, since a fence inside an HTML
//   comment would be counted though it does not render.
// - Any line outside code fences that starts, after at most three spaces,
//   with `<` fails the design (ruling R10, R2): every start condition of
//   a CommonMark HTML block (section 4.6, conditions 1 to 7) begins so,
//   and a fence inside an HTML block such as `<pre>` would be counted
//   though it does not render. Lines inside fences are content and pass.
// - Before any other check, any control byte other than LF fails the
//   design, naming its line and byte (ruling R14): no CR, tab, other byte
//   in 0x00 to 0x1F, or 0x7F. The design at 273371e holds none, and a
//   bare CR, a line ending to CommonMark, could hide an HTML block start
//   from a reader that splits on LF.
// - Next, before any other check, the design fails (ruling R16), naming
//   line and column, on any line that after leading whitespace,
//   blockquote or list markers starts with three backticks or tildes,
//   unless it is a column-0 line of exactly three backticks and an info
//   string of ASCII letters, digits, `-` or `+`; and on any character of
//   category Zl, Zp, Cf, Co, Cs or Cn, or Zs other than U+0020. The design
//   at 273371e holds only such fences and none of those characters. So a
//   tilde fence whose info string holds U+2028, or a list item's indented
//   fence that CommonMark ends at a dedent, cannot hide an approved block.
import { Predicate, Result } from "effect"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"

/** The design, relative to the repository root. */
export const designPath = "docs/plans/2026-12-13-heald-design.md"

/** The approval baseline, relative to the repository root. */
export const baselinePath = "proofs/heald/dossier/approved-statements.json"

/** The marker that opens every approved block. */
const statementMarker = "-- Statement."

/** One verified Statement block. */
export interface Block {
  /** Its 1-based position among the Statement blocks. */
  readonly index: number
  /** Its first line, `-- Statement. ...`. */
  readonly header: string
  /** The text between the fences, exactly as committed (each line ends with a newline). */
  readonly text: string
}

/** One entry of the baseline. */
interface Approved {
  readonly index: number
  readonly header: string
  readonly lines: number
  readonly sha256: string
}

/** Reads a text file under `root`, failing with a message when it is missing, unreadable or empty. */
export const readText = (root: string, path: string): Result.Result<string, string> =>
  existsSync(`${root}/${path}`)
    ? Result.flatMap(
        Result.try({ try: () => readFileSync(`${root}/${path}`, "utf8"), catch: () => `cannot read ${path}` }),
        (text) => (text.trim() === "" ? Result.fail(`${path} is empty`) : Result.succeed(text)),
      )
    : Result.fail(`cannot read ${path}: it does not exist`)

/** Parses JSON text, failing with a message that names `path`. */
export const parseJson = (text: string, path: string): Result.Result<unknown, string> =>
  Result.try({ try: (): unknown => JSON.parse(text), catch: () => `${path} is not valid JSON` })

/** The entries of an array, or none when `value` is not an array. */
export const entriesOf = (value: unknown): ReadonlyArray<unknown> => (Array.isArray(value) ? value : [])

/** The string field `key` of `value`, or the empty string. */
export const stringField = (value: unknown, key: string): string => {
  const field = Predicate.isObject(value) ? value[key] : undefined
  return Predicate.isString(field) ? field : ""
}

/** The number field `key` of `value`, or -1. */
export const numberField = (value: unknown, key: string): number => {
  const field = Predicate.isObject(value) ? value[key] : undefined
  return Predicate.isNumber(field) ? field : -1
}

/** The baseline's entries, read from its parsed JSON. */
const approvedOf = (baseline: unknown): ReadonlyArray<Approved> =>
  entriesOf(Predicate.isObject(baseline) ? baseline.blocks : undefined).map((entry) => ({
    index: numberField(entry, "index"),
    header: stringField(entry, "header"),
    lines: numberField(entry, "lines"),
    sha256: stringField(entry, "sha256"),
  }))

/** An opening code fence (CommonMark 0.31.2, section 4.5). */
interface Fence {
  /** The fence character, a backtick or a tilde. */
  readonly char: string
  /** The number of fence characters, at least three. */
  readonly length: number
}

/**
 * The opening fence a line starts, if any: up to three spaces, then three
 * or more backticks or three or more tildes, then the info string, which
 * after backticks may not contain a backtick.
 */
const openingFence = (line: string): Fence | undefined => {
  const found = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line)
  if (found === null) return undefined
  const fence = found[1] ?? ""
  const char = fence.charAt(0)
  if (char === "`" && (found[2] ?? "").includes("`")) return undefined
  return { char, length: fence.length }
}

/** Whether a line closes `fence`: up to three spaces, at least as many of its character, then only spaces or tabs. */
const closesFence = (line: string, fence: Fence): boolean => {
  const found = /^ {0,3}(`{3,}|~{3,})[ \t\r]*$/u.exec(line)
  const closing = found?.[1] ?? ""
  return closing.startsWith(fence.char) && closing.length >= fence.length
}

/**
 * One fenced code block: its opening and closing lines, raw (the closing
 * line undefined when the document ends first), the 0-based line of its
 * first content line, and its content lines, raw.
 */
interface Fenced {
  readonly open: string
  readonly close: string | undefined
  readonly first: number
  readonly lines: ReadonlyArray<string>
}

/**
 * Every top-level fenced code block of a Markdown text, by CommonMark's
 * rules: an opening fence, content lines, and a closing fence of the same
 * character at least as long, or the end of the document when none
 * closes it. Inside a block every line is content, so a fence there opens
 * nothing. Nothing is stripped from any line.
 */
const fencedBlocks = (lines: ReadonlyArray<string>): ReadonlyArray<Fenced> => {
  const blocks: Array<Fenced> = []
  let fence: Fence | undefined = undefined
  let first = 0
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ""
    if (fence === undefined) {
      fence = openingFence(line)
      first = index + 1
    } else if (closesFence(line, fence)) {
      blocks.push({ open: lines[first - 1] ?? "", close: line, first, lines: lines.slice(first, index) })
      fence = undefined
    }
  }
  if (fence !== undefined) {
    blocks.push({ open: lines[first - 1] ?? "", close: undefined, first, lines: lines.slice(first) })
  }
  return blocks
}

/** The only opening line a Statement block may have. */
const statementOpen = "```lean"

/** The only closing line a Statement block may have. */
const statementClose = "```"

/** A line's text after any blockquote markers, list markers and indentation. */
const lineContent = (line: string): string => line.replace(/^(?:[ \t>]|[-*+][ \t]|\d{1,9}[.)][ \t])*/u, "")

/**
 * Every fence of the design opened by exactly "```lean" and closed by
 * exactly "```", both at column 0, whose first line starts with the
 * Statement marker, in order; and, as findings, every line elsewhere in
 * the design whose text, after blockquote and list markers, starts with
 * the marker, every line that holds `<!--`, and every line outside code
 * fences that starts, after at most three spaces, with `<`. Such a marker line is a
 * Statement header this reader does not accept (an indented, tilde,
 * longer or unclosed fence, one in a blockquote or list item, or a fence
 * of another language), so the design fails rather than lose or mistake
 * an approval block.
 */
const statementBlocks = (design: string): { readonly blocks: ReadonlyArray<Block>; readonly strays: ReadonlyArray<string> } => {
  const lines = design.split("\n")
  const statements = fencedBlocks(lines).filter(
    (block) =>
      block.open === statementOpen && block.close === statementClose && (block.lines[0] ?? "").startsWith(statementMarker),
  )
  const headerLines = statements.map((block) => block.first)
  const fenced = new Set(
    fencedBlocks(lines).flatMap((block) =>
      Array.from({ length: block.lines.length + (block.close === undefined ? 1 : 2) }, (_, i) => block.first - 1 + i),
    ),
  )
  const strays = lines.flatMap((line, index) => [
    ...(lineContent(line).startsWith(statementMarker) && !headerLines.includes(index)
      ? [`design line ${String(index + 1)}: a "${statementMarker}" line that is not the first line of a column-0 "${statementOpen}" fence`]
      : []),
    ...(line.includes("<!--")
      ? [`design line ${String(index + 1)}: an HTML comment ("<!--"); the design may hold none`]
      : []),
    ...(!fenced.has(index) && /^ {0,3}</u.test(line)
      ? [`design line ${String(index + 1)}: a line outside code fences that starts with "<", which may open an HTML block; the design may hold none`]
      : []),
  ])
  const blocks = statements.map((block, position) => ({
    index: position + 1,
    header: block.lines[0] ?? "",
    text: block.lines.map((l) => `${l}\n`).join(""),
  }))
  return { blocks, strays }
}

/**
 * Every control byte of the design other than LF (ruling R14): any byte in
 * 0x00 to 0x1F but 0x0A, and 0x7F, each named by its 1-based line and
 * column and its value in hex. UTF-8 encodes a character above 0x7F with
 * bytes of 0x80 and above only, so these code points are exactly those
 * bytes. A bare CR is a line ending to CommonMark though this reader
 * splits on LF alone, so it could hide an HTML block start; the design at
 * 273371e has none of these bytes, so any one fails it.
 */
const controlBytes = (design: string): ReadonlyArray<string> =>
  design.split("\n").flatMap((line, index) =>
    Array.from(line).flatMap((char, column) => {
      const code = char.codePointAt(0) ?? 0
      return code < 0x20 || code === 0x7f
        ? [
            `design line ${String(index + 1)}, column ${String(column + 1)}: control byte 0x${code.toString(16).toUpperCase().padStart(2, "0")}; the design may hold no control byte but LF`,
          ]
        : []
    }),
  )

/**
 * A line's leading run of whitespace, blockquote markers and list markers
 * (ruling R16): any whitespace, `>`, a bullet `-`, `*` or `+`, or an
 * ordered-list number with `.` or `)`, each marker followed by whitespace
 * or the end of the line, repeated any number of times.
 */
const leadingMarkers = /^(?:\s|>|[-*+](?=\s|$)|\d{1,9}[.)](?=\s|$))*/u

/** The one fence line shape the design may hold: column 0, exactly three backticks, an ASCII info string or none. */
const allowedFence = /^```[A-Za-z0-9+-]*$/u

/**
 * Every fence-like line of the design that is not the one allowed shape
 * (ruling R16, a): a line that, after any leading whitespace, blockquote
 * markers or list markers, starts with three or more backticks or tildes,
 * unless it is a column-0 line of exactly three backticks followed by an
 * info string of ASCII letters, digits, `-` or `+` only. Each is named by
 * its 1-based line and the column where the fence characters start. The
 * design at 273371e has 62 fence lines, all of the allowed shape; so the
 * fence tracking below need handle only column-0 backtick fences, and
 * nothing CommonMark would read as a tilde, indented, longer or nested
 * fence (in a list item, where a dedent ends it) can pass unseen.
 */
const fenceShapes = (design: string): ReadonlyArray<string> =>
  design.split("\n").flatMap((line, index) => {
    const prefix = leadingMarkers.exec(line)?.[0] ?? ""
    const rest = line.slice(prefix.length)
    return /^(?:`{3}|~{3})/u.test(rest) && !allowedFence.test(line)
      ? [
          `design line ${String(index + 1)}, column ${String(Array.from(prefix).length + 1)}: a fence line other than a column-0 line of exactly three backticks and an ASCII info string; the design may hold no other fence`,
        ]
      : []
  })

/** The Unicode general categories the design may not hold (ruling R16, b), each with the pattern that finds it. */
const forbiddenCategories: ReadonlyArray<readonly [string, RegExp]> = [
  ["Zl", /^\p{Zl}$/u],
  ["Zp", /^\p{Zp}$/u],
  ["Cf", /^\p{Cf}$/u],
  ["Co", /^\p{Co}$/u],
  ["Cs", /^\p{Cs}$/u],
  ["Cn", /^\p{Cn}$/u],
  ["Zs", /^(?! )\p{Zs}$/u],
]

/**
 * Every character of the design in category Zl, Zp, Cf, Co, Cs or Cn, or
 * in Zs other than U+0020 (ruling R16, b), each named by its 1-based line
 * and column (in code points), its code point and its category. The
 * design at 273371e holds none. Such a character can end a line for one
 * reader and not another (U+2028), escape a pattern's `.`, or be invisible
 * (U+200B, U+00A0), so any one fails the design.
 */
const unusualCharacters = (design: string): ReadonlyArray<string> =>
  design.split("\n").flatMap((line, index) =>
    Array.from(line).flatMap((char, column) => {
      const category = forbiddenCategories.find(([, pattern]) => pattern.test(char))?.[0]
      const code = (char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")
      return category === undefined
        ? []
        : [
            `design line ${String(index + 1)}, column ${String(column + 1)}: character U+${code} (category ${category}); the design may hold no character of category Zl, Zp, Cf, Co, Cs or Cn, and no Zs but U+0020`,
          ]
    }),
  )

/** The number of lines of a block's text. */
export const lineCount = (block: Block): number => block.text.split("\n").length - 1

/** The SHA-256 of a block's text, in hex. */
const digestOf = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex")

/**
 * The design's Statement blocks, when they are exactly the approved ones:
 * the same count, and at each position the same header, line count and
 * hash. Otherwise every difference, as a message.
 */
export const verifiedBlocks = (
  design: string,
  baselineText: string,
): Result.Result<ReadonlyArray<Block>, ReadonlyArray<string>> => {
  const control = controlBytes(design)
  if (control.length > 0) return Result.fail(control)
  const shapes = [...unusualCharacters(design), ...fenceShapes(design)]
  if (shapes.length > 0) return Result.fail(shapes)
  const parsed = parseJson(baselineText, baselinePath)
  if (Result.isFailure(parsed)) return Result.fail([parsed.failure])
  const approved = approvedOf(parsed.success)
  if (approved.length === 0) return Result.fail([`${baselinePath} lists no approved blocks`])
  const { blocks, strays } = statementBlocks(design)
  const countErrors =
    blocks.length === approved.length
      ? []
      : [`the design has ${String(blocks.length)} Statement blocks; the baseline approves ${String(approved.length)}`]
  const blockErrors = approved.flatMap((entry, position) => {
    const block = blocks[position]
    const where = `Statement block ${String(position + 1)}`
    if (block === undefined) return [`${where} (${entry.header}) is missing from the design`]
    return [
      ...(entry.index === position + 1 ? [] : [`${where}: the baseline numbers it ${String(entry.index)}`]),
      ...(block.header === entry.header ? [] : [`${where}: header is "${block.header}"; approved "${entry.header}"`]),
      ...(lineCount(block) === entry.lines
        ? []
        : [`${where}: ${String(lineCount(block))} lines; approved ${String(entry.lines)}`]),
      ...(digestOf(block.text) === entry.sha256 ? [] : [`${where}: its text differs from the approved text (SHA-256)`]),
    ]
  })
  const errors = [...strays, ...countErrors, ...blockErrors]
  return errors.length === 0 ? Result.succeed(blocks) : Result.fail(errors)
}

/** The verified blocks of the repository at `root`, or every reason they cannot be had. */
export const readVerifiedBlocks = (root: string): Result.Result<ReadonlyArray<Block>, ReadonlyArray<string>> => {
  const design = readText(root, designPath)
  const baseline = readText(root, baselinePath)
  if (Result.isFailure(design) || Result.isFailure(baseline)) {
    return Result.fail([
      ...(Result.isFailure(design) ? [design.failure] : []),
      ...(Result.isFailure(baseline) ? [baseline.failure] : []),
    ])
  }
  return verifiedBlocks(design.success, baseline.success)
}
