// The exactness checks of the axioms gate's inputs and output (task T02b,
// ruling C4).
//
// The vendored check-axioms.sh sorts the theorem list and drops
// duplicates before comparing it with the theorems Lean finds, and it
// compares the regenerated report with the committed one only as text.
// So it cannot see a duplicated or reordered list, and a committed report
// that names an axiom outside the agreed set passes it once committed.
// These checks close both gaps:
//
// The twenty-six theorems are the three laws, the theorems that
// test/support/proofs.ts lists for the proof modules (task P-a0, ruling
// C1), then the nine field
// accessors of Admissible and NamesSound (coordinator ruling R2), then the
// fourteen kernel controls of Heald.Examples (task T02e, ruling C3). The
// controls' names are read from proofs/heald/dossier/controls-required.txt
// with T02c's readRequired and the namespace rule of
// test/support/controls.ts, so they have one source; a list that cannot be
// read fails every check, naming the problem.
//
// - theorems.txt is exactly the twenty-six names, in order, one per line,
//   with nothing else;
// - Heald/Axioms.lean is exactly `import Heald` and one `#print axioms`
//   line for each of the twenty-six, in that order;
// - a report holds exactly one entry for each of the twenty-six, in that order, and
//   each entry's axioms are a subset of `propext`, `Classical.choice` and
//   `Quot.sound` (design 10.8). Any other axiom fails, naming it, and so
//   does a line this check cannot read.
//
// Commands (paths relative to the working directory):
//
//   --theorems <file>     checks a theorem list.
//   --axioms-file <file>  checks an axioms file.
//   --report <file>       checks a report.
//
// test/docs/axioms.test.ts runs each check on must-fail fixtures and on
// the committed files.
import { Result } from "effect"
import { readFileSync } from "node:fs"
import { controlsAt, controlsRequiredPath } from "./controls.ts"
import { listedTheorems, type ProofModule, proofModules } from "./proofs.ts"

/**
 * The theorems a table of proof modules lists, fully qualified, in the
 * table's order (task P-a0, ruling C1). Helpers are not among them; the
 * axioms report covers whatever a theorem rests on.
 */
export const lawNamesOf = (table: ReadonlyArray<ProofModule>): ReadonlyArray<string> =>
  listedTheorems(table).map((theorem) => `Heald.${theorem.name}`)

/** The theorems the real table lists: today the three laws T02b proves (ruling C5). */
export const lawNames: ReadonlyArray<string> = lawNamesOf(proofModules)

/**
 * The nine field accessors Lean generates for the approved Prop
 * structures Admissible and NamesSound, in declaration order (coordinator
 * ruling R2). They are theorems in Heald, so the vendored gate requires
 * them in theorems.txt; they are not proved claims.
 * proofs/tools/Identity.lean checks that each is the projection of that
 * field of that structure.
 */
export const projectionNames: ReadonlyArray<string> = [
  "Heald.Admissible.sound",
  "Heald.Admissible.productive",
  "Heald.Admissible.reachable",
  "Heald.Admissible.noLeftRec",
  "Heald.Admissible.ll1",
  "Heald.NamesSound.names",
  "Heald.NamesSound.start",
  "Heald.NamesSound.refs",
  "Heald.NamesSound.owned",
]

/**
 * The fourteen kernel controls (task T02e, ruling C3), read from the
 * committed required list relative to the working directory, the
 * repository root; or why the list cannot be read.
 */
export const controlNames: Result.Result<ReadonlyArray<string>, string> = controlsAt(controlsRequiredPath)

/** The controls' read failure, as the one finding of every check below, or none. */
const controlsProblem: ReadonlyArray<string> = Result.isFailure(controlNames) ? [controlNames.failure] : []

/**
 * Every theorem of theorems.txt, Axioms.lean and the report for a table of
 * proof modules, in order: the theorems the table lists, the accessors
 * (ruling R2), then the controls.
 */
export const theoremNamesOf = (table: ReadonlyArray<ProofModule>): ReadonlyArray<string> => [
  ...lawNamesOf(table),
  ...projectionNames,
  ...(Result.isSuccess(controlNames) ? controlNames.success : []),
]

/** Every theorem of theorems.txt, Axioms.lean and the report for the real table: the twenty-six. */
export const theoremNames: ReadonlyArray<string> = theoremNamesOf(proofModules)

/** The axioms an entry may depend on (design 10.8). */
export const agreedAxioms: ReadonlyArray<string> = ["propext", "Classical.choice", "Quot.sound"]

/** The exact text of theorems.txt for a table of proof modules. */
export const theoremsTextOf = (table: ReadonlyArray<ProofModule>): string =>
  theoremNamesOf(table).map((name) => `${name}\n`).join("")

/** The exact text of theorems.txt for the real table. */
export const theoremsText: string = theoremsTextOf(proofModules)

/** The exact text of Heald/Axioms.lean for a table of proof modules. */
export const axiomsFileTextOf = (table: ReadonlyArray<ProofModule>): string =>
  ["import Heald", ...theoremNamesOf(table).map((name) => `#print axioms ${name}`)].map((line) => `${line}\n`).join("")

/** The exact text of Heald/Axioms.lean for the real table. */
export const axiomsFileText: string = axiomsFileTextOf(proofModules)

/** Shows a line for a message. */
const show = (line: string | undefined): string => (line === undefined ? "nothing" : JSON.stringify(line))

/** Every line where `text` differs from `expected`, which ends with a newline. */
const exactly = (label: string, text: string, expected: string): ReadonlyArray<string> => {
  if (text === expected) return []
  if (!text.endsWith("\n")) return [`${label}: it does not end with a newline`]
  const found = text.split("\n").slice(0, -1)
  const wanted = expected.split("\n").slice(0, -1)
  return Array.from({ length: Math.max(found.length, wanted.length) }, (_, i) => i).flatMap((i) =>
    found[i] === wanted[i] ? [] : [`${label}: line ${String(i + 1)} is ${show(found[i])}; expected ${show(wanted[i])}`],
  )
}

/** Every difference between a theorem list and the names of `table` (the real one by default, the twenty-six), in order. */
export const theoremsErrors = (text: string, table: ReadonlyArray<ProofModule> = proofModules): ReadonlyArray<string> =>
  controlsProblem.length > 0 ? controlsProblem : exactly("theorems.txt", text, theoremsTextOf(table))

/** Every difference between an axioms file and its exact text for `table` (the real one by default). */
export const axiomsFileErrors = (text: string, table: ReadonlyArray<ProofModule> = proofModules): ReadonlyArray<string> =>
  controlsProblem.length > 0 ? controlsProblem : exactly("Heald/Axioms.lean", text, axiomsFileTextOf(table))

/** One report entry: the theorem and the axioms it depends on. */
interface Entry {
  readonly line: number
  readonly name: string
  readonly axioms: ReadonlyArray<string>
}

/** The two line forms `#print axioms` writes. */
const dependsOn = /^'([^'\s]+)' depends on axioms: \[([^\]\s][^\]]*)\]$/u
const dependsOnNone = /^'([^'\s]+)' does not depend on any axioms$/u

/** Reads one report line as an entry, or fails naming the line. */
const entryOf = (text: string, index: number): Result.Result<Entry, string> => {
  const some = dependsOn.exec(text)
  if (some !== null) {
    const axioms = (some[2] ?? "").split(", ")
    return axioms.every((axiom) => /^[A-Za-z_][A-Za-z0-9_.]*$/u.test(axiom))
      ? Result.succeed({ line: index + 1, name: some[1] ?? "", axioms })
      : Result.fail(`axioms report: line ${String(index + 1)} cannot be read: ${show(text)}`)
  }
  const none = dependsOnNone.exec(text)
  return none === null
    ? Result.fail(`axioms report: line ${String(index + 1)} cannot be read: ${show(text)}`)
    : Result.succeed({ line: index + 1, name: none[1] ?? "", axioms: [] })
}

/**
 * Every finding about a report, against the theorems of `table` (the real
 * one by default, the twenty-six): an unreadable line; an entry for a
 * theorem that is not one of them; one with no entry or with more than
 * one; entries out of their order; an axiom outside the agreed set.
 */
export const reportErrors = (text: string, table: ReadonlyArray<ProofModule> = proofModules): ReadonlyArray<string> => {
  if (controlsProblem.length > 0) return controlsProblem
  const names = theoremNamesOf(table)
  if (!text.endsWith("\n")) return ["axioms report: it does not end with a newline"]
  const read = text.split("\n").slice(0, -1).map(entryOf)
  const unreadable = read.flatMap((entry) => (Result.isFailure(entry) ? [entry.failure] : []))
  if (unreadable.length > 0) return unreadable
  const entries = read.flatMap((entry) => (Result.isSuccess(entry) ? [entry.success] : []))
  const foreign = entries
    .filter((entry) => !names.includes(entry.name))
    .map((entry) => `axioms report: line ${String(entry.line)} is an entry for ${entry.name}, which is not one of the ${String(names.length)} theorems`)
  const counts = names.flatMap((name) => {
    const count = entries.filter((entry) => entry.name === name).length
    return count === 1 ? [] : count === 0 ? [`axioms report: no entry for ${name}`] : [`axioms report: ${String(count)} entries for ${name}; expected 1`]
  })
  const order =
    foreign.length === 0 && counts.length === 0 && entries.map((entry) => entry.name).join(" ") !== names.join(" ")
      ? [`axioms report: its entries are in the order ${entries.map((entry) => entry.name).join(", ")}; expected ${names.join(", ")}`]
      : []
  const axioms = entries.flatMap((entry) =>
    entry.axioms
      .filter((axiom) => !agreedAxioms.includes(axiom))
      .map((axiom) => `axioms report: ${entry.name} depends on ${axiom}, which is outside ${agreedAxioms.join(", ")}`),
  )
  return [...foreign, ...counts, ...order, ...axioms]
}

if (import.meta.main) {
  const [flag, path = ""] = process.argv.slice(2)
  const check =
    flag === "--theorems" ? theoremsErrors : flag === "--axioms-file" ? axiomsFileErrors : flag === "--report" ? reportErrors : undefined
  const text = Result.try({ try: () => readFileSync(path, "utf8"), catch: () => `cannot read ${path}` })
  const problems =
    check === undefined
      ? ["usage: axioms.ts --theorems <file> | --axioms-file <file> | --report <file>"]
      : Result.isFailure(text)
        ? [text.failure]
        : check(text.success)
  if (problems.length > 0) {
    process.stderr.write(`${problems.join("\n")}\n`)
    process.exitCode = 1
  }
}
