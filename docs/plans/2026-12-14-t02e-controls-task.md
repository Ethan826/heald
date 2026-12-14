# T02e: the kernel controls of design 10.8

## Task

This task runs after T02c lands. The tranches run in this order: T02d,
the CommonMark cross-check
(`docs/plans/2026-12-14-t02d-commonmark-task.md`); T02c, the digests of
the executable definitions (`docs/plans/2026-12-14-t02c-digests-task.md`);
then T02e, this task. T02e reuses T02c's work as it lands: the digest
traversal and serialization in `proofs/tools/Functions.lean`, the
list reader and SHA-256 hash reader in `test/support/functions.ts`, the
required list `proofs/heald/dossier/functions-required.txt`, and the
functions stage in `proofs/functions.sh`, which `proofs/check.sh` calls
and `bun run proofs:functions` runs alone. Where this task says "T02c's serialization" or
"T02c's boundary", it means those files and the T02c task's sections
"The digest boundary" and "The serialization, the hash and why both are
deterministic".

One finding of the second T02 task review is still open. T02e answers
it. Verbatim:

```text
F8 (major): Pin the required kernel controls and prove that deletion or a vacuous replacement is detected. Use the design's separating refusal grammars.
Detail: Exact refusal values distinguish an incorrect refusal from the expected one when the example runs. Deleting the example or replacing it with `example : True := trivial` can still leave a green build. Pin the required controls and include a missing or vacuous control fixture. Use the design's separating R6 and R7 cases to exercise nullable-prefix recursion and conflict on end of input. (Design M6 and M47, around line 4765 of the design.)
```

T02e adds `proofs/heald/Heald/Examples.lean` with the kernel controls of
design 10.8 (`docs/plans/2026-12-13-heald-design.md:3440` to `:3460`)
that need no unproved theorem, and pins them so that deleting a control,
renaming it, replacing it with a vacuous one or weakening it fails
`bun run proofs`. T02b's task moved `Examples` to the tranche after it
(its "Task" section), and the coordinator's split of 2026-12-14 gave it
to T02e.

Read AGENTS.md; the design's 10.8 and the rows M6 (`:4765`) and M47
(`:4779`) of 15.3; T02b's task
(`docs/plans/2026-12-14-t02b-axioms-gate-task.md`); the T02c task and
the files it added; `proofs/check.sh`; `proofs/tools/Identity.lean`;
`test/support/axioms.ts` and `test/support/modules.ts`; the vendored
gate `.claude/skills/proof-dossier/check-axioms.sh`; and the skills
`proof-dossier` and `gate-integrity`.

### What the tree shows (checked at `7d41c52`)

- The vendored gate inventories every public theorem with declaration
  ranges in every module under `Heald/` and requires each one in
  `theorems.txt` (`check-axioms.sh:124` to `:157`). It also builds every
  module under `Heald/` by name, whether or not anything imports it. A
  control written as a public theorem in `Heald/Examples.lean` must
  therefore be listed in `theorems.txt`, `Heald/Axioms.lean` and
  `axioms-report.txt`, and the gate's last line counts it.
- Several T02b checks pin "twelve" theorems: `test/support/axioms.ts:58`,
  `test/docs/axioms.test.ts`, `proofs/check.sh:155`, `:397` and `:399`,
  and the Axioms plan in `test/support/modules.ts:670`. Lines that pin
  the module set or the root imports are `test/support/modules.ts:75` and
  `:899`, `proofs/tools/Identity.lean:95`, and
  `test/docs/statements.test.ts:595`. T02c changes none of these, but it
  adds a stage to `proofs/check.sh`, so line numbers there may move.
- `Refusal` (`Heald/Mathlib.lean:114`) has no `DecidableEq`, and the
  approved definitions must not change (T02a's statement test), so each
  refusal control states its value through a projection defined in
  `Examples.lean`.

### The coordinator's probes (2026-12-14)

Each probe was a scratch file outside the repository, elaborated with
`lake env lean` in the built `proofs/heald`. A fixture copy of a module
was elaborated with `lake env lean --root=<dir> <dir>/Heald/<Module>.lean`,
which makes Lean name the main module `Heald.<Module>`, so private names
match the real build.

1. M6 and M47: `check` on `S -> A S x | y`, `A -> ε` yields exactly
   `[leftRecursion [S, S/0, S/0/1, S/0/1/0]]`, and on
   `oneOf(pure 1, pure 2)` exactly one follow/follow conflict at `S`
   between alternatives 0 and 1 on `{none}`, with no hint. Both were
   proved by `decide`, each depending on `[propext, Classical.choice,
   Quot.sound]`. The M6 statement with the last node dropped: `decide`
   reports it false.
2. The controls of ruling C1, written as in the appendix, elaborated in
   10 seconds. All 14 theorems depend on `[propext, Classical.choice,
   Quot.sound]`. Every constant the file declares (66) is reached from
   the type or value of one of the 14. `P2_values_differ` and
   `P5_end_and_terminal` need `decide +kernel`: plain `decide` got stuck
   reducing `valueOf gAR ['a']`. Each adds a public auxiliary theorem
   `<name>._proof_1_1`. Those have no declaration ranges, so the gate
   does not count them. The 14 controls have ranges. An earlier draft
   proved the specification facts with `simp`, which declared private
   `splitter` constants that no control reached. The appendix's proofs
   use no `simp`.
3. Mutants against the controls, each a copy of `Heald/Analysis.lean`
   with R6 and R7 appended. With M6 (`leftHeads` returns `[m]` for a
   leading node), `decide` reports R6's statement false. With M47
   (`predict` without the FOLLOW term), `decide` reports R7's statement
   false.
4. `theorem t : 2 + 2 = 4 := by decide +native` depends on the axiom
   `t._native.decide.ax_1_1`. In Lean 4.35 native evaluation shows up as
   this generated axiom. `Lean.ofReduceBool` does not appear.
5. Kernel re-check: `Lean.Kernel.Environment.addDeclCore env.toKernelEnv
   0 512 decl none` accepted R6's type with R6's proof and rejected R6's
   type with R7's proof ("declaration type mismatch").
   `Lean.addDecl` returned at once for the mismatched pair and reported
   the kernel error only at the end of the file, because Lean 4.35 checks
   theorems asynchronously. Do not use it for the re-check.

## Input domain

- `proofs/heald` as T02c leaves it. To the extent the T02c task fixes
  it, that means: `proofs/heald/functions.txt` and
  `proofs/heald/dossier/functions-required.txt` committed;
  `proofs/tools/Functions.lean` and `test/support/functions.ts`, whose
  traversal, serialization and hash reader take a root that is either a
  constant or an expression; a serialization whose first record encodes
  the root itself and whose records and fields are framed by byte
  length, so no field content can forge a boundary; a list reader for
  required lists that fails closed; a functions stage in
  `proofs/functions.sh`, called by `proofs/check.sh` after the identity
  stage and run alone by `bun run proofs:functions`; and
  `theorems.txt`, `Heald/Axioms.lean` and `axioms-report.txt` unchanged
  at twelve theorems. Check the T02c handoff for the names it reports.
  If T02c's files do not offer what this paragraph says, stop and say so
  in a blocked handoff; do not rewrite them beyond what this task needs.
- Mathlib and its dependencies are staged in `proofs/heald/.lake/packages`
  (7.2 GB, ignored by git). The sandbox has no network: never run
  `lake update`, `lake exe cache get` or anything else that fetches, and
  never delete anything under `proofs/heald/.lake`.
- Lean 4.35.0 and the pinned Mathlib. No other dependency.
- What exists: every definition the controls need (`check`, `lower`,
  `reachable`, `follow`, `parse`, `expectedNext` and `Expected` in
  `Analysis.lean` and `Parser.lean`; `Lowered.WF`, `Lowered.Closed`,
  `Lowered.Realized` in `Lowered.lean`; `AllProductive`, `ReachableSpec`,
  `FollowSpec`, `toCFG` in `Mathlib.lean`), and `Admissible` in
  `Spec.lean`. What does not exist: any proof of H1, A3n or any other
  theorem beyond the three laws; Lean definitions of the C1 grammar of
  8.1, the grammar of 14.2 or a reduced JSON grammar;
  `Heald/Examples.lean`.

Everything a new check reads outside what it needs fails closed with a
message that names the item:
- a line of the required list (ruling C2) that is not one plain Lean
  name (letters, digits, `_`, `.`, `?`, `!`, `'`, as `Identity.lean`'s
  `approvedNames` accepts), a blank or comment line, a repeated line, or
  a missing final newline. Read it with T02c's list reader;
- a file that the Lean tool writes and the TypeScript support reads, if
  it has any other shape than T02c's reader accepts;
- a fixture edit whose anchor text does not occur exactly once in the
  module it copies. A fixture that silently changes nothing would pass
  for the wrong reason.

Outside the domain: a control that cannot be proved without changing an
approved definition. Make no such change; end with a blocked handoff
naming it, as T02b's C7 describes.

## Rulings (coordinator, 2026-12-14; all settled)

### C1. `Heald/Examples.lean` and the fourteen controls

Every control is a public, named `theorem` in `namespace Heald.Examples`,
never an `example`. Its statement is exactly the one in the appendix,
and so are the definitions it names. Evaluation in the kernel uses
`decide`, `decide +kernel` or `rfl`. `decide +kernel` counts as
`decide`, with the kernel doing the reduction; it adds no axiom
(probe 2). Never use `native_decide` or `decide +native`. The facts
about specifications (`Realized`, `Closed`, `AllProductive`,
`ReachableSpec`, `FollowSpec`) are short proofs. The appendix's proofs
worked; you may use them.

The module imports exactly `Heald.Parser`. Lean's parser must read its
commands as `namespace Heald.Examples`, then declarations only, then
`end Heald.Examples`; that rules out `open`, `set_option`, `attribute`,
`#eval` and notation commands. `Heald.lean` imports `Heald.Examples`
after `Heald.Theorems.Laws`, so `Heald/Axioms.lean` can keep its single
`import Heald`.

The fourteen controls, in the order every list below uses:

| Control | Design 10.8 | Grammar | Exact value |
| --- | --- | --- | --- |
| `R1_duplicateRule` | R1 | two rules `S` | `[duplicateRule "S"]` |
| `R2_undefinedRule` | R2 | `S -> ref X`, no `X` | `[undefinedRule "X" S]` |
| `R3_undefinedStart` | R3 | start `T`, one rule `S` | `[undefinedStart "T"]` |
| `R4_nonproductive` | R4 | `S -> a \| oneOf()` (M34) | `[nonproductive S/1]` |
| `R5_unreachableRule` | R5 | `S`, `U`, start `S` | `[unreachableRule "U"]` |
| `R6_leftRecursion` | R6, M6 | `S -> A S x \| y`, `A -> ε` | `[leftRecursion [S, S/0, S/0/1, S/0/1/0]]` |
| `R7_conflict` | R7, M47 | `oneOf(pure 1, pure 2)` | one follow/follow conflict at `S`, 0 and 1, on `{none}`, no hint |
| `R8_foreignReference` | R8 | `S -> oneOf(ref S` owned by 1`, pure 0)` | `[foreignReference "S" S/0]` |
| `Closed_A2r` | `Closed`, A2r | the lowered `S = star f X`, no `X` | well formed; `Closed` fails; `reachable X = false`; `ReachableSpec X` |
| `Closed_A5` | `Closed`, A5 | the same | well formed; `Closed` fails; all productive; `follow X = ∅`; `FollowSpec X none` |
| `P2_values_differ` | P2 | `S -> a R`, `R -> ε \| b` | `a` yields 1, `ab` yields 2 |
| `P5_end_and_terminal` | P5 | the same | after `a`, the set is `{none, some 'b'}` |
| `Realized_identity` | `Realized` | the same, `T = K`, `kind = id` | holds |
| `Realized_unit` | `Realized`, 5.3 | `T` the unit type, `kind` constant `'a'`, class `{'b'}` | does not hold |

Each refusal projection matches the whole refusal list, so a second
refusal, another kind or a hint makes the statement false. M6's row
explains why: with the cycle missed, `check` still refuses the grammar,
with a first/first conflict.

### C2. The controls are pinned

`proofs/heald/dossier/controls-required.txt` lists the fourteen full
names (`Heald.Examples.R1_duplicateRule`, ...) in ruling C1's order,
copied once from this task. It changes only with a design change, which
goes through review. A check in Lean, `proofs/tools/Controls.lean`, runs
after T02c's functions stage on a probe that imports `Heald`. It fails
unless the following hold, and its message names the item at fault:
- the public theorems with declaration ranges in `Heald.Examples` are
  exactly the required names (the gate's own test,
  `check-axioms.sh:137` to `:141`), so a deleted, renamed or extra
  control fails;
- every other constant of `Heald.Examples` is reached from the type or
  value of a control, through constants of that module;
- each control's axioms, by `Lean.collectAxioms`, lie within `propext`,
  `Classical.choice` and `Quot.sound`. Any other axiom fails by name,
  which covers `Lean.ofReduceBool` and the `_native` axioms of probe 4;
- each control's type and value, submitted again to the kernel under a
  fresh name through `Lean.Kernel.Environment.addDeclCore` as in probe
  5, are accepted.

It writes each control's statement text with T02c's serialization,
with the theorem's type (not its proof) as an expression root. That text
begins with the root record encoding the type itself, then the records
of its closure across T02c's boundary, so two statements that reach the
same constants still differ when the types differ. That boundary takes in the grammars and projections the
statement names and stops at the entries of `functions.txt`. T02c's
hash reader in `test/support/functions.ts` hashes the texts into
`proofs/heald/controls.txt`, one `<name> <hex digest>` line per control
in the required order, and `bun run proofs` fails unless it equals the
committed file. So a weakened statement fails, and so does an unchanged
statement whose projection or grammar changed. Extend T02c's files only
as far as this needs (a second entry point, say); keep their behavior on
`functions.txt` unchanged, and every T02c fixture keeps its verdict.

The stated blind spot: an edit to `Examples.lean` together with a
regenerated `controls.txt`, or with a matching edit to a required list,
passes the gate. Review of those three files catches it, as review of
`axioms-report.txt` does (design 11.2 says the same of `required.json`).

Fixtures, each a copy of `Examples.lean` changed at one anchor and run
under `--root`, each asserting its own message:
- `twin`: unchanged; reproduces `controls.txt` byte for byte;
- `deleted`: `R6_leftRecursion` removed;
- `renamed`: it renamed `R6_leftRecursion_renamed`;
- `vacuous`: it replaced by `theorem R6_leftRecursion : True := trivial`;
- `weakened`: its statement `cycleOf (check gR6) ≠ none`;
- `projection`: `cycleOf`'s body replaced by `fun _ => some [...]` with
  the same list, so the statement text and its `decide` proof are
  unchanged;
- `native`: its proof `by decide +native`;
- `extra_theorem`: a fifteenth public theorem;
- `unreached`: a definition nothing reaches;
- `kernel`: the re-check given R6's type with R7's value, through a
  fixture-mode argument of the tool, as `Identity.lean` takes `structures`.

### C3. The theorem list grows from twelve to twenty-six

`theorems.txt`, `Heald/Axioms.lean` and `axioms-report.txt` list the
twelve theorems of T02b, then the fourteen controls in ruling C1's
order. The gate's last line becomes `OK: own modules rebuilt, no
placeholders, 26 theorems in an unchanged axioms report without
sorryAx`. T02b's exactness checks keep every rule they enforce, now over
twenty-six names. `test/support/axioms.ts` reads the controls' names
from `controls-required.txt`, so the names have one source. Existing
tests change only as listed under "Rules".

### C4. Controls that wait, and why

- `Admissible` for `S -> a R`, `R -> ε | b`, the C1 grammar of 8.1, the
  grammar of 14.2 and a reduced JSON grammar: each needs H1, which is
  not proved.
- `Realized` for the last three: those grammars have no Lean
  definition. They arrive with their `Admissible` controls.
- A3n as the negative control for A4: A3n is itself an unproved
  proposition of `Spec.lean`, and its proof belongs to the tranche that
  proves it.

List these in the dossier as deferred controls, each with its reason.

### C5. Mutants to run and report

Run each mutant in a copy under `proofs/.tmp`. Never commit a mutant.
Restore the code and rerun after each one.
- M6 and M47, as probe 3. `decide` must report R6, and then R7, false.
- For each fixture of ruling C2, restore the defect it guards against
  and see the fixture fail by its own assertion. At least: the
  required-name, reachability, axioms and kernel checks each removed in
  turn (`deleted`, `unreached`, `native`, `kernel`), and a statement
  digest that omits the closure of the statement's constants
  (`projection`).

### C6. Records

- `proofs/heald/dossier/README.md` gets a "Controls" section: each of
  the fourteen with its design bullet and the hypothesis it shows can be
  met or fails; the deferred controls of ruling C4; `Examples.lean`,
  `controls.txt` and `controls-required.txt` in the "Files" table; and
  the count in `theorems.txt` changed to twenty-six. The statements
  table is unchanged, since controls are not claims.
- `docs/lean.md`: extend the closing section T02c added so that it also
  points to the dossier for the controls.
- `docs/backlog.md`, under "T02b and T02c": F8 answered by T02e, with
  this task's path; the deferred controls of ruling C4.

### C7. The Lean toolchain in the sandbox

As in T02b (its C8): the implementer's sandbox sees elan's toolchain.
The coordinator runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

Run every counterexample and report its result.

| Fact | Counterexample that must not pass |
| --- | --- |
| `controls.txt` is regenerated and compared on every run. | One changed hex digit in the committed file. |
| Each control is pinned by name and by statement. | A control deleted, renamed, replaced by `True`, weakened to `≠ none`, or kept with a projection that ignores its argument. |
| Each control stays within the agreed axioms and passes the kernel. | `decide +native`; R6's type paired with R7's proof. |
| `Heald.Examples` declares only the controls and what they reach. | An extra public theorem; an unreached definition. |
| R6 and R7 tell the M6 and M47 defects from the correct analysis. | M6 in `leftHeads`; M47 in `predict`. |
| The theorem list, `Axioms.lean` and the report hold the twelve, then the fourteen, in order. | A control missing from the report; two controls swapped in `theorems.txt`. |
| T02c's checks are unchanged in effect. | Any T02c fixture changing its verdict; `functions.txt` changing. |

## Task review

Not yet reviewed.

## Rules

- Never edit the design, `vision.md`, AGENTS.md, this task, T02a's,
  T02b's, T02c's or T02d's task, `docs/dependency-intake.md`,
  `docs/coordinator-checkpoint.md`, the vendored files under
  `.claude/skills/` and `tools/`, the approved modules
  (`Heald/Attr.lean` through `Heald/Spec.lean`),
  `Heald/Theorems/Laws.lean`, `functions.txt`,
  `functions-required.txt`, `approved-statements.json`,
  `placement.json`, `syntax-changes.md` or `generated.txt`. The sandbox
  denies AGENTS.md; anything it needs, such as its status paragraph,
  goes in the handoff for the coordinator.
- Existing tests change only in these places, and each keeps every
  failure it asserts:
  - `test/support/axioms.ts` and `test/docs/axioms.test.ts`: twelve
    becomes twenty-six (ruling C3). Messages that say "twelve" and
    fixture line numbers move with the list.
  - `proofs/check.sh`: the gate's expected last line, the two messages
    that say "twelve", the header, and the new stage, after the call to
    `proofs/functions.sh`.
  - `test/support/modules.ts` and `test/support/commands.ts`: the root
    imports, the expected files, the plans for `Heald/Examples.lean` and
    `Heald/Axioms.lean`, and the flat probe identifier `Examples`.
  - `test/docs/statements.test.ts:595`: the expected root import list.
  - `proofs/tools/Identity.lean`: `allModules` gains `Heald.Examples`,
    and its constant rule skips the constants of `Heald.Examples`, which
    ruling C2's check accounts for. Every identity fixture keeps its
    verdict.
  - `proofs/tools/Functions.lean` and `test/support/functions.ts`: only
    as ruling C2 allows.
  T02a's placement, `variable`-line and approved-text rules do not apply
  to `Heald/Examples.lean`. Its forbidden-token scan does.
- No `sorry`, `admit`, `native_decide`, `decide +native` or `axiom` in
  `proofs/heald`.
- Every new check fails closed as the "Input domain" section says. Each
  has a must-fail fixture that asserts its own message, a passing twin,
  and a mutant you ran (ruling C5).
- No lint-disable comments, type-checker suppressions, casts or
  non-null assertions to silence the compiler, skipped or focused tests,
  new allowlist entries, or loosened tests. If a rule blocks you, stop
  and report the line and the rule.
- Prose you write passes `bun run prose` with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass. `bun run proofs` regenerates and compares
  `functions.txt` and `controls.txt`, and the gate's last line counts 26
  theorems. Or the handoff is a blocked handoff (Input domain).
- The records of ruling C6 are updated.
- The handoff lists each mutant run with what it showed; how long
  `bun run proofs` takes; anything for AGENTS.md; and any file to
  delete.

## Appendix: the controls as probed

The required statements and the definitions they name. The proofs are
the ones that elaborated in probe 2.

```lean
import Heald.Parser

namespace Heald.Examples

abbrev G := Grammar Char Char Nat
abbrev CheckResult := Except (List (Refusal Char)) (Checked Char Char Nat)

def gR1 : G := { owner := 0, start := "S", rules := [("S", .pure 0), ("S", .pure 1)] }
def duplicatesOf : CheckResult → Option (List Name)
  | .error rs => rs.mapM fun | .duplicateRule r => some r | _ => none
  | .ok _ => none
theorem R1_duplicateRule : duplicatesOf (check gR1) = some ["S"] := by decide

def gR2 : G := { owner := 0, start := "S", rules := [("S", .ref 0 "X")] }
def undefinedOf : CheckResult → Option (Name × NodeId)
  | .error [.undefinedRule r n] => some (r, n)
  | _ => none
theorem R2_undefinedRule : undefinedOf (check gR2) = some ("X", ⟨"S", []⟩) := by decide

def gR3 : G := { owner := 0, start := "T", rules := [("S", .pure 0)] }
def startOf : CheckResult → Option Name
  | .error [.undefinedStart r] => some r
  | _ => none
theorem R3_undefinedStart : startOf (check gR3) = some "T" := by decide

def gR4 : G := { owner := 0, start := "S", rules := [("S", .alt [.term {'a'} (fun _ => 0), .alt []])] }
def nonproductiveOf : CheckResult → Option NodeId
  | .error [.nonproductive n] => some n
  | _ => none
theorem R4_nonproductive : nonproductiveOf (check gR4) = some ⟨"S", [1]⟩ := by decide

def gR5 : G := { owner := 0, start := "S", rules := [("S", .pure 0), ("U", .pure 1)] }
def unreachableOf : CheckResult → Option Name
  | .error [.unreachableRule r] => some r
  | _ => none
theorem R5_unreachableRule : unreachableOf (check gR5) = some "U" := by decide

def gR6 : G :=
  { owner := 0, start := "S",
    rules := [("S", .alt [.seq (fun _ _ => 0) (.ref 0 "A") (.seq (fun _ _ => 0) (.ref 0 "S") (.term {'x'} (fun _ => 0))),
                          .term {'y'} (fun _ => 0)]),
              ("A", .pure 0)] }
def cycleOf : CheckResult → Option (List NodeId)
  | .error [.leftRecursion c] => some c
  | _ => none
theorem R6_leftRecursion :
    cycleOf (check gR6) = some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩] := by decide

def gR7 : G := { owner := 0, start := "S", rules := [("S", .alt [.pure 1, .pure 2])] }
def followConflictOf : CheckResult → Option (NodeId × Nat × Nat × Finset (Option Char))
  | .error [.conflict n i j .followFollow shared none] => some (n, i, j, shared)
  | _ => none
theorem R7_conflict : followConflictOf (check gR7) = some (⟨"S", []⟩, 0, 1, {none}) := by decide

def gR8 : G := { owner := 0, start := "S", rules := [("S", .alt [.ref 1 "S", .pure 0])] }
def foreignOf : CheckResult → Option (Name × NodeId)
  | .error [.foreignReference r n] => some (r, n)
  | _ => none
theorem R8_foreignReference : foreignOf (check gR8) = some ("S", ⟨"S", [0]⟩) := by decide

def gX : Lowered Char Char Nat := ⟨[(⟨"S", []⟩, .star (fun _ => 0) ⟨"X", []⟩)], ⟨"S", []⟩⟩

theorem Closed_A2r :
    gX.WF ∧ ¬ gX.Closed ∧ reachable gX ⟨"X", []⟩ = false ∧ ReachableSpec gX ⟨"X", []⟩ := by
  refine ⟨by change gX.ids.Nodup; decide, ?_, by decide, ?_⟩
  · rintro ⟨_, h⟩
    exact absurd (h ⟨⟨"S", []⟩, 1, [.nonterminal ⟨"X", []⟩, .nonterminal ⟨"S", []⟩]⟩
      (List.mem_cons_of_mem _ List.mem_cons_self) ⟨"X", []⟩ List.mem_cons_self)
      (by change ¬ (⟨"X", []⟩ : NodeId) ∈ [⟨"S", []⟩]; decide)
  · have r1 : (⟨⟨"S", []⟩, [Symbol.nonterminal ⟨"X", []⟩, Symbol.nonterminal ⟨"S", []⟩]⟩ :
        ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
      apply Finset.mem_union_left; apply Finset.mem_insert_of_mem; apply Finset.mem_singleton_self
    exact ⟨[], [Symbol.nonterminal ⟨"S", []⟩],
      Relation.ReflTransGen.single ⟨_, r1, ContextFreeRule.Rewrites.input_output⟩⟩

theorem Closed_A5 :
    gX.WF ∧ ¬ gX.Closed ∧ AllProductive gX ∧ follow gX ⟨"X", []⟩ = ∅ ∧
      FollowSpec gX ⟨"X", []⟩ none := by
  have r0 : (⟨⟨"S", []⟩, []⟩ : ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
    apply Finset.mem_union_left; apply Finset.mem_insert_self
  have r1 : (⟨⟨"S", []⟩, [Symbol.nonterminal ⟨"X", []⟩, Symbol.nonterminal ⟨"S", []⟩]⟩ :
      ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
    apply Finset.mem_union_left; apply Finset.mem_insert_of_mem; apply Finset.mem_singleton_self
  refine ⟨by change gX.ids.Nodup; decide, ?_, ?_, by decide, ?_⟩
  · rintro ⟨_, h⟩
    exact absurd (h ⟨⟨"S", []⟩, 1, [.nonterminal ⟨"X", []⟩, .nonterminal ⟨"S", []⟩]⟩
      (List.mem_cons_of_mem _ List.mem_cons_self) ⟨"X", []⟩ List.mem_cons_self)
      (by change ¬ (⟨"X", []⟩ : NodeId) ∈ [⟨"S", []⟩]; decide)
  · intro n hn
    change n ∈ [⟨"S", []⟩] at hn
    rcases List.mem_singleton.mp hn with rfl
    exact ⟨[], Relation.ReflTransGen.single ⟨_, r0, ContextFreeRule.Rewrites.input_output⟩⟩
  · refine ⟨[], Relation.ReflTransGen.tail
      (Relation.ReflTransGen.single ⟨_, r1, ContextFreeRule.Rewrites.input_output⟩) ⟨_, r0, ?_⟩⟩
    exact @ContextFreeRule.Rewrites.append_left _ _ _ _ _
      (ContextFreeRule.Rewrites.input_output (r := (⟨⟨"S", []⟩, []⟩ : ContextFreeRule Char NodeId)))
      [Symbol.nonterminal ⟨"X", []⟩]

def gAR : G :=
  { owner := 0, start := "S",
    rules := [("S", .seq (fun _ r => r) (.term {'a'} (fun _ => 0)) (.ref 0 "R")),
              ("R", .alt [.pure 1, .term {'b'} (fun _ => 2)])] }
def valueOf (g : G) (w : List Char) : Option Nat :=
  match check g with
  | .ok c => match parse c id w with
    | .ok _ v => some v
    | _ => none
  | .error _ => none
theorem P2_values_differ : valueOf gAR ['a'] = some 1 ∧ valueOf gAR ['a', 'b'] = some 2 := by
  decide +kernel
def expectedSetOf (g : G) (p : List Char) : Option (Finset (Option Char)) :=
  match check g with
  | .ok c => match expectedNext c id p with
    | .ok E => some E.set
    | _ => none
  | .error _ => none
theorem P5_end_and_terminal : expectedSetOf gAR ['a'] = some {none, some 'b'} := by decide +kernel

theorem Realized_identity : (lower gAR).Realized id := fun _ _ _ _ k _ => ⟨k, rfl⟩

def gUnit : Grammar Unit Char Nat := { owner := 0, start := "S", rules := [("S", .term {'b'} (fun _ => 0))] }
theorem Realized_unit : ¬ (lower gUnit).Realized (fun _ => 'a') := by
  intro h
  obtain ⟨_, ht⟩ := h ⟨"S", []⟩ {'b'} (fun _ => 0) rfl 'b' (by decide)
  change 'a' = 'b' at ht
  exact absurd ht (by decide)

end Heald.Examples
```
