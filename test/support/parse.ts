// Lean's parse of a file, as proofs/tools/Commands.lean writes it (task
// T02a, ruling R10; task T02e, coordinator ruling R13), read into
// TypeScript, and Lean's positions turned into offsets of the text.
//
// The command comparator (test/support/commands.ts) and the controls stage
// (test/support/controls.ts) both read it here, so that every span either
// one uses is the one Lean's parser reports. This module imports nothing
// of either, so neither import closes a cycle.
//
// One function, `readParses`, reads a parse output, and both consumers call
// it before they use any parse (coordinator rulings R28 and R29, reviews
// mxp108sr-9jxiy1 and mxp78ec2-x9ozc6). Both read the output's bytes with
// `readParseFile`, which decodes them with T02c's fatal UTF-8 decoder
// before `readParses` sees the text. In order, `readParses` refuses:
//
// - text that is not JSON;
// - nesting deeper than the five levels Lean's output has (task T02f,
//   ruling C4), checked by one pass with no recursion before any other
//   scan, since the lone-surrogate scan recurses;
// - a key repeated in the raw JSON, which `JSON.parse` would silently drop
//   (T02c's `duplicateKey`);
// - a number written in any form but a plain non-negative integer within
//   the safe range (`1.0`, `1e0`, `-0` and `9007199254740993` among them),
//   since `JSON.parse` would read some of them as integers;
// - a lone surrogate in any key or string;
// - a value the strict Schema `ParseOutput` does not decode;
// - entries that are not exactly the files asked for, in order;
// - a parse that did not reach the end of its input;
// - spans that do not fit the source text they describe (`spanProblem`).
//
// Every refusal names the JSON file, says what is wrong, and ends with the
// raw parse text, or its first `excerptLength` characters, with its length.
//
// Scope (owner's ruling R32, 2026-12-15): the boundary trusts the pinned
// Lean's own description of a file, checking that it is well formed and
// fits the source text but not re-deriving Lean's syntax tree, so a
// description edited by hand into a different, geometrically valid parse
// is out of its scope.
//
// The whole parse output is decoded by one strict Schema, `ParseOutput`
// (coordinator ruling R23, review mxot9xw4-h1dmmw F1): every field
// required, each of its exact type, arrays as arrays, and no field that
// Commands.lean does not write. A missing, null or malformed field of any
// kind fails the decode, and the failure names the file. An empty array
// stays distinct from an unreadable field: `commands: []` decodes, and
// `commands` omitted, null or an object does not. Every consumer reads
// only the decoded value.
//
// Each command carries the variant tag Commands.lean writes (review
// mxozfqlt-ss4swa F1): `declaration`, `type` or `plain`. The decoder
// requires the fields of the tagged variant and only those, and each
// variant accepts only its own kinds. So a theorem with its declaration
// fields removed is no command at all, rather than a plain one whose
// proof the statement pin would then hold; and an unknown kind, in the
// command or in its declaration, fails the decode.
import { readFileSync } from "node:fs"
import { Predicate, Result, Schema } from "effect"
import { decodeUtf8, duplicateKey } from "./functions.ts"
import { parseJson } from "./statements.ts"

/** A source range as Lean reports it: `[startLine, startColumn, endLine, endColumn]`, lines from 1, columns in code points from 0. */
export type Range = ReadonlyArray<number>

/**
 * One node Lean parsed: its syntax kind and range. A `theorem`, `def` or
 * `abbrev` command also has its name as written, the syntax kind of the
 * declaration itself (`declaration`, such as `theoremKind`), the range of its `declId` and
 * the range of its value, from its `:=` (or its equations, or its `where`)
 * to its end. An `inductive` or `structure` command has `declaration` and
 * none of the others. The decoder always sets `range`; it may be
 * undefined, and the other fields absent, only in a node built by hand for
 * a test. The decoder reads the variant tag Commands.lean writes on each
 * command and checks it, but does not keep it here: a decoded node has
 * `name` exactly when it is the `declaration` variant.
 */
export interface Node {
  readonly kind: string
  readonly range: Range | undefined
  readonly name?: string | undefined
  readonly declaration?: string | undefined
  readonly id?: Range | undefined
  readonly value?: Range | undefined
}

/**
 * One file as Lean parsed it. The decoder always sets `literals`; it is
 * optional so that a parse built by hand for a test of commands alone need
 * not list them, and a reader that needs them fails closed without them.
 */
export interface Parsed {
  readonly path: string
  readonly header: Node
  readonly commands: ReadonlyArray<Node>
  readonly literals?: ReadonlyArray<Node> | undefined
  readonly messages: ReadonlyArray<string>
  readonly complete: boolean
}

/** One file a reader asks for: the path its entry must name, and the source text its spans must fit. */
export interface Source {
  readonly path: string
  readonly text: string
}

/** The one-file list for `readParses`: an entry for `path`, whose text is `text`, and no other. */
export const onlySource = (path: string, text: string): ReadonlyArray<Source> => [{ path, text }]

/** One coordinate of a range: a non-negative safe integer. `readParses` also checks how the raw JSON writes it (`numberProblem`). */
const Coordinate = Schema.Natural

/** A range: exactly four coordinates. Null, a string or a fifth entry fails. */
const RangeSchema = Schema.Tuple([Coordinate, Coordinate, Coordinate, Coordinate])

/** Lean's syntax kinds for the commands the controls stage looks for, and the header. */
export const commandKind = {
  declaration: "Lean.Parser.Command.declaration",
  end: "Lean.Parser.Command.end",
  header: "Lean.Parser.Module.header",
  namespace: "Lean.Parser.Command.namespace",
} as const

/** Lean's syntax kinds for a string literal, a character literal and an interpolated string, the only kinds Commands.lean lists. */
export const literalKind = { string: "str", character: "char", interpolated: "interpolatedStrKind" } as const

/** The header: Lean's module header kind, and its range. */
const HeaderNode = Schema.Struct({ kind: Schema.Literal(commandKind.header), range: RangeSchema })

/** A literal: one of the three kinds of `literalKind`, and its range. */
const LiteralNode = Schema.Struct({ kind: Schema.Literals([literalKind.string, literalKind.character, literalKind.interpolated]), range: RangeSchema })

/** Lean's syntax kind of a declaration command, whose own kind is that of the declaration under it. */
export const declarationCommandKind = commandKind.declaration

/** The declarations Commands.lean writes as the `declaration` variant: a `theorem`, `def` or `abbrev`, each with a name and a value. */
export const valueDeclarationKinds = ["Lean.Parser.Command.theorem", "Lean.Parser.Command.definition", "Lean.Parser.Command.abbrev"] as const

/** The declarations Commands.lean writes as the `type` variant: an `inductive` or a `structure`, which has no value. */
export const typeDeclarationKinds = ["Lean.Parser.Command.inductive", "Lean.Parser.Command.structure"] as const

/**
 * The command kinds the `plain` variant may have (review mxozfqlt-ss4swa
 * F1). First the kinds C2's comparator lists other than a declaration
 * (`leanKind` of test/support/modules.ts; a test checks the two agree):
 * `namespace`, `end`, `variable`, an `open ... in` prefix, `mutual`,
 * `initialize` and `#print axioms`. Then the kinds the comparator's
 * command fixtures add, which it must report by kind (proofs/check.sh's
 * `command_fixture` lines): `open`, `unif_hint` and Mathlib's
 * `notation3`. Any other kind fails the decode, naming the file.
 */
export const plainCommandKinds = [
  "Lean.Parser.Command.namespace",
  "Lean.Parser.Command.end",
  "Lean.Parser.Command.variable",
  "Lean.Parser.Command.in",
  "Lean.Parser.Command.mutual",
  "Lean.Parser.Command.initialize",
  "Lean.Parser.Command.printAxioms",
  "Lean.Parser.Command.open",
  "Lean.«command__Unif_hint____Where_|_-⊢__»",
  "Mathlib.Notation3.notation3",
] as const

/**
 * A `theorem`, `def` or `abbrev` command: the `declaration` variant, with
 * every field `declarationFields` of Commands.lean writes. Without any of
 * them it is no variant, since no other variant has this tag.
 */
const DeclarationCommand = Schema.Struct({
  variant: Schema.Literal("declaration"),
  kind: Schema.Literal(declarationCommandKind),
  range: RangeSchema,
  name: Schema.NonEmptyString,
  declaration: Schema.Literals(valueDeclarationKinds),
  id: RangeSchema,
  value: RangeSchema,
})

/** Any other declaration command: the `type` variant, an `inductive` or a `structure`, with its declaration's kind and nothing more. */
const TypeCommand = Schema.Struct({
  variant: Schema.Literal("type"),
  kind: Schema.Literal(declarationCommandKind),
  range: RangeSchema,
  declaration: Schema.Literals(typeDeclarationKinds),
})

/** Every other command: the `plain` variant, of one of `plainCommandKinds`. A declaration command is never plain. */
const PlainCommand = Schema.Struct({
  variant: Schema.Literal("plain"),
  kind: Schema.Literals(plainCommandKinds),
  range: RangeSchema,
})

/** One command, as `describeCommand` of Commands.lean writes it: a union tagged by `variant`, which must be one of the three. */
const CommandNode = Schema.Union([DeclarationCommand, TypeCommand, PlainCommand])

/** One file's entry, as `parseFile` of Commands.lean writes it. */
const ParsedEntry = Schema.Struct({
  path: Schema.NonEmptyString,
  header: HeaderNode,
  commands: Schema.Array(CommandNode),
  literals: Schema.Array(LiteralNode),
  messages: Schema.Array(Schema.NonEmptyString),
  complete: Schema.Boolean,
})

/** The whole parse output: one entry per file, as `parseAll` writes it. */
export const ParseOutput = Schema.Array(ParsedEntry)

/** The decoder of `ParseOutput`: every issue reported, and a field it does not list is an error, not dropped. */
const decodeOutput = Schema.decodeUnknownResult(ParseOutput, { errors: "all", onExcessProperty: "error" })

/** The message a decode failure gives: it names `file` and starts the same way for every failure. */
export const malformedParse = (file: string): string => `${file}: Lean's parse does not have the shape Commands.lean writes`

/** Lean's syntax kind of a `theorem` declaration, under its declaration command. */
export const theoremKind = "Lean.Parser.Command.theorem"

/** The offset in `lines` (joined by newlines) of a Lean position: a line from 1 and a column in code points. */
const offsetOf = (lines: ReadonlyArray<string>, line: number, column: number): number | undefined => {
  if (!Number.isSafeInteger(line) || !Number.isSafeInteger(column) || line < 1 || column < 0) return undefined
  const text = lines[line - 1]
  if (text === undefined) return undefined
  const points = Array.from(text)
  if (column > points.length) return undefined
  const before = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0)
  return before + points.slice(0, column).join("").length
}

/** The offset in `text` of a Lean position (a line from 1, a column in code points from 0), or undefined outside the text. */
export const offsetIn = (text: string, line: number, column: number): number | undefined => offsetOf(text.split("\n"), line, column)

/** Offsets `[start, end)` of a text. */
export interface Span {
  readonly start: number
  readonly end: number
}

/** The offsets a range covers in `text`, or undefined when the range is missing, not four integer coordinates, outside the text or reversed. */
export const spanIn = (text: string, range: Range | undefined): Span | undefined => {
  if (range === undefined) return undefined
  const [startLine, startColumn, endLine, endColumn] = range
  if (range.length !== 4 || startLine === undefined || startColumn === undefined || endLine === undefined || endColumn === undefined) return undefined
  const lines = text.split("\n")
  const start = offsetOf(lines, startLine, startColumn)
  const end = offsetOf(lines, endLine, endColumn)
  return start === undefined || end === undefined || end < start ? undefined : { start, end }
}

/** How many characters of the raw parse a refusal quotes before it cuts the text. */
export const excerptLength = 600

/**
 * The raw parse text as a refusal ends with it (coordinator ruling R29,
 * item 13): its length in UTF-16 code units, then the whole text, or its
 * first `excerptLength` characters when it is longer, written as a JSON
 * string so that a newline, a control character or a lone surrogate shows
 * as an escape.
 */
export const rawExcerpt = (json: string): string => {
  const cut = json.length > excerptLength
  const shown = cut ? `its first ${String(excerptLength)} shown` : "all shown"
  return `the raw parse (${String(json.length)} characters, ${shown}): ${JSON.stringify(cut ? json.slice(0, excerptLength) : json)}`
}

/** A refusal of `readParses`: the reason, then the raw parse text by `rawExcerpt`, on one line. */
export const refusal = (reason: string, json: string): string => `${reason}; ${rawExcerpt(json)}`

/** A JSON string token: a quote, then characters or escapes, then a quote. */
const jsonString = /"(?:[^"\\]|\\.)*"/gu

/** A JSON number token, once every string is removed: an optional minus, digits, an optional fraction and an optional exponent. */
const jsonNumber = /-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/gu

/**
 * The first number of a JSON text that is not written as a plain
 * non-negative integer within the safe range, or undefined (coordinator
 * ruling R29, item 3). The only numbers Commands.lean writes are span
 * coordinates, so every number must be one: `JSON.parse` reads `1.0` and
 * `1e0` as 1, `-0` as 0 and `9007199254740993` as its neighbor, and a
 * Schema that sees only the value cannot tell. Strings are removed first,
 * so a digit inside a name is not read as a number.
 */
const numberProblem = (json: string, file: string): string | undefined => {
  const numbers = json.replace(jsonString, '""').match(jsonNumber) ?? []
  const bad = numbers.find((token) => !/^(?:0|[1-9]\d*)$/u.test(token) || !Number.isSafeInteger(Number(token)))
  return bad === undefined
    ? undefined
    : `${file}: Lean's parse writes the number ${bad}; every number in it must be a plain non-negative integer of at most ${String(Number.MAX_SAFE_INTEGER)}`
}

/**
 * How deep Lean's parse output nests at most (task T02f, ruling C4): the
 * array of entries, an entry, its command array, a command, a range.
 */
export const maxParseDepth = 5

/**
 * Whether a JSON text that `JSON.parse` has accepted nests arrays and
 * objects deeper than `limit` (task T02f, ruling C4). One pass over its
 * code points, with no recursion, so any depth is safe: outside a string,
 * `[` and `{` go one level down and `]` and `}` one up; a `"` opens a
 * string, and inside it a backslash escapes the next code point and an
 * unescaped `"` closes it, so a bracket inside a string is not counted.
 */
const nestsDeeper = (json: string, limit: number): boolean => {
  let depth = 0
  let inString = false
  let escaped = false
  for (const unit of json) {
    if (inString) {
      if (escaped) escaped = false
      else if (unit === "\\") escaped = true
      else if (unit === '"') inString = false
    } else if (unit === '"') {
      inString = true
    } else if (unit === "[" || unit === "{") {
      depth += 1
      if (depth > limit) return true
    } else if (unit === "]" || unit === "}") {
      depth -= 1
    }
  }
  return false
}

/** A lone surrogate: with the `u` flag, a surrogate pair is one code point and does not match. */
const loneSurrogate = /[\uD800-\uDFFF]/u

/**
 * The first key or string of a decoded JSON value that holds a lone
 * surrogate, or undefined (coordinator ruling R29, item 2). An escape such
 * as `\ud800` decodes to one, and no UTF-8 text can carry it. `where` is
 * the path to the value, as a message shows it.
 */
const surrogateIn = (value: unknown, where: string): string | undefined => {
  if (Predicate.isString(value)) {
    const offset = value.search(loneSurrogate)
    return offset < 0 ? undefined : `${where} holds a lone surrogate at UTF-16 offset ${String(offset)}, which no UTF-8 text can carry`
  }
  if (Array.isArray(value)) {
    const items: ReadonlyArray<unknown> = value
    return items.reduce<string | undefined>((found, item, index) => found ?? surrogateIn(item, `${where}[${String(index)}]`), undefined)
  }
  if (Predicate.isObject(value)) {
    return Object.entries(value).reduce<string | undefined>((found, [key, item]) => {
      if (found !== undefined) return found
      const offset = key.search(loneSurrogate)
      return offset >= 0
        ? `${where} has a key with a lone surrogate at UTF-16 offset ${String(offset)}, which no UTF-8 text can carry`
        : surrogateIn(item, `${where}.${key}`)
    }, undefined)
  }
  return undefined
}

/** A range as a message shows it, or `none`. */
const showRange = (range: Range | undefined): string => (range === undefined ? "none" : `[${range.join(", ")}]`)

/** Shortens source text for a message, as a JSON string. */
const showText = (text: string): string => JSON.stringify(text.length > 60 ? `${text.slice(0, 60)}...` : text)

/** Why a position is not on a line of `lines` at a column within that line's code points, or undefined when it is. */
const positionProblem = (lines: ReadonlyArray<string>, line: number, column: number): string | undefined => {
  if (!Number.isSafeInteger(line) || !Number.isSafeInteger(column) || column < 0) {
    return `with the position ${String(line)}:${String(column)}, which is not a line and a column`
  }
  const text = line >= 1 ? lines[line - 1] : undefined
  if (text === undefined) return `on line ${String(line)}, which the text lacks: its lines are 1 to ${String(lines.length)}`
  const width = Array.from(text).length
  return column > width ? `at column ${String(column)} of line ${String(line)}, past its ${String(width)} code points` : undefined
}

/**
 * The stretch of `lines` (a text split at its newlines) that `range`
 * covers, or why it covers none: each end on a line the text has, counted
 * from 1, at a column within that line's code points, and the start
 * strictly before the end (coordinator ruling R29, item 7: every span
 * Lean reports covers at least one token, so an empty one is refused).
 */
const placeRange = (lines: ReadonlyArray<string>, range: Range | undefined): Result.Result<Span, string> => {
  if (range === undefined) return Result.fail("with no range")
  const [startLine, startColumn, endLine, endColumn] = range
  if (range.length !== 4 || startLine === undefined || startColumn === undefined || endLine === undefined || endColumn === undefined) {
    return Result.fail("with a range that is not four coordinates")
  }
  const problem = positionProblem(lines, startLine, startColumn) ?? positionProblem(lines, endLine, endColumn)
  if (problem !== undefined) return Result.fail(problem)
  const start = offsetOf(lines, startLine, startColumn)
  const end = offsetOf(lines, endLine, endColumn)
  if (start === undefined || end === undefined) return Result.fail("outside the text")
  if (start > end) return Result.fail("with its start after its end")
  return start === end ? Result.fail("with an empty span, which covers no token") : Result.succeed({ start, end })
}

/** Whether `inner` lies within `outer`. */
const within = (inner: Span, outer: Span): boolean => outer.start <= inner.start && inner.end <= outer.end

/** The first problem `check` finds among `items`, in order, or undefined. */
const firstProblem = <A>(items: ReadonlyArray<A>, check: (item: A, index: number) => string | undefined): string | undefined =>
  items.reduce<string | undefined>((found, item, index) => found ?? check(item, index), undefined)

/** The offset just after the block comment whose body starts at `from` (after its `/-`), counting nested `/-` and `-/`, or undefined when it never closes. */
const blockEnd = (text: string, from: number): number | undefined => {
  let depth = 1
  let at = from
  while (at < text.length) {
    if (text.startsWith("-/", at)) {
      depth -= 1
      at += 2
      if (depth === 0) return at
    } else if (text.startsWith("/-", at)) {
      depth += 1
      at += 2
    } else {
      at += 1
    }
  }
  return undefined
}

/**
 * The offset of the first character of `gap` that is neither white space
 * nor inside a comment, or undefined when there is none (coordinator ruling
 * R29, item 9). White space is a space or a newline; a comment is a `--`
 * line comment or a `/-` block comment, nested as Lean nests them. A `/--`
 * or `/-!` at the top level is a doc comment, which Lean parses as part of
 * a command, so it is not allowed in a gap; nor is a block comment that
 * never closes, a tab or a carriage return.
 */
export const codeIn = (gap: string): number | undefined => {
  let at = 0
  while (at < gap.length) {
    if (gap.startsWith(" ", at) || gap.startsWith("\n", at)) {
      at += 1
    } else if (gap.startsWith("--", at)) {
      const newline = gap.indexOf("\n", at)
      at = newline < 0 ? gap.length : newline + 1
    } else if (gap.startsWith("/-", at) && !gap.startsWith("/--", at) && !gap.startsWith("/-!", at)) {
      const end = blockEnd(gap, at + 2)
      if (end === undefined) return at
      at = end
    } else {
      return at
    }
  }
  return undefined
}

/** A Lean string literal: a double quote, characters or escapes, and a double quote. */
const plainString = /^"(?:[^"\\]|\\[\s\S])*"$/u

/** A Lean character literal: one character other than a quote, a backslash or a newline, or one of Lean's escapes. */
const charLiteral = /^'(?:[^'\\\n]|\\(?:[\\"'nrt]|x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}))'$/u

/** Whether `text` is a Lean raw string literal: `r`, some hashes, a quote, a body without the closing quote and hashes, then those. */
const isRawString = (text: string): boolean => {
  const opening = /^r(#*)"/u.exec(text)
  if (opening === null) return false
  const closing = `"${opening[1] ?? ""}`
  const body = text.slice(opening[0].length, text.length - closing.length)
  return text.length >= opening[0].length + closing.length && text.endsWith(closing) && !body.includes(closing)
}

/**
 * Whether `text`, the source a literal's span covers, is a literal of
 * `kind` (coordinator ruling R29, item 11): a `str` is a quoted or raw
 * string, a `char` a quoted character or escape, and an interpolated
 * string (whose span starts at its opening quote, after its `s!`, `m!` or
 * `f!`) starts and ends with a double quote.
 */
const literalIs = (kind: string, text: string): boolean => {
  if (kind === literalKind.string) return plainString.test(text) || isRawString(text)
  if (kind === literalKind.character) return charLiteral.test(text)
  return kind === literalKind.interpolated && text.length >= 2 && text.startsWith('"') && text.endsWith('"')
}

/**
 * Why the spans of one file's parse do not fit `text`, the file it
 * describes, or undefined when they all do (coordinator rulings R28 and
 * R29). The message names `file`, the entry's path, the span and what is
 * wrong with it. Each check:
 *
 * - the header, every command, every declaration's name (the range of its
 *   `declId`) and value, and every literal each lie in the text and cover
 *   at least one character (`placeRange`);
 * - each command starts no earlier than the end of the header or of the
 *   command before it;
 * - each name and value lies inside its command, and the name ends at or
 *   before the value starts;
 * - each name's span spells the name the entry gives;
 * - each literal lies inside some command, and its text is a literal of
 *   its kind;
 * - when Lean logged no message and reached the end, the text outside the
 *   header and the commands is only white space and comments (`codeIn`),
 *   so a dropped, shortened or shifted command shows as code in a gap; a
 *   parse with code after its header has a command; and a parse that
 *   opens a namespace ends with an `end` command. A parse with a message
 *   may leave text in no command, so these three are not checked on it;
 *   both consumers refuse it by its messages. (`readParses` refuses a
 *   parse that stopped early before this check.)
 */
const spanProblem = (parsed: Parsed, text: string, file: string): string | undefined => {
  const lines = text.split("\n")
  const prefix = `${file}: Lean's parse of ${parsed.path} places`
  const header = placeRange(lines, parsed.header.range)
  if (Result.isFailure(header)) return `${prefix} the header at ${showRange(parsed.header.range)} ${header.failure}`
  const whole = parsed.commands.map((node) => placeRange(lines, node.range))
  const unplaced = firstProblem(whole, (span, index) =>
    Result.isFailure(span) ? `${prefix} command ${String(index + 1)} at ${showRange(parsed.commands[index]?.range)} ${span.failure}` : undefined,
  )
  if (unplaced !== undefined) return unplaced
  const spans = whole.flatMap((span) => (Result.isSuccess(span) ? [span.success] : []))
  const overlap = firstProblem(spans, (span, index) =>
    span.start < (spans[index - 1]?.end ?? header.success.end)
      ? `${prefix} command ${String(index + 1)} at ${showRange(parsed.commands[index]?.range)}, which starts before the end of ${index === 0 ? "the header" : `command ${String(index)}`}`
      : undefined,
  )
  if (overlap !== undefined) return overlap
  const nested = firstProblem(parsed.commands, (node, index) => {
    const parts: ReadonlyArray<readonly [string, Range]> = [
      ...(node.id === undefined ? [] : [["the name", node.id] as const]),
      ...(node.value === undefined ? [] : [["the value", node.value] as const]),
    ]
    const command = spans[index]
    const placed = parts.map(([label, range]) => {
      const part = placeRange(lines, range)
      const what = `${prefix} ${label} of command ${String(index + 1)} at ${showRange(range)}`
      if (Result.isFailure(part)) return Result.fail(`${what} ${part.failure}`)
      return command !== undefined && within(part.success, command) ? Result.succeed(part.success) : Result.fail(`${what}, outside the command at ${showRange(node.range)}`)
    })
    const failed = firstProblem(placed, (part) => (Result.isFailure(part) ? part.failure : undefined))
    if (failed !== undefined) return failed
    const id = node.id === undefined ? undefined : spanIn(text, node.id)
    const value = node.value === undefined ? undefined : spanIn(text, node.value)
    const at = `${prefix} command ${String(index + 1)}${node.name === undefined ? "" : `, ${node.name},`}`
    if (id !== undefined && value !== undefined && id.end > value.start) {
      return `${at} with its name at ${showRange(node.id)} ending after its value at ${showRange(node.value)} starts`
    }
    const spelled = id === undefined ? undefined : text.slice(id.start, id.end)
    return node.name !== undefined && spelled !== node.name
      ? `${at} with the name span at ${showRange(node.id)}, which spells ${showText(spelled ?? "")}, not ${JSON.stringify(node.name)}`
      : undefined
  })
  if (nested !== undefined) return nested
  const literal = firstProblem(parsed.literals ?? [], (node, index) => {
    const span = placeRange(lines, node.range)
    const what = `${prefix} literal ${String(index + 1)} at ${showRange(node.range)}`
    if (Result.isFailure(span)) return `${what} ${span.failure}`
    if (!spans.some((command) => within(span.success, command))) return `${what}, inside no command`
    const source = text.slice(span.success.start, span.success.end)
    return literalIs(node.kind, source) ? undefined : `${what}, whose text ${showText(source)} is not a \`${node.kind}\` literal`
  })
  if (literal !== undefined) return literal
  if (parsed.messages.length > 0 || !parsed.complete) return undefined
  return coverageProblem(parsed, text, header.success, spans, prefix)
}

/**
 * Why the text outside `header` and the command `spans` holds code, why a
 * parse with code after its header lists no command, or why a parse that
 * opens a namespace does not end with an `end` command; or undefined.
 */
const coverageProblem = (parsed: Parsed, text: string, header: Span, spans: ReadonlyArray<Span>, prefix: string): string | undefined => {
  const named = (index: number): string => (index === 0 ? "the header" : `command ${String(index)}`)
  const gaps: ReadonlyArray<readonly [string, number, number]> = [
    ["before the header", 0, header.start],
    ...spans.map((span, index): readonly [string, number, number] => [
      `between ${named(index)} and command ${String(index + 1)}`,
      spans[index - 1]?.end ?? header.end,
      span.start,
    ]),
    [spans.length === 0 ? "after the header" : `after command ${String(spans.length)}`, spans.at(-1)?.end ?? header.end, text.length],
  ]
  const gap = firstProblem(gaps, ([where, start, end]) => {
    const code = codeIn(text.slice(start, end))
    if (code === undefined) return undefined
    const found = showText(text.slice(start + code, Math.min(end, start + code + 40)))
    return spans.length === 0
      ? `no command, but its text after the header holds code: ${found}`
      : `code in no command, ${where}: ${found}`
  })
  if (gap !== undefined) return `${prefix} ${gap}`
  const opens = parsed.commands.some((node) => node.kind === commandKind.namespace)
  const last = parsed.commands.at(-1)
  return opens && last?.kind !== commandKind.end
    ? `${prefix} a namespace, but its last command is \`${last?.kind ?? "none"}\`, not \`${commandKind.end}\``
    : undefined
}

/**
 * Why the entries of a parse are not exactly `sources`, in order, or
 * undefined (coordinator ruling R29, item 6): an entry for a path not asked
 * for, a second entry for a path, a missing entry, or entries out of order.
 */
const entryProblem = (parses: ReadonlyArray<Parsed>, sources: ReadonlyArray<Source>, file: string): string | undefined => {
  const asked = sources.map((source) => source.path)
  const askedTwice = asked.find((path, index) => asked.indexOf(path) !== index)
  if (askedTwice !== undefined) return `${file}: the reader was asked for ${askedTwice} twice`
  const paths = parses.map((parsed) => parsed.path)
  const extra = paths.find((path) => !asked.includes(path))
  if (extra !== undefined) return `${file}: Lean's parse has an entry for ${extra}, which the reader did not ask for`
  const repeated = paths.find((path, index) => paths.indexOf(path) !== index)
  if (repeated !== undefined) return `${file}: Lean's parse has more than one entry for ${repeated}`
  const missing = asked.find((path) => !paths.includes(path))
  if (missing !== undefined) return `${file}: Lean's parse has no entry for ${missing}, which the reader asked for`
  const moved = paths.findIndex((path, index) => path !== asked[index])
  return moved < 0 ? undefined : `${file}: entry ${String(moved + 1)} of Lean's parse is for ${paths[moved] ?? ""}; the reader asked for ${asked[moved] ?? ""} there`
}

/** The decoded value as `Parsed` entries, after the raw checks, or the first reason to refuse it, without the raw excerpt. */
const decoded = (json: string, file: string, sources: ReadonlyArray<Source>): Result.Result<ReadonlyArray<Parsed>, string> =>
  Result.flatMap(parseJson(json, file), (value) => {
    if (nestsDeeper(json, maxParseDepth)) return Result.fail(`${file}: Lean's parse nests deeper than ${String(maxParseDepth)} levels`)
    const problem = duplicateKey(json, file) ?? numberProblem(json, file) ?? surrogateIn(value, `${file}: the value at $`)
    if (problem !== undefined) return Result.fail(problem)
    return Result.flatMap(
      Result.mapError(decodeOutput(value), (error) => `${malformedParse(file)}: ${error.message}`),
      (parses) => {
        const entries = entryProblem(parses, sources, file)
        if (entries !== undefined) return Result.fail(entries)
        const stopped = parses.find((parsed) => !parsed.complete)
        if (stopped !== undefined) return Result.fail(`${file}: Lean's parse of ${stopped.path} did not reach the end of the input`)
        const spans = firstProblem(parses, (parsed, index) => spanProblem(parsed, sources[index]?.text ?? "", file))
        return spans === undefined ? Result.succeed(parses) : Result.fail(spans)
      },
    )
  })

/**
 * The one reader of a parse output (coordinator rulings R28 and R29): every
 * consumer calls it before it uses a parse, and nothing else reads one.
 * `json` is the raw text at `file`; `sources` lists, in order, exactly the
 * files the output must have entries for, each with its source text. It
 * fails closed, naming `file` and ending with the raw text by `rawExcerpt`,
 * when the text is not JSON; when it nests deeper than `maxParseDepth`
 * (checked before any other scan); when an object repeats a key (T02c's
 * `duplicateKey`); when a number is not a plain non-negative safe integer;
 * when a key or string holds a lone surrogate; when the value does not
 * decode by `ParseOutput`; when the entries are not exactly `sources`, in
 * order; when an entry's parse stopped before the end of its input; and
 * when an entry's spans do not fit its source (`spanProblem`).
 */
export const readParses = (json: string, file: string, sources: ReadonlyArray<Source>): Result.Result<ReadonlyArray<Parsed>, string> =>
  Result.mapError(decoded(json, file, sources), (reason) => refusal(reason, json))

/**
 * `readParses` on raw bytes, as both consumers read a parse output: the
 * bytes decoded by T02c's fatal UTF-8 decoder (coordinator ruling R29,
 * item 1), so a byte that is not UTF-8, such as 0xFF or an encoded
 * surrogate, fails closed instead of becoming U+FFFD. The refusal gives
 * the byte count and the first bytes in hex.
 */
export const readParseBytes = (bytes: Uint8Array, file: string, sources: ReadonlyArray<Source>): Result.Result<ReadonlyArray<Parsed>, string> => {
  const text = decodeUtf8(bytes, file)
  if (Result.isSuccess(text)) return readParses(text.success, file, sources)
  const bad = firstMalformed(bytes)
  const from = Math.max(0, bad - excerptLength / 2)
  const to = Math.min(bytes.length, from + excerptLength)
  const shown = Array.from(bytes.slice(from, to), (byte) => byte.toString(16).padStart(2, "0")).join(" ")
  return Result.fail(
    `${text.failure}: the first malformed sequence starts at byte ${String(bad)}; the raw parse (${String(bytes.length)} bytes, bytes ${String(from)} to ${String(to)} shown, in hex): ${shown}`,
  )
}

/** The length a UTF-8 sequence with lead byte `lead` has, and the range its second byte must lie in, or undefined for a byte that leads none. */
const sequenceOf = (lead: number): { readonly length: number; readonly low: number; readonly high: number } | undefined => {
  if (lead >= 0xc2 && lead <= 0xdf) return { length: 2, low: 0x80, high: 0xbf }
  if (lead === 0xe0) return { length: 3, low: 0xa0, high: 0xbf }
  if (lead === 0xed) return { length: 3, low: 0x80, high: 0x9f }
  if (lead >= 0xe1 && lead <= 0xef) return { length: 3, low: 0x80, high: 0xbf }
  if (lead === 0xf0) return { length: 4, low: 0x90, high: 0xbf }
  if (lead >= 0xf1 && lead <= 0xf3) return { length: 4, low: 0x80, high: 0xbf }
  return lead === 0xf4 ? { length: 4, low: 0x80, high: 0x8f } : undefined
}

/**
 * The offset of the first byte of `bytes` where well-formed UTF-8 fails, by
 * the Unicode Standard's table of well-formed byte sequences (table 3-7),
 * or the length when there is none. Used only to place a refusal's excerpt;
 * the verdict is the fatal decoder's.
 */
const firstMalformed = (bytes: Uint8Array): number => {
  let at = 0
  while (at < bytes.length) {
    const lead = bytes[at] ?? 0
    if (lead < 0x80) {
      at += 1
    } else {
      const sequence = sequenceOf(lead)
      if (sequence === undefined) return at
      const second = bytes[at + 1]
      if (second === undefined || second < sequence.low || second > sequence.high) return at
      const rest = Array.from(bytes.slice(at + 2, at + sequence.length))
      if (rest.length !== sequence.length - 2 || rest.some((byte) => byte < 0x80 || byte > 0xbf)) return at
      at += sequence.length
    }
  }
  return at
}

/** `readParseBytes` on the file at `file`, failing closed, naming it, when it cannot be read. */
export const readParseFile = (file: string, sources: ReadonlyArray<Source>): Result.Result<ReadonlyArray<Parsed>, string> =>
  Result.flatMap(
    Result.try({ try: () => readFileSync(file), catch: () => `cannot read ${file}` }),
    (bytes) => readParseBytes(bytes, file, sources),
  )
