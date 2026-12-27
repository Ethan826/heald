// The closure generator (task T02a, ruling C5).
//
// Heald/Spec.lean states each approved theorem as a named proposition,
// `def N : Prop := ∀ ambient', binders, P`, by the text rule of C3. This
// generator checks that rule against Lean itself. It writes, to standard
// output, a Lean file that holds each approved theorem of blocks 3, 11,
// 12, 14 and 15 as the blocks write it, in the approved context (block 2's and
// block 12's `variable` lines, in place), renamed `N_approved`, with any
// syntax-change entry for it applied exactly as in Spec; and after each,
// `theorem N_closure : type_of% @N_approved = N := rfl`. Lean accepts the
// file only if every proposition is, by definition, the type Lean gives
// the approved signature in the approved context.
//
// Why the file has `sorry`: a placeholder must be a theorem, because only
// a theorem's type includes an instance binder such as `[DecidableEq K]`
// once `K` is used, as C3 says (an `axiom`'s type leaves it out unless the
// statement uses it). A theorem needs a proof, and these are not proved
// in T02a, so each is `sorry`. That is why the file is generated, never
// committed: proofs/check.sh writes it to proofs/.tmp/Closure.lean,
// elaborates it with `lake env lean`, and deletes it on exit; `Heald`
// never imports it; and the gate's check for "declaration uses 'sorry'"
// reads only the build's output.
//
// Before writing anything, the generator checks its own output's
// inventory: the three header commands (`import Heald`, `namespace
// Heald`, block 2's `variable` line) first and in that order; each later
// `variable` line exactly once, between the pairs of the theorems the
// approved text puts around it; exactly one `N_approved` and one
// `N_closure` for each of the 58 theorem names of placement.json; and
// nothing else. Then the complete ordered sequence: command by command,
// each placeholder exactly the verified signature with its proof `sorry`,
// its comparison right after it. Then the file must equal, byte for byte,
// the canonical file rendered from the verified inputs (ruling R8); a
// difference names its first line. `--omit <name>` leaves one theorem's
// pair out, so that proofs/check.sh can prove the inventory check fails,
// naming that theorem, before Lean runs. `--verify <path>` runs the same
// checks on a written file, which proofs/check.sh does on Closure.lean
// before Lean elaborates it.
import { Result } from "effect"
import {
  type Approved,
  approvedOf,
  type Change,
  changedText,
  changeErrors,
  type Declaration,
  parseChanges,
  placedOf,
  placementPath,
  theoremParts,
} from "./modules.ts"
import { classify, commandText, normalize, splitCommands } from "./lean.ts"
import { parseJson, readText, readVerifiedBlocks } from "./statements.ts"

/** The blocks whose theorems the closure file restates (C5). */
const theoremBlocks: ReadonlyArray<number> = [3, 11, 12, 14, 15]

/** The approved form of one theorem: renamed `N_approved`, its proof `sorry`. */
const approvedForm = (text: string): Result.Result<string, string> =>
  Result.map(
    theoremParts(text),
    (parts) => `${text.slice(0, parts.nameEnd)}_approved${text.slice(parts.nameEnd, parts.proofStart).trimEnd()} := sorry`,
  )

/** A `variable` line the file repeats after the header, and the theorems around its approved position. */
export interface LaterVariable {
  readonly text: string
  /** The theorem whose pair comes just before it, or none when it follows the header. */
  readonly after: string | undefined
  /** The theorem whose pair comes just after it, or none when it ends the file. */
  readonly before: string | undefined
}

/** The names of the theorems among some declarations that the file restates, in order. */
const restated = (declarations: ReadonlyArray<Declaration>): ReadonlyArray<string> =>
  declarations.flatMap((declaration) =>
    declaration.keyword === "theorem" && theoremBlocks.includes(declaration.block) ? [declaration.names[0] ?? ""] : [],
  )

/** The `variable` lines of the theorem blocks after block 2's, which the file repeats in place, with their positions. */
export const laterVariablesOf = (approved: Approved): ReadonlyArray<LaterVariable> => {
  const order = restated(approved.declarations)
  return approved.steps.flatMap((step, index) => {
    if (step.kind !== "variable" || step.block === 2 || !theoremBlocks.includes(step.block)) return []
    const earlier = restated(
      approved.steps.slice(0, index).flatMap((s) => (s.kind === "declaration" ? [s.declaration] : [])),
    )
    return [{ text: step.text, after: earlier.at(-1), before: order[earlier.length] }]
  })
}

/** The comparison that names one theorem. */
export const closureLine = (name: string): string => `theorem ${name}_closure : type_of% @${name}_approved = ${name} := rfl`

/** The header commands of the file, in order. */
const headerOf = (variable: string): ReadonlyArray<string> => ["import Heald", "namespace Heald", variable]

/** One command of the closure file: what it belongs to (a theorem's name, `header` or `variable`) and its text. */
interface ClosureCommand {
  readonly owner: string
  readonly text: string
}

/** The closure file's commands, in order, leaving out the theorems named in `omit`. */
const closureCommands = (
  approved: Approved,
  changes: ReadonlyArray<Change>,
  omit: ReadonlyArray<string>,
): Result.Result<ReadonlyArray<ClosureCommand>, ReadonlyArray<string>> => {
  const errors: Array<string> = []
  const body = approved.steps.flatMap((step): ReadonlyArray<ClosureCommand> => {
    if (step.kind === "variable") {
      return step.block !== 2 && theoremBlocks.includes(step.block) ? [{ owner: "variable", text: step.text }] : []
    }
    const declaration = step.declaration
    const name = declaration.names[0] ?? ""
    if (declaration.keyword !== "theorem" || !theoremBlocks.includes(declaration.block) || omit.includes(name)) return []
    const form = Result.flatMap(
      Result.mapError(changedText(declaration, changes), (failures) => failures.join("; ")),
      approvedForm,
    )
    if (Result.isFailure(form)) {
      errors.push(`${name}: ${form.failure}`)
      return []
    }
    return [
      { owner: name, text: form.success },
      { owner: name, text: closureLine(name) },
    ]
  })
  return errors.length > 0
    ? Result.fail(errors)
    : Result.succeed([...headerOf(approved.variable).map((text) => ({ owner: "header", text })), ...body])
}

/** The closure file's text, leaving out the theorems named in `omit`. */
export const closureFile = (
  approved: Approved,
  changes: ReadonlyArray<Change>,
  omit: ReadonlyArray<string>,
): Result.Result<string, ReadonlyArray<string>> =>
  Result.map(closureCommands(approved, changes, omit), (commands) => commands.map((c) => c.text).join("\n\n") + "\n")

/**
 * The ordered-sequence check: command by command, the file must be the
 * canonical one, each placeholder `N_approved` exactly the verified
 * signature with its proof `sorry`, and `N_closure` right after it.
 * Reports the first command that differs, naming the theorem it belongs to.
 */
const sequenceErrors = (texts: ReadonlyArray<string>, canonical: ReadonlyArray<ClosureCommand>): ReadonlyArray<string> => {
  const length = Math.max(texts.length, canonical.length)
  const at = Array.from({ length }, (_, index) => index).find(
    (index) => texts[index] !== (canonical[index] === undefined ? undefined : normalize(canonical[index].text)),
  )
  if (at === undefined) return []
  const wanted = canonical[at]
  const found = texts[at]
  const show = (text: string | undefined): string => (text === undefined ? "nothing" : `\`${text.slice(0, 80)}\``)
  return [
    `inventory: ${wanted?.owner ?? "(end)"}: command ${String(at + 1)} is ${show(found)}; expected ${show(wanted === undefined ? undefined : normalize(wanted.text))}`,
  ]
}

/** The byte-for-byte check: the first line where `file` and the canonical rendering differ, or none. */
export const canonicalErrors = (file: string, canonical: string): ReadonlyArray<string> => {
  if (file === canonical) return []
  const found = file.split("\n")
  const wanted = canonical.split("\n")
  const index = Array.from({ length: Math.max(found.length, wanted.length) }, (_, i) => i).find(
    (i) => found[i] !== wanted[i],
  )
  const line = index ?? Math.min(found.length, wanted.length)
  const show = (text: string | undefined): string => (text === undefined ? "nothing" : JSON.stringify(text.slice(0, 80)))
  return [
    `closure file: line ${String(line + 1)} differs from the canonical rendering: found ${show(found[line])}; expected ${show(wanted[line])}`,
  ]
}

/** Checks the header: the file's first commands are exactly the header lines, in order. */
const headerErrors = (texts: ReadonlyArray<string>, header: ReadonlyArray<string>): ReadonlyArray<string> =>
  header.flatMap((line, index) =>
    texts[index] === line
      ? []
      : [`inventory: header: command ${String(index + 1)} is ${texts[index] === undefined ? "missing" : `\`${(texts[index] ?? "").slice(0, 60)}\``}; expected \`${line}\``],
  )

/** Checks each later `variable` line: present once after the header, between the pairs the approved text puts around it. */
const variableErrors = (
  commands: ReturnType<typeof splitCommands>,
  texts: ReadonlyArray<string>,
  headerLength: number,
  laterVariables: ReadonlyArray<LaterVariable>,
): ReadonlyArray<string> =>
  laterVariables.flatMap((variable) => {
    const at = texts.flatMap((text, index) => (index >= headerLength && text === variable.text ? [index] : []))
    const index = at[0]
    if (at.length !== 1 || index === undefined) {
      return [`inventory: variable: \`${variable.text}\` appears ${String(at.length)} times after the header; expected once`]
    }
    const follows =
      variable.after === undefined ? index === headerLength : texts[index - 1] === closureLine(variable.after)
    const next = commands[index + 1]
    const precedes =
      variable.before === undefined
        ? next === undefined
        : next !== undefined && classify(next).names[0] === `${variable.before}_approved`
    return follows && precedes
      ? []
      : [
          `inventory: variable: \`${variable.text}\` is not between ${variable.after === undefined ? "the header" : `${variable.after}_closure`} and ${variable.before === undefined ? "the end" : `${variable.before}_approved`}`,
        ]
  })

/**
 * The inventory check: the header lines first and in order; each later
 * `variable` line once, at its approved position; for each theorem name
 * exactly one `N_approved` and one `N_closure` of the exact form; and
 * nothing else. Each message starts `inventory: <name>: `, where the name
 * is a theorem's, `header` or `variable`.
 */
export const inventoryErrors = (
  file: string,
  theorems: ReadonlyArray<string>,
  variable: string,
  laterVariables: ReadonlyArray<LaterVariable>,
): ReadonlyArray<string> => {
  const commands = splitCommands(file)
  const texts = commands.map((command) => normalize(commandText(command)))
  const header = headerOf(variable)
  const later = laterVariables.map((v) => v.text)
  const approved: Array<string> = []
  const closures: Array<string> = []
  const strays = commands.flatMap((command, index) => {
    const text = texts[index] ?? ""
    const kind = classify(command)
    if (index < header.length && text === header[index]) return []
    if (kind.kind === "variable" && index >= header.length && later.includes(text)) return []
    const name = kind.names[0] ?? ""
    if (kind.kind === "declaration" && kind.keyword === "theorem" && name.endsWith("_approved")) {
      approved.push(name.slice(0, -"_approved".length))
      return []
    }
    const closure = /^theorem (\S+)_closure : /u.exec(text)?.[1]
    if (closure !== undefined && text === closureLine(closure)) {
      closures.push(closure)
      return []
    }
    return [`inventory: ${name === "" ? "(none)" : name}: unexpected command at line ${String(command.line)}: ${text.slice(0, 60)}`]
  })
  const count = (list: ReadonlyArray<string>, name: string): number => list.filter((n) => n === name).length
  const perTheorem = theorems.flatMap((name) => [
    ...(count(approved, name) === 1 ? [] : [`inventory: ${name}: ${String(count(approved, name))} ${name}_approved theorems; expected 1`]),
    ...(count(closures, name) === 1 ? [] : [`inventory: ${name}: ${String(count(closures, name))} ${name}_closure theorems; expected 1`]),
  ])
  const unknown = [...new Set([...approved, ...closures])]
    .filter((name) => !theorems.includes(name))
    .map((name) => `inventory: ${name}: not a theorem of placement.json`)
  return [
    ...headerErrors(texts, header),
    ...variableErrors(commands, texts, header.length, laterVariables),
    ...strays,
    ...perTheorem,
    ...unknown,
  ]
}

/** What the generator reads: the approved text, the syntax-change entries and the theorem names of placement.json. */
export interface ClosureInputs {
  readonly approved: Approved
  readonly changes: ReadonlyArray<Change>
  readonly theorems: ReadonlyArray<string>
}

/** Reads and checks the generator's inputs from the repository at `root`, or every reason it cannot. */
export const closureInputs = (root: string): Result.Result<ClosureInputs, ReadonlyArray<string>> => {
  const blocks = readVerifiedBlocks(root)
  if (Result.isFailure(blocks)) return Result.fail(blocks.failure)
  const approved = approvedOf(blocks.success)
  if (Result.isFailure(approved)) return Result.fail(approved.failure)
  const changesText = readText(root, "proofs/heald/dossier/syntax-changes.md")
  if (Result.isFailure(changesText)) return Result.fail([changesText.failure])
  const changes = parseChanges(changesText.success)
  if (Result.isFailure(changes)) return Result.fail(changes.failure)
  const entryErrors = changeErrors(changes.success, approved.success)
  if (entryErrors.length > 0) return Result.fail(entryErrors)
  const placementText = readText(root, placementPath)
  if (Result.isFailure(placementText)) return Result.fail([placementText.failure])
  const placement = parseJson(placementText.success, placementPath)
  if (Result.isFailure(placement)) return Result.fail([placement.failure])
  const theorems = placedOf(placement.success).filter((entry) => entry.kind === "theorem").map((entry) => entry.name)
  if (theorems.length === 0) return Result.fail(["placement.json lists no theorems"])
  return Result.succeed({ approved: approved.success, changes: changes.success, theorems })
}

/**
 * The whole check of a closure file against the generator's inputs: the
 * inventory, then the ordered sequence of commands, then byte-for-byte
 * equality with the canonical rendering (ruling R8). The canonical file is
 * the one rendered from the verified inputs with nothing left out.
 */
export const inventoryOf = (inputs: ClosureInputs, file: string): ReadonlyArray<string> => {
  const canonical = closureCommands(inputs.approved, inputs.changes, [])
  if (Result.isFailure(canonical)) return canonical.failure
  const texts = splitCommands(file).map((command) => normalize(commandText(command)))
  return [
    ...inventoryErrors(file, inputs.theorems, inputs.approved.variable, laterVariablesOf(inputs.approved)),
    ...sequenceErrors(texts, canonical.success),
    ...canonicalErrors(file, canonical.success.map((c) => c.text).join("\n\n") + "\n"),
  ]
}

/** Generates the closure file for the repository at `root`, or every reason it cannot. */
export const generate = (root: string, omit: ReadonlyArray<string>): Result.Result<string, ReadonlyArray<string>> =>
  Result.flatMap(closureInputs(root), (inputs) =>
    Result.flatMap(closureFile(inputs.approved, inputs.changes, omit), (file) => {
      const inventory = inventoryOf(inputs, file)
      return inventory.length > 0 ? Result.fail(inventory) : Result.succeed(file)
    }),
  )

/** Checks a written closure file, at `path` under `root`, against the canonical rendering. */
export const verify = (root: string, path: string): ReadonlyArray<string> => {
  const inputs = closureInputs(root)
  if (Result.isFailure(inputs)) return inputs.failure
  const file = readText(root, path)
  return Result.isFailure(file) ? [file.failure] : inventoryOf(inputs.success, file.success)
}

if (import.meta.main) {
  const omitFlag = process.argv.indexOf("--omit")
  const verifyFlag = process.argv.indexOf("--verify")
  if (verifyFlag >= 0) {
    const problems = verify(process.cwd(), process.argv[verifyFlag + 1] ?? "")
    if (problems.length > 0) {
      process.stderr.write(`closure: ${String(problems.length)} problem(s)\n${problems.join("\n")}\n`)
      process.exitCode = 1
    }
  } else {
    const result = generate(process.cwd(), omitFlag < 0 ? [] : [process.argv[omitFlag + 1] ?? ""])
    if (Result.isSuccess(result)) {
      process.stdout.write(result.success)
    } else {
      process.stderr.write(`closure: ${String(result.failure.length)} problem(s)\n${result.failure.join("\n")}\n`)
      process.exitCode = 1
    }
  }
}
