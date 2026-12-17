// The probes of the identity check (task T02b, ruling C5, with rulings R2
// and R6, widened by task P-a0): exactly the theorems the proof modules
// list, each stating its approved proposition in its own module, their
// private helpers, the nine accessors of Admissible and NamesSound as
// Lean's projections, and no other declaration under `Heald`. The check
// itself is Lean code,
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
//                      two fields swapped. One checks a changed table of
//                      proof modules (task P-a0, ruling C1) that places L7
//                      in a second module. One, second_module, checks the
//                      real table with a second module appended, against
//                      its own copy of generated.txt (owner ruling R18(1)).
//   --fixture-generated <name>
//                      prints that fixture's own copy of generated.txt:
//                      the committed list with its rows added, sorted.
//   --real-fixture <name>
//                      prints a real-mode fixture probe (review
//                      mxqngnxn-l8y1ks F5): the real probe on the whole
//                      build and the committed generated.txt, with that
//                      fixture's table of proof modules in place of the
//                      real one, and no comparison with the search.
//                      `import_table` changes only the imports of
//                      Heald.Theorems.Laws.
//   --fixtures         prints the fixtures' names, one per line.
//   --helper-rows      prints the probe helper_rows (task P-a0, ruling
//                      C2): HealdIdentity.helperRefusal called on rows
//                      written out as data, each a module, a name and a
//                      constant of a given kind, with the answer it must
//                      give, and HealdIdentity.ownerlessPrefix? on names
//                      written out as data (owner ruling R18(2)); the
//                      probe fails naming every wrong row.
//
// The fixtures `twin`, `helpers` (a private definition, a private
// inductive relation and a helper no theorem uses, task P-a0) and
// `second_module` and `l8_generated` must pass.
// Each other fixture must fail with the message proofs/check.sh expects of
// it: among them `private_eq_1`, a hand-written private theorem named
// `seval.extra_eq_1`, under the approved `seval`; `private_deriving`, a
// private inductive whose `deriving DecidableEq` adds a public instance;
// and `under_theorem`, a private theorem `L7_alt_comm_holds.aux`, under a
// listed theorem. The real-mode fixture `import_table` must fail too.
import { Result } from "effect"
import { proofModules, proofPath } from "./proofs.ts"
import { readText } from "./statements.ts"

/**
 * The file the fixtures copy, relative to the repository root: the first
 * proof module of the table (task P-a0, ruling C1), which
 * proofs/tools/Identity.lean's `fixtureModule` names too.
 */
const [firstProofModule] = proofModules
const lawsPath = firstProofModule === undefined ? "" : `proofs/heald/${proofPath(firstProofModule)}`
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

const l8Name = "Heald.L8_alt_assoc_holds"
const l8Module = "Heald.Theorems.Laws"
const l8Statement = "theorem L8_alt_assoc_holds : L8_alt_assoc := by"
const l8Intro = "  intro T K V _ G kind a b c"
const l8Body = ["  ext ⟨w, v⟩", "  simp [mem_alt, or_assoc]"]
const l8Aux = "aux : Nat := 0"

/** Appends the fixture's L8 proof, optionally with a nested declaration. */
const withL8 = (laws: string, proof: ReadonlyArray<string>): Result.Result<string, string> =>
  replaceOnce(laws, end, [l8Statement, ...proof, "", end].join("\n"))

/** The fixture `second_module`'s added proof module and its one theorem, names no real module or theorem has. */
export const secondModule = "Heald.Theorems.FixtureSecond"
export const secondTheorem = "Heald.fixture_second_holds"

/** Each fixture: its change to Laws.lean. */
export const fixtures: Readonly<Record<string, (laws: string) => Result.Result<string, string>>> = {
  twin: (laws) => Result.succeed(laws),
  true: (laws) =>
    Result.flatMap(between(laws, l7, l9), (command) => replaceOnce(laws, command, "theorem L7_alt_comm_holds : True := trivial\n\n")),
  unfolded: (laws) => replaceOnce(laws, l7, `theorem L7_alt_comm_holds : ${unfoldedL7} :=`),
  private_eq_1: (laws) => replaceOnce(laws, end, `private theorem seval.extra_eq_1 : True := trivial\n\n${end}`),
  extra_def: (laws) => replaceOnce(laws, end, `def extra : True := True.intro\n\n${end}`),
  fourth_theorem: (laws) => replaceOnce(laws, end, `theorem extra_law : True := trivial\n\n${end}`),
  missing_l9: (laws) => Result.flatMap(between(laws, l9, l13), (command) => replaceOnce(laws, command, "")),
  handwritten: (laws) => replaceOnce(laws, end, `theorem NamesSound.extra : True := trivial\n\n${end}`),
  reordered: (laws) => Result.succeed(laws),
  private_deriving: (laws) =>
    replaceOnce(laws, end, `private inductive HelperTag where\n  | first\n  | second\n  deriving DecidableEq\n\n${end}`),
  helpers: (laws) =>
    replaceOnce(
      laws,
      end,
      [
        "/-- A private definition that no theorem uses. -/",
        "private def helperCount : Nat := 2",
        "",
        "private inductive HelperStep : Nat → Prop where",
        "  | zero : HelperStep 0",
        "",
        "private theorem helper_unused : helperCount = 2 := rfl",
        "",
        end,
      ].join("\n"),
    ),
  misplaced: (laws) => Result.succeed(laws),
  second_module: (laws) => Result.succeed(laws),
  under_theorem: (laws) => replaceOnce(laws, end, `private theorem L7_alt_comm_holds.aux : True := trivial\n\n${end}`),
  l8_generated: (laws) => withL8(laws, [l8Intro, ...l8Body]),
  l8_where: (laws) => withL8(laws, ["  intro G kind a b c", ...l8Body, "where", `  ${l8Aux}`]),
  l8_let_rec: (laws) => withL8(laws, [l8Intro, `  let rec ${l8Aux}`, ...l8Body]),
}

/**
 * The real-mode fixtures (review mxqngnxn-l8y1ks F5): each a table, as a
 * Lean term, that the real probe passes to `run` in place of the real one,
 * on the whole build and the committed generated.txt, without comparing
 * its read with the search. Each table is an expression over Identity.lean's
 * own `HealdIdentity.proofModules` that changes only what its fixture is
 * about, so that it follows that table as it grows (review mxqolm1b-ppvvfd
 * F4). `import_table` is the real table with `Heald.Spec` replaced by
 * `Heald.Grammar` in the imports of Heald.Theorems.Laws, so its one
 * finding is that module's imports.
 */
export const realFixtures: Readonly<Record<string, string>> = {
  import_table:
    "(HealdIdentity.proofModules.map (fun m => if m.module == `Heald.Theorems.Laws then { m with imports := m.imports.map (fun i => if i == `Heald.Spec then `Heald.Grammar else i) } else m))",
}

/** The real table with L8 appended to the module its fixtures copy. */
const l8Table = `(HealdIdentity.proofModules.map (fun m => if m.module == \`${l8Module} then { m with theorems := m.theorems ++ [(\`${l8Name}, \`Heald.L8_alt_assoc)] } else m))`

/**
 * The table a fixture checks in place of the real one, as a Lean term
 * (task P-a0, ruling C1): an expression over `HealdIdentity.proofModules`
 * that changes only what the fixture is about (review mxqolm1b-ppvvfd F4).
 * `misplaced` takes L7 out of the module that lists it and places it, with
 * its proposition as the real table gives it, in a module appended after
 * the others, `Heald.Theorems.Other`, while the copy declares it in the
 * first. `second_module` appends a proof module, `secondModule`, after
 * the others, importing the last, with one theorem of its own, which the
 * copy does not declare (owner ruling R18(1)). The L8 fixtures add L8 to
 * its own module. Every other fixture checks the real table.
 */
export const tableOverrides: Readonly<Record<string, string>> = {
  misplaced:
    "(HealdIdentity.proofModules.map (fun m => { m with theorems := m.theorems.filter (fun t => t.1 != `Heald.L7_alt_comm_holds) }) ++ [({ module := `Heald.Theorems.Other, imports := [`Heald.Spec], theorems := (HealdIdentity.proofModules.flatMap (fun m => m.theorems)).filter (fun t => t.1 == `Heald.L7_alt_comm_holds) } : HealdIdentity.ProofModule)])",
  second_module: `(HealdIdentity.proofModules ++ [({ module := \`${secondModule}, imports := (HealdIdentity.proofModules.getLast?.map (·.module)).toList, theorems := [(\`${secondTheorem}, \`Heald.L8_alt_assoc)] } : HealdIdentity.ProofModule)])`,
  l8_generated: l8Table,
  l8_where: l8Table,
  l8_let_rec: l8Table,
}

const l8Generated = [`${l8Module} ${l8Name}._simp_1_1`, `${l8Module} ${l8Name}._simp_1_2`]
const l8WithAux = [...l8Generated, `${l8Module} ${l8Name}.aux`]

/**
 * The fixtures that read their own copy of generated.txt in place of the
 * committed one, each the committed list with rows added, in sorted
 * position (owner ruling R18(1)). `second_module` adds a row in its second
 * module, under that module's theorem, as Lean would generate for a
 * `simp` in its proof: a fixture's copy stands for the first proof module
 * alone, so the row is left out, and the twin of the first module still
 * passes. The L8 copies list the lemmas Lean generates for `simp` and,
 * when present, their hand-written `aux`.
 * proofs/check.sh writes each to proofs/.tmp/generated-<name>.txt
 * with `--fixture-generated <name>`.
 */
export const fixtureGenerated: Readonly<Record<string, ReadonlyArray<string>>> = {
  second_module: [`${secondModule} ${secondTheorem}._simp_1_1`],
  l8_generated: l8Generated,
  l8_where: l8WithAux,
  l8_let_rec: l8WithAux,
}

/** A fixture's own copy of generated.txt, built from the committed list. */
export const fixtureGeneratedOf = (root: string, name: string): Result.Result<string, string> => {
  const rows = fixtureGenerated[name]
  return rows === undefined
    ? Result.fail(`no identity fixture with its own generated.txt named ${name}`)
    : Result.map(readText(root, generatedPath), (generated) => `${[...generated.split("\n").slice(0, -1), ...rows].sort(byCodePoint).join("\n")}\n`)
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
const prefixedEntry = "Heald.Grammar Heald.seval.eq_def"
const builtL7Entry = "Heald.Theorems.Laws Heald.L7_alt_comm_holds"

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
  built_l7: (generated) =>
    Result.succeed(
      `${[...generated.split("\n").slice(0, -1), builtL7Entry].sort(byCodePoint).join("\n")}\n`,
    ),
  prefixed_owner: (generated) => replaceOnce(generated, `${prefixedEntry}\n`, `${prefixedEntry} Heald.seval\n`),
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
const evalLine = (fixture: boolean, generated: string, structures?: string, checkRead = false, table?: string): string =>
  `#eval show Lean.Elab.Command.CommandElabM Unit from do HealdIdentity.run (← Lean.getEnv) ${String(fixture)} ${JSON.stringify(generated)}${structures === undefined ? "" : ` ${structures}`}${table === undefined ? "" : ` (table := ${table})`}${checkRead ? checkReadArgument : ""}\n`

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

/** A real-mode fixture probe: the real probe's imports and code, with that fixture's table and no comparison with the search. */
export const realFixtureOf = (root: string, name: string): Result.Result<string, string> => {
  const table = realFixtures[name]
  return table === undefined
    ? Result.fail(`no real-mode identity fixture named ${name}`)
    : Result.map(toolBody(root), (body) =>
        ["import Heald", "import Heald.Axioms", body, evalLine(false, generatedFromProject, undefined, false, table)].join("\n"),
      )
}

/** A fixture probe. */
export const fixtureOf = (root: string, name: string): Result.Result<string, string> => {
  const edit = fixtures[name]
  if (edit === undefined) return Result.fail(`no identity fixture named ${name}`)
  return Result.flatMap(readText(root, lawsPath), (laws) =>
    Result.flatMap(edit(laws), (changed) =>
      Result.map(toolBody(root), (body) =>
        [
          changed,
          body,
          evalLine(
            true,
            fixtureGenerated[name] === undefined ? generatedFromProject : `../.tmp/generated-${name}.txt`,
            accessorOverrides[name],
            false,
            tableOverrides[name],
          ),
        ].join("\n"),
      ),
    ),
  )
}

/** The proof module the rows ask about, and the module whose private prefix a row borrows. */
const rowModule = "Heald.Theorems.Laws"
const otherModule = "Heald.Spec"

/** A Lean term for `name` made private to `module`, as Lean's build of that module names it. */
const privateTerm = (module: string, name: string): string => `(Lean.Name.num (\`_private ++ \`${module}) 0 ++ \`${name})`

/**
 * One row of the probe helper_rows: its label, the module and name asked
 * about (Lean terms), the constant judged, the answer it must give, and
 * whether the probe judges a synthetic copy of that definition with its
 * safety set to `partial` (`HealdIdentity.asPartial`).
 */
interface Row {
  readonly label: string
  readonly module: string
  readonly name: string
  readonly info: string
  readonly expected: string | undefined
  readonly markPartial: boolean
}

/** A row about a private name of the proof module, judging the constant `info`. */
const kindRow = (label: string, info: string, expected: string | undefined, markPartial = false): Row => ({
  label,
  module: rowModule,
  name: privateTerm(rowModule, "Heald.rowHelper"),
  info,
  expected,
  markPartial,
})

/** A row about the private theorem of the probe, under the name `name` of the proof module. */
const nameRow = (label: string, name: string, expected: string | undefined): Row => ({
  label,
  module: rowModule,
  name: privateTerm(rowModule, name),
  info: "HealdIdentity.Rows.rowTheorem",
  expected,
  markPartial: false,
})

/**
 * The rows of the probe helper_rows (task P-a0, ruling C2), each with the
 * answer `helperRefusal` must give: no refusal for a theorem, a definition,
 * an inductive type, its constructor and its recursor private to a proof
 * module, and for `sevalExtra`, which only shares letters with `seval`; a
 * refusal for an axiom, an opaque constant (a `partial def` is one), a
 * synthetic definition whose safety is `partial` (review mxqngnxn-l8y1ks
 * F5), a quotient and an unsafe definition; for the theorem in `Heald.Spec`, under
 * a public name, or under a private prefix that names another module; and
 * for the name of an approved declaration, a listed theorem or the
 * attribute, and a name under each.
 */
export const helperRows: ReadonlyArray<Row> = [
  kindRow("theorem", "HealdIdentity.Rows.rowTheorem", undefined),
  kindRow("definition", "HealdIdentity.Rows.rowDefinition", undefined),
  kindRow("inductive", "HealdIdentity.Rows.RowInductive", undefined),
  kindRow("constructor", "HealdIdentity.Rows.RowInductive.only", undefined),
  kindRow("recursor", "HealdIdentity.Rows.RowInductive.rec", undefined),
  kindRow("axiom", "HealdIdentity.Rows.rowAxiom", "it is an axiom"),
  kindRow("opaque", "HealdIdentity.Rows.rowOpaque", "it is an opaque constant"),
  kindRow("partial", "HealdIdentity.Rows.rowPartial", "it is an opaque constant"),
  kindRow("partial safety", "HealdIdentity.Rows.rowDefinition", "it is partial", true),
  kindRow("quotient", "Quot", "it is a quotient"),
  kindRow("unsafe", "HealdIdentity.Rows.rowUnsafe", "it is unsafe"),
  {
    label: "in Heald.Spec",
    module: otherModule,
    name: privateTerm(otherModule, "Heald.rowHelper"),
    info: "HealdIdentity.Rows.rowTheorem",
    expected: `${otherModule} is not a proof module`,
    markPartial: false,
  },
  {
    label: "public",
    module: rowModule,
    name: "`Heald.rowHelper",
    info: "HealdIdentity.Rows.rowTheorem",
    expected: "its name is not private",
    markPartial: false,
  },
  {
    label: "another module's prefix",
    module: rowModule,
    name: privateTerm(otherModule, "Heald.rowHelper"),
    info: "HealdIdentity.Rows.rowTheorem",
    expected: `its private prefix _private.${otherModule}.0 is not the one ${rowModule} gives`,
    markPartial: false,
  },
  nameRow("an approved declaration", "Heald.seval", "its name is equal to or under the protected name Heald.seval"),
  nameRow("under an approved declaration", "Heald.seval.extra_eq_1", "its name is equal to or under the protected name Heald.seval"),
  nameRow("a listed theorem", "Heald.L7_alt_comm_holds", "its name is equal to or under the protected name Heald.L7_alt_comm_holds"),
  nameRow("under a listed theorem", "Heald.L7_alt_comm_holds.aux", "its name is equal to or under the protected name Heald.L7_alt_comm_holds"),
  nameRow("the attribute", "Heald.healdExecAttr", "its name is equal to or under the protected name Heald.healdExecAttr"),
  nameRow("under the attribute", "Heald.healdExecAttr.aux", "its name is equal to or under the protected name Heald.healdExecAttr"),
  nameRow("a near name", "Heald.sevalExtra", undefined),
]

/**
 * One row of the probe helper_rows on the names generated.txt may list
 * without an owner (owner ruling R18(2)): its label, the module of the row
 * and the constant's name (Lean terms), and the proper prefix
 * `HealdIdentity.ownerlessPrefix?` must give, or `undefined` when it must
 * refuse the row.
 */
interface GeneratedRow {
  readonly label: string
  readonly module: string
  readonly name: string
  readonly expected: string | undefined
}

/** The listed theorem the generated-name rows ask about: L7, which the first proof module lists. */
const rowTheorem = "Heald.L7_alt_comm_holds"

/**
 * The generated-name rows of the probe helper_rows (owner ruling R18(2)),
 * each with the answer `ownerlessPrefix?` must give: accepted, a name
 * properly under a theorem listed in the row's own module, public or
 * private, and a name properly under an approved declaration, in any
 * module; refused, the same name under the theorem in a module that does
 * not list it (a proof module the table does not name, and `Heald.Spec`),
 * the listed theorem itself, an approved declaration itself, a name that
 * only shares letters with the theorem, and a name under nothing.
 */
export const generatedRows: ReadonlyArray<GeneratedRow> = [
  { label: "generated: under a listed theorem, in its module", module: rowModule, name: `\`${rowTheorem}._simp_1_1`, expected: rowTheorem },
  {
    label: "generated: private, under a listed theorem, in its module",
    module: rowModule,
    name: privateTerm(rowModule, `${rowTheorem}._simp_1`),
    expected: rowTheorem,
  },
  { label: "generated: under an approved declaration", module: "Heald.Grammar", name: "`Heald.seval.eq_1", expected: "Heald.seval" },
  { label: "generated: under an approved declaration, in a proof module", module: rowModule, name: "`Heald.seval.match_1.eq_1", expected: "Heald.seval" },
  { label: "generated: under a listed theorem, in a module that does not list it", module: "Heald.Theorems.Other", name: `\`${rowTheorem}._simp_1_1`, expected: undefined },
  { label: "generated: under a listed theorem, in Heald.Spec", module: otherModule, name: `\`${rowTheorem}._simp_1_1`, expected: undefined },
  { label: "generated: the listed theorem itself", module: rowModule, name: `\`${rowTheorem}`, expected: undefined },
  { label: "generated: an approved declaration itself", module: "Heald.Grammar", name: "`Heald.seval", expected: undefined },
  { label: "generated: a near name", module: rowModule, name: `\`${rowTheorem}X._simp_1_1`, expected: undefined },
  { label: "generated: under nothing", module: rowModule, name: "`Heald.extra_eq_1", expected: undefined },
]

/** The probe helper_rows's own declarations, one of each kind its rows judge, under `HealdIdentity.Rows`, which the check never counts. */
const rowDeclarations = [
  "namespace HealdIdentity.Rows",
  "axiom rowAxiom : True",
  "opaque rowOpaque : Nat",
  "unsafe def rowUnsafe : Nat := 0",
  "partial def rowPartial (n : Nat) : Nat := rowPartial n",
  "theorem rowTheorem : True := trivial",
  "def rowDefinition : Nat := 0",
  "inductive RowInductive where",
  "  | only",
  "end HealdIdentity.Rows",
  "",
].join("\n")

/** A row as a Lean term of `HealdIdentity.HelperRow`. */
const rowTerm = (row: Row): string =>
  `{ label := ${JSON.stringify(row.label)}, module := \`${row.module}, name := ${row.name}, info := \`${row.info}, expected := ${row.expected === undefined ? "none" : `some ${JSON.stringify(row.expected)}`}, markPartial := ${String(row.markPartial)} }`

/** A generated-name row as a Lean term of `HealdIdentity.GeneratedRow`. */
const generatedRowTerm = (row: GeneratedRow): string =>
  `{ label := ${JSON.stringify(row.label)}, module := \`${row.module}, name := ${row.name}, expected := ${row.expected === undefined ? "none" : `some \`${row.expected}`} }`

/** The probe helper_rows: `import Lean`, the shared read and the checking code, its declarations, and an `#eval` of `HealdIdentity.helperRows` on every row of both lists. */
export const helperRowsProbe = (root: string): Result.Result<string, string> =>
  Result.map(toolBody(root), (body) =>
    [
      "import Lean",
      body,
      rowDeclarations,
      `#eval show Lean.Elab.Command.CommandElabM Unit from do HealdIdentity.helperRows (← Lean.getEnv) [\n  ${helperRows.map(rowTerm).join(",\n  ")}] [\n  ${generatedRows.map(generatedRowTerm).join(",\n  ")}]\n`,
    ].join("\n"),
  )

if (import.meta.main) {
  const [flag, name = ""] = process.argv.slice(2)
  const written =
    flag === "--probe"
      ? commandProbe(process.cwd(), name)
      : flag === "--fixture"
        ? fixtureOf(process.cwd(), name)
        : flag === "--generated"
          ? generatedFixtureOf(process.cwd(), name)
          : flag === "--helper-rows"
            ? helperRowsProbe(process.cwd())
            : flag === "--real-fixture"
              ? realFixtureOf(process.cwd(), name)
              : flag === "--fixture-generated"
                ? fixtureGeneratedOf(process.cwd(), name)
                : undefined
  if (flag === "--fixtures") {
    process.stdout.write(Object.keys(fixtures).map((fixture) => `${fixture}\n`).join(""))
  } else if (written === undefined) {
    process.stderr.write(
      "identity: usage: identity.ts --probe [<generated.txt>] | --fixture <name> | --fixture-generated <name> | --generated <name> | --real-fixture <name> | --fixtures | --helper-rows\n",
    )
    process.exitCode = 1
  } else if (Result.isSuccess(written)) {
    process.stdout.write(written.success)
  } else {
    process.stderr.write(`identity: ${written.failure}\n`)
    process.exitCode = 1
  }
}
