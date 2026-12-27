// What proofs/heald must hold, computed from the verified Statement blocks
// (task T02a, rulings C2 to C4), and the checks that compare it with the
// Lean project. test/docs/statements.test.ts runs the checks on the
// repository and on must-fail fixtures; test/support/closure.ts reuses the
// theorem parsing and the syntax-change entries.
//
// Approved text comes only from test/support/statements.ts. Text is
// compared after collapsing each run of whitespace to one space, and
// nothing else is normalized.
import { examplesHeader } from "./controls.ts"
import { Predicate, Result } from "effect"
import { existsSync, lstatSync, readdirSync } from "node:fs"
import { theoremNamesOf } from "./axioms.ts"
import { headOf, type ProofModule, proofModules, proofPath, tableErrors } from "./proofs.ts"
import {
  attributesIn,
  type Binder,
  binderGroups,
  classify,
  type Command,
  commandCode,
  commandText,
  commandTokens,
  declarationHead,
  forbiddenIn,
  guillemetsIn,
  identifiers,
  type Literal,
  literalsIn,
  literalTextsIn,
  mask,
  normalize,
  splitCommands,
  variableBinders,
} from "./lean.ts"
import {
  type Block,
  baselinePath,
  designPath,
  entriesOf,
  numberField,
  parseJson,
  readText,
  stringField,
  verifiedBlocks,
} from "./statements.ts"

/** The placement file, relative to the repository root. */
export const placementPath = "proofs/heald/dossier/placement.json"

/** The syntax-change list, relative to the repository root. */
export const changesPath = "proofs/heald/dossier/syntax-changes.md"

/** The Lean project, relative to the repository root. */
export const projectPath = "proofs/heald"

/** C2's modules, in import order. */
export const moduleOrder: ReadonlyArray<string> = ["Attr", "Grammar", "Lowered", "Mathlib", "Analysis", "Parser", "Spec"]

/** The path of a module under proofs/heald. */
export const modulePath = (module: string): string => `Heald/${module}.lean`

/** The root module. */
export const rootModule = "Heald.lean"

/** The axioms file of the gate (task T02b, ruling C4). */
export const axiomsModule = "Heald/Axioms.lean"

/** The module of the kernel controls (task T02e, ruling C1), and its import line. */
export const examplesModule = "Heald/Examples.lean"
const examplesImport = "import Heald.Examples"

/**
 * The declarations of Heald/Examples.lean, in order, each as its keyword
 * and name (task T02e, ruling C1): the controls of the appendix the owner
 * approved on 2026-12-14 and the grammars and projections they name.
 * Lean's parse of the file must be `namespace Heald.Examples`, exactly
 * these declarations, and `end Heald.Examples`.
 */
export const examplesDeclarations: ReadonlyArray<string> = [
  "abbrev G",
  "abbrev CheckResult",
  "def gR1",
  "def duplicatesOf",
  "theorem R1_duplicateRule",
  "def gR2",
  "def undefinedOf",
  "theorem R2_undefinedRule",
  "def gR3",
  "def startOf",
  "theorem R3_undefinedStart",
  "def gR4",
  "def nonproductiveOf",
  "theorem R4_nonproductive",
  "def gR5",
  "def unreachableOf",
  "theorem R5_unreachableRule",
  "def gR6",
  "def cycleOf",
  "theorem R6_leftRecursion",
  "def gR7",
  "def followConflictOf",
  "theorem R7_conflict",
  "def gR8",
  "def foreignOf",
  "theorem R8_foreignReference",
  "def gX",
  "theorem Closed_A2r",
  "theorem Closed_A5",
  "def gAR",
  "def valueOf",
  "theorem P2_values_differ",
  "def expectedSetOf",
  "theorem P5_end_and_terminal",
  "theorem Realized_identity",
  "def gUnit",
  "theorem Realized_unit",
  "theorem Admissible_aR",
]

/**
 * The root module's imports for a table of proof modules: C2's modules in
 * order, then each proof module in the table's order (task P-a0, ruling
 * C1), then the controls (T02e, ruling C1).
 */
export const rootImportsOf = (table: ReadonlyArray<ProofModule>): ReadonlyArray<string> => [
  ...moduleOrder.map((module) => `import Heald.${module}`),
  ...table.map((entry) => `import ${entry.module}`),
  examplesImport,
]

/** The root module's imports for the real table. */
export const rootImports: ReadonlyArray<string> = rootImportsOf(proofModules)

/** The attribute's declaration under `Heald` (`Heald/Attr.lean`). */
const attributeName = "healdExecAttr"

/**
 * The table's check (task P-a0, rulings C1 and C3) against the placement:
 * every finding of `tableErrors`, with the approved declarations, C2's
 * modules and the attribute as its protected names.
 */
export const proofTableErrors = (table: ReadonlyArray<ProofModule>, placement: ReadonlyArray<Placed>): ReadonlyArray<string> =>
  tableErrors(table, {
    approved: placement.map((entry) => ({ name: entry.name, kind: entry.kind })),
    specModules: moduleOrder.map((module) => `Heald.${module}`),
    attribute: attributeName,
  })

/** The module that holds every theorem, as a named proposition. */
const specModule = modulePath("Spec")

/** The placement file's reason for each rule of C2. */
export const sources = {
  theorem: "C2: every theorem signature becomes a named proposition in Spec",
  override: "design 10.1 names it",
  header: "first module its block header names",
} as const

/** One approved declaration (a `mutual` group is one declaration with several names). */
export interface Declaration {
  readonly block: number
  readonly names: ReadonlyArray<string>
  readonly keyword: string
  /** The approved command text, without trailing comments or blank lines. */
  readonly text: string
  /** The `variable` binders in scope where the block declares it (C3). */
  readonly ambient: ReadonlyArray<Binder>
}

/** One step of the approved text read in order: a declaration, or a `variable` line. */
export type Step =
  | { readonly kind: "declaration"; readonly declaration: Declaration }
  | { readonly kind: "variable"; readonly block: number; readonly text: string }

/** The approved text, read as one file in block order. */
export interface Approved {
  readonly steps: ReadonlyArray<Step>
  readonly declarations: ReadonlyArray<Declaration>
  readonly imports: ReadonlyArray<string>
  /** Block 2's `variable` line, the one every module after Grammar repeats. */
  readonly variable: string
}

/** The lines of a command up to its last line of code: trailing blank and comment-only lines dropped. */
const withoutTrailingComments = (command: Command): string => {
  const last = command.code.reduce((found, code, index) => (code.trim() === "" ? found : index), -1)
  return command.raw.slice(0, last + 1).join("\n").trim()
}

/** Reads the verified blocks as one file (C3): their declarations, imports and `variable` lines, in order. */
export const approvedOf = (blocks: ReadonlyArray<Block>): Result.Result<Approved, ReadonlyArray<string>> => {
  const steps: Array<Step> = []
  const imports: Array<string> = []
  const errors: Array<string> = []
  let ambient: ReadonlyArray<Binder> = []
  blocks.forEach((block) => {
    const body = block.text.split("\n").slice(1).join("\n")
    splitCommands(body).forEach((command) => {
      const kind = classify(command)
      const text = withoutTrailingComments(command)
      if (kind.kind === "import") imports.push(normalize(text))
      else if (kind.kind === "namespace" && normalize(text) === "namespace Heald") return
      else if (kind.kind === "variable") {
        ambient = [...ambient, ...variableBinders(text)]
        steps.push({ kind: "variable", block: block.index, text: normalize(text) })
      } else if (kind.kind === "declaration") {
        steps.push({
          kind: "declaration",
          declaration: { block: block.index, names: kind.names, keyword: kind.keyword, text, ambient },
        })
      } else errors.push(`Statement block ${String(block.index)}: a command C2 cannot place: ${normalize(text).slice(0, 60)}`)
    })
  })
  const declarations = steps.flatMap((step) => (step.kind === "declaration" ? [step.declaration] : []))
  const variable = steps.flatMap((step) => (step.kind === "variable" ? [step.text] : []))[0]
  if (variable === undefined) errors.push("the Statement blocks have no variable line")
  return errors.length > 0 || variable === undefined
    ? Result.fail(errors)
    : Result.succeed({ steps, declarations, imports, variable })
}

/** One entry of the placement (C2). */
export interface Placed {
  readonly block: number
  readonly name: string
  readonly kind: string
  readonly module: string
  readonly source: string
}

/** The first module a block's header names, such as `Heald/Grammar.lean`. */
const headerModule = (blocks: ReadonlyArray<Block>, index: number): string =>
  /Heald\/\w+\.lean/u.exec(blocks.find((block) => block.index === index)?.header ?? "")?.[0] ?? ""

/**
 * The placement C2's rule gives: a theorem goes to Spec; a name in
 * `overrides` goes to the module given there; any other declaration goes
 * to the first module its block's header names.
 */
export const placementOf = (
  blocks: ReadonlyArray<Block>,
  approved: Approved,
  overrides: Readonly<Record<string, string>>,
): ReadonlyArray<Placed> =>
  approved.declarations.flatMap((declaration) =>
    declaration.names.map((name) => {
      const override = overrides[name]
      return declaration.keyword === "theorem"
        ? { block: declaration.block, name, kind: "theorem", module: specModule, source: sources.theorem }
        : override === undefined
          ? {
              block: declaration.block,
              name,
              kind: declaration.keyword,
              module: headerModule(blocks, declaration.block),
              source: sources.header,
            }
          : { block: declaration.block, name, kind: declaration.keyword, module: override, source: sources.override }
    }),
  )

/** The declarations of placement.json, read from its parsed JSON. */
export const placedOf = (placement: unknown): ReadonlyArray<Placed> =>
  entriesOf(Predicate.isObject(placement) ? placement.declarations : undefined).map((entry) => ({
    block: numberField(entry, "block"),
    name: stringField(entry, "name"),
    kind: stringField(entry, "kind"),
    module: stringField(entry, "module"),
    source: stringField(entry, "source"),
  }))

/** Describes a placement entry for a message. */
const describe = (entry: Placed): string =>
  `${entry.name} (block ${String(entry.block)}, ${entry.kind}, ${entry.module}, "${entry.source}")`

/** Every difference between placement.json and the placement C2's rule gives. */
export const placementErrors = (expected: ReadonlyArray<Placed>, found: ReadonlyArray<Placed>): ReadonlyArray<string> => [
  ...(expected.length === found.length
    ? []
    : [`placement.json has ${String(found.length)} entries; C2's rule gives ${String(expected.length)}`]),
  ...expected.flatMap((entry, index) => {
    const other = found[index]
    return other !== undefined && describe(other) === describe(entry)
      ? []
      : [`placement.json: entry ${String(index + 1)} is ${other === undefined ? "missing" : describe(other)}; C2's rule gives ${describe(entry)}`]
  }),
]

/** A declaration entry of syntax-changes.md. */
export interface DeclarationChange {
  readonly kind: "declaration"
  readonly number: string
  readonly block: number
  readonly declaration: string
  readonly before: string
  readonly after: string
  readonly reason: string
}

/** An import entry of syntax-changes.md. */
export interface ImportChange {
  readonly kind: "import"
  readonly number: string
  readonly module: string
  readonly line: string
  readonly reason: string
}

/** One entry of syntax-changes.md. */
export type Change = DeclarationChange | ImportChange

/** The value of the bullet `- Key: value` in an entry, without surrounding backticks. */
const bullet = (entry: string, key: string): string =>
  (new RegExp(`^- ${key}:[ \\t]*(.*)$`, "mu").exec(entry)?.[1] ?? "").trim().replace(/^`(.*)`$/u, "$1")

/** The text of the `lean` fence after the label `Before:` or `After:` in an entry. */
const fenced = (entry: string, label: string): string | undefined =>
  new RegExp(`^${label}:\\s*\\n\`\`\`lean\\n([\\s\\S]*?)\\n\`\`\`$`, "mu").exec(entry)?.[1]

/**
 * Parses syntax-changes.md. Each entry is a section `### Change <n>` with
 * the bullets `Kind`, `Reason` and, for a declaration entry, `Block` and
 * `Declaration` and two fenced blocks `Before:` and `After:`; for an
 * import entry, `Module` and `Line`.
 */
export const parseChanges = (text: string): Result.Result<ReadonlyArray<Change>, ReadonlyArray<string>> => {
  const sections = text.split(/^### /mu).slice(1)
  const errors: Array<string> = []
  const changes = sections.flatMap((section): ReadonlyArray<Change> => {
    const number = (/^Change (\S+)/u.exec(section)?.[1] ?? "").trim()
    const label = `syntax change ${number === "" ? "(unnumbered)" : number}`
    if (number === "") errors.push(`${label}: its heading is not "Change <n>"`)
    const kind = bullet(section, "Kind")
    const reason = bullet(section, "Reason")
    if (reason === "") errors.push(`${label} has no reason`)
    if (kind === "declaration") {
      const block = Number(bullet(section, "Block"))
      const declaration = bullet(section, "Declaration")
      const before = fenced(section, "Before")
      const after = fenced(section, "After")
      if (!Number.isInteger(block) || block < 1) errors.push(`${label} names no block`)
      if (declaration === "") errors.push(`${label} names no declaration`)
      if (before === undefined || normalize(before) === "") errors.push(`${label} has no before text`)
      if (after === undefined) errors.push(`${label} has no after text`)
      return [{ kind, number, block, declaration, before: before ?? "", after: after ?? "", reason }]
    }
    if (kind === "import") {
      const module = bullet(section, "Module")
      const line = bullet(section, "Line")
      if (!moduleOrder.map(modulePath).includes(module)) errors.push(`${label} names no module of C2`)
      if (!/^import Mathlib(\.[A-Za-z0-9_]+)+$/u.test(line)) errors.push(`${label}: \`${line}\` is not a Mathlib import`)
      return [{ kind, number, module, line, reason }]
    }
    errors.push(`${label}: its kind is neither declaration nor import`)
    return []
  })
  return errors.length > 0 ? Result.fail(errors) : Result.succeed(changes)
}

/** The declaration entries for one declaration, in file order. */
const changesFor = (changes: ReadonlyArray<Change>, declaration: Declaration): ReadonlyArray<DeclarationChange> =>
  changes.flatMap((change) =>
    change.kind === "declaration" && declaration.names.includes(change.declaration) ? [change] : [],
  )

/** One member's span `[start, end)` in a declaration's text. */
interface Span {
  readonly name: string
  readonly start: number
  readonly end: number
}

/**
 * The span of each named member of a declaration's text. A declaration
 * with one name spans its whole text. In a `mutual` group, a member runs
 * from just after the last code before its `def` (so its doc comment and
 * attributes are its own) to just after its own last code; the `mutual`
 * and `end` keywords belong to no member.
 */
export const memberSpans = (text: string, names: ReadonlyArray<string>): ReadonlyArray<Span> => {
  const code = mask(text).text
  if (!/^\s*mutual\b/u.test(code)) return names.map((name) => ({ name, start: 0, end: text.length }))
  const afterCodeBefore = (position: number): number => {
    let i = position
    while (i > 0 && /\s/u.test(code.charAt(i - 1))) i -= 1
    return i
  }
  const starts = Array.from(
    code.matchAll(/(^|\n)(\s*)(?:@\[[^\]]*\]\s*)?(?:noncomputable\s+)?def\s+([^\s(:{[]+)/gu),
    (m) => ({ name: m[3] ?? "", at: m.index + (m[1] ?? "").length + (m[2] ?? "").length }),
  )
  const close = /\n\s*end\s*$/u.exec(code)
  const finish = afterCodeBefore(close === null ? code.length : close.index)
  const bounds = starts.map((start) => afterCodeBefore(start.at))
  return starts.map((start, index) => ({ name: start.name, start: bounds[index] ?? 0, end: bounds[index + 1] ?? finish }))
}

/** `text` with every regular-expression syntax character escaped. */
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")

/** A pattern that matches `before` with each run of whitespace in it standing for any run of whitespace. */
const flexible = (before: string): RegExp => new RegExp(normalize(before).split(" ").map(escapeRegExp).join("\\s+"), "yu")

/**
 * Every match of `before` in `text`, overlapping ones included (ruling
 * R14): a match is tried at each position, advancing one character after
 * each, so `))` matches `)))` twice. The bound is the text's length.
 */
const matchesOf = (text: string, before: string): ReadonlyArray<RegExpExecArray> => {
  const pattern = flexible(before)
  return Array.from({ length: text.length }, (_, at) => {
    pattern.lastIndex = at
    return pattern.exec(text)
  }).filter((match): match is RegExpExecArray => match !== null)
}

/**
 * Applies a declaration's entries in file order, each within the member it
 * names (for a `mutual` group, that member's span alone). Each entry must
 * change the text and must match exactly once in its member's text as the
 * entries before it left it. Returns the changed raw text and every
 * entry that fails.
 */
const applyChanges = (
  declaration: Declaration,
  changes: ReadonlyArray<Change>,
): { readonly text: string; readonly errors: ReadonlyArray<string> } => {
  const errors: Array<string> = []
  let text = declaration.text
  let spans = memberSpans(text, declaration.names)
  changesFor(changes, declaration).forEach((change, index) => {
    const label = `syntax change ${change.number}`
    const where = index === 0 ? change.declaration : `${change.declaration} after the entries before it`
    if (normalize(change.before) === normalize(change.after)) errors.push(`${label}: it makes no change`)
    const tokensBefore = commandTokens(mask(change.before).text)
    const tokensAfter = commandTokens(mask(change.after).text)
    if (tokensBefore.join(" ") !== tokensAfter.join(" ")) {
      errors.push(
        `${label}: its after text changes the command keywords: [${tokensBefore.join(", ")}] becomes [${tokensAfter.join(", ")}]`,
      )
    }
    const span = spans.find((s) => s.name === change.declaration)
    if (span === undefined) {
      errors.push(`${label}: ${change.declaration} is not a member of ${declaration.names.join("/")}`)
      return
    }
    const matches = matchesOf(text.slice(span.start, span.end), change.before)
    const match = matches[0]
    if (matches.length === 0 || match === undefined) {
      errors.push(`${label}: its before text is not in ${where}`)
      return
    }
    if (matches.length > 1) {
      errors.push(`${label}: its before text matches ${String(matches.length)} times in ${where}`)
      return
    }
    const at = span.start + match.index
    const shift = change.after.length - match[0].length
    text = `${text.slice(0, at)}${change.after}${text.slice(at + match[0].length)}`
    spans = spans.map((s) =>
      s.start > at ? { ...s, start: s.start + shift, end: s.end + shift } : s.end > at ? { ...s, end: s.end + shift } : s,
    )
  })
  return { text, errors }
}

/**
 * Checks each declaration entry against the approved text: it names a
 * declaration of its block, and, applied in file order within that
 * declaration, it changes the text and its before text matches exactly
 * once.
 */
export const changeErrors = (changes: ReadonlyArray<Change>, approved: Approved): ReadonlyArray<string> => {
  const misplaced = changes.flatMap((change) => {
    if (change.kind === "import") return []
    const declaration = approved.declarations.find((d) => d.names.includes(change.declaration))
    return declaration?.block === change.block
      ? []
      : [`syntax change ${change.number}: ${change.declaration} is not a declaration of block ${String(change.block)}`]
  })
  const placed = changes.filter(
    (change) =>
      change.kind === "import" ||
      approved.declarations.find((d) => d.names.includes(change.declaration))?.block === change.block,
  )
  return [...misplaced, ...approved.declarations.flatMap((declaration) => applyChanges(declaration, placed).errors)]
}

/** The approved raw text of a declaration with its entries applied, or every entry that fails. */
export const changedText = (
  declaration: Declaration,
  changes: ReadonlyArray<Change>,
): Result.Result<string, ReadonlyArray<string>> => {
  const { text, errors } = applyChanges(declaration, changes)
  return errors.length > 0 ? Result.fail(errors) : Result.succeed(text)
}

/** The offset of the first `:=` at bracket depth 0 in masked `code`, or its length. */
const proofStart = (code: string): number => {
  let depth = 0
  for (let i = 0; i < code.length; i += 1) {
    const c = code.charAt(i)
    if ("([{⦃⟨".includes(c)) depth += 1
    else if (")]}⦄⟩".includes(c)) depth -= 1
    else if (depth === 0 && c === ":" && code.charAt(i + 1) === "=") return i
  }
  return code.length
}

/** A theorem's parts: doc comment, name, binder groups and statement, with offsets into its text. */
export interface TheoremParts {
  readonly doc: string
  readonly name: string
  /** The offset just after the name. */
  readonly nameEnd: number
  readonly binders: ReadonlyArray<string>
  readonly statement: string
  /** The offset of the proof's `:=`, or the text's length when there is none. */
  readonly proofStart: number
}

/** Splits `theorem N binders : P` (with any doc comment and proof) into its parts. */
export const theoremParts = (text: string): Result.Result<TheoremParts, string> => {
  const code = mask(text).text
  const found = /(^|\s)theorem\s+([^\s(:{[]+)/u.exec(code)
  if (found === null) return Result.fail("no theorem keyword")
  const keyword = found.index + (found[1] ?? "").length
  const nameEnd = found.index + found[0].length
  const { groups, end } = binderGroups(text.slice(nameEnd), code.slice(nameEnd))
  const colon = nameEnd + end + (/^\s*/u.exec(code.slice(nameEnd + end))?.[0].length ?? 0)
  if (code.charAt(colon) !== ":") return Result.fail("no colon after the binders")
  const proof = colon + 1 + proofStart(code.slice(colon + 1))
  return Result.succeed({
    doc: text.slice(0, keyword).trim(),
    name: found[2] ?? "",
    nameEnd,
    binders: groups.map(normalize),
    statement: normalize(text.slice(colon + 1, proof)),
    proofStart: proof,
  })
}

/**
 * C3: `theorem N binders : P` becomes `def N : Prop := ∀ ambient', binders, P`,
 * where `ambient'` is the ambient binders the theorem uses, in declared
 * order, brackets unchanged. A binder is used when the binders or `P`
 * mention it, or a used binder's type does; an instance binder is used
 * when its type mentions only used binders.
 */
export const propositionOf = (text: string, ambient: ReadonlyArray<Binder>): Result.Result<string, string> =>
  Result.map(theoremParts(text), (parts) => {
    const names = ambient.flatMap((binder) => binder.names)
    const mentioned = new Set(
      identifiers(mask([...parts.binders, parts.statement].join(" ")).text).filter((id) => names.includes(id)),
    )
    let grew = true
    while (grew) {
      const before = mentioned.size
      ambient.forEach((binder) => {
        if (binder.names.some((name) => mentioned.has(name))) {
          identifiers(binder.type).filter((id) => names.includes(id)).forEach((id) => mentioned.add(id))
        }
      })
      grew = mentioned.size > before
    }
    const used = ambient.flatMap((binder): ReadonlyArray<string> => {
      if (binder.names.length === 0) {
        return identifiers(binder.type).filter((id) => names.includes(id)).every((id) => mentioned.has(id))
          ? [binder.text]
          : []
      }
      const kept = binder.names.filter((name) => mentioned.has(name))
      return kept.length === 0 ? [] : [`${binder.open}${kept.join(" ")} : ${binder.type}${binder.close}`]
    })
    const all = [...used, ...parts.binders]
    const body = all.length === 0 ? parts.statement : `∀ ${all.join(" ")}, ${parts.statement}`
    return normalize(`${parts.doc} def ${parts.name} : Prop := ${body}`)
  })

/** The expected text of a declaration in its module: the approved text, its entries applied, a theorem converted by C3. */
export const expectedDeclaration = (
  declaration: Declaration,
  changes: ReadonlyArray<Change>,
): Result.Result<string, string> =>
  Result.flatMap(
    Result.mapError(changedText(declaration, changes), (errors) => errors.join("; ")),
    (text) =>
      declaration.keyword === "theorem" ? propositionOf(text, declaration.ambient) : Result.succeed(normalize(text)),
  )

/** A declaration command's structure: its prefix, its keyword and its command-level tokens. */
interface Shape {
  readonly prefix: string
  readonly keyword: string
  readonly tokens: ReadonlyArray<string>
}

/** The shape of a declaration's masked code. */
const shapeOf = (code: string): Shape => ({ ...declarationHead(code), tokens: commandTokens(code) })

/**
 * The shape C2 gives a declaration in its module, read from the approved
 * text before any entry is applied (ruling R8): a theorem's statement,
 * proof dropped, with `theorem` become `def` (C3).
 */
const approvedShape = (declaration: Declaration): Shape => {
  const code = mask(declaration.text).text
  if (declaration.keyword !== "theorem") return shapeOf(code)
  const parts = theoremParts(declaration.text)
  const shape = shapeOf(Result.isSuccess(parts) ? code.slice(0, parts.success.proofStart) : code)
  const at = shape.tokens.indexOf("theorem")
  const tokens = at < 0 ? shape.tokens : [...shape.tokens.slice(0, at), "def", ...shape.tokens.slice(at + 1)]
  return { prefix: shape.prefix, keyword: shape.keyword === "theorem" ? "def" : shape.keyword, tokens: [...tokens].sort() }
}

/** One command C2 lists for a module: a label for messages, its expected text (normalized) and, for a declaration, its shape. */
interface Expected {
  readonly label: string
  readonly text: string
  readonly names: ReadonlyArray<string>
  readonly shape: Shape | undefined
}

/** The import lines C2 gives a module, with any import entries for it. */
const importsOf = (module: string, approved: Approved, changes: ReadonlyArray<Change>): ReadonlyArray<string> => {
  const position = moduleOrder.indexOf(module)
  const previous = moduleOrder[position - 1]
  const own = module === "Attr" ? ["import Lean"] : previous === undefined ? [] : [`import Heald.${previous}`]
  const block = module === "Grammar" ? approved.imports : []
  const added = changes.flatMap((change) =>
    change.kind === "import" && change.module === modulePath(module) ? [change.line] : [],
  )
  return [...own, ...block, ...added]
}

/** The commands C2 lists for a module other than Attr, in order. */
const expectedCommands = (
  module: string,
  approved: Approved,
  placement: ReadonlyArray<Placed>,
  changes: ReadonlyArray<Change>,
): Result.Result<ReadonlyArray<Expected>, ReadonlyArray<string>> => {
  const path = modulePath(module)
  const names = placement.filter((entry) => entry.module === path).map((entry) => entry.name)
  const declarations = approved.declarations.filter((declaration) =>
    declaration.names.some((name) => names.includes(name)),
  )
  const texts = declarations.map((declaration) => expectedDeclaration(declaration, changes))
  const errors = texts.flatMap((text, index) =>
    Result.isFailure(text) ? [`${(declarations[index]?.names ?? []).join(", ")}: ${text.failure}`] : [],
  )
  if (errors.length > 0) return Result.fail(errors)
  return Result.succeed([
    ...importsOf(module, approved, changes).map((line) => ({ label: line, text: line, names: [], shape: undefined })),
    { label: "namespace Heald", text: "namespace Heald", names: [], shape: undefined },
    ...(moduleOrder.indexOf(module) > moduleOrder.indexOf("Grammar")
      ? [{ label: "variable", text: approved.variable, names: [], shape: undefined }]
      : []),
    ...declarations.map((declaration, index) => {
      const text = texts[index]
      return {
        label: declaration.names.join("/"),
        text: text !== undefined && Result.isSuccess(text) ? text.success : "",
        names: declaration.names,
        shape: approvedShape(declaration),
      }
    }),
    { label: "end Heald", text: "end Heald", names: [], shape: undefined },
  ])
}

/** The code of Attr's one command, with its doc comment and its description string masked out. */
const attributeCode = "initialize healdExecAttr : Lean.TagAttribute ← Lean.registerTagAttribute `heald_exec"

/**
 * Attr's one command, whole: a doc comment, then exactly `attributeCode`,
 * then one plain string literal, the description, and nothing else.
 */
const attributeCommand = new RegExp(
  `^/--[\\s\\S]*?-/ ${escapeRegExp(attributeCode)} "(?:[^"\\\\]|\\\\.)*"$`,
  "u",
)

/** Whether a command's source text is the documented declaration of `heald_exec` and nothing else (C2). */
const declaresOnlyHealdExec = (source: string): boolean =>
  normalize(mask(source).text) === attributeCode && attributeCommand.test(normalize(source))

/** The Lean syntax kinds of the header and of each command C2 lists (ruling R10). */
export const leanKind = {
  header: "Lean.Parser.Module.header",
  namespace: "Lean.Parser.Command.namespace",
  end: "Lean.Parser.Command.end",
  variable: "Lean.Parser.Command.variable",
  declaration: "Lean.Parser.Command.declaration",
  in: "Lean.Parser.Command.in",
  mutual: "Lean.Parser.Command.mutual",
  initialize: "Lean.Parser.Command.initialize",
  printAxioms: "Lean.Parser.Command.printAxioms",
} as const

/**
 * The Lean syntax kind of an approved declaration, read from its approved
 * text before any entry is applied: a `mutual` group, a declaration under
 * an `open ... in` prefix, or a plain declaration.
 */
const declarationKind = (declaration: Declaration): string => {
  const code = mask(declaration.text).text.trimStart()
  return /^mutual\b/u.test(code) ? leanKind.mutual : /^open\b/u.test(code) ? leanKind.in : leanKind.declaration
}

/** One command C2 lists for a module, as Lean's parse must show it: its label, its syntax kind, and its text. */
export interface Listed {
  readonly label: string
  readonly kind: string
  /** The expected text, whitespace collapsed; for Attr's initializer, a description of the pattern. */
  readonly text: string
  /** Whether a command's source text, as Lean's range gives it, is this command. */
  readonly matches: (source: string) => boolean
}

/** C2's imports and commands for one file, for comparison with Lean's parse. */
export interface Plan {
  /** The import lines, in order. */
  readonly imports: ReadonlyArray<string>
  readonly commands: ReadonlyArray<Listed>
}

/** A listed command whose text must equal `text` after collapsing whitespace. */
const exactly = (label: string, kind: string, text: string): Listed => ({
  label,
  kind,
  text,
  matches: (source) => normalize(source) === text,
})

/**
 * The offset just after the doc comment that opens `text` at offset 0,
 * nested block comments counted as Lean counts them, or -1 when it does
 * not close. The bound is the text's length.
 */
const docCommentEnd = (text: string): number => {
  let depth = 0
  for (let i = 0; i < text.length; i += 1) {
    const pair = text.slice(i, i + 2)
    if (pair === "/-") {
      depth += 1
      i += 1
    } else if (pair === "-/") {
      depth -= 1
      i += 1
      if (depth === 0) return i + 1
    }
  }
  return -1
}

/**
 * Whether a declaration's source, as Lean's range gives it, is at most one
 * doc comment and then `head`, whose last name ends there (task P-a0,
 * ruling C3). Nothing else may come before the head: an attribute such as
 * `@[simp]`, a modifier or a plain comment fails. After the head comes
 * whitespace, a binder, a colon, or the end of a theorem's `:=`; with
 * `universes`, which a helper's head is given, also the universe binders
 * `.{` (review mxqngnxn-l8y1ks F3), so `private theorem aux.{u}` passes
 * and `private theorem aux.x` still fails. A listed theorem's head ends in
 * `:=` and stays exact.
 */
export const startsWithHead = (source: string, head: string, universes = false): boolean => {
  const code = mask(source).text
  const at = code.search(/\S/u)
  const before = (at < 0 ? source : source.slice(0, at)).trim()
  const docOnly = before === "" || (before.startsWith("/--") && docCommentEnd(before) === before.length)
  const rest = normalize(at < 0 ? "" : source.slice(at))
  const next = rest.charAt(head.length)
  const binders = universes && rest.slice(head.length, head.length + 2) === ".{"
  return docOnly && rest.startsWith(head) && (head.endsWith(":=") || next === "" || /^[\s:({[⦃]$/u.test(next) || binders)
}

/**
 * The plan of one proof module (task P-a0, rulings C1 and C3): its
 * imports, `namespace Heald`, each declaration of the table by its head in
 * order, and `end Heald`. A listed theorem's head is `theorem N : P :=`,
 * so its statement is exactly its proposition; a helper's is its head and
 * name, such as `private theorem mem_alt`, perhaps with universe binders.
 * A doc comment may come before a head, and nothing else may
 * (`startsWithHead`); and no declaration's raw source, as Lean's range
 * gives it, holds the characters `@[` anywhere, comments and literals
 * included, so no attribute on a nested `where` or `let rec` declaration
 * either (rulings R12 and R15, `attributesIn`, which reads no comment).
 * The statement test's scan reports each `@[` with its line
 * (`checkProject`).
 */
export const proofPlan = (entry: ProofModule): Plan => ({
  imports: entry.imports.map((name) => `import ${name}`),
  commands: [
    exactly("namespace Heald", leanKind.namespace, "namespace Heald"),
    ...entry.declarations.map((declaration): Listed => {
      const head = headOf(declaration)
      return {
        label: declaration.name,
        kind: leanKind.declaration,
        text: declaration.kind === "theorem" ? `${head} <proof>` : `${head} <rest>`,
        matches: (source) => startsWithHead(source, head, declaration.kind === "helper") && attributesIn(source).length === 0,
      }
    }),
    exactly("end Heald", leanKind.end, "end Heald"),
  ],
})

/**
 * C2's plan for each file Lean parses (ruling R10): Heald.lean imports the
 * seven modules, then each proof module of the table in order (task P-a0,
 * ruling C1), then Heald.Examples (T02e, ruling C1), and has no command;
 * each proof module has the plan `proofPlan` gives it, and a table that
 * fails its check (`proofTableErrors`) fails the whole plan;
 * Heald/Examples.lean imports Heald.Theorems.Tables and has
 * `namespace Heald.Examples`, the declarations of `examplesDeclarations`
 * in order, each read by its keyword and name, and `end Heald.Examples`;
 * Heald/Axioms.lean imports Heald and has one `#print axioms` for each of
 * the names in `theoremNamesOf(table)` in order. These are the theorems
 * the proof modules prove, the accessors of Admissible and NamesSound,
 * then the controls. Attr has `import Lean`, the namespace,
 * the documented initializer of `heald_exec` and its end; every other
 * module has its imports, the namespace, block 2's `variable` line after
 * Grammar, its declarations in placement order, each the approved text
 * after C3 and the listed entries, and the end. Keyed by path under
 * proofs/heald.
 */
export const plansOf = (
  context: Context,
  table: ReadonlyArray<ProofModule> = proofModules,
): Result.Result<ReadonlyMap<string, Plan>, ReadonlyArray<string>> => {
  const errors: Array<string> = [...proofTableErrors(table, context.placement)]
  const plans = new Map<string, Plan>()
  plans.set(rootModule, { imports: rootImportsOf(table), commands: [] })
  table.forEach((entry) => plans.set(proofPath(entry), proofPlan(entry)))
  plans.set(examplesModule, {
    imports: [examplesHeader],
    commands: [
      exactly("namespace Heald.Examples", leanKind.namespace, "namespace Heald.Examples"),
      ...examplesDeclarations.map(
        (head): Listed => ({
          label: head,
          kind: leanKind.declaration,
          text: `${head} <rest>`,
          matches: (source) => normalize(source).startsWith(`${head} `),
        }),
      ),
      exactly("end Heald.Examples", leanKind.end, "end Heald.Examples"),
    ],
  })
  plans.set(axiomsModule, {
    imports: ["import Heald"],
    commands: theoremNamesOf(table).map((name) => exactly(`#print axioms ${name}`, leanKind.printAxioms, `#print axioms ${name}`)),
  })
  plans.set(modulePath("Attr"), {
    imports: ["import Lean"],
    commands: [
      exactly("namespace Heald", leanKind.namespace, "namespace Heald"),
      {
        label: "the attribute heald_exec",
        kind: leanKind.initialize,
        text: `a doc comment, then ${attributeCode} "<description>"`,
        matches: (source) => declaresOnlyHealdExec(source),
      },
      exactly("end Heald", leanKind.end, "end Heald"),
    ],
  })
  moduleOrder.filter((module) => module !== "Attr").forEach((module) => {
    const expected = expectedCommands(module, context.approved, context.placement, context.changes)
    if (Result.isFailure(expected)) {
      errors.push(...expected.failure)
      return
    }
    const imports = importsOf(module, context.approved, context.changes)
    const declarations = context.approved.declarations
    const commands = expected.success.slice(imports.length).map((command): Listed => {
      const declaration = declarations.find((d) => d.names.join("/") === command.label && command.names.length > 0)
      const kind =
        declaration !== undefined
          ? declarationKind(declaration)
          : command.label === "variable"
            ? leanKind.variable
            : command.label === "namespace Heald"
              ? leanKind.namespace
              : leanKind.end
      return exactly(command.label, kind, command.text)
    })
    plans.set(modulePath(module), { imports, commands })
  })
  return errors.length > 0 ? Result.fail(errors) : Result.succeed(plans)
}

/** The label C2's list would give an actual command. */
const labelOf = (command: Command): string => {
  const kind = classify(command)
  return kind.kind === "declaration"
    ? kind.names.join("/")
    : kind.kind === "variable"
      ? "variable"
      : normalize(commandText(command))
}

/** The first line of a command, for messages. */
const firstLine = (command: Command): string => normalize(command.raw.find((line) => line.trim() !== "") ?? "")

/** Every command of a module that C2's command set cannot classify. */
const unclassified = (path: string, commands: ReadonlyArray<Command>, allowInitialize: boolean): ReadonlyArray<string> =>
  commands.flatMap((command) => {
    const kind = classify(command).kind
    const allowed = kind !== "other" && (kind !== "initialize" || allowInitialize)
    return allowed ? [] : [`${path}:${String(command.line)}: a command C2 does not allow: \`${firstLine(command)}\``]
  })

/** Compares a module's commands with C2's list for it. */
const compareCommands = (
  path: string,
  commands: ReadonlyArray<Command>,
  expected: ReadonlyArray<Expected>,
  changes: ReadonlyArray<Change>,
): ReadonlyArray<string> => {
  const found = commands.map(labelOf)
  const wanted = expected.map((command) => command.label)
  if (found.join("\n") !== wanted.join("\n")) {
    return [`${path}: its commands are not C2's: expected [${wanted.join("; ")}], found [${found.join("; ")}]`]
  }
  return expected.flatMap((command, index) => {
    const actual = commands[index]
    if (actual === undefined) return []
    const shape = command.shape === undefined ? undefined : shapeOf(commandCode(actual))
    const where = `${path}:${String(actual.line)}: ${command.label}`
    const shapeErrors =
      command.shape === undefined || shape === undefined
        ? []
        : [
            ...(shape.prefix === command.shape.prefix && shape.keyword === command.shape.keyword
              ? []
              : [
                  `${where}: its prefix and keyword are \`${shape.prefix}\` \`${shape.keyword}\`; approved \`${command.shape.prefix}\` \`${command.shape.keyword}\``,
                ]),
            ...(shape.tokens.join(" ") === command.shape.tokens.join(" ")
              ? []
              : [
                  `${where}: its command keywords are [${shape.tokens.join(", ")}]; approved [${command.shape.tokens.join(", ")}]`,
                ]),
          ]
    const text = normalize(commandText(actual))
    if (text === command.text) return shapeErrors
    if (command.names.length === 0) {
      return [`${path}:${String(actual.line)}: expected \`${command.text}\`, found \`${text}\``]
    }
    const unapplied = changes.flatMap((change) =>
      change.kind === "declaration" &&
      command.names.includes(change.declaration) &&
      text.includes(normalize(change.before)) &&
      !text.includes(normalize(change.after))
        ? [`syntax change ${change.number} is never applied in ${path} (${change.declaration})`]
        : [],
    )
    return [
      ...shapeErrors,
      `${path}: ${command.label} differs from the approved text after C3 and the listed syntax changes`,
      ...unapplied,
    ]
  })
}

/** Checks the import entries against the modules: each line present exactly once. */
const importEntryErrors = (
  changes: ReadonlyArray<Change>,
  modules: ReadonlyArray<{ readonly path: string; readonly text: string }>,
): ReadonlyArray<string> =>
  changes.flatMap((change) => {
    if (change.kind === "declaration") return []
    const module = modules.find((m) => m.path === change.module)
    if (module === undefined) return []
    const count = splitCommands(module.text).filter((command) => normalize(commandText(command)) === change.line).length
    return count === 1
      ? []
      : count === 0
        ? [`syntax change ${change.number}: ${change.module} lacks \`${change.line}\``]
        : [`syntax change ${change.number}: ${change.module} has \`${change.line}\` ${String(count)} times`]
  })

/**
 * Checks Heald/Attr.lean: `import Lean`, the namespace, one documented
 * `initialize` that registers the tag `heald_exec` and does nothing else,
 * its end.
 */
const attrErrors = (text: string): ReadonlyArray<string> => {
  const path = modulePath("Attr")
  const commands = splitCommands(text)
  const labels = commands.map((command) => classify(command).kind)
  const initialize = commands.find((command) => classify(command).kind === "initialize")
  const textAt = (index: number): string => {
    const command = commands[index]
    return command === undefined ? "" : normalize(commandText(command))
  }
  return [
    ...unclassified(path, commands, true),
    ...(labels.join(" ") === "import namespace initialize end" &&
    textAt(0) === "import Lean" &&
    textAt(1) === "namespace Heald" &&
    textAt(3) === "end Heald"
      ? []
      : [`${path}: its commands are not C2's: import Lean, namespace Heald, the attribute, end Heald`]),
    ...(initialize !== undefined && declaresOnlyHealdExec(commandText(initialize))
      ? []
      : [
          `${path}: its initializer is not exactly a doc comment and \`${attributeCode} "<description>"\``,
        ]),
  ]
}

/** Checks Heald.lean: it imports each module once, in C2's order, then each proof module of the table, then the controls, and does nothing else. */
const rootErrors = (text: string, table: ReadonlyArray<ProofModule>): ReadonlyArray<string> => {
  const found = splitCommands(text).map((command) => normalize(commandText(command)))
  const wanted = rootImportsOf(table)
  return found.join("\n") === wanted.join("\n")
    ? []
    : [`${rootModule}: expected exactly [${wanted.join("; ")}], found [${found.join("; ")}]`]
}

/** A file's path under proofs/heald and its text, or why it could not be read. */
export interface Source {
  readonly path: string
  readonly text: Result.Result<string, string>
}

/** Everything the statement test reads. */
export interface Inputs {
  readonly design: Result.Result<string, string>
  readonly baseline: Result.Result<string, string>
  readonly placement: Result.Result<string, string>
  readonly changes: Result.Result<string, string>
  /** Heald.lean and every file under Heald/, with their texts. */
  readonly sources: ReadonlyArray<Source>
}

/** Every file under `dir` of `base`, as paths relative to `base`. */
const filesUnder = (base: string, dir: string): ReadonlyArray<string> =>
  existsSync(`${base}/${dir}`)
    ? readdirSync(`${base}/${dir}`).flatMap((name) =>
        lstatSync(`${base}/${dir}/${name}`).isDirectory() ? filesUnder(base, `${dir}/${name}`) : [`${dir}/${name}`],
      )
    : []

/**
 * The Lean files of proofs/heald for a table of proof modules: Heald.lean,
 * C2's modules under Heald/, each proof module of the table (task P-a0,
 * ruling C1), the controls T02e adds (ruling C1) and the axioms file
 * (T02b, ruling C5). No other file may be under Heald/.
 */
export const expectedFilesOf = (table: ReadonlyArray<ProofModule>): ReadonlyArray<string> => [
  rootModule,
  ...moduleOrder.map(modulePath),
  ...table.map(proofPath),
  examplesModule,
  axiomsModule,
]

/** The Lean files of proofs/heald for the real table. */
export const expectedFiles: ReadonlyArray<string> = expectedFilesOf(proofModules)

/** The paths of the real table's proof modules under proofs/heald, in order. */
export const proofModulePaths: ReadonlyArray<string> = proofModules.map(proofPath)

/**
 * Reads the statement test's inputs from the repository at `root`: every
 * file `expectedFilesOf(table)` names, the real table's by default, then
 * every other file present.
 */
export const readInputs = (root: string, table: ReadonlyArray<ProofModule> = proofModules): Inputs => {
  const expected = expectedFilesOf(table)
  const present = [...(existsSync(`${root}/${projectPath}/${rootModule}`) ? [rootModule] : []), ...filesUnder(`${root}/${projectPath}`, "Heald")]
  const paths = [...expected, ...present.filter((path) => !expected.includes(path))]
  return {
    design: readText(root, designPath),
    baseline: readText(root, baselinePath),
    placement: readText(root, placementPath),
    changes: readText(root, changesPath),
    sources: paths.map((path) => ({ path, text: readText(root, `${projectPath}/${path}`) })),
  }
}

/** The approved text, its placement and the syntax-change entries, once every input checks out. */
export interface Context {
  readonly blocks: ReadonlyArray<Block>
  readonly approved: Approved
  readonly placement: ReadonlyArray<Placed>
  readonly changes: ReadonlyArray<Change>
}

/** A read text, failing when it is empty or only whitespace. */
const filled = (text: Result.Result<string, string>, path: string): Result.Result<string, string> =>
  Result.flatMap(text, (t) => (t.trim() === "" ? Result.fail(`${path} is empty`) : Result.succeed(t)))

/** The failure of a read, or nothing. */
const readError = (text: Result.Result<string, string>): ReadonlyArray<string> =>
  Result.isFailure(text) ? [text.failure] : []

/**
 * Verifies the design against the baseline, computes C2's placement and
 * compares it with placement.json, and parses and checks the
 * syntax-change entries.
 */
export const contextOf = (
  inputs: Pick<Inputs, "design" | "baseline" | "placement" | "changes">,
  overrides: Readonly<Record<string, string>>,
): Result.Result<Context, ReadonlyArray<string>> => {
  const { design, baseline, placement, changes } = inputs
  if (Result.isFailure(design) || Result.isFailure(baseline) || Result.isFailure(placement) || Result.isFailure(changes)) {
    return Result.fail([...readError(design), ...readError(baseline), ...readError(placement), ...readError(changes)])
  }
  const blocks = verifiedBlocks(design.success, baseline.success)
  if (Result.isFailure(blocks)) return Result.fail(blocks.failure)
  const approved = approvedOf(blocks.success)
  if (Result.isFailure(approved)) return Result.fail(approved.failure)
  const parsedPlacement = parseJson(placement.success, placementPath)
  if (Result.isFailure(parsedPlacement)) return Result.fail([parsedPlacement.failure])
  const computed = placementOf(blocks.success, approved.success, overrides)
  const placementProblems = placementErrors(computed, placedOf(parsedPlacement.success))
  const parsedChanges = parseChanges(changes.success)
  const changeProblems = Result.isFailure(parsedChanges)
    ? parsedChanges.failure
    : changeErrors(parsedChanges.success, approved.success)
  const errors = [...placementProblems, ...changeProblems]
  return errors.length > 0 || Result.isFailure(parsedChanges)
    ? Result.fail(errors)
    : Result.succeed({ blocks: blocks.success, approved: approved.success, placement: computed, changes: parsedChanges.success })
}

/** Where each declaration is: C2's module against the module that declares it. */
const locationErrors = (
  placement: ReadonlyArray<Placed>,
  modules: ReadonlyArray<{ readonly path: string; readonly text: string }>,
): ReadonlyArray<string> => {
  const declared = modules.flatMap((module) =>
    splitCommands(module.text).flatMap((command) => {
      const kind = classify(command)
      return kind.kind === "declaration" ? kind.names.map((name) => ({ name, path: module.path })) : []
    }),
  )
  const known = placement.map((entry) => entry.name)
  return [
    ...placement.flatMap((entry) => {
      const where = declared.filter((d) => d.name === entry.name).map((d) => d.path)
      return where.length === 0
        ? [`${entry.name}: missing from ${entry.module}`]
        : where.length > 1
          ? [`${entry.name}: declared ${String(where.length)} times (${where.join(", ")})`]
          : where[0] === entry.module
            ? []
            : [`${entry.name}: in ${where[0] ?? ""}, but C2 places it in ${entry.module}`]
    }),
    ...declared.filter((d) => !known.includes(d.name)).map((d) => `${d.name}: not an approved declaration (${d.path})`),
  ]
}

/**
 * A character that, just before a quote, means the literal is not a plain
 * argument: an identifier character (`r"`, `s!"`) or `#` (`r#"`). Lean
 * takes an argument only after whitespace, so a string glued to any of
 * these is raw, interpolated, or not Lean at all. A plain string after
 * whitespace that follows an identifier ending in `!` (`render! "S"`)
 * passes; whether a spaced string is interpolated is Lean's syntax kind
 * (coordinator ruling R13).
 */
const literalPrefix = /[\p{L}\p{N}_'!?#₀-₉]/u

/**
 * Whether a literal of Heald/Examples.lean is one the controls may hold
 * (task T02e, ruling C6): a double-quoted string of one or more ASCII
 * letters, or a character literal of one ASCII letter, with no character
 * just before its opening quote that may make it raw. This text scan can
 * only refuse. Whether a string is interpolated (`s!`, `m!`, `f!`, however
 * spaced) is decided by the syntax kind Lean's parser gives it, in the
 * command comparator (`literalProblems` in test/support/commands.ts,
 * coordinator ruling R13), which also holds every `str` and `char`
 * literal Lean parses to the same two forms.
 */
const isExamplesLiteral = (literal: Literal): boolean =>
  !literalPrefix.test(literal.before) && (/^"[A-Za-z]+"$/u.test(literal.text) || /^'[A-Za-z]'$/u.test(literal.text))

/**
 * Every string or character literal a file may not hold. Every file other
 * than Heald/Attr.lean and Heald/Examples.lean holds none (ruling R8): the
 * approved Lean has none, so any one is refused rather than lexed.
 * Attr.lean's one literal, its description, is held to the exact pattern
 * of its initializer instead. Heald/Examples.lean (task T02e, ruling C6)
 * holds only double-quoted runs of ASCII letters and single-letter
 * character literals; any other literal there is refused, with its line.
 */
export const literalErrors = (path: string, text: string): ReadonlyArray<string> =>
  path === modulePath("Attr")
    ? []
    : path === examplesModule
      ? literalTextsIn(text)
          .filter((literal) => !isExamplesLiteral(literal))
          .map(
            (literal) =>
              `${path}:${String(literal.line)}: a literal other than a double-quoted run of ASCII letters or a single-quoted ASCII letter: ${JSON.stringify(literal.text.slice(0, 40))}`,
          )
      : literalsIn(text).map(
          (line) => `${path}:${String(line)}: a string or character literal; only ${modulePath("Attr")} may hold one`,
        )

/**
 * Every attribute in a proof module, each with its line (task P-a0, rulings
 * R12 and R15): it holds none, on a declaration of the table or on a nested
 * `where` or `let rec` declaration, and `@[` is read in the raw text,
 * comments and literals included (`attributesIn`).
 */
export const attributeErrors = (path: string, text: string): ReadonlyArray<string> =>
  attributesIn(text).map(
    (line) => `${path}:${String(line)}: the characters \`@[\`; a proof module holds them nowhere, comments and literals included (ruling R15)`,
  )

/**
 * Every `«` and `»` in a Lean file of proofs/heald, each with its line
 * (ruling R15): Heald.lean and every Lean file under Heald/ hold neither,
 * read in the raw text, comments and literals included (`guillemetsIn`).
 * Lean reads `«/-»` as one name, and this test's lexer would take it for a
 * comment opener, hiding what follows from every other scan.
 */
export const guillemetErrors = (path: string, text: string): ReadonlyArray<string> =>
  guillemetsIn(text).map(
    (line) => `${path}:${String(line)}: the character \`«\` or \`»\`; no Lean file of proofs/heald holds one, comments and literals included (ruling R15)`,
  )

/**
 * Every finding of the statement test, or none. The scan for `«` and `»`
 * in every Lean file (ruling R15), for forbidden tokens and literals, and
 * for `@[` in each proof module of `table`, runs first and on its own, so
 * its findings appear even where the command around the token is also
 * illegal.
 */
export const checkProject = (
  given: Inputs,
  overrides: Readonly<Record<string, string>>,
  table: ReadonlyArray<ProofModule> = proofModules,
): ReadonlyArray<string> => {
  const allowed = expectedFilesOf(table)
  const inputs: Inputs = {
    design: filled(given.design, designPath),
    baseline: filled(given.baseline, baselinePath),
    placement: filled(given.placement, placementPath),
    changes: filled(given.changes, changesPath),
    sources: given.sources.map((source) => ({
      path: source.path,
      text: filled(source.text, `${projectPath}/${source.path}`),
    })),
  }
  const readable = inputs.sources.flatMap((source) =>
    Result.isSuccess(source.text) ? [{ path: source.path, text: source.text.success }] : [],
  )
  const proofPaths = table.map(proofPath)
  const scan = readable.flatMap((source) => [
    ...(source.path.endsWith(".lean") ? guillemetErrors(source.path, source.text) : []),
    ...forbiddenIn(source.text).map(({ token, line }) => `${source.path}:${String(line)}: forbidden token \`${token}\``),
    ...literalErrors(source.path, source.text),
    ...(proofPaths.includes(source.path) ? attributeErrors(source.path, source.text) : []),
  ])
  const unreadable = inputs.sources.flatMap((source) => readError(source.text))
  const files = [
    ...inputs.sources
      .filter((source) => !allowed.includes(source.path))
      .map((source) => `unexpected file ${projectPath}/${source.path}`),
    ...allowed
      .filter((path) => !inputs.sources.some((source) => source.path === path))
      .map((path) => `missing file ${projectPath}/${path}`),
  ]
  const context = contextOf(inputs, overrides)
  if (Result.isFailure(context)) return [...scan, ...unreadable, ...files, ...context.failure]
  const { approved, placement, changes } = context.success
  const tableProblems = proofTableErrors(table, placement)
  const governed = readable.filter((source) => moduleOrder.map(modulePath).includes(source.path))
  const perModule = moduleOrder.flatMap((module) => {
    const path = modulePath(module)
    const source = governed.find((s) => s.path === path)
    if (source === undefined) return []
    if (module === "Attr") return attrErrors(source.text)
    const commands = splitCommands(source.text)
    const expected = expectedCommands(module, approved, placement, changes)
    return Result.isFailure(expected)
      ? expected.failure
      : [...unclassified(path, commands, false), ...compareCommands(path, commands, expected.success, changes)]
  })
  const root = readable.find((source) => source.path === rootModule)
  return [
    ...scan,
    ...unreadable,
    ...files,
    ...tableProblems,
    ...(root === undefined ? [] : rootErrors(root.text, table)),
    ...locationErrors(placement, governed),
    ...importEntryErrors(changes, governed),
    ...perModule,
  ]
}
