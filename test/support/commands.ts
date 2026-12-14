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
// its own entries is the passing twin.
import { Predicate, Result } from "effect"
import {
  contextOf,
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
import { entriesOf, parseJson, readText, stringField } from "./statements.ts"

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
  const command = fixtures[name]
  if (command === undefined) return Result.fail(`no fixture named ${name}`)
  const inputs = readInputs(root)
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

/** One node Lean parsed: its syntax kind and range `[startLine, startColumn, endLine, endColumn]`. */
interface Node {
  readonly kind: string
  readonly range: ReadonlyArray<number> | undefined
}

/** One file as Lean parsed it. */
interface Parsed {
  readonly path: string
  readonly header: Node
  readonly commands: ReadonlyArray<Node>
  readonly messages: ReadonlyArray<string>
  readonly complete: boolean
}

/** A node read from the parse JSON. */
const nodeOf = (value: unknown): Node => {
  const range = Predicate.isObject(value) ? value.range : undefined
  const numbers = entriesOf(range).filter(Predicate.isNumber)
  return { kind: stringField(value, "kind"), range: numbers.length === 4 ? numbers : undefined }
}

/** The files read from the parse JSON. */
const parsedOf = (json: unknown): ReadonlyArray<Parsed> =>
  entriesOf(json).map((entry) => ({
    path: stringField(entry, "path"),
    header: nodeOf(Predicate.isObject(entry) ? entry.header : undefined),
    commands: entriesOf(Predicate.isObject(entry) ? entry.commands : undefined).map(nodeOf),
    messages: entriesOf(Predicate.isObject(entry) ? entry.messages : undefined).filter(Predicate.isString),
    complete: Predicate.isObject(entry) && entry.complete === true,
  }))

/** The offset in `lines` (joined by newlines) of a Lean position: a line from 1 and a column in code points. */
const offsetOf = (lines: ReadonlyArray<string>, line: number, column: number): number | undefined => {
  const text = lines[line - 1]
  if (text === undefined) return undefined
  const points = Array.from(text)
  if (column > points.length) return undefined
  const before = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0)
  return before + points.slice(0, column).join("").length
}

/** The source text a range covers, or undefined when the range is missing or outside the text. */
const sliceOf = (text: string, range: ReadonlyArray<number> | undefined): string | undefined => {
  if (range === undefined) return undefined
  const lines = text.split("\n")
  const start = offsetOf(lines, range[0] ?? 0, range[1] ?? 0)
  const end = offsetOf(lines, range[2] ?? 0, range[3] ?? 0)
  return start === undefined || end === undefined || end < start ? undefined : text.slice(start, end)
}

/** Shortens text for a message. */
const show = (text: string): string => `\`${text.length > 80 ? `${text.slice(0, 80)}...` : text}\``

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

/** The files a probe parses: its own, and in the Grammar probe each fixture's module. */
const probeFiles = (path: string): ReadonlyArray<string> =>
  path === fixtureModule ? [path, ...Object.keys(fixtures).map(fixturePath)] : [path]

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
      "",
    ].join("\n"),
  )
}

/** Every file's parse, read from the probes' JSON, or why it cannot be read. */
const parsesOf = (root: string): Result.Result<ReadonlyArray<Parsed>, ReadonlyArray<string>> => {
  const read = expectedFiles.map((path) => {
    const json = `${projectPath}/${parsedPath(probeName(path))}`
    return Result.flatMap(readText(root, json), (text) => Result.map(parseJson(text, json), parsedOf))
  })
  const errors = read.flatMap((result) => (Result.isFailure(result) ? [result.failure] : []))
  return errors.length > 0 ? Result.fail(errors) : Result.succeed(read.flatMap((result) => (Result.isSuccess(result) ? result.success : [])))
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
  return expectedFiles.flatMap((path) => {
    const source = fixture !== undefined && path === fixtureModule ? fixturePath(fixture) : path
    const found = parsed.success.filter((file) => file.path === source)
    const plan = plans.success.get(path)
    const file = found[0]
    if (found.length !== 1 || file === undefined) {
      return [`${path}: Lean's parse has ${String(found.length)} entries for ${source}; expected 1`]
    }
    if (plan === undefined) return [`${path}: C2 has no plan for it`]
    const text = readText(root, `${projectPath}/${source}`)
    return Result.isFailure(text) ? [text.failure] : compareParse(path, text.success, file, plan)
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
  if (argv.includes("--probes")) {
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
    fail(["usage: commands.ts --probes | --probe <name> | --fixture <name> | --check [--fixture <name>]"])
  }
}
