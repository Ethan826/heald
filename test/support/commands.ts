// Lean's own command boundaries against C2's commands (task T02a, ruling
// R10, R1).
//
// The statement test splits a module into commands at a list of Lean
// command words. Lean has more commands than any such list, and a library
// can add more, so that split is only an early hint: it can fail a module
// but never make one pass. The boundaries that decide are Lean's own.
// proofs/check.sh, after the build, parses Heald.lean and each module
// under Heald/ with Lean's frontend, through one probe per file: the
// parsing code of proofs/tools/Commands.lean under the imports C2 gives
// that file, then an `#eval` that parses the file in the probe's
// environment and writes each command's syntax kind and source range as
// JSON. Where the file's header is C2's, which this program checks, the
// probe's environment is the one the file's header imports, so Lean splits
// the file as its own build does. This program reads that JSON and fails
// unless, for each file:
//
// - Lean's parser logged no message and reached the end of the input;
// - the header is exactly C2's imports for the file;
// - the commands Lean parses are exactly C2's, in C2's order, each of
//   C2's syntax kind (`namespace`, `variable`, a declaration, a
//   declaration under `open ... in`, a `mutual` group, `end`, and in
//   Heald/Attr.lean the `initialize` of `heald_exec`); so any extra
//   command fails, whatever its keyword, even one an entry's after text
//   adds inside a declaration;
// - each command's range covers exactly its expected text: the approved
//   declaration after C3 and the listed syntax changes, compared after
//   collapsing each run of whitespace to one space.
//
// Commands (paths in probes are relative to proofs/heald, where Lean runs):
//
//   --interpolated          prints the name of each literal fixture that
//                           must fail, one per line.
//   --plain                 prints the name of each literal twin.
//   --boundary              prints the name of each single-file parse the
//                           probes write for the boundary review, which
//                           check.sh compares with its committed copy.
//   --probes                prints the name of each probe, one per line.
//   --probe <name>          prints that probe; it writes
//                           proofs/.tmp/parsed-<name>.json. The Grammar
//                           probe also parses each fixture's module.
//   --fixture <name>        prints that fixture's module, which check.sh
//                           writes to proofs/.tmp/fixture-<name>.lean.
//   --check [--fixture <name>]
//                           compares the parse with C2's commands; with a
//                           fixture, its module and its syntax-change list
//                           stand in for the real ones.
//
// The fixtures (ruling R10): each adds a syntax-change entry whose after
// text appends one command to `Grammar.lookup` in Heald/Grammar.lean, and
// applies it there. `unif_hint` is a Lean command and `notation3` a
// Mathlib one; neither is in the statement test's word list, so the entry
// passes the entry checks, and only Lean's parse can fail it. Each must
// fail with the kind Lean gives the appended command; the repository with
// its own entries is the passing twin. examples_open (task T02e, ruling
// C5) adds `open Nat` after the namespace line of a copy of
// Heald/Examples.lean, with no entry; it must fail as
// `Lean.Parser.Command.open`, and the committed file is its twin. The
// Examples probe parses it.
//
// Literals (task T02e, ruling C6, coordinator ruling R13): the parse also
// lists every string, character and interpolated-string literal with the
// syntax kind Lean gives it, and the comparator applies `literalProblems`
// to each file. The interpolated_* fixtures rewrite R3's `"T"` in a copy
// of Heald/Examples.lean as `s!`, `m!` or `f!` with every spacing before
// the quote; each must fail because Lean parses `interpolatedStrKind`. The
// plain_* fixture writes `render! "T"`, a `str` literal after an
// identifier that ends in `!`; it must pass.
import { Result } from "effect"
import { readFile } from "./functions.ts"
import { literalKind, type Node, onlySource, type Parsed, type Range, readParseFile, readParses, type Source, spanIn } from "./parse.ts"
import {
  contextOf,
  examplesModule,
  expectedFiles,
  leanKind,
  modulePath,
  placedOf,
  placementPath,
  plansOf,
  type Plan,
  projectPath,
  readInputs,
  rootModule,
  sources,
} from "./modules.ts"
import { normalize } from "./lean.ts"
import { parseJson, readText } from "./statements.ts"

/**
 * The overrides of C2's header rule, as placement.json records them. The
 * statement test holds C2's eleven overrides as its only table and fails
 * unless placement.json equals the placement they give, so this program
 * reads them back rather than keep a second table.
 */
const overridesOf = (placement: Result.Result<string, string>): Readonly<Record<string, string>> => {
  const parsed = Result.flatMap(placement, (text) => parseJson(text, placementPath))
  return Object.fromEntries(
    (Result.isSuccess(parsed) ? placedOf(parsed.success) : [])
      .filter((entry) => entry.source === sources.override)
      .map((entry) => [entry.name, entry.module]),
  )
}

/** The module the fixtures change, and the line of `Grammar.lookup` that each entry's before text names. */
const fixtureModule = modulePath("Grammar")
const fixtureAnchor = "(G.rules.find? (fun p => p.1 == r)).map (·.2)"

/** Each fixture: the command its entry appends. */
export const fixtures: Readonly<Record<string, string>> = {
  unif_hint: "unif_hint where ⊢ Nat =?= Nat",
  notation3: "notation3 healdProbe => healdProbe",
}

/**
 * Where the literal fixtures edit Heald/Examples.lean: R3's statement,
 * whose `"T"` they rewrite. Nothing after it on its line depends on its
 * column, so a form that breaks the line parses as the one literal.
 */
const literalAnchor = '= some "T"'

/**
 * The literal fixtures that must fail (task T02e, coordinator ruling R13):
 * R3's `"T"` as an interpolated string, with every spacing between the
 * interpolation token and its quote. Each must fail the comparator because
 * Lean parses `interpolatedStrKind` there. Tabs are not among the
 * spacings: Lean's parser refuses a tab anywhere ("tabs are not
 * allowed"), so the comparator fails such a file before any literal is
 * read.
 */
export const interpolatedForms: Readonly<Record<string, string>> = {
  interpolated_s: 's!"T"',
  interpolated_s_space: 's! "T"',
  interpolated_m_space: 'm! "T"',
  interpolated_f_space: 'f! "T"',
  interpolated_s_newline: 's!\n    "T"',
  interpolated_s_block: 's! /- c -/ "T"',
  interpolated_s_block_tight: 's!/- c -/"T"',
  interpolated_s_line: 's! -- c\n    "T"',
}

/**
 * Their passing twin: `"T"` as a plain string after an identifier that
 * ends in `!`. Lean parses an application of `render!` to a `str`
 * literal, so the comparator passes it. The unspaced `render!"T"` is not
 * a twin: Lean takes an argument only after whitespace, so its parser
 * refuses that text outright.
 */
export const plainForms: Readonly<Record<string, string>> = {
  plain_render_space: 'render! "T"',
}

/**
 * Each fixture that edits a module directly, with no syntax-change entry
 * (task T02e, ruling C5): its module, and the anchor, which must occur
 * once, and its replacement. examples_open adds `open Nat` after the
 * namespace line of Heald/Examples.lean; the committed file is its twin.
 */
export const moduleFixtures: Readonly<Record<string, { readonly target: string; readonly anchor: string; readonly replacement: string }>> = {
  examples_open: { target: examplesModule, anchor: "namespace Heald.Examples\n", replacement: "namespace Heald.Examples\n\nopen Nat\n" },
  ...Object.fromEntries(
    Object.entries(interpolatedForms).map(([name, form]) => [name, { target: examplesModule, anchor: literalAnchor, replacement: `= some ${form}` }]),
  ),
  ...Object.fromEntries(
    Object.entries(plainForms).map(([name, form]) => [name, { target: examplesModule, anchor: literalAnchor, replacement: `= some ${form}` }]),
  ),
}

/** The value a registry holds under `key` as its own property, or undefined. */
const own = <V>(registry: Readonly<Record<string, V>>, key: string): V | undefined => (Object.hasOwn(registry, key) ? registry[key] : undefined)

/** The module a fixture stands in for, or undefined when no fixture has that name. */
const targetOf = (name: string): string | undefined =>
  own(fixtures, name) !== undefined ? fixtureModule : own(moduleFixtures, name)?.target

/** Where a fixture's module is written, relative to proofs/heald. */
export const fixturePath = (name: string): string => `../.tmp/fixture-${name}.lean`

/** The one occurrence of `from` in `text` replaced, or a failure. */
const replaceOnce = (text: string, from: string, to: string): Result.Result<string, string> => {
  const parts = text.split(from)
  return parts.length === 2 ? Result.succeed(parts.join(to)) : Result.fail(`the fixture anchor occurs ${String(parts.length - 1)} times`)
}

/** A fixture's syntax-change entry, as Markdown. */
const fixtureEntry = (command: string): string =>
  [
    "",
    "### Change 99",
    "",
    "- Kind: declaration",
    "- Block: 1",
    "- Declaration: `Grammar.lookup`",
    "- Reason: a fixture of proofs/check.sh that appends a command.",
    "",
    "Before:",
    "",
    "```lean",
    fixtureAnchor,
    "```",
    "",
    "After:",
    "",
    "```lean",
    `${fixtureAnchor}\n${command}`,
    "```",
    "",
  ].join("\n")

/** A fixture's module and syntax-change list, built from the repository's at `root`. */
const fixtureOf = (root: string, name: string): Result.Result<{ readonly module: string; readonly changes: string }, string> => {
  const inputs = readInputs(root)
  const direct = own(moduleFixtures, name)
  if (direct !== undefined) {
    const module = inputs.sources.find((source) => source.path === direct.target)?.text ?? Result.fail(`no ${direct.target}`)
    return Result.flatMap(module, (text) =>
      Result.flatMap(inputs.changes, (changes) =>
        Result.map(replaceOnce(text, direct.anchor, direct.replacement), (edited) => ({ module: edited, changes })),
      ),
    )
  }
  const command = own(fixtures, name)
  if (command === undefined) return Result.fail(`no fixture named ${name}`)
  const grammar = inputs.sources.find((source) => source.path === fixtureModule)?.text ?? Result.fail(`no ${fixtureModule}`)
  return Result.flatMap(grammar, (text) =>
    Result.flatMap(inputs.changes, (changes) =>
      Result.map(replaceOnce(text, fixtureAnchor, `${fixtureAnchor}\n${command}`), (module) => ({
        module,
        changes: changes + fixtureEntry(command),
      })),
    ),
  )
}

/** The source text a range covers, or undefined when the range is missing or outside the text. */
const sliceOf = (text: string, range: Range | undefined): string | undefined => {
  const span = spanIn(text, range)
  return span === undefined ? undefined : text.slice(span.start, span.end)
}

/** Shortens text for a message. */
const show = (text: string): string => `\`${text.length > 80 ? `${text.slice(0, 80)}...` : text}\``

/** Lean's syntax kinds for a string literal, a character literal and an interpolated string, as test/support/parse.ts reads them. */
export { literalKind }

/**
 * Why the literals Lean parses in a file are refused, or none (task T02e,
 * ruling C6, and coordinator ruling R13: a literal's form is the syntax
 * kind Lean's parser gives it, never a character before its quote).
 * Heald/Attr.lean keeps its own rule, in the statement test. In
 * Heald/Examples.lean a `str` literal must be a double-quoted run of ASCII
 * letters and a `char` literal one ASCII letter in single quotes; an
 * interpolated string (`interpolatedStrKind`, as `s!`, `m!` and `f!` make
 * however they are spaced) and any other literal fail, naming the line.
 * Every other file holds none. A file whose literals Lean could not list,
 * or one Lean places outside the text, fails closed, naming the file.
 */
export const literalProblems = (path: string, text: string, literals: ReadonlyArray<Node> | undefined): ReadonlyArray<string> => {
  if (path === modulePath("Attr")) return []
  if (literals === undefined) return [`${path}: Lean's parse does not list its literals`]
  return literals.flatMap((node) => {
    const source = sliceOf(text, node.range)
    const line = String(node.range?.[0] ?? 0)
    if (source === undefined) return [`${path}: Lean's parse places a \`${node.kind}\` literal outside the text`]
    if (path !== examplesModule) return [`${path}:${line}: Lean parses a \`${node.kind}\` literal; only ${modulePath("Attr")} may hold one`]
    if (node.kind === literalKind.interpolated) {
      return [`${path}:${line}: Lean parses \`${literalKind.interpolated}\`, an interpolated string: ${show(source)}; ${examplesModule} may hold only plain literals`]
    }
    if (node.kind === literalKind.string && /^"[A-Za-z]+"$/u.test(source)) return []
    if (node.kind === literalKind.character && /^'[A-Za-z]'$/u.test(source)) return []
    return [
      `${path}:${line}: Lean parses a \`${node.kind}\` literal other than a double-quoted run of ASCII letters or a single-quoted ASCII letter: ${show(source)}`,
    ]
  })
}

/** Compares one file as Lean parsed it with C2's plan for it. */
export const compareParse = (path: string, text: string, parsed: Parsed, plan: Plan): ReadonlyArray<string> => {
  if (text.includes("\r")) return [`${path}: it holds a carriage return; only newlines may end lines`]
  const parseErrors = [
    ...parsed.messages.map((message) => `${path}: Lean's parser: ${normalize(message)}`),
    ...(parsed.complete ? [] : [`${path}: Lean's parse did not reach the end of the input`]),
  ]
  if (parseErrors.length > 0) return parseErrors
  const header = sliceOf(text, parsed.header.range)
  const headerErrors =
    parsed.header.kind === leanKind.header && header !== undefined && normalize(header) === plan.imports.join(" ")
      ? []
      : [`${path}: Lean parses its header as ${show(normalize(header ?? ""))}; C2 gives ${show(plan.imports.join(" "))}`]
  const line = (node: Node | undefined): string => String(node?.range?.[0] ?? 0)
  const at = Array.from({ length: Math.max(parsed.commands.length, plan.commands.length) }, (_, i) => i).find(
    (i) => parsed.commands[i]?.kind !== plan.commands[i]?.kind,
  )
  if (at !== undefined) {
    const found = parsed.commands[at]
    const wanted = plan.commands[at]
    const kindError =
      found === undefined
        ? `${path}: Lean parses ${String(parsed.commands.length)} commands; C2 lists ${String(plan.commands.length)}, the next \`${wanted?.kind ?? ""}\` (${wanted?.label ?? ""})`
        : wanted === undefined
          ? `${path}:${line(found)}: Lean parses command ${String(at + 1)} as \`${found.kind}\`; C2 lists only ${String(plan.commands.length)} commands`
          : `${path}:${line(found)}: Lean parses command ${String(at + 1)} as \`${found.kind}\`; C2 lists \`${wanted.kind}\` (${wanted.label})`
    return [...headerErrors, kindError]
  }
  return [
    ...headerErrors,
    ...plan.commands.flatMap((wanted, index) => {
      const found = parsed.commands[index]
      const source = sliceOf(text, found?.range)
      return source !== undefined && wanted.matches(source)
        ? []
        : [
            `${path}:${line(found)}: the command Lean parses as ${wanted.label} is ${show(normalize(source ?? ""))}; C2 gives ${show(wanted.text)}`,
          ]
    }),
  ]
}

/** C2's plan for every file, with `changes` as the syntax-change list (the real one when undefined). */
const plansFor = (
  root: string,
  changes: Result.Result<string, string> | undefined,
): Result.Result<ReadonlyMap<string, Plan>, ReadonlyArray<string>> => {
  const inputs = readInputs(root)
  const context = contextOf({ ...inputs, changes: changes ?? inputs.changes }, overridesOf(inputs.placement))
  return Result.isFailure(context) ? Result.fail(context.failure) : plansOf(context.success)
}

/** The parsing code that every probe holds. */
const toolPath = "proofs/tools/Commands.lean"

/**
 * The probe name of a file: `Root` for Heald.lean, otherwise its path
 * under Heald/ without `.lean`, each `/` become `_`, so that every name is
 * flat (T02b, ruling C5): `Theorems_Laws` for Heald/Theorems/Laws.lean.
 */
const probeName = (path: string): string =>
  path === rootModule ? "Root" : path.replace(/^Heald\//u, "").replace(/\.lean$/u, "").replaceAll("/", "_")

/** Every probe name, failing when two files would share one. */
const probeNames = (): Result.Result<ReadonlyArray<string>, string> => {
  const names = expectedFiles.map(probeName)
  const repeated = names.filter((name, index) => names.indexOf(name) !== index)
  return repeated.length === 0 ? Result.succeed(names) : Result.fail(`probe names repeat: ${repeated.join(", ")}`)
}

/** Where a probe writes its parse, relative to proofs/heald. */
const parsedPath = (name: string): string => `../.tmp/parsed-${name}.json`

/** The files a probe parses: its own, and each module of a fixture that stands in for it (Grammar's and Examples'). */
const probeFiles = (path: string): ReadonlyArray<string> => [
  path,
  ...[...Object.keys(fixtures), ...Object.keys(moduleFixtures)].filter((name) => targetOf(name) === path).map(fixturePath),
]

/**
 * The probe for one file: C2's imports for it, the parsing code of
 * Commands.lean after its `import Lean` line, and an `#eval` that parses
 * the probe's files in the probe's own environment.
 */
export const probeOf = (root: string, name: string): Result.Result<string, ReadonlyArray<string>> => {
  const path = expectedFiles.find((file) => probeName(file) === name)
  if (path === undefined) return Result.fail([`no probe named ${name}`])
  const plans = plansFor(root, undefined)
  if (Result.isFailure(plans)) return Result.fail(plans.failure)
  const plan = plans.success.get(path)
  if (plan === undefined) return Result.fail([`${path}: C2 has no plan for it`])
  const tool = readText(root, toolPath)
  if (Result.isFailure(tool)) return Result.fail([tool.failure])
  const lines = tool.success.split("\n")
  if (lines[0] !== "import Lean") return Result.fail([`${toolPath}: its first line is not \`import Lean\``])
  const files = probeFiles(path).map((file) => JSON.stringify(file)).join(", ")
  return Result.succeed(
    [
      ...plan.imports,
      ...lines.slice(1),
      "#eval show Lean.Elab.Command.CommandElabM Unit from do",
      `  HealdCommands.parseAll (← Lean.getEnv) [${files}] ${JSON.stringify(parsedPath(name))}`,
      ...boundaryParses(name, path).flatMap(({ file, output }) => [
        "#eval show Lean.Elab.Command.CommandElabM Unit from do",
        `  HealdCommands.parseAll (← Lean.getEnv) [${JSON.stringify(file)}] ${JSON.stringify(`../.tmp/${output}.json`)}`,
      ]),
      "",
    ].join("\n"),
  )
}

/**
 * The small Lean sources of the parse boundary's review (coordinator ruling
 * R29, correction 10), under test/docs/fixtures/boundary/: a non-BMP
 * comment before a span (`nonbmp`, `utf16`), no newline at the end
 * (`nonl`), Unicode in a string literal (`lit`), and an `inductive` and a
 * `structure` (`types`). The Examples probe parses each, in its
 * environment, so that test/docs/boundary-review.test.ts reads Lean's own
 * parse of each.
 */
export const boundarySources = ["nonbmp", "nonl", "utf16", "lit", "types"] as const

/** Where a boundary source lies, relative to proofs/heald, as its probe names it. */
export const boundarySourcePath = (name: string): string => `../../test/docs/fixtures/boundary/${name}.lean`

/** Where the committed copies of the boundary parses lie, relative to the repository root. */
export const boundaryParsedDir = "test/docs/fixtures/boundary/parsed"

/**
 * The single-file parses a probe writes for the boundary review: its own
 * file alone, as `boundary-<probe>`, and in the Examples probe each
 * boundary source alone, as `boundary-synthetic-<name>`. proofs/check.sh
 * compares each, byte for byte, with its committed copy in
 * `boundaryParsedDir` (`<output without boundary->.json`).
 */
const boundaryParses = (name: string, path: string): ReadonlyArray<{ readonly file: string; readonly output: string }> => [
  { file: path, output: `boundary-${name}` },
  ...(path === examplesModule ? boundarySources.map((source) => ({ file: boundarySourcePath(source), output: `boundary-synthetic-${source}` })) : []),
]

/** The names of every boundary parse, as `boundaryParsedDir` holds them: each probe's name, then `synthetic-<name>` for each boundary source. */
export const boundaryNames = (): ReadonlyArray<string> => [
  ...expectedFiles.map(probeName),
  ...boundarySources.map((source) => `synthetic-${source}`),
]

/**
 * The source text of a file a probe parses, given relative to
 * proofs/heald, read by T02c's fatal reader (coordinator ruling R29, item
 * 1): bytes that are not UTF-8 fail closed, naming the file.
 */
const sourceText = (root: string, file: string): Result.Result<string, string> => readFile(`${root}/${projectPath}/${file}`)

/**
 * The files a probe's main parse must have entries for, in the order the
 * probe lists them, each with its source text, or the first that cannot be
 * read.
 */
const probeSources = (root: string, path: string): Result.Result<ReadonlyArray<Source>, string> =>
  probeFiles(path).reduce<Result.Result<ReadonlyArray<Source>, string>>(
    (all, file) => Result.flatMap(all, (found) => Result.map(sourceText(root, file), (text) => [...found, { path: file, text }])),
    Result.succeed([]),
  )

/**
 * Every file's parse, read from the probes' JSON, or why it cannot be read.
 * Each probe's output is read as bytes by `readParseFile`, with exactly the
 * files that probe parses.
 */
const parsesOf = (root: string): Result.Result<ReadonlyArray<Parsed>, ReadonlyArray<string>> => {
  const read = expectedFiles.map((path) =>
    Result.flatMap(probeSources(root, path), (sources) => readParseFile(`${root}/${projectPath}/${parsedPath(probeName(path))}`, sources)),
  )
  const errors = read.flatMap((result) => (Result.isFailure(result) ? [result.failure] : []))
  return errors.length > 0 ? Result.fail(errors) : Result.succeed(read.flatMap((result) => (Result.isSuccess(result) ? result.success : [])))
}

/**
 * Compares one file with C2's plan for it, given every decoded parse:
 * exactly one entry must be for `source`, the file Lean parsed (a fixture's
 * module, or `path` itself), and `text` is its text.
 */
const fileProblems = (path: string, source: string, text: string, parsed: ReadonlyArray<Parsed>, plan: Plan): ReadonlyArray<string> => {
  const found = parsed.filter((file) => file.path === source)
  const file = found[0]
  if (found.length !== 1 || file === undefined) {
    return [`${path}: Lean's parse has ${String(found.length)} entries for ${source}; expected 1`]
  }
  return [...compareParse(path, text, file, plan), ...literalProblems(path, text, file.literals)]
}

/**
 * The comparator on one file from the parse output as raw JSON, the way
 * `checkParse` reads it: read by `readParses` (a repeated key, a malformed
 * output or a span that does not fit `text` fails closed, naming
 * `jsonPath`), then compared by the same per-file comparison. `path` is
 * both the file and the entry's path, and the only file the reader asks
 * for.
 */
export const compareJson = (path: string, text: string, json: string, jsonPath: string, plan: Plan): ReadonlyArray<string> => {
  const parsed = readParses(json, jsonPath, onlySource(path, text))
  return Result.isFailure(parsed) ? [parsed.failure] : fileProblems(path, path, text, parsed.success, plan)
}

/**
 * Compares Lean's parse of every file with C2's commands, with a fixture's
 * module and syntax-change list in place of the real ones when `fixture`
 * names one.
 */
export const checkParse = (root: string, fixture: string | undefined): ReadonlyArray<string> => {
  const stand = fixture === undefined ? undefined : fixtureOf(root, fixture)
  if (stand !== undefined && Result.isFailure(stand)) return [stand.failure]
  const plans = plansFor(root, stand === undefined ? undefined : Result.map(stand, (built) => built.changes))
  if (Result.isFailure(plans)) return plans.failure
  const parsed = parsesOf(root)
  if (Result.isFailure(parsed)) return parsed.failure
  const target = fixture === undefined ? undefined : targetOf(fixture)
  return expectedFiles.flatMap((path) => {
    const source = fixture !== undefined && path === target ? fixturePath(fixture) : path
    const found = parsed.success.filter((file) => file.path === source)
    const plan = plans.success.get(path)
    if (found.length !== 1) return [`${path}: Lean's parse has ${String(found.length)} entries for ${source}; expected 1`]
    if (plan === undefined) return [`${path}: C2 has no plan for it`]
    const text = sourceText(root, source)
    return Result.isFailure(text) ? [text.failure] : fileProblems(path, source, text.success, parsed.success, plan)
  })
}

if (import.meta.main) {
  const argv = process.argv
  const flag = (name: string): string | undefined => {
    const at = argv.indexOf(name)
    return at < 0 ? undefined : (argv[at + 1] ?? "")
  }
  const fixture = flag("--fixture")
  const probe = flag("--probe")
  const fail = (problems: ReadonlyArray<string>): void => {
    process.stderr.write(`commands: ${String(problems.length)} problem(s)\n${problems.join("\n")}\n`)
    process.exitCode = 1
  }
  if (argv.includes("--interpolated")) {
    process.stdout.write(`${Object.keys(interpolatedForms).join("\n")}\n`)
  } else if (argv.includes("--plain")) {
    process.stdout.write(`${Object.keys(plainForms).join("\n")}\n`)
  } else if (argv.includes("--boundary")) {
    process.stdout.write(`${boundaryNames().join("\n")}\n`)
  } else if (argv.includes("--probes")) {
    const names = probeNames()
    if (Result.isSuccess(names)) process.stdout.write(`${names.success.join("\n")}\n`)
    else fail([names.failure])
  } else if (probe !== undefined) {
    const built = probeOf(process.cwd(), probe)
    if (Result.isSuccess(built)) process.stdout.write(built.success)
    else fail(built.failure)
  } else if (argv.includes("--check")) {
    const problems = checkParse(process.cwd(), fixture)
    if (problems.length > 0) fail(problems)
  } else if (fixture !== undefined) {
    const built = fixtureOf(process.cwd(), fixture)
    if (Result.isSuccess(built)) process.stdout.write(built.success.module)
    else fail([built.failure])
  } else {
    fail(["usage: commands.ts --interpolated | --plain | --boundary | --probes | --probe <name> | --fixture <name> | --check [--fixture <name>]"])
  }
}
