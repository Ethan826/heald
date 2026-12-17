// Reading Lean source as text, for the statement test and the closure
// generator (task T02a, rulings C4 and C5). Nothing here elaborates Lean;
// these functions only find comments, strings, commands and binders, so
// that the test can compare a module's commands with the approved text.
//
// The lexer knows Lean's line comments (`--`), nested block comments
// (`/- ... -/`, doc comments included), string literals and character
// literals. Text inside them is masked to spaces, one for one, so that a
// position in the masked text is the same position in the source.
//
// It does not know raw strings, interpolated strings or other literal
// forms, and need not (ruling R8): the approved Lean has no string or
// character literal, so a module other than Heald/Attr.lean that has one
// fails (`literalsIn`), and the forbidden-token scan masks comments only
// (`forbiddenIn`), so a token inside any literal, interpolated or raw, is
// reported. Heald/Examples.lean (task T02e, ruling C6) may hold only
// double-quoted runs of ASCII letters and single-letter character
// literals; `literalTextsIn` gives each literal's text and the character
// before it, so that an escape, a raw string, a digit or a space there is
// refused, not lexed. Whether a string there is interpolated is decided by
// the syntax kind Lean's parser gives it (coordinator ruling R13), in the
// command comparator, not here.
//
// Two rules use no lexer at all (task P-a0, owner ruling R15):
// `attributesIn` and `guillemetsIn` read the raw text, comments and
// literals included. Lean reads `«/-»` as one name, which this lexer would
// take for a comment opener; so no Lean file holds `«` or `»`, and no
// reader's mistake can hide a `@[` from the rule on proof modules.

/** Whether `c` can continue a Lean identifier (letters, digits, `_`, `'`, `!`, `?`, subscripts). */
const isIdentChar = (c: string): boolean => /[\p{L}\p{N}_'!?₀-₉]/u.test(c)

/** A source text with its comments and strings masked, and which lines start outside them. */
export interface Masked {
  /** The source with every character inside a comment or string replaced by a space (newlines kept). */
  readonly text: string
  /** For each line, whether the line starts in code rather than inside a comment or string. */
  readonly codeAtLineStart: ReadonlyArray<boolean>
}

/** What the lexer makes of a source text. */
interface Lexed {
  /** The source with comments and literals masked. */
  readonly full: string
  /** The source with comments masked and literals kept. */
  readonly comments: string
  /** For each line, whether the line starts in code. */
  readonly codeAtLineStart: ReadonlyArray<boolean>
  /** The 1-based line of each string literal, character literal or stray quote outside comments. */
  readonly literals: ReadonlyArray<number>
  /** Each of those literals with its text and the character just before it (task T02e, ruling C6). */
  readonly literalTexts: ReadonlyArray<Literal>
}

/**
 * One string literal, character literal or stray quote outside comments:
 * its 1-based line; its text, from the opening quote through the closing
 * one (to the end of the input for an unterminated string, the quote alone
 * for a stray one); and the character just before the opening quote, empty
 * at the start of the input. That character can mark a raw string (`r"`,
 * `r#"`), which this lexer does not otherwise know.
 */
export interface Literal {
  readonly line: number
  readonly text: string
  readonly before: string
}

/** Lexes Lean source `text` into its comments, literals and code. */
const lex = (text: string): Lexed => {
  const full: Array<string> = []
  const comments: Array<string> = []
  const starts: Array<boolean> = [true]
  const literals: Array<number> = []
  const literalTexts: Array<Literal> = []
  let line = 1
  let depth = 0
  let inLine = false
  let inString = false
  let stringStart = 0
  let i = 0
  /** Records the string that starts at `stringStart` and ends just before `end`. */
  const closeString = (end: number): void => {
    const opened = literalTexts.length - 1
    const current = literalTexts[opened]
    if (current !== undefined) literalTexts[opened] = { ...current, text: text.slice(stringStart, end) }
  }
  const blank = (c: string): string => (c === "\n" ? "\n" : " ")
  const emit = (c: string, kind: "code" | "comment" | "literal"): void => {
    full.push(kind === "code" ? c : blank(c))
    comments.push(kind === "comment" ? blank(c) : c)
    if (c === "\n") {
      line += 1
      inLine = false
      starts.push(depth === 0 && !inString)
    }
  }
  while (i < text.length) {
    const c = text.charAt(i)
    const next = text.charAt(i + 1)
    if (inLine) {
      emit(c, "comment")
      i += 1
    } else if (depth > 0) {
      if (c === "/" && next === "-") {
        depth += 1
        emit(c, "comment")
        emit(next, "comment")
        i += 2
      } else if (c === "-" && next === "/") {
        depth -= 1
        emit(c, "comment")
        emit(next, "comment")
        i += 2
      } else {
        emit(c, "comment")
        i += 1
      }
    } else if (inString) {
      if (c === "\\") {
        emit(c, "literal")
        emit(next, "literal")
        i += 2
      } else {
        if (c === '"') {
          inString = false
          closeString(i + 1)
        }
        emit(c, "literal")
        i += 1
      }
    } else if (c === "-" && next === "-") {
      inLine = true
      emit(c, "comment")
      emit(next, "comment")
      i += 2
    } else if (c === "/" && next === "-") {
      depth = 1
      emit(c, "comment")
      emit(next, "comment")
      i += 2
    } else if (c === '"') {
      literals.push(line)
      literalTexts.push({ line, text: text.slice(i), before: text.charAt(i - 1) })
      stringStart = i
      inString = true
      emit(c, "literal")
      i += 1
    } else if (c === "'" && !isIdentChar(text.charAt(i - 1))) {
      literals.push(line)
      const close = next === "\\" ? i + 3 : i + 2
      if (text.charAt(close) === "'" && next !== "\n") {
        literalTexts.push({ line, text: text.slice(i, close + 1), before: text.charAt(i - 1) })
        for (let j = i; j <= close; j += 1) emit(text.charAt(j), "literal")
        i = close + 1
      } else {
        literalTexts.push({ line, text: c, before: text.charAt(i - 1) })
        emit(c, "code")
        i += 1
      }
    } else {
      emit(c, "code")
      i += 1
    }
  }
  return { full: full.join(""), comments: comments.join(""), codeAtLineStart: starts, literals, literalTexts }
}

/** Masks the comments, strings and character literals of Lean source `text`. */
export const mask = (text: string): Masked => {
  const lexed = lex(text)
  return { text: lexed.full, codeAtLineStart: lexed.codeAtLineStart }
}

/**
 * The 1-based line of each string literal, character literal or stray
 * quote outside comments: a `"`, or a `'` that does not follow an
 * identifier character (so not the prime of a name such as `x'`).
 */
export const literalsIn = (text: string): ReadonlyArray<number> => lex(text).literals

/** The literals `literalsIn` finds, each with its text, the character before it and the last code character before it. */
export const literalTextsIn = (text: string): ReadonlyArray<Literal> => lex(text).literalTexts

/** Collapses each run of whitespace to one space and trims the ends: the only normalization C4 allows. */
export const normalize = (text: string): string => text.replace(/\s+/gu, " ").trim()

/** The identifiers in `code` (already masked), split at dots, so `G.rules` mentions `G`. */
export const identifiers = (code: string): ReadonlyArray<string> =>
  Array.from(code.matchAll(/[\p{L}_][\p{L}\p{N}_'!?₀-₉]*/gu), (m) => m[0])

/**
 * Words that may start a Lean command. A line whose first word is one of
 * these starts a command. Lean has more commands than this list, and a
 * library can add more, so every check built on it is an early hint only
 * (ruling R10): it can fail a module, never make one pass. The command
 * boundaries that decide are Lean's own, checked by
 * test/support/commands.ts in proofs/check.sh.
 */
const commandWords = new Set([
  "import", "namespace", "end", "section", "open", "export", "variable", "universe", "omit", "include",
  "set_option", "def", "theorem", "lemma", "abbrev", "inductive", "coinductive", "structure", "class",
  "instance", "axiom", "example", "opaque", "noncomputable", "private", "protected", "public", "partial",
  "unsafe", "nonrec", "mutual", "attribute", "notation", "infix", "infixl", "infixr", "prefix", "postfix",
  "macro", "macro_rules", "syntax", "elab", "elab_rules", "initialize", "builtin_initialize", "local",
  "scoped", "declare_syntax_cat", "add_decl_doc", "run_cmd", "run_elab", "run_meta", "irreducible_def",
  "alias", "seal", "unseal", "compile_inductive", "suppress_compilation", "assert_not_exists",
  "library_note", "register_simp_attr", "register_label_attr", "initialize_simps_projections",
  "register_option", "register_builtin_option", "deriving", "declare_aesop_rule_sets", "register_tactic_tag",
])

/**
 * The command-level tokens of masked `code`, sorted: each identifier that
 * is a command word or `in`, each attribute opener `@[`, and each
 * `#`-command such as `#eval`. Two texts with the same tokens open the
 * same commands and prefixes, as far as this list knows them.
 */
export const commandTokens = (code: string): ReadonlyArray<string> =>
  [
    ...identifiers(code).filter((word) => word === "in" || commandWords.has(word)),
    ...Array.from(code.matchAll(/@\[/gu), () => "@["),
    ...Array.from(code.matchAll(/#[\p{L}_][\p{L}\p{N}_]*/gu), (m) => m[0]),
  ].sort()

/** The pattern of what may prefix a declaration: attributes, `open ... in` and `noncomputable`. */
const declarationPrefix = /^(?:\s*(?:@\[[^\]]*\]|open\s+[^\n]*?\s+in\b|noncomputable\b))*\s*/u

/**
 * The head of a declaration's masked code: its prefix (attributes,
 * `open ... in`, `noncomputable`), normalized, and the keyword after it.
 */
export const declarationHead = (code: string): { readonly prefix: string; readonly keyword: string } => {
  const prefix = declarationPrefix.exec(code)?.[0] ?? ""
  return { prefix: normalize(prefix), keyword: /^\w+/u.exec(code.slice(prefix.length))?.[0] ?? "" }
}

/** The first word of a masked line, or the empty string. */
const firstWord = (code: string): string => /^[#@]?[\p{L}_][\p{L}\p{N}_'!?.]*/u.exec(code.trimStart())?.[0] ?? ""

/** Whether a line, starting in code, starts a command. */
const startsCommand = (raw: string, code: string): boolean => {
  const source = raw.trimStart()
  if (source.startsWith("/--") || source.startsWith("/-!")) return true
  const trimmed = code.trimStart()
  if (trimmed.startsWith("@[") || trimmed.startsWith("#")) return true
  const word = firstWord(code)
  if (word === "deriving") return /^deriving\s+instance\b/u.test(trimmed)
  return commandWords.has(word)
}

/** Whether a command-starting line only prefixes a declaration: a doc comment, attributes, `open ... in` or a modifier. */
const isPrefixLine = (code: string): boolean => {
  const trimmed = code.trim()
  return (
    trimmed === "" ||
    /^@\[[^\]]*\]$/u.test(trimmed) ||
    /^open\s.*\sin$/u.test(trimmed) ||
    /^(noncomputable|private|protected)$/u.test(trimmed)
  )
}

/** One command of a Lean source: its first line (1-based) and its lines, raw and masked. */
export interface Command {
  readonly line: number
  readonly raw: ReadonlyArray<string>
  readonly code: ReadonlyArray<string>
}

/** The raw text of a command, trimmed. */
export const commandText = (command: Command): string => command.raw.join("\n").trim()

/** The masked text of a command, trimmed at the ends only. */
export const commandCode = (command: Command): string => command.code.join("\n").trim()

/**
 * Splits Lean source into commands. A command starts at a line that begins
 * in code with a command word, an attribute or a doc comment, indented or
 * not; every other line, comments and blank lines included, belongs to the
 * command before it. A doc comment, attribute line or `open ... in` joins
 * the declaration it prefixes, and a `mutual` block runs to its `end`.
 * Lines before the first command form a command of their own, so that no
 * text escapes classification.
 */
export const splitCommands = (text: string): ReadonlyArray<Command> => {
  const masked = mask(text)
  const rawLines = text.split("\n")
  const codeLines = masked.text.split("\n")
  const commands: Array<{ line: number; raw: Array<string>; code: Array<string> }> = []
  let pendingPrefix = false
  let inMutual = false
  rawLines.forEach((raw, index) => {
    const code = codeLines[index] ?? ""
    const current = commands.at(-1)
    const candidate = (masked.codeAtLineStart[index] ?? false) && startsCommand(raw, code)
    const joins = current !== undefined && (inMutual || !candidate || pendingPrefix)
    if (current !== undefined && joins) {
      current.raw.push(raw)
      current.code.push(code)
      if (inMutual && code.trim() === "end") inMutual = false
      else if (candidate && !inMutual) pendingPrefix = isPrefixLine(code)
    } else {
      commands.push({ line: index + 1, raw: [raw], code: [code] })
      inMutual = firstWord(code) === "mutual"
      pendingPrefix = candidate && !inMutual && isPrefixLine(code)
    }
  })
  return commands.filter((command) => command.raw.some((line) => line.trim() !== ""))
}

/** What a command is, as far as C2's list needs to know. */
export interface Classified {
  readonly kind: "import" | "namespace" | "end" | "variable" | "declaration" | "initialize" | "other"
  /** The declared names (for a `mutual` group, each `def` in it). */
  readonly names: ReadonlyArray<string>
  /** The declaration keyword: def, theorem, abbrev, inductive or structure. */
  readonly keyword: string
}

/** The declaration keywords C2's declarations use. */
const declarationKeywords = new Set(["def", "theorem", "abbrev", "inductive", "structure"])

/** Classifies a command from its masked text. */
export const classify = (command: Command): Classified => {
  const code = commandCode(command)
  const word = firstWord(code)
  if (word === "import" || word === "namespace" || word === "end" || word === "variable" || word === "initialize") {
    return { kind: word, names: [], keyword: word }
  }
  if (word === "mutual") {
    const names = Array.from(
      code.matchAll(/(?:^|\n)\s*(?:@\[[^\]]*\]\s*)?(?:noncomputable\s+)?def\s+([^\s(:{[]+)/gu),
      (m) => m[1] ?? "",
    )
    return /\n\s*end\s*$/u.test(code) && names.length > 0
      ? { kind: "declaration", names, keyword: "def" }
      : { kind: "other", names: [], keyword: "mutual" }
  }
  const stripped = code.replace(declarationPrefix, "")
  const declaration = /^(\w+)\s+([^\s(:{[]+)/u.exec(stripped)
  const keyword = declaration?.[1] ?? ""
  const name = declaration?.[2] ?? ""
  return declarationKeywords.has(keyword) && name !== ""
    ? { kind: "declaration", names: [name], keyword }
    : { kind: "other", names: [], keyword }
}

/** Tokens that must not appear in code under proofs/heald/Heald (C4). */
export const forbiddenTokens: ReadonlyArray<string> = [
  "sorry", "admit", "native_decide", "axiom", "partial", "unsafe", "implemented_by", "extern",
]

/**
 * Each forbidden token outside comments, with its 1-based line. Literals
 * are not masked (ruling R8), so a token inside any string, interpolated
 * or raw, is reported.
 */
export const forbiddenIn = (text: string): ReadonlyArray<{ readonly token: string; readonly line: number }> =>
  lex(text).comments.split("\n").flatMap((code, index) =>
    identifiers(code)
      .filter((word) => forbiddenTokens.includes(word))
      .map((token) => ({ token, line: index + 1 })),
  )

/** The 1-based line of each occurrence of any of `needles` in the raw `text`, once per occurrence, in line order. */
const rawLinesOf = (text: string, needles: ReadonlyArray<string>): ReadonlyArray<number> =>
  text.split("\n").flatMap((line, index) =>
    needles.flatMap((needle) => line.split(needle).slice(1).map(() => index + 1)),
  )

/**
 * The 1-based line of each `@[`, the opening of an attribute, anywhere in
 * the raw text, once per occurrence (task P-a0, rulings R12 and R15).
 * Comments and literals are read too: this rule depends on no comment or
 * literal reader, so that no name the lexer misreads can hide an attribute.
 * `@ [simp]`, with a space, is no attribute to Lean 4.35.0, and an explicit
 * application such as `@f [1]` has no `@[`.
 */
export const attributesIn = (text: string): ReadonlyArray<number> => rawLinesOf(text, ["@["])

/**
 * The 1-based line of each `«` and each `»` anywhere in the raw text, once
 * per occurrence (ruling R15). Lean reads `«/-»` as one name, which this
 * file's lexer would take for a comment opener, hiding what follows from
 * every scan built on it; so no Lean file under proofs/heald holds either
 * character, comments and literals included.
 */
export const guillemetsIn = (text: string): ReadonlyArray<number> => rawLinesOf(text, ["«", "»"])

/** The matching closer of each bracket Lean binders use. */
const closers: Readonly<Record<string, string>> = { "(": ")", "{": "}", "[": "]", "⦃": "⦄", "⟨": "⟩" }

/**
 * Reads the bracketed binder groups at the start of `text` (masked as
 * `code`, the same length): returns each group's source and the offset
 * where the groups end.
 */
export const binderGroups = (text: string, code: string): { readonly groups: ReadonlyArray<string>; readonly end: number } => {
  const groups: Array<string> = []
  let i = 0
  let done = false
  while (!done) {
    while (i < code.length && /\s/u.test(code.charAt(i))) i += 1
    const open = code.charAt(i)
    if (!(open === "(" || open === "{" || open === "[" || open === "⦃")) {
      done = true
    } else {
      let depth = 0
      let j = i
      let closed = false
      while (j < code.length && !closed) {
        const c = code.charAt(j)
        if (c in closers) depth += 1
        else if (Object.values(closers).includes(c)) depth -= 1
        j += 1
        if (depth === 0) closed = true
      }
      groups.push(text.slice(i, j))
      i = j
      if (!closed) done = true
    }
  }
  return { groups, end: i }
}

/** One binder group: its brackets, the names it binds (none for an anonymous instance) and its type. */
export interface Binder {
  readonly open: string
  readonly close: string
  readonly names: ReadonlyArray<string>
  readonly type: string
  readonly text: string
}

/** Parses one bracketed binder group such as `{T K V : Type}` or `[DecidableEq K]`. */
export const parseBinder = (group: string): Binder => {
  const open = group.charAt(0)
  const close = group.charAt(group.length - 1)
  const inner = group.slice(1, -1)
  const colon = inner.indexOf(" : ")
  return colon < 0
    ? { open, close, names: [], type: normalize(inner), text: normalize(group) }
    : {
        open,
        close,
        names: normalize(inner.slice(0, colon)).split(" "),
        type: normalize(inner.slice(colon + 3)),
        text: normalize(group),
      }
}

/** The binders of a `variable` command. */
export const variableBinders = (command: string): ReadonlyArray<Binder> => {
  const text = command.replace(/^\s*variable\b/u, "")
  return binderGroups(text, mask(text).text).groups.map(parseBinder)
}
