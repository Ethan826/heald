// The kernel controls of design 10.8 (task T02e, rulings C2 to C5).
//
// The Lean tool proofs/tools/Controls.lean runs ruling C2's five checks:
// names, reachability, axioms, kernel and the statements' texts. This
// program reads the required list, writes the probes Lean elaborates,
// renders proofs/heald/controls.txt from the statements' texts with T02c's
// readers and hash, and gives each fixture of the controls stage its
// verdict. It writes no file: each result goes to standard output, and
// proofs/controls.sh redirects it.
//
// Every fixture edit and every error span comes from Lean's own parser
// (coordinator ruling R13), never from a line or character rule: the stage
// parses each source text of Heald/Examples.lean with the parsing code of
// proofs/tools/Commands.lean, which reports each declaration's range, the
// range of its name, the range of its value (from its `:=`) and the
// declaration's own kind. The sources are the committed file; five copies
// whose R6 proof differs (`variants`): a column-0 line comment between `by`
// and an indented `decide`, a column-0 block comment there, `apply
// Eq.symm` then `decide`, `:=` then `by` in column 0 on the next line, and
// `by rfl`; and the task's appendix, alone and with each pin case's edits.
// Each fixture that replaces R6's proof must make the same copy from every
// variant; each fixture that keeps it runs on the `symm` copy as well; m6
// runs on both comment copies and on the `rfl` copy. The m6, m47 and
// m_twin copies prove each theorem with their own `by decide`.
//
// The statement pin (owner ruling R1, coordinator rulings R10 and R16) is
// here too: by Lean's spans, the committed file and each variant pin
// exactly what the appendix pins (the header, each command whole, each
// theorem up to its value's `:=`), and each pin case pins the same (a
// twin) or something else (a must-fail case).
//
// Commands (paths relative to the repository root, or absolute; <tmp> is
// the stage's TMPDIR, <list> a copy of the required list or the committed
// one):
//
//   --sources <round>           prints the name of each source of round 2
//                               (the variants) or round 3 (the appendix
//                               and the pin cases).
//   --source <source> <tmp>     prints that source's text: the committed
//                               file, a variant made from the committed
//                               copy in <tmp> and Lean's parse of it, the
//                               appendix, or a pin case.
//   --parse-probe <round> <tmp> prints the probe that parses round 1 (the
//                               committed copy), round 2 (the variants) or
//                               round 3 (the appendix and the pin cases).
//   --spans <tmp>               fails unless each fixture that replaces
//                               R6's proof, and each m6, m47 or m_twin
//                               copy, is the same from every variant.
//   --pin <tmp>                 prints each result of the statement pin,
//                               and fails unless every one holds.
//   --required <list>           prints the names of the list, or fails with
//                               readRequired's message or the namespace
//                               rule's.
//   --probes                    prints each probe as `<name> <file> <root>`:
//                               its file and its `--root` directory,
//                               relative to <tmp>, or `-` for no root.
//   --probe <name> <tmp> <list> prints that probe.
//   --render <json> <list>      prints controls.txt from the real probe's
//                               JSON.
//   --compare <exp> <act>       fails unless the two controls.txt files are
//                               equal byte for byte, naming each control
//                               whose digest changed (T02c's comparison);
//                               on a difference it also prints <act>.
//   --digit-fixture <file>      prints a copy with one hex digit changed in
//                               Heald.Examples.R6_leftRecursion's line.
//   --repeat-fixture <list>     prints a copy of the list with its first
//                               line repeated.
//   --verdict <name> <status> <tmp> <list>
//                               fails unless that fixture probe, which
//                               exited with <status>, a decimal number
//                               (anything else fails), holds: a twin
//                               passes; a must-fail fixture fails with its
//                               own exact diagnostics, no other, and no
//                               other Lean error; a statement fixture's
//                               digests, hashed and compared by T02c's
//                               code, differ from the unchanged copy's in
//                               exactly R6's; m6 and m47 fail by `decide`
//                               in the staged Analysis.lean, inside the
//                               span Lean's parser gives R6 or R7.
import { Result } from "effect"
import {
  applyEdits,
  compareFunctions,
  readFile,
  readRequired,
  readTexts,
  renderFunctions,
  requiredPath as functionsRequiredPath,
  type Text,
} from "./functions.ts"
import { commandKind, offsetIn, onlySource, type Parsed, readParseFile, readParses, type Source, type Span, spanIn, theoremKind } from "./parse.ts"

/** The committed files, relative to the repository root. */
export const controlsRequiredPath = "proofs/heald/dossier/controls-required.txt"
export const controlsPath = "proofs/heald/controls.txt"
const examplesPath = "proofs/heald/Heald/Examples.lean"
const analysisPath = "proofs/heald/Heald/Analysis.lean"
const modulesToolPath = "proofs/tools/Modules.lean"
const functionsToolPath = "proofs/tools/Functions.lean"
const controlsToolPath = "proofs/tools/Controls.lean"
const commandsToolPath = "proofs/tools/Commands.lean"

/** How every message names the required list, whichever copy is read. */
const listLabel = "dossier/controls-required.txt"

/** The namespace every control is under (ruling C2). */
export const examplesNamespace = "Heald.Examples"

/**
 * The names of a required list of controls: readRequired's rules (one plain
 * Lean name per line, no blank, comment or repeated line, a final newline),
 * then every name under Heald.Examples. Fails closed, naming the line.
 */
export const readControls = (text: string): Result.Result<ReadonlyArray<string>, string> =>
  Result.flatMap(readRequired(text, listLabel), (names) => {
    const index = names.findIndex((name) => !name.startsWith(`${examplesNamespace}.`))
    return index < 0
      ? Result.succeed(names)
      : Result.fail(`${listLabel}: line ${String(index + 1)} is ${names[index] ?? ""}, which is not under ${examplesNamespace}`)
  })

/** The controls of the list at `path`. */
export const controlsAt = (path: string): Result.Result<ReadonlyArray<string>, string> => Result.flatMap(readFile(path), readControls)

/** The entries of T02c's required list, where every statement's closure stops. */
const entriesOf = (): Result.Result<ReadonlyArray<string>, string> =>
  Result.flatMap(readFile(functionsRequiredPath), (text) => readRequired(text, functionsRequiredPath))

const r6 = "Heald.Examples.R6_leftRecursion"
const r7 = "Heald.Examples.R7_conflict"

/** R6's cycle, as Examples.lean writes it, which the reversed and projection fixtures restate. */
const r6Cycle = 'some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩]'

/** One edit of a copy, as T02c's `applyEdits` takes it: `anchor`, which must occur exactly once, becomes `replacement`. */
type Edit = Parameters<typeof applyEdits>[2][number]

/**
 * One declaration of a text, placed by Lean's parser: its whole span, its
 * name, whether Lean parses it as a `theorem`, and the spans of its
 * `declId` and of its value.
 */
export interface Declaration extends Span {
  readonly name: string
  readonly theorem: boolean
  readonly id: Span
  readonly value: Span
}

/** One command as Lean places it: its kind, its span, and its declaration when it is one with a name and a value. */
export interface PlacedCommand {
  readonly kind: string
  readonly whole: Span
  readonly declaration: Declaration | undefined
}

/**
 * Where Lean's parser places a text's header, its commands in order, its
 * declarations, and its last command, `end Heald.Examples`.
 */
export interface Placement {
  readonly header: Span
  readonly commands: ReadonlyArray<PlacedCommand>
  readonly declarations: ReadonlyArray<Declaration>
  readonly end: Span
}

/** Whether a declaration's name and value lie in order inside it: its start, its name, its value, its end. */
const inOrder = (whole: Span, id: Span, value: Span): boolean =>
  whole.start <= id.start && id.start < id.end && id.end <= value.start && value.start < value.end && value.end <= whole.end

/**
 * The placement of `text`, the file Lean parsed as `parsed`: every command
 * Lean parsed, read as offsets of `text`. `parsed` is a value `readParses`
 * read (or one a test builds). Fails closed, naming `path`, when
 * Lean's parser logged a message or stopped early, the header is not
 * `expectedHeader`, a range is not four integer coordinates inside
 * the text, a declaration lacks the range of its name or value or its
 * declaration kind, its name and value do not lie in order inside it, a
 * command starts before the header or the command before it ends, or the
 * last command is not an `end`.
 */
export const placementOf = (text: string, path: string, parsed: Parsed, expectedHeader: string): Result.Result<Placement, string> => {
  const [message] = parsed.messages
  if (message !== undefined) return Result.fail(`${path}: Lean's parser: ${message}`)
  if (!parsed.complete) return Result.fail(`${path}: Lean's parse did not reach the end of the input`)
  const header = spanIn(text, parsed.header.range)
  if (parsed.header.kind !== commandKind.header || header === undefined || text.slice(header.start, header.end) !== expectedHeader) {
    return Result.fail(`${path}: Lean does not parse its header as \`${expectedHeader}\``)
  }
  const placed = parsed.commands.map((node, index): Result.Result<PlacedCommand, string> => {
    const whole = spanIn(text, node.range)
    const at = `${path}: Lean's parse places command ${String(index + 1)}`
    if (whole === undefined) return Result.fail(`${at} outside the text`)
    if (node.kind !== commandKind.declaration || node.name === undefined) return Result.succeed({ kind: node.kind, whole, declaration: undefined })
    const id = spanIn(text, node.id)
    const value = spanIn(text, node.value)
    if (id === undefined || value === undefined) return Result.fail(`${at}, ${node.name}, without the range of its name or its value`)
    if (node.declaration === undefined) return Result.fail(`${at}, ${node.name}, without its declaration kind`)
    return inOrder(whole, id, value)
      ? Result.succeed({ kind: node.kind, whole, declaration: { ...whole, name: node.name, theorem: node.declaration === theoremKind, id, value } })
      : Result.fail(`${at}, ${node.name}, with the range of its name or its value not in order inside the declaration`)
  })
  const failures = placed.flatMap((result) => (Result.isFailure(result) ? [result.failure] : []))
  const [failure] = failures
  if (failure !== undefined) return Result.fail(failure)
  const commands = placed.flatMap((result) => (Result.isSuccess(result) ? [result.success] : []))
  const overlap = commands.findIndex((command, index) => command.whole.start < (commands[index - 1]?.whole.end ?? header.end))
  if (overlap >= 0) return Result.fail(`${path}: Lean's parse places command ${String(overlap + 1)} before the end of the header or the command before it`)
  const last = commands.at(-1)
  return last?.kind !== commandKind.end
    ? Result.fail(`${path}: Lean's parse does not end with an \`end\` command`)
    : Result.succeed({
        header,
        commands,
        declarations: commands.flatMap((command) => (command.declaration === undefined ? [] : [command.declaration])),
        end: last.whole,
      })
}

/**
 * The pinned parts of a text of Examples.lean (owner ruling R1, coordinator
 * rulings R10 and R16), each sliced from the original text by the spans
 * Lean's parser gives it: the header, then each command in order. A command
 * Lean parses as a `theorem` is pinned from its start up to the start of
 * its value, its `:=`: its name, binders and type. Every other command is
 * pinned whole. Whitespace and comments between commands lie in no span,
 * so they are not pinned; a comment inside a command's span is.
 */
export const pinnedOf = (text: string, placement: Placement): ReadonlyArray<string> => [
  text.slice(placement.header.start, placement.header.end),
  ...placement.commands.map((command) =>
    text.slice(command.whole.start, command.declaration?.theorem === true ? command.declaration.value.start : command.whole.end),
  ),
]

/** Why two pins differ, or none: the count of their parts, or the first part that differs, both quoted. */
export const pinDifference = (expected: ReadonlyArray<string>, actual: ReadonlyArray<string>): ReadonlyArray<string> => {
  const at = Array.from({ length: Math.max(expected.length, actual.length) }, (_, index) => index).find((index) => expected[index] !== actual[index])
  return at === undefined
    ? []
    : [
        `${String(actual.length)} pinned parts against ${String(expected.length)}; part ${String(at + 1)} is ${JSON.stringify(actual[at] ?? "(none)")} where the appendix has ${JSON.stringify(expected[at] ?? "(none)")}`,
      ]
}

/** The one declaration named `name` (as written, without the namespace), or a failure naming `path`. */
const declarationNamed = (placement: Placement, name: string, path: string): Result.Result<Declaration, string> => {
  const found = placement.declarations.filter((declaration) => declaration.name === name)
  const [declaration] = found
  return found.length === 1 && declaration !== undefined
    ? Result.succeed(declaration)
    : Result.fail(`${path}: Lean's parse has ${String(found.length)} declarations named ${name}; expected one`)
}

/** The text a span covers. */
const slice = (text: string, span: Span): string => text.slice(span.start, span.end)

/** A declaration's statement: its text up to the `:=` where its value starts. */
const statementOf = (text: string, declaration: Declaration): string => text.slice(declaration.start, declaration.value.start)

/** How a fixture's edits are made: from a text of Examples.lean and Lean's placement of it. */
type Generator = (text: string, placement: Placement) => Result.Result<ReadonlyArray<Edit>, string>

/** Edits that depend on no declaration. */
const fixed =
  (edits: ReadonlyArray<Edit>): Generator =>
  () =>
    Result.succeed(edits)

/** R6's whole declaration, as Lean places it, replaced by what `replace` makes of it. */
const atR6 =
  (replace: (text: string, declaration: Declaration) => string): Generator =>
  (text, placement) =>
    Result.map(declarationNamed(placement, "R6_leftRecursion", examplesPath), (declaration) => [
      { anchor: slice(text, declaration), replacement: replace(text, declaration) },
    ])

/** The last command, `end Heald.Examples`, as Lean places it, replaced by what `replace` makes of it. */
const atEnd =
  (replace: (end: string) => string): Generator =>
  (text, placement) =>
    Result.succeed([{ anchor: slice(text, placement.end), replacement: replace(slice(text, placement.end)) }])

/** The check a focused fixture runs alone (ruling C5). */
type Check = "names" | "reachability" | "axioms" | "kernel" | "statements"

/**
 * One diagnostic a must-fail fixture expects (ruling C5): `exact`, that
 * line and nothing more; `prefix`, a line that starts so (the kernel's
 * message follows it); `axiom`, the axioms check's line for `control`,
 * whole, with an axiom whose name holds `fragment`.
 */
type Expected =
  | { readonly kind: "exact"; readonly line: string }
  | { readonly kind: "prefix"; readonly start: string }
  | { readonly kind: "axiom"; readonly control: string; readonly fragment: string }

/**
 * What a focused fixture must show: `pass`, the twin; `fail`, a nonzero
 * exit whose diagnostics are exactly these, one line each, with no other
 * Lean error; `digest`, a statement fixture that elaborates and changes
 * exactly R6's digest against the unchanged copy.
 */
type Outcome = { readonly kind: "pass" } | { readonly kind: "fail"; readonly expected: ReadonlyArray<Expected> } | { readonly kind: "digest" }

/**
 * A focused fixture: the edits of its copy of Examples.lean, the one check
 * it runs, and its outcome. `keepsProof` is true when the copy keeps R6's
 * proof as the source has it; every other fixture replaces that proof with
 * one of its own (coordinator ruling R13), so it must make the same copy
 * from every source.
 */
interface Focused {
  readonly check: Check
  readonly edits: Generator
  readonly outcome: Outcome
  readonly keepsProof: boolean
  /** For the kernel check: each control whose value is replaced, and the control whose value it gets. */
  readonly valueFrom: ReadonlyArray<readonly [string, string]>
}

const pass: Outcome = { kind: "pass" }
const exact = (line: string): Expected => ({ kind: "exact", line })
const failsWith = (...expected: ReadonlyArray<Expected>): Outcome => ({ kind: "fail", expected })
const required = (name: string): Expected =>
  exact(`controls: ${name} is required by dossier/controls-required.txt but is not a public theorem of Heald.Examples`)
const unlisted = (name: string): Expected => exact(`controls: ${name} is a public theorem of Heald.Examples but is not in dossier/controls-required.txt`)
const unreachedMessage = (name: string): Expected => exact(`controls: ${name} is declared in Heald.Examples but no control's type or value reaches it`)
const twin = (check: Check): Focused => ({ check, edits: fixed([]), outcome: pass, keepsProof: true, valueFrom: [] })
const digest: Outcome = { kind: "digest" }

/**
 * Each focused fixture (ruling C5), with the twin of each check. A fixture
 * that changes R6's statement, or what its statement means, proves its own
 * proposition by `decide` (`trivial` for True), never with the source's
 * proof (coordinator ruling R13).
 */
const focused: Readonly<Record<string, Focused>> = {
  names_twin: twin("names"),
  deleted: { check: "names", edits: atR6(() => ""), outcome: failsWith(required(r6)), keepsProof: false, valueFrom: [] },
  renamed: {
    check: "names",
    edits: atR6((text, d) => `${text.slice(d.start, d.id.start)}R6_leftRecursion_renamed${text.slice(d.id.end, d.end)}`),
    outcome: failsWith(required(r6), unlisted(`${r6}_renamed`)),
    keepsProof: true,
    valueFrom: [],
  },
  extra_theorem: {
    check: "names",
    edits: atEnd((end) => `theorem Extra_control : True := trivial\n\n${end}`),
    outcome: failsWith(unlisted("Heald.Examples.Extra_control")),
    keepsProof: true,
    valueFrom: [],
  },
  extra_tool_namespace: {
    check: "names",
    edits: atEnd((end) => `${end}\n\ntheorem HealdFunctions.Stray : True := trivial`),
    outcome: failsWith(unlisted("HealdFunctions.Stray")),
    keepsProof: true,
    valueFrom: [],
  },
  reachability_twin: twin("reachability"),
  unreached: {
    check: "reachability",
    edits: atEnd((end) => `def unreachedHelper : Nat := 0\n\n${end}`),
    outcome: failsWith(unreachedMessage("Heald.Examples.unreachedHelper")),
    keepsProof: true,
    valueFrom: [],
  },
  unreached_outside: {
    check: "reachability",
    edits: atEnd((end) => `${end}\n\ndef Heald.strayHelper : Nat := 0`),
    outcome: failsWith(unreachedMessage("Heald.strayHelper")),
    keepsProof: true,
    valueFrom: [],
  },
  unreached_tool_namespace: {
    check: "reachability",
    edits: atEnd((end) => `${end}\n\ndef HealdControls.strayHelper : Nat := 0`),
    outcome: failsWith(unreachedMessage("HealdControls.strayHelper")),
    keepsProof: true,
    valueFrom: [],
  },
  axioms_twin: twin("axioms"),
  native: {
    check: "axioms",
    edits: atR6((text, d) => `${statementOf(text, d)}:= by decide +native`),
    outcome: failsWith({ kind: "axiom", control: r6, fragment: "_native" }),
    keepsProof: false,
    valueFrom: [],
  },
  kernel_twin: twin("kernel"),
  kernel: {
    check: "kernel",
    edits: fixed([]),
    outcome: failsWith({ kind: "prefix", start: `controls: the kernel rejects ${r6}:` }),
    keepsProof: true,
    valueFrom: [[r6, r7]],
  },
  statements_twin: twin("statements"),
  vacuous: { check: "statements", edits: atR6(() => "theorem R6_leftRecursion : True := trivial"), outcome: digest, keepsProof: false, valueFrom: [] },
  weakened: {
    check: "statements",
    edits: atR6(() => "theorem R6_leftRecursion :\n    cycleOf (check gR6) ≠ none := by decide"),
    outcome: digest,
    keepsProof: false,
    valueFrom: [],
  },
  reversed: {
    check: "statements",
    edits: atR6(() => `theorem R6_leftRecursion :\n    ${r6Cycle} = cycleOf (check gR6) := by decide`),
    outcome: digest,
    keepsProof: false,
    valueFrom: [],
  },
  projection: {
    check: "statements",
    edits: (text, placement) =>
      Result.flatMap(declarationNamed(placement, "cycleOf", examplesPath), (cycleOf) =>
        Result.flatMap(atR6((source, d) => `${statementOf(source, d)}:= by decide`)(text, placement), (r6Edits) =>
          Result.succeed([
            { anchor: slice(text, cycleOf), replacement: `def cycleOf : CheckResult → Option (List NodeId) := fun _ => ${r6Cycle}` },
            ...r6Edits,
          ]),
        ),
      ),
    outcome: digest,
    keepsProof: false,
    valueFrom: [],
  },
}

/**
 * The sources a fixture is made from besides the committed file: R6's
 * value, from its `:=`, replaced by each of these (coordinator ruling R13).
 * Each keeps R6's statement, so the statement pin accepts it.
 */
const variants: Readonly<Record<string, string>> = {
  line_comment: ":= by\n-- a line comment in column 0, between `by` and the tactic\n  decide",
  block_comment: ":= by\n/- a block comment in column 0, between `by` and the tactic -/\n  decide",
  symm: ":= by\n  apply Eq.symm\n  decide",
  by_column_zero: ":=\nby\n  decide",
  rfl: ":= by rfl",
}

/** The header of Heald/Examples.lean: its last control rests on H1, which Heald.Theorems.Tables proves. */
export const examplesHeader = "import Heald.Theorems.Tables"

/** The task whose appendix holds the statements the owner approved (owner ruling R1). */
const taskPath = "docs/plans/2026-12-27-control-task.md"

/**
 * The appendix of the task: the one `lean` block under its heading
 * "Appendix: the controls as probed". Fails closed, naming the task, when
 * the heading is missing or does not have exactly one such block after it.
 */
export const appendixOf = (task: string): Result.Result<string, string> => {
  const at = task.indexOf("\n## Appendix: the controls as probed\n")
  if (at < 0) return Result.fail(`${taskPath}: no heading "Appendix: the controls as probed"`)
  const blocks = Array.from(task.slice(at).matchAll(/^```lean\n([\s\S]*?)^```$/gmu), (found) => found[1] ?? "")
  const [block] = blocks
  return blocks.length === 1 && block !== undefined
    ? Result.succeed(block)
    : Result.fail(`${taskPath}: the appendix has ${String(blocks.length)} lean blocks; expected one`)
}

/** R6's proof in the appendix, which several pin cases rewrite. */
const r6Proof = "[0, 1, 0]⟩] := by decide\n"

/** R6's proof with a comment in column 0 between `by` and an indented `decide`. */
const columnZero: Readonly<Record<string, string>> = {
  block_comment: "[0, 1, 0]⟩] := by\n/- a note\n   on two lines -/\n  decide\n",
  one_line_block_comment: "[0, 1, 0]⟩] := by\n/- a note -/\n  decide\n",
  line_comment: "[0, 1, 0]⟩] := by\n-- a note\n  decide\n",
}

/** One space added to R6's statement. */
const spaced: Edit = { anchor: "cycleOf (check gR6) = some", replacement: "cycleOf (check gR6) =  some" }

/** The definition after R6, and the same with another value. */
const gR7Line = 'def gR7 : G := { owner := 0, start := "S", rules := [("S", .alt [.pure 1, .pure 2])] }\n'
const gR7Edited: Edit = { anchor: gR7Line, replacement: gR7Line.replace(".pure 2", ".pure 3") }

/**
 * The cases of the statement pin (coordinator rulings R10 and R16): each is
 * the appendix with these edits, and its pin must equal the appendix's
 * (`same`, a twin) or differ from it.
 */
interface PinCase {
  readonly edits: ReadonlyArray<Edit>
  readonly same: boolean
}

const pinCases: Readonly<Record<string, PinCase>> = {
  proof_kernel: { edits: [{ anchor: r6Proof, replacement: "[0, 1, 0]⟩] := by\n  decide +kernel\n" }], same: true },
  ...Object.fromEntries(
    Object.entries(columnZero).flatMap(([name, proof]): ReadonlyArray<readonly [string, PinCase]> => [
      [`proof_${name}`, { edits: [{ anchor: r6Proof, replacement: proof }], same: true }],
      [`spaced_${name}`, { edits: [{ anchor: r6Proof, replacement: proof }, spaced], same: false }],
    ]),
  ),
  proof_by_column_zero: { edits: [{ anchor: r6Proof, replacement: "[0, 1, 0]⟩] :=\nby\n  decide\n" }], same: true },
  spaced_by_column_zero: { edits: [{ anchor: r6Proof, replacement: "[0, 1, 0]⟩] :=\nby\n  decide\n" }, spaced], same: false },
  comment_between: { edits: [{ anchor: gR7Line, replacement: `${gR7Line}/- a note\n   on two lines -/\n` }], same: true },
  comment_between_edited: { edits: [{ anchor: gR7Line, replacement: `${gR7Line}/- a note\n   on two lines -/\n` }, gR7Edited], same: false },
  comment_after_proof: { edits: [{ anchor: r6Proof, replacement: "[0, 1, 0]⟩] := by\n  decide\n/- a note -/\n" }], same: true },
  comment_after_proof_edited: { edits: [{ anchor: r6Proof, replacement: "[0, 1, 0]⟩] := by\n  decide\n/- a note -/\n" }, gR7Edited], same: false },
  reversed: { edits: [{ anchor: `cycleOf (check gR6) = ${r6Cycle}`, replacement: `${r6Cycle} = cycleOf (check gR6)` }], same: false },
  weakened: { edits: [{ anchor: `cycleOf (check gR6) = ${r6Cycle}`, replacement: "cycleOf (check gR6) ≠ none" }], same: false },
  spaced: { edits: [spaced], same: false },
  cycleOf_body: { edits: [{ anchor: "  | .error [.leftRecursion c] => some c\n", replacement: "  | .error [.leftRecursion _] => none\n" }], same: false },
  new_command: { edits: [{ anchor: "end Heald.Examples\n", replacement: "def extra : Nat := 0\nend Heald.Examples\n" }], same: false },
}

/** The prefix of a pin case's source name. */
const pinPrefix = "pin_"

/** The value a registry holds under `key` as its own property, or undefined. */
const own = <V>(registry: Readonly<Record<string, V>>, key: string): V | undefined => (Object.hasOwn(registry, key) ? registry[key] : undefined)

/** Where the stage writes a source's text, which Lean parses. */
const sourcePath = (tmp: string, source: string): string => `${tmp}/controls-source-${source}.lean`

/** Where a parse round writes Lean's parse. */
const parsePath = (tmp: string, round: number): string => `${tmp}/controls-parse-${String(round)}.json`

/** The sources of round 3: the appendix and each pin case. */
const pinSources = (): ReadonlyArray<string> => ["appendix", ...Object.keys(pinCases).map((name) => `${pinPrefix}${name}`)]

/**
 * The sources a parse round parses: round 1 the committed copy, round 2 the
 * variants, round 3 the appendix and the pin cases.
 */
const roundSources = (round: number): ReadonlyArray<string> =>
  round === 1 ? ["committed"] : round === 2 ? Object.keys(variants) : round === 3 ? pinSources() : []

/** The round that parses a source. */
const roundOf = (source: string): number => (source === "committed" ? 1 : Object.hasOwn(variants, source) ? 2 : 3)

/**
 * The sources a round's parse must have entries for, in the order the
 * round's probe lists them, each read from the file the stage wrote by
 * T02c's fatal reader, or the first that cannot be read.
 */
const roundSourcesIn = (tmp: string, round: number): Result.Result<ReadonlyArray<Source>, string> =>
  roundSources(round).reduce<Result.Result<ReadonlyArray<Source>, string>>(
    (all, source) =>
      Result.flatMap(all, (found) => Result.map(readFile(sourcePath(tmp, source)), (text) => [...found, { path: sourcePath(tmp, source), text }])),
    Result.succeed([]),
  )

/**
 * A source's text and Lean's placement of it: the file the stage wrote
 * and the one entry for that file in its round's parse. The parse is read
 * as bytes by `readParseFile` with exactly the round's sources, so every
 * entry of the round is checked against its own text. Fails closed,
 * naming the file.
 */
const sourceOf = (tmp: string, source: string): Result.Result<{ readonly text: string; readonly placement: Placement }, string> => {
  const path = sourcePath(tmp, source)
  return Result.flatMap(roundSourcesIn(tmp, roundOf(source)), (sources) => {
    const text = sources.find((item) => item.path === path)?.text
    if (text === undefined) return Result.fail(`${path}: no round parses it`)
    return Result.map(
      Result.flatMap(readParseFile(parsePath(tmp, roundOf(source)), sources), (parses) => placementOfEntry(text, path, parses, parsePath(tmp, roundOf(source)), examplesHeader)),
      (placement) => ({ text, placement }),
    )
  })
}

/** The placement of `text`, the file at `path`, from the one entry for `path` among `parses`, or a failure that names `jsonPath`. */
const placementOfEntry = (
  text: string,
  path: string,
  parses: ReadonlyArray<Parsed>,
  jsonPath: string,
  expectedHeader: string,
): Result.Result<Placement, string> => {
  const entries = parses.filter((entry) => entry.path === path)
  const [entry] = entries
  return entries.length === 1 && entry !== undefined
    ? placementOf(text, path, entry, expectedHeader)
    : Result.fail(`${jsonPath}: it has ${String(entries.length)} entries for ${path}; expected one`)
}

/**
 * The placement of `text`, the file at `path`, from a parse output as raw
 * JSON, the way the stage reads every source (the controls fixtures and
 * the statement pin alike): read by `readParses`, so a repeated key, a
 * malformed output or a span that does not fit its source fails closed,
 * naming `jsonPath`; then exactly one entry for `path`; then `placementOf`.
 * `sources` lists exactly the files the output must have entries for, in
 * order; by default only `path`. It must give `path` the text `text`.
 */
export const placementFromJson = (
  text: string,
  path: string,
  json: string,
  jsonPath: string,
  expectedHeader: string,
  sources: ReadonlyArray<Source> = onlySource(path, text),
): Result.Result<Placement, string> =>
  sources.some((source) => source.path === path && source.text === text)
    ? Result.flatMap(readParses(json, jsonPath, sources), (parses) => placementOfEntry(text, path, parses, jsonPath, expectedHeader))
    : Result.fail(`${jsonPath}: the reader was not asked for ${path} with the text placed`)

/** A variant's text: the committed text with R6's value replaced, as Lean places it. */
export const variantOf = (text: string, placement: Placement, value: string): Result.Result<string, string> =>
  Result.flatMap(atR6((source, d) => `${statementOf(source, d)}${value}`)(text, placement), (edits) => applyEdits(text, examplesPath, edits))

/**
 * The text of a source: the committed file; a variant of the committed copy
 * in `tmp`; the appendix; or a pin case, the appendix with its edits.
 */
const sourceText = (source: string, tmp: string): Result.Result<string, string> => {
  if (source === "committed") return readFile(examplesPath)
  const appendix = Result.flatMap(readFile(taskPath), appendixOf)
  if (source === "appendix") return appendix
  const pin = source.startsWith(pinPrefix) ? own(pinCases, source.slice(pinPrefix.length)) : undefined
  if (pin !== undefined) return Result.flatMap(appendix, (text) => applyEdits(text, taskPath, pin.edits))
  const value = own(variants, source)
  return value === undefined
    ? Result.fail(`no source named ${source}`)
    : Result.flatMap(sourceOf(tmp, "committed"), ({ text, placement }) => variantOf(text, placement, value))
}

/** A source's text and Lean's placement of it. */
export interface PlacedSource {
  readonly text: string
  readonly placement: Placement
}

/** One result of the statement pin: its line, and whether it holds. */
export interface PinResult {
  readonly line: string
  readonly holds: boolean
}

/**
 * The statement pin (owner ruling R1, coordinator rulings R10 and R16),
 * from Lean's placement of each source: the committed file and each
 * variant pin exactly what the appendix pins, and each pin case pins the
 * same (a twin) or something else (a must-fail case). A missing source
 * fails.
 */
export const pinResults = (sources: Readonly<Record<string, PlacedSource>>): ReadonlyArray<PinResult> => {
  const appendix = own(sources, "appendix")
  if (appendix === undefined) return [{ line: "pin: no appendix source", holds: false }]
  const expected = pinnedOf(appendix.text, appendix.placement)
  const pinOf = (name: string): ReadonlyArray<string> | undefined => {
    const source = own(sources, name)
    return source === undefined ? undefined : pinnedOf(source.text, source.placement)
  }
  const equal = ["committed", ...Object.keys(variants)].map((name): PinResult => {
    const pin = pinOf(name)
    if (pin === undefined) return { line: `pin: no ${name} source`, holds: false }
    const [difference] = pinDifference(expected, pin)
    return difference === undefined
      ? { line: `pin: the ${name} source pins the appendix's statements and definitions byte for byte`, holds: true }
      : { line: `pin: the ${name} source differs from the appendix: ${difference}`, holds: false }
  })
  const cases = Object.entries(pinCases).map(([name, pinCase]): PinResult => {
    const pin = pinOf(`${pinPrefix}${name}`)
    if (pin === undefined) return { line: `pin: no ${pinPrefix}${name} source`, holds: false }
    const [difference] = pinDifference(expected, pin)
    const same = difference === undefined
    return same === pinCase.same
      ? { line: `pin: ${name} ${same ? "pins the same as the appendix (the twin)" : "differs from the appendix, as it must"}`, holds: true }
      : { line: `pin: ${name} ${same ? "pins the same as the appendix; it must differ" : `differs from the appendix; it must not: ${difference}`}`, holds: false }
  })
  return [...equal, ...cases]
}

/**
 * The copy of Examples.lean that the focused fixture `name` elaborates,
 * made from `text`, a text of Examples.lean, and Lean's placement of it:
 * the fixture's edits applied by T02c's `applyEdits`. Fails closed on an
 * unknown name, a declaration Lean does not place, or an anchor that does
 * not occur exactly once.
 */
export const focusedCopy = (name: string, text: string, placement: Placement): Result.Result<string, string> => {
  const fixture = own(focused, name)
  return fixture === undefined
    ? Result.fail(`no focused fixture named ${name}`)
    : Result.flatMap(fixture.edits(text, placement), (edits) => applyEdits(text, examplesPath, edits))
}

/**
 * Why a fixture that replaces R6's proof does not make the same copy from
 * every source, or none: for each such fixture and each variant, the copy
 * made from the variant must equal the copy made from the committed file,
 * which the stage elaborates and judges.
 */
export const spanProblems = (sources: Readonly<Record<string, { readonly text: string; readonly placement: Placement }>>): ReadonlyArray<string> => {
  const base = own(sources, "committed")
  if (base === undefined) return ["controls: spans: no committed source"]
  return Object.entries(focused)
    .filter(([, fixture]) => !fixture.keepsProof)
    .flatMap(([name]) => {
      const expected = focusedCopy(name, base.text, base.placement)
      if (Result.isFailure(expected)) return [`controls: spans: ${name} from the committed file: ${expected.failure}`]
      return Object.keys(variants).flatMap((variant) => {
        const source = own(sources, variant)
        if (source === undefined) return [`controls: spans: no ${variant} source`]
        const copy = focusedCopy(name, source.text, source.placement)
        return Result.isFailure(copy)
          ? [`controls: spans: ${name} from the ${variant} copy: ${copy.failure}`]
          : copy.success === expected.success
            ? []
            : [`controls: spans: ${name} from the ${variant} copy differs from ${name} from the committed file`]
      })
    })
}

/**
 * The permanent fixtures for M6 and M47 (design 15.3, the task's probe 3):
 * a copy of Heald/Analysis.lean with the defect at its anchor, followed by
 * the two blocks of a source of Examples.lean that R6 and R7 need, each
 * theorem proved by its own `by decide`. Each defect must fail by `decide`
 * inside the span Lean's parser gives its theorem; `m_twin`, the copy
 * without an edit, must elaborate. m6 runs on the committed file, on both
 * comment variants and on the variant whose R6 proof is `by rfl`.
 */
interface Located {
  readonly edits: ReadonlyArray<Edit>
  readonly theorem: string | undefined
  readonly source: string
}

const m6Edits: ReadonlyArray<Edit> = [
  { anchor: "  | .nonterminal m :: rest => m :: (if N m then leftHeads N rest else [])\n", replacement: "  | .nonterminal m :: _ => [m]\n" },
]

const located: Readonly<Record<string, Located>> = {
  m_twin: { edits: [], theorem: undefined, source: "committed" },
  m6: { edits: m6Edits, theorem: "R6_leftRecursion", source: "committed" },
  m6_line_comment: { edits: m6Edits, theorem: "R6_leftRecursion", source: "line_comment" },
  m6_block_comment: { edits: m6Edits, theorem: "R6_leftRecursion", source: "block_comment" },
  m6_rfl: { edits: m6Edits, theorem: "R6_leftRecursion", source: "rfl" },
  m47: {
    edits: [
      {
        anchor: "  (firstSeq N F q.rhs).image some ∪ (if seqNullable N q.rhs then Fo q.lhs else ∅)\n",
        replacement: "  (firstSeq N F q.rhs).image some\n",
      },
    ],
    theorem: "R7_conflict",
    source: "committed",
  },
}

/** The probes that run a focused fixture: each fixture on the committed file, and each that keeps R6's proof on the `symm` variant too. */
interface FocusedProbe {
  readonly fixture: Focused
  readonly base: string
  readonly source: string
}
const focusedProbes: Readonly<Record<string, FocusedProbe>> = Object.fromEntries([
  ...Object.entries(focused).map(([name, fixture]): readonly [string, FocusedProbe] => [name, { fixture, base: name, source: "committed" }]),
  ...Object.entries(focused)
    .filter(([, fixture]) => fixture.keepsProof)
    .map(([name, fixture]): readonly [string, FocusedProbe] => [`symm_${name}`, { fixture, base: name, source: "symm" }]),
])

/** A tool's code after its `import Lean` line. */
const bodyOf = (path: string): Result.Result<string, string> =>
  Result.flatMap(readFile(path), (tool) => {
    const lines = tool.split("\n")
    return lines[0] === "import Lean" ? Result.succeed(lines.slice(1).join("\n")) : Result.fail(`${path}: its first line is not \`import Lean\``)
  })

/** The tools' code: the shared read of a module's constants (task T02g), T02c's traversal and serialization, then the five checks. */
const toolsBody = (): Result.Result<string, string> =>
  Result.flatMap(bodyOf(modulesToolPath), (modules) =>
    Result.flatMap(bodyOf(functionsToolPath), (functions) =>
      Result.map(bodyOf(controlsToolPath), (controls) => `${modules}\n${functions}\n${controls}`),
    ),
  )

/**
 * The argument by which the real run also compares the constants its
 * checks judge with the search (task T02g, ruling C2, and owner ruling
 * R13): `runAll` reads them once and passes that one value to both. Only
 * the probe `real` gives it.
 */
const checkReadArgument = " (checkRead := true)"

/** A Lean list of string literals; every item is a plain name or path, so JSON quoting is Lean quoting. */
const leanStrings = (items: ReadonlyArray<string>): string => `[${items.map((item) => JSON.stringify(item)).join(", ")}]`

/** The `#eval` line that runs `call` in CoreM. */
const evalLine = (call: string): string => `#eval show Lean.Elab.Command.CommandElabM Unit from Lean.Elab.Command.liftCoreM do\n  ${call}\n`

/** Where a probe writes its JSON. */
const outPath = (tmp: string, name: string): string => `${tmp}/controls-${name}.json`

/** Whether `tmp` is a plain path, so that JSON quoting is Lean quoting. */
const plainPath = (tmp: string): Result.Result<string, string> =>
  /^[\w./-]+$/u.test(tmp) ? Result.succeed(tmp) : Result.fail(`the directory ${tmp} is not a plain path`)

/**
 * The probe of a parse round: the parsing code of Commands.lean under
 * Heald/Examples.lean's own import, then an `#eval` that parses the
 * round's sources in the probe's environment, as the command comparator
 * parses a file, and writes the JSON.
 */
export const parseProbeOf = (round: number, tmp: string): Result.Result<string, string> =>
  Result.flatMap(plainPath(tmp), () => {
    const sources = roundSources(round)
    return sources.length === 0
      ? Result.fail(`no parse round ${String(round)}`)
      : Result.map(
          bodyOf(commandsToolPath),
          (body) =>
            `${examplesHeader}\n${body}\n#eval show Lean.Elab.Command.CommandElabM Unit from do\n  HealdCommands.parseAll (← Lean.getEnv) ${leanStrings(sources.map((source) => sourcePath(tmp, source)))} ${JSON.stringify(parsePath(tmp, round))}\n`,
        )
  })

/** The call of one focused fixture: the same check function the real run calls, alone. */
const focusedCall = (name: string, fixture: Focused, tmp: string, controls: ReadonlyArray<string>, entries: ReadonlyArray<string>): string => {
  const list = leanStrings(controls)
  switch (fixture.check) {
    case "names":
      return `HealdControls.runNames true ${list}`
    case "reachability":
      return `HealdControls.runReach true ${list}`
    case "axioms":
      return `HealdControls.runAxioms ${list}`
    case "kernel":
      return `HealdControls.runKernel ${list} [${fixture.valueFrom.map(([a, b]) => `(${JSON.stringify(a)}, ${JSON.stringify(b)})`).join(", ")}]`
    case "statements":
      return `HealdControls.runStatements true ${leanStrings(entries)} ${list} ${JSON.stringify(outPath(tmp, name))}`
  }
}

/**
 * The command that records, between a probe's head and the tools, the
 * names of every constant the head itself declares (review mxot9xw4-h1dmmw
 * F2, coordinator ruling R23): every constant of the environment that no
 * imported module declares, each as `Name.toString`, written as a JSON
 * array into the string constant `HealdControls.sourceSnapshot`. It runs
 * before any tool code, so it names no tool constant; Controls.lean reads
 * it in a fixture run to tell the source's declarations, whatever their
 * namespace, from the tools' own. Core Lean only, fully qualified, with no
 * `open`.
 */
export const snapshotCommand = [
  "#eval show Lean.Elab.Command.CommandElabM Unit from Lean.Elab.Command.liftCoreM do",
  "  let env ← Lean.getEnv",
  "  let names := env.constants.map₂.toList.filterMap fun (n, _) =>",
  "    if (env.getModuleIdxFor? n).isNone then some (Lean.Json.str n.toString) else none",
  "  let value := Lean.mkStrLit (Lean.Json.arr names.toArray).compress",
  "  Lean.addDecl (.defnDecl { name := `HealdControls.sourceSnapshot, levelParams := [], type := Lean.mkConst ``String, value := value, hints := .opaque, safety := .safe })",
  "",
].join("\n")

/** The source of a probe that starts from `head`, then the snapshot of what `head` declares, then both tools and `call`. */
const withTools = (head: string, call: string): Result.Result<string, string> =>
  Result.map(toolsBody(), (body) => [head, snapshotCommand, body, evalLine(call)].join("\n"))

/** The text between two declarations, as Lean places them: from the start of `first` up to the start of `next`, which must follow it. */
const blockOf = (text: string, placement: Placement, first: string, next: string): Result.Result<Span, string> =>
  Result.flatMap(declarationNamed(placement, first, examplesPath), (from) =>
    Result.flatMap(declarationNamed(placement, next, examplesPath), (to) =>
      to.start > from.start ? Result.succeed({ start: from.start, end: to.start }) : Result.fail(`${examplesPath}: ${next} does not follow ${first}`),
    ),
  )

/** The proof every theorem gets in an m6, m47 or m_twin copy (coordinator ruling R16's F2). */
const definedProof = ":= by decide"

/**
 * The text of `block` with the value of every theorem Lean places inside
 * it replaced by `:= by decide`, and the span, in that text, of each
 * declaration inside the block.
 */
const decidedBlock = (text: string, placement: Placement, block: Span): { readonly text: string; readonly spans: ReadonlyMap<string, Span> } => {
  const inside = placement.declarations.filter((declaration) => declaration.start >= block.start && declaration.end <= block.end)
  const built = inside.reduce<{ readonly text: string; readonly cursor: number; readonly spans: ReadonlyArray<readonly [string, Span]> }>(
    (acc, declaration) => {
      const start = acc.text.length + declaration.start - acc.cursor
      const upTo = `${acc.text}${text.slice(acc.cursor, declaration.start)}`
      const through = declaration.theorem
        ? `${upTo}${text.slice(declaration.start, declaration.value.start)}${definedProof}`
        : `${upTo}${text.slice(declaration.start, declaration.end)}`
      return { text: through, cursor: declaration.end, spans: [...acc.spans, [declaration.name, { start, end: through.length }]] }
    },
    { text: "", cursor: block.start, spans: [] },
  )
  return { text: `${built.text}${text.slice(built.cursor, block.end)}`, spans: new Map(built.spans) }
}

/**
 * The assembled module of an m6, m47 or m_twin probe, and the span in it of
 * the theorem the probe names: the edited Analysis.lean, then the blocks
 * of the source from `G` up to `gR1` and from `gR6` up to `gR8`, as Lean
 * places them, with each theorem's proof, its value from its `:=` as Lean
 * places it, replaced by `:= by decide`. So the copy is the same whatever
 * proof the source gives R6 or R7, and the only way it can fail is by
 * `decide`. The theorem's span is the one Lean's parser gives it, moved
 * with its block and its new proof; it must lie inside the block.
 */
export const locatedSource = (
  analysis: string,
  text: string,
  placement: Placement,
  edits: ReadonlyArray<Edit>,
  theorem: string | undefined,
): Result.Result<{ readonly source: string; readonly span: Span | undefined }, string> =>
  Result.flatMap(applyEdits(analysis, analysisPath, edits), (changed) =>
    Result.flatMap(blockOf(text, placement, "G", "gR1"), (head) =>
      Result.flatMap(blockOf(text, placement, "gR6", "gR8"), (block): Result.Result<{ readonly source: string; readonly span: Span | undefined }, string> => {
        const prefix = `${changed}\nnamespace Heald.Examples\n\n${decidedBlock(text, placement, head).text}`
        const decided = decidedBlock(text, placement, block)
        const source = `${prefix}${decided.text}end Heald.Examples\n`
        if (theorem === undefined) return Result.succeed({ source, span: undefined })
        return Result.flatMap(declarationNamed(placement, theorem, examplesPath), () => {
          const span = decided.spans.get(theorem)
          return span === undefined
            ? Result.fail(`${examplesPath}: ${theorem} is not between gR6 and gR8`)
            : Result.succeed({ source, span: { start: prefix.length + span.start, end: prefix.length + span.end } })
        })
      }),
    ),
  )

/**
 * Why an m6, m47 or m_twin copy is not the same from every source, or
 * none: with each theorem's proof replaced, the copy made from each
 * variant must equal the copy made from the committed file.
 */
export const locatedSpanProblems = (analysis: string, sources: Readonly<Record<string, PlacedSource>>): ReadonlyArray<string> => {
  const base = own(sources, "committed")
  if (base === undefined) return ["controls: spans: no committed source"]
  return Object.entries(located).flatMap(([name, defect]) => {
    const expected = locatedSource(analysis, base.text, base.placement, defect.edits, defect.theorem)
    if (Result.isFailure(expected)) return [`controls: spans: ${name} from the committed file: ${expected.failure}`]
    return Object.keys(variants).flatMap((variant) => {
      const source = own(sources, variant)
      if (source === undefined) return [`controls: spans: no ${variant} source`]
      const copy = locatedSource(analysis, source.text, source.placement, defect.edits, defect.theorem)
      return Result.isFailure(copy)
        ? [`controls: spans: ${name} from the ${variant} copy: ${copy.failure}`]
        : copy.success.source === expected.success.source &&
            copy.success.span?.start === expected.success.span?.start &&
            copy.success.span?.end === expected.success.span?.end
          ? []
          : [`controls: spans: ${name} from the ${variant} copy differs from ${name} from the committed file`]
    })
  })
}

/** A located probe's module and its theorem's span, from the files in `tmp`. */
const locatedOf = (defect: Located, tmp: string): Result.Result<{ readonly source: string; readonly span: Span | undefined }, string> =>
  Result.flatMap(readFile(analysisPath), (analysis) =>
    Result.flatMap(sourceOf(tmp, defect.source), ({ text, placement }) => locatedSource(analysis, text, placement, defect.edits, defect.theorem)),
  )

/** Every probe: its name, its file and its `--root` directory relative to <tmp> (`-` for none). */
export const probeList = (): ReadonlyArray<readonly [string, string, string]> => [
  ["real", "Controls.lean", "-"],
  ...Object.keys(focusedProbes).map((name) => [name, `controls-${name}/Heald/Examples.lean`, `controls-${name}`] as const),
  ...Object.keys(located).map((name) => [name, `controls-${name}/Heald/Analysis.lean`, `controls-${name}`] as const),
]

/** A probe's source; `tmp` is where its JSON goes and where the sources and their parses are, `list` the required list it reads. */
export const probeOf = (name: string, tmp: string, list: string): Result.Result<string, string> =>
  Result.flatMap(plainPath(tmp), () =>
    Result.flatMap(controlsAt(list), (controls) =>
      Result.flatMap(entriesOf(), (entries) => {
        if (name === "real") {
          return withTools(
            "import Heald\n",
            `HealdControls.runAll ${leanStrings(entries)} ${leanStrings(controls)} ${JSON.stringify(outPath(tmp, name))}${checkReadArgument}`,
          )
        }
        const probe = own(focusedProbes, name)
        if (probe !== undefined) {
          return Result.flatMap(sourceOf(tmp, probe.source), ({ text, placement }) =>
            Result.flatMap(focusedCopy(probe.base, text, placement), (changed) => withTools(changed, focusedCall(name, probe.fixture, tmp, controls, entries))),
          )
        }
        const defect = own(located, name)
        return defect === undefined ? Result.fail(`no probe named ${name}`) : Result.map(locatedOf(defect, tmp), ({ source }) => source)
      }),
    ),
  )

/** The texts a probe wrote, read with T02c's reader in the list's order. */
const textsOf = (tmp: string, name: string, controls: ReadonlyArray<string>): Result.Result<ReadonlyArray<Text>, string> =>
  Result.flatMap(readFile(outPath(tmp, name)), (json) => readTexts(json, outPath(tmp, name), controls))

/** controls.txt from the real probe's JSON at `path`. */
export const renderAt = (path: string, list: string): Result.Result<string, string> =>
  Result.flatMap(controlsAt(list), (controls) =>
    Result.map(
      Result.flatMap(readFile(path), (json) => readTexts(json, path, controls)),
      renderFunctions,
    ),
  )

/**
 * The distinct diagnostics a probe's log printed, in their first order:
 * each line that is `controls: ...`, alone or after a Lean location and
 * severity. The check prints each problem, then fails with all of them,
 * so Lean shows each one twice; an OK line counts too.
 */
export const diagnosticsIn = (log: string): ReadonlyArray<string> => [
  ...new Set(
    log
      .split("\n")
      .map((line) => /^(?:.*?\.lean:\d+:\d+: [a-z]+(?:\([^)]*\))?: )?(controls: .*)$/u.exec(line)?.[1])
      .filter((line): line is string => line !== undefined),
  ),
]

/** One error Lean reported: the file, the line (from 1), the column (in code points, from 0) and the message's first line. */
export interface LeanError {
  readonly path: string
  readonly line: number
  readonly column: number
  readonly message: string
}

/**
 * The errors of a Lean log: each `<file>:<line>:<column>: error: <first
 * line>`, the severity possibly named as `error(<name>)`. A line that
 * starts `error` with no location is an error at line 0 of no file.
 */
export const errorsIn = (log: string): ReadonlyArray<LeanError> =>
  log.split("\n").flatMap((text) => {
    const found = /^(.*?\.lean):(\d+):(\d+): error(?:\([^)]*\))?: (.*)$/u.exec(text)
    if (found !== null) return [{ path: found[1] ?? "", line: Number(found[2] ?? "0"), column: Number(found[3] ?? "0"), message: found[4] ?? "" }]
    const bare = /^error(?:\([^)]*\))?: (.*)$/u.exec(text)
    return bare === null ? [] : [{ path: "", line: 0, column: 0, message: bare[1] ?? "" }]
  })

/** The axioms check's line for `control`, with the axiom's name in the middle (ruling C2). */
const axiomLine = /^controls: (\S+) depends on the axiom (\S+), which is not propext, Classical\.choice or Quot\.sound$/u

/** Whether a diagnostic is the one `expected` describes. */
const matches = (expected: Expected, diagnostic: string): boolean => {
  switch (expected.kind) {
    case "exact":
      return diagnostic === expected.line
    case "prefix":
      return diagnostic.startsWith(expected.start) && diagnostic.length > expected.start.length
    case "axiom": {
      const found = axiomLine.exec(diagnostic)
      return found !== null && found[1] === expected.control && (found[2] ?? "").includes(expected.fragment)
    }
  }
}

/** How a message names an expected diagnostic. */
const describeExpected = (expected: Expected): string => {
  switch (expected.kind) {
    case "exact":
      return JSON.stringify(expected.line)
    case "prefix":
      return `a line that starts ${JSON.stringify(expected.start)}`
    case "axiom":
      return `the axioms check's line for ${expected.control} with an axiom whose name holds ${JSON.stringify(expected.fragment)}`
  }
}

/**
 * Why a must-fail fixture's log does not show it failing with exactly its
 * diagnostics, or none (ruling C5): Lean reported exactly one error, the
 * check's own, which starts `controls: `; the log's distinct diagnostics
 * are as many as the expected ones; each expected one is among them; and
 * each of them is an expected one.
 */
export const failureProblems = (name: string, log: string, expected: ReadonlyArray<Expected>): ReadonlyArray<string> => {
  const errors = errorsIn(log)
  const fromCheck = errors.filter((error) => error.message.startsWith("controls: "))
  const unrelated = errors
    .filter((error) => !error.message.startsWith("controls: "))
    .map((error) => `controls: ${name}: an error that is not the check's: ${error.path}:${String(error.line)}: ${error.message}`)
  const count = fromCheck.length === 1 ? [] : [`controls: ${name}: Lean reported ${String(fromCheck.length)} errors from the check; expected one`]
  const diagnostics = diagnosticsIn(log)
  const size =
    diagnostics.length === expected.length
      ? []
      : [`controls: ${name}: its log holds ${String(diagnostics.length)} distinct diagnostics; expected ${String(expected.length)}`]
  const missing = expected
    .filter((item) => !diagnostics.some((diagnostic) => matches(item, diagnostic)))
    .map((item) => `controls: ${name}: its log lacks ${describeExpected(item)}`)
  const other = diagnostics
    .filter((diagnostic) => !expected.some((item) => matches(item, diagnostic)))
    .map((diagnostic) => `controls: ${name}: a diagnostic it does not expect: ${diagnostic}`)
  return [...unrelated, ...count, ...size, ...missing, ...other]
}

/**
 * Why a statement fixture does not change exactly R6's digest, or none
 * (ruling C5): both copies' texts are hashed and rendered by T02c's
 * `renderFunctions` and compared by its `compareFunctions`, which must
 * name R6's digest as changed and no other.
 */
export const digestProblems = (
  name: string,
  before: ReadonlyArray<Text>,
  after: ReadonlyArray<Text>,
  beforePath: string,
  afterPath: string,
): ReadonlyArray<string> => {
  const problems = compareFunctions(renderFunctions(before), renderFunctions(after), beforePath, afterPath)
  const changed = problems.flatMap((problem) => {
    const found = /^functions: the digest of (\S+) changed: /u.exec(problem)
    return found === null ? [] : [found[1] ?? ""]
  })
  return changed.length === 1 && changed[0] === r6 && problems.some((problem) => problem.includes(`the digest of ${r6} changed`))
    ? []
    : [`controls: ${name}: the digests that changed are [${changed.join(", ")}]; expected exactly [${r6}]`, ...problems]
}

/**
 * Why an m6 or m47 log does not show the defect caught inside its theorem,
 * or none: Lean reported at least one error, and every error it reported
 * is `decide`'s, in the staged copy at `path`, at a position of `source`,
 * that copy's text, inside `span`, the span Lean's parser gives the
 * theorem `theorem`.
 */
export const locatedProblems = (name: string, path: string, source: string, log: string, theorem: string, span: Span): ReadonlyArray<string> => {
  const errors = errorsIn(log)
  const decided = "Tactic `decide` proved that the proposition"
  if (errors.length === 0) return [`controls: ${name}: Lean reported no located error`]
  return errors.flatMap((error) => {
    const at = error.path === path ? offsetIn(source, error.line, error.column) : undefined
    return at !== undefined && error.message.startsWith(decided) && at >= span.start && at < span.end
      ? []
      : [
          `controls: ${name}: an error at ${error.path}:${String(error.line)}:${String(error.column)}, not in ${path} inside ${theorem} (offsets ${String(span.start)} to ${String(span.end)}) or not by decide: ${error.message}`,
        ]
  })
}

/** Whether a statements twin's digests equal the regenerated controls.txt; the problems, or none. */
const twinProblems = (tmp: string, list: string, name: string): ReadonlyArray<string> => {
  const result = Result.flatMap(controlsAt(list), (controls) =>
    Result.flatMap(textsOf(tmp, name, controls), (texts) =>
      Result.map(readFile(`${tmp}/controls.txt`), (regenerated) =>
        renderFunctions(texts) === regenerated ? [] : [`controls: ${name}: the unchanged copy's digests differ from the regenerated ${tmp}/controls.txt`],
      ),
    ),
  )
  return Result.isFailure(result) ? [result.failure] : result.success
}

/**
 * A probe's exit status as `proofs/probes.sh` records it (task T02g, ruling
 * C1): a decimal number, or a failure. `Number` alone would read an empty
 * or missing status as 0, a success.
 */
export const exitStatusOf = (text: string): Result.Result<number, string> =>
  /^[0-9]+$/u.test(text) ? Result.succeed(Number(text)) : Result.fail(`the exit status ${JSON.stringify(text)} is not a number; the probe did not run to its end`)

/** Why a fixture probe that exited with `status` does not hold, or none. */
export const verdictProblems = (name: string, status: number, tmp: string, list: string): ReadonlyArray<string> => {
  const problemsOf = (result: Result.Result<ReadonlyArray<string>, string>): ReadonlyArray<string> =>
    Result.isFailure(result) ? [result.failure] : result.success
  const log = readFile(`${tmp}/controls-${name}.log`)
  const probe = own(focusedProbes, name)
  const defect = own(located, name)
  if (probe !== undefined) {
    const outcome = probe.fixture.outcome
    if (outcome.kind === "fail") {
      return status === 0
        ? [`controls: ${name} passed; its check no longer bites`]
        : problemsOf(Result.map(log, (text) => failureProblems(name, text, outcome.expected)))
    }
    if (status !== 0) return [`controls: ${name} did not elaborate`]
    if (outcome.kind === "pass") {
      return probe.base === "statements_twin" ? twinProblems(tmp, list, name) : []
    }
    return problemsOf(
      Result.flatMap(controlsAt(list), (controls) =>
        Result.flatMap(textsOf(tmp, "statements_twin", controls), (before) =>
          Result.map(textsOf(tmp, name, controls), (after) =>
            digestProblems(name, before, after, outPath(tmp, "statements_twin"), outPath(tmp, name)),
          ),
        ),
      ),
    )
  }
  if (defect !== undefined) {
    const theorem = defect.theorem
    if (theorem === undefined) return status === 0 ? [] : [`controls: ${name} did not elaborate`]
    if (status === 0) return [`controls: ${name} elaborated; R6 or R7 no longer tells the defect from the analysis`]
    const path = `${tmp}/controls-${name}/Heald/Analysis.lean`
    return problemsOf(
      Result.flatMap(readFile(path), (written) =>
        Result.flatMap(locatedOf(defect, tmp), ({ source, span }) =>
          source !== written
            ? Result.fail(`controls: ${name}: ${path} is not the module the stage assembles`)
            : span === undefined
              ? Result.fail(`controls: ${name}: no span for ${theorem}`)
              : Result.map(log, (text) => locatedProblems(name, path, source, text, theorem, span)),
        ),
      ),
    )
  }
  return [`controls: no fixture named ${name}`]
}

/** Every source with Lean's placement of it, read from `tmp`, or the failure. */
const allSources = (tmp: string): Result.Result<Readonly<Record<string, PlacedSource>>, string> =>
  ["committed", ...Object.keys(variants), ...pinSources()].reduce<Result.Result<Readonly<Record<string, PlacedSource>>, string>>(
    (all, source) => Result.flatMap(all, (found) => Result.map(sourceOf(tmp, source), (placed) => ({ ...found, [source]: placed }))),
    Result.succeed({}),
  )

/** A copy of controls.txt with the first hex digit of R6's line changed (fixture changed_digit). */
export const digitFixture = (text: string): Result.Result<string, string> => {
  const lines = text.split("\n")
  const at = lines.findIndex((line) => line.startsWith(`${r6} `))
  const line = lines[at]
  if (line === undefined) return Result.fail(`controls: no line for ${r6}`)
  const digit = line.charAt(r6.length + 1)
  return Result.succeed([...lines.slice(0, at), `${r6} ${digit === "0" ? "1" : "0"}${line.slice(r6.length + 2)}`, ...lines.slice(at + 1)].join("\n"))
}

/** A copy of a required list with its first line repeated (fixture controls_list_wiring). */
export const repeatFixture = (text: string): string => {
  const [first = ""] = text.split("\n")
  return `${first}\n${text}`
}

if (import.meta.main) {
  const [flag = "", first = "", second = "", third = "", fourth = ""] = process.argv.slice(2)
  const report = (problems: ReadonlyArray<string>): void => {
    if (problems.length > 0) {
      process.stderr.write(`${problems.join("\n")}\n`)
      process.exitCode = 1
    }
  }
  const print = (result: Result.Result<string, string>): void => {
    if (Result.isSuccess(result)) process.stdout.write(result.success)
    else report([result.failure])
  }
  if (flag === "--sources") {
    const names = roundSources(Number(first))
    if (names.length === 0) report([`controls: no parse round ${first}`])
    else process.stdout.write(names.map((name) => `${name}\n`).join(""))
  }
  else if (flag === "--source") print(sourceText(first, second))
  else if (flag === "--parse-probe") print(parseProbeOf(Number(first), second))
  else if (flag === "--spans") {
    const both = Result.flatMap(allSources(first), (sources) => Result.map(readFile(analysisPath), (analysis) => ({ sources, analysis })))
    report(Result.isFailure(both) ? [both.failure] : [...spanProblems(both.success.sources), ...locatedSpanProblems(both.success.analysis, both.success.sources)])
  } else if (flag === "--pin") {
    const sources = allSources(first)
    const results = Result.isFailure(sources) ? [{ line: `pin: ${sources.failure}`, holds: false }] : pinResults(sources.success)
    process.stdout.write(results.filter((result) => result.holds).map((result) => `controls: PASS: ${result.line}\n`).join(""))
    report(results.filter((result) => !result.holds).map((result) => `controls: FAIL: ${result.line}`))
  } else if (flag === "--required") print(Result.map(controlsAt(first), (names) => names.map((name) => `${name}\n`).join("")))
  else if (flag === "--probes") process.stdout.write(probeList().map((probe) => `${probe.join(" ")}\n`).join(""))
  else if (flag === "--probe") print(probeOf(first, second, third))
  else if (flag === "--render") print(renderAt(first, second))
  else if (flag === "--compare") {
    const both = Result.flatMap(readFile(second), (actual) =>
      Result.map(readFile(first), (expected) => ({ actual, problems: compareFunctions(expected, actual, first, second) })),
    )
    if (Result.isFailure(both)) {
      const actual = readFile(second)
      report([both.failure, ...(Result.isSuccess(actual) ? [`controls: the regenerated ${second}:`, actual.success] : [])])
    } else if (both.success.problems.length > 0) {
      report([...both.success.problems, `controls: the regenerated ${second}:`, both.success.actual])
    }
  } else if (flag === "--digit-fixture") print(Result.flatMap(readFile(first), digitFixture))
  else if (flag === "--repeat-fixture") print(Result.map(readFile(first), repeatFixture))
  else if (flag === "--verdict") {
    const status = exitStatusOf(second)
    report(Result.isFailure(status) ? [`controls: ${first}: ${status.failure}`] : verdictProblems(first, status.success, third, fourth))
  }
  else
    report([
      "controls: usage: controls.ts --sources <round> | --source <source> <tmp> | --parse-probe <round> <tmp> | --spans <tmp> | --pin <tmp> | --required <list> | --probes | --probe <name> <tmp> <list> | --render <json> <list> | --compare <expected> <actual> | --digit-fixture <file> | --repeat-fixture <list> | --verdict <name> <status> <tmp> <list>",
    ])
}
