// The probes of the identity check (task T02b, ruling C5, with rulings R2
// and R6): exactly the three laws, each stating its approved proposition,
// the nine accessors of Admissible and NamesSound as Lean's projections,
// and no other declaration under `Heald`. The check itself is Lean code,
// proofs/tools/Identity.lean; this program only writes the files Lean
// elaborates, and proofs/check.sh runs them with `lake env lean` in
// proofs/heald after the axioms gate.
//
// Commands:
//
//   --probe [<list>]   prints the real probe: `import Heald`,
//                      `import Heald.Axioms`, proofs/tools/Modules.lean and
//                      the checking code, an `#eval` that checks the whole
//                      environment against the generated constants in
//                      <list>, a path relative to proofs/heald
//                      (dossier/generated.txt by default), and, only when
//                      no <list> is given, also compares the constants it
//                      judges with the search over every constant (task
//                      T02g, ruling C2, and owner ruling R13).
//   --generated <name> prints a fixture of generated.txt: the committed
//                      list with one defect (an entry that no longer
//                      exists, an approved declaration under another
//                      approved name, `Heald.Shape.rules`, added in sorted
//                      position, an entry with no approved prefix and no
//                      owner, an owner the entry is not linked to in
//                      either direction (ruling R6), an owner linked to
//                      the entry only through a constant under another
//                      declaration's name, a second row for a constant
//                      that has one, two lines out of order).
//   --fixture <name>   prints a fixture probe: a copy of
//                      Heald/Theorems/Laws.lean with that fixture's one
//                      change, the checking code, and an `#eval` that
//                      checks in fixture mode, where the copy's constants
//                      stand for the module Heald.Theorems.Laws. Two
//                      fixtures check a changed list of accessors (ruling
//                      R2): a hand-written theorem claimed as a field, and
//                      two fields swapped.
//   --fixtures         prints the fixtures' names, one per line.
//
// The fixture `twin` changes nothing and must pass. Each other fixture
// must fail with the message proofs/check.sh expects of it.
import { Result } from "effect"
import { readText } from "./statements.ts"

/** The laws module and the checking code, relative to the repository root. */
const lawsPath = "proofs/heald/Heald/Theorems/Laws.lean"
const toolPath = "proofs/tools/Identity.lean"

/** The approved form of L7's statement, unfolded: the body of `L7_alt_comm` in Heald/Spec.lean. */
const unfoldedL7 =
  "∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)\n    (a b : Expr T K V),\n    SSem G kind (.alt [a, b]) = SSem G kind (.alt [b, a])"

/** The one occurrence of `from` in `text` replaced by `to`, or a failure naming the anchor. */
const replaceOnce = (text: string, from: string, to: string): Result.Result<string, string> => {
  const parts = text.split(from)
  return parts.length === 2
    ? Result.succeed(parts.join(to))
    : Result.fail(`${lawsPath}: the fixture anchor ${JSON.stringify(from.slice(0, 60))} occurs ${String(parts.length - 1)} times`)
}

/** The text from `start` up to, not including, `next`, which must each occur once. */
const between = (text: string, start: string, next: string): Result.Result<string, string> => {
  const at = text.indexOf(start)
  const end = text.indexOf(next)
  return at >= 0 && end > at && !text.includes(start, at + 1) && !text.includes(next, end + 1)
    ? Result.succeed(text.slice(at, end))
    : Result.fail(`${lawsPath}: cannot find the command from ${JSON.stringify(start)} to ${JSON.stringify(next)}`)
}

const l7 = "theorem L7_alt_comm_holds : L7_alt_comm :="
const l9 = "theorem L9_alt_unit_holds : L9_alt_unit :="
const l13 = "theorem L13_label_holds : L13_label :="
const end = "end Heald\n"

/** Each fixture: its change to Laws.lean. */
export const fixtures: Readonly<Record<string, (laws: string) => Result.Result<string, string>>> = {
  twin: (laws) => Result.succeed(laws),
  true: (laws) =>
    Result.flatMap(between(laws, l7, l9), (command) => replaceOnce(laws, command, "theorem L7_alt_comm_holds : True := trivial\n\n")),
  unfolded: (laws) => replaceOnce(laws, l7, `theorem L7_alt_comm_holds : ${unfoldedL7} :=`),
  private_eq_1: (laws) => replaceOnce(laws, end, `private theorem extra_eq_1 : True := trivial\n\n${end}`),
  extra_def: (laws) => replaceOnce(laws, end, `def extra : True := True.intro\n\n${end}`),
  fourth_theorem: (laws) => replaceOnce(laws, end, `theorem extra_law : True := trivial\n\n${end}`),
  missing_l9: (laws) => Result.flatMap(between(laws, l9, l13), (command) => replaceOnce(laws, command, "")),
  handwritten: (laws) => replaceOnce(laws, end, `theorem NamesSound.extra : True := trivial\n\n${end}`),
  reordered: (laws) => Result.succeed(laws),
}

/**
 * The accessors a fixture checks in place of the real list, as a Lean
 * term (ruling R2). `handwritten` claims its hand-written
 * `Heald.NamesSound.extra` as a fifth field; `reordered` swaps the first
 * two fields of Admissible. Every other fixture checks the real list.
 */
const accessorOverrides: Readonly<Record<string, string>> = {
  handwritten:
    "[(`Heald.Admissible, [`sound, `productive, `reachable, `noLeftRec, `ll1]), (`Heald.NamesSound, [`names, `start, `refs, `owned, `extra])]",
  reordered:
    "[(`Heald.Admissible, [`productive, `sound, `reachable, `noLeftRec, `ll1]), (`Heald.NamesSound, [`names, `start, `refs, `owned])]",
}

/** The shared read of a module's constants (task T02g), which comes before the checking code. */
const modulesPath = "proofs/tools/Modules.lean"

/** A tool's code after its `import Lean` line, or a failure. */
const bodyOf = (root: string, path: string): Result.Result<string, string> =>
  Result.flatMap(readText(root, path), (tool) => {
    const lines = tool.split("\n")
    return lines[0] === "import Lean"
      ? Result.succeed(lines.slice(1).join("\n"))
      : Result.fail(`${path}: its first line is not \`import Lean\``)
  })

/** The shared read, then the checking code, each after its `import Lean` line, or a failure. */
const toolBody = (root: string): Result.Result<string, string> =>
  Result.flatMap(bodyOf(root, modulesPath), (modules) => Result.map(bodyOf(root, toolPath), (tool) => `${modules}\n${tool}`))

/**
 * The argument by which the real run also compares the constants it judges
 * with the search (task T02g, ruling C2, and owner ruling R13): `run` reads
 * them once and passes that one value to both.
 */
const checkReadArgument = " (checkRead := true)"

/** The generated constants' list, relative to the repository root, and as the probe reads it from proofs/heald. */
const generatedPath = "proofs/heald/dossier/generated.txt"
const generatedFromProject = "dossier/generated.txt"

/** The NodeId instance's entry, which names its owner. */
const ownedEntry = "Heald.Lowered Heald.instDecidableEqNodeId Heald.NodeId\n"

/**
 * Lowered's and Grammar's well-founded-recursion helpers. The equation
 * lemma `<owner>._unary.eq_def`, which generated.txt lists without an
 * owner under the owner's name, refers to each (ruling R6).
 */
const helperEntry = "Heald.Lowered _private.Heald.Lowered.0.PSigma.casesOn._arg_pusher Heald.eval\n"
const grammarHelperEntry = "Heald.Grammar _private.Heald.Grammar.0.PSigma.casesOn._arg_pusher Heald.seval\n"

/** Sorts lines by code point, as the check's own order requires. */
const byCodePoint = (a: string, b: string): number => {
  const x = Array.from(a, (c) => c.codePointAt(0) ?? 0)
  const y = Array.from(b, (c) => c.codePointAt(0) ?? 0)
  const at = x.findIndex((code, i) => code !== y[i])
  return at < 0 ? x.length - y.length : (x[at] ?? 0) - (y[at] ?? 0)
}

/**
 * Each fixture of generated.txt: its change to the committed list. Each
 * runs with the real probe and must fail with the message
 * proofs/check.sh expects of it.
 */
export const generatedFixtures: Readonly<Record<string, (generated: string) => Result.Result<string, string>>> = {
  gone: (generated) =>
    Result.succeed(
      `${[...generated.split("\n").slice(0, -1), "Heald.Grammar Heald.seval.gone"].sort(byCodePoint).join("\n")}\n`,
    ),
  approved_nested: (generated) =>
    Result.succeed(
      `${[...generated.split("\n").slice(0, -1), "Heald.Mathlib Heald.Shape.rules"].sort(byCodePoint).join("\n")}\n`,
    ),
  unprefixed: (generated) => replaceOnce(generated, ownedEntry, "Heald.Lowered Heald.instDecidableEqNodeId\n"),
  unlinked: (generated) => replaceOnce(generated, ownedEntry, "Heald.Lowered Heald.instDecidableEqNodeId Heald.Item\n"),
  unlinked_shape: (generated) => replaceOnce(generated, ownedEntry, "Heald.Lowered Heald.instDecidableEqNodeId Heald.Shape\n"),
  duplicate: (generated) => replaceOnce(generated, ownedEntry, `${ownedEntry}Heald.Lowered Heald.instDecidableEqNodeId Heald.Shape\n`),
  unrelated_helper: (generated) =>
    replaceOnce(generated, helperEntry, "Heald.Lowered _private.Heald.Lowered.0.PSigma.casesOn._arg_pusher Heald.seval\n"),
  other_prefix: (generated) =>
    replaceOnce(generated, grammarHelperEntry, "Heald.Grammar _private.Heald.Grammar.0.PSigma.casesOn._arg_pusher Heald.eval\n"),
  unsorted: (generated) => {
    const lines = generated.split("\n")
    const [first = "", second = ""] = lines
    return Result.succeed([second, first, ...lines.slice(2)].join("\n"))
  },
}

/** A fixture of generated.txt, built from the committed list. */
export const generatedFixtureOf = (root: string, name: string): Result.Result<string, string> => {
  const edit = generatedFixtures[name]
  return edit === undefined ? Result.fail(`no generated.txt fixture named ${name}`) : Result.flatMap(readText(root, generatedPath), edit)
}

/**
 * The `#eval` that runs the check, in fixture mode or not, reading the
 * generated constants from `generated`, and checking the accessors of
 * `structures` (a Lean term) or, when it is absent, the real list; with
 * `checkRead`, also comparing the constants it judges with the search.
 */
const evalLine = (fixture: boolean, generated: string, structures?: string, checkRead = false): string =>
  `#eval show Lean.Elab.Command.CommandElabM Unit from do HealdIdentity.run (← Lean.getEnv) ${String(fixture)} ${JSON.stringify(generated)}${structures === undefined ? "" : ` ${structures}`}${checkRead ? checkReadArgument : ""}\n`

/**
 * The real probe, reading the generated constants from `generated`, a path
 * relative to proofs/heald. With `checkRead`, it also compares the
 * constants the check judges with the search (task T02g, ruling C2, and
 * owner ruling R13); only the real probe does, never a fixture of
 * generated.txt.
 */
export const probeOf = (root: string, generated: string, checkRead: boolean): Result.Result<string, string> =>
  /^[\w./-]+$/u.test(generated)
    ? Result.map(toolBody(root), (body) =>
        ["import Heald", "import Heald.Axioms", body, evalLine(false, generated, undefined, checkRead)].join("\n"),
      )
    : Result.fail(`the path ${generated} is not a plain relative path`)

/**
 * What `--probe [<list>]` prints: with no list (`list` empty), the real
 * probe, on dossier/generated.txt, which alone compares the constants it
 * judges with the search (owner ruling R18); with a list, a probe of that
 * fixture of generated.txt, which does not.
 */
export const commandProbe = (root: string, list: string): Result.Result<string, string> =>
  probeOf(root, list === "" ? generatedFromProject : list, list === "")

/** A fixture probe. */
export const fixtureOf = (root: string, name: string): Result.Result<string, string> => {
  const edit = fixtures[name]
  if (edit === undefined) return Result.fail(`no identity fixture named ${name}`)
  return Result.flatMap(readText(root, lawsPath), (laws) =>
    Result.flatMap(edit(laws), (changed) =>
      Result.map(toolBody(root), (body) => [changed, body, evalLine(true, generatedFromProject, accessorOverrides[name])].join("\n")),
    ),
  )
}

if (import.meta.main) {
  const [flag, name = ""] = process.argv.slice(2)
  const written =
    flag === "--probe"
      ? commandProbe(process.cwd(), name)
      : flag === "--fixture"
        ? fixtureOf(process.cwd(), name)
        : flag === "--generated"
          ? generatedFixtureOf(process.cwd(), name)
          : undefined
  if (flag === "--fixtures") {
    process.stdout.write(Object.keys(fixtures).map((fixture) => `${fixture}\n`).join(""))
  } else if (written === undefined) {
    process.stderr.write("identity: usage: identity.ts --probe [<generated.txt>] | --fixture <name> | --generated <name> | --fixtures\n")
    process.exitCode = 1
  } else if (Result.isSuccess(written)) {
    process.stdout.write(written.success)
  } else {
    process.stderr.write(`identity: ${written.failure}\n`)
    process.exitCode = 1
  }
}
