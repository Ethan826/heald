# T02: the Lean project and the approved statements

## Task

Create heald's Lean project, `proofs/heald`, and elaborate every Lean
block of the design that is headed `-- Statement.` against pinned
Mathlib, verbatim, before any proof of the design's main theorems. Then
prove the three laws that need no algorithm, so that the axioms gate
has real theorems to check. This is tranche T02 of the approved design,
`docs/plans/2026-12-13-heald-design.md` (section 17, row T02). Read the
design's sections 10 and 11.4 in full, section 15.3 for the negative
controls, AGENTS.md, and the skill `proof-dossier`.

The owner approved the design on 2026-12-13, and with it the Statement
blocks of section 10 as exact text: definitions with their bodies, and
theorems with their full signatures (design ruling 14, design task
ruling C14, session ruling R4). This
tranche's job is to make that text compile as written. It is not to
improve it.

The project files are staged and committed (ruling C1 below):
`proofs/heald/lakefile.toml`, `proofs/heald/lean-toolchain` and
`proofs/heald/lake-manifest.json`. Mathlib at tag `v4.35.0` (commit
`56a005855ea17e0b0958f73ec801ae140b0a1679`) and its eight dependencies
are in `proofs/heald/.lake/packages`, ignored by git, 7.2 GB, fetched by
the coordinator outside the sandbox. The sandbox has no network: never
run `lake update`, `lake exe cache get` or anything else that fetches.
On this machine, a file importing
`Mathlib.Computability.ContextFreeGrammar` elaborates in about seven
seconds.

## Input domain

- The 13 Lean code blocks in the design's section 10, each starting with
  a line `-- Statement.` that names its target file. Those blocks, and
  only those, are the approval text. Blocks or comments headed
  "Sketch" are not.
- Lean 4.35.0 and the pinned Mathlib, as staged. No other dependency.

Outside the domain:
- A Statement block that does not elaborate as written. Apply only a
  syntax-only change (design task ruling C14: a renamed library function, a `decide` the
  elaborator needs, a termination hint, an implicit argument made
  explicit), and record it. If a block cannot be made to elaborate
  without changing what a definition computes or what a statement
  means, stop and report it in the handoff, with the block, the error
  and the smallest change of meaning that would fix it. Never make that
  change. It goes to the owner.
- A proof of L7, L9 or L13 that seems to need a change to a definition.
  Stop and report it, as above.

## Rulings (coordinator, 2026-12-13; all settled)

### C1. The staged files are committed already

The design (11.4, step 1) leaves the three staged files uncommitted for
T02 to commit. The coordinator committed them instead, byte for byte as
staged, before this session, because a session opens on a clean tree.
Do not change them. The executable `heald-runner` is T05's.

### C2. Where each declaration goes, and how a theorem becomes a proposition

The design's module table (10.1) assigns every declaration a module, and
where a block's `-- Statement.` line names two files, or names a group of
theorems with no file, the table decides:

- Definitions go to the module 10.1 lists them in. Blocks 2 and 4 of the
  approval baseline (C3) split between the modules their header names;
  `Sym`, `Prod`, `prods`, `Closed` and `Realized` go to `Heald/Lowered.lean`
  as 10.1 says, even where a block header names another file.
- Every theorem signature, in blocks 3, 11 and 12 and anywhere else, goes
  to `Heald/Spec.lean` as a named proposition.
- Modules import in this order: `Attr`, `Grammar`, `Lowered`, `Mathlib`,
  `Analysis`, `Parser`, `Spec`, then `Theorems/*` and `Examples`.
  `Heald.lean` imports every module. A block's `variable` lines go, as
  written, into each module that receives its declarations.
- Record the map from each approved declaration to its module in
  `proofs/heald/dossier/declarations.json`; the statement test (C3)
  reads it.

The proposition rule, applied mechanically and stated in the test's
header: an approved `theorem N binders : P` (with any proof text after
`:=` in the block dropped) becomes `def N : Prop := ∀ binders', P`, where
`binders'` is the block's `variable` binders that `P` or `binders` uses,
in the order the block declares them, followed by `binders` unchanged.
A proof is a separate theorem named `N_holds` of type `N`. Lean's own
definitions in the blocks keep their `@[heald_exec]` marks; the attribute
is declared in `Heald/Attr.lean` with a doc comment saying what it marks
(the correspondence inventory of 11.2).

### C3. The approval text is checked against the Lean sources

The coordinator committed the approval baseline,
`proofs/heald/dossier/approved-statements.json`: the 13 Statement blocks
of the design exactly as the owner approved them at commit `273371e`,
each with its index, header line, line count and SHA-256. Do not edit it.

Add `test/docs/statements.test.ts`. It:

- extracts every fenced `lean` block of the design whose first line
  starts `-- Statement.`, and fails unless the list matches the baseline
  exactly, in count and order and in every header and hash: a block edited,
  added, removed, duplicated or reordered in the design fails, even when
  a matching edit is made in Lean;
- parses each baseline block into declarations and fails unless each
  appears, as a declaration (never inside a comment or a string), in
  the module `declarations.json` assigns it, with its text equal to the
  approved text after the C2 proposition rule and the listed syntax
  changes;
- reads `proofs/heald/dossier/syntax-changes.md`, where each entry gives
  its block, its declaration, the exact text before and after, and the
  reason; and fails on an entry whose "before" text is not in that
  declaration, matches more than once, or is never applied, and on any
  difference between approved and Lean text that no entry covers;
- fails on an empty or unreadable design, baseline or map.

Give each failure a must-fail fixture outside `proofs/heald/Heald/`
(the gate builds every module under `Heald/`). The test's header says
what it cannot see: whether a listed change alters meaning. That is a
review obligation (C10), never the test's.

### C4. The inventory of executable definitions, with digests

Write `proofs/heald/functions.txt`. A Lean script that `proofs/check.sh`
runs after the gate's clean build prints every definition marked
`@[heald_exec]` with a digest of its definition, as the design's 11.2
specifies for the Lean side. The check fails unless:

- the printed names equal `functions.txt` and equal the names in the two
  tables of the design's section 10 introduction;
- each printed digest equals the one recorded in `functions.txt`, so a
  definition changed with its name kept is caught.

Fixtures: a mark and its `functions.txt` line removed together while the
design row stays; a definition body changed while its name and recorded
digest stay. The TypeScript side of the correspondence is T07's.

### C5. The first theorems, and nothing else proved

Prove `L7_alt_comm`, `L9_alt_unit` and `L13_label` as
`L7_alt_comm_holds`, `L9_alt_unit_holds` and `L13_label_holds`, in
`Heald/Theorems/Laws.lean`, against the propositions of C2. These three,
and only these, are `theorems.txt` and the axioms report. Every other
approved theorem stays a named proposition with no proof.

### C6. The gate on `proofs/heald`, with heald's own checks

Remove the proof bootstrap exception from `proofs/check.sh`, so that
`bun run proofs` runs `check-axioms.sh` on `proofs/heald` (source
directory `Heald`, axioms file `Heald/Axioms.lean`, `axioms-report.txt`,
`theorems.txt`). Commit the report the gate generates. The vendored gate
compares the theorem inventory and the report and scans for `sorry` and
`admit` only, so `proofs/check.sh` adds heald's own checks, each with a
must-fail fixture outside `Heald/`:

- `theorems.txt` holds exactly the three names of C5: a fourth proof, or
  one missing, fails;
- no `axiom` declaration and no `native_decide` anywhere under `Heald/`;
- a report changed by hand (stale) fails on `proofs/heald` itself, not
  only on the existing `Extra` fixture.

### C7. The kernel-evaluated controls due now

`Heald/Examples.lean` has, as `example`s closed by `decide` or `rfl`
(never `native_decide`), the controls of the design's 10.8 that need no
theorem:

- `check` returns refusal R1, R2, R3, R4, R5, R6, R7 and R8, each on its
  own small grammar, exactly;
- for the lowered form whose only node is the start `S = star f X`,
  with no node `X`: `reachable g X = false` and `follow g X = ∅`;
- `check` succeeds on `S -> a R`, `R -> ε | b`, on the grammar of the
  design's section 8.1, on the grammar of worked example 14.2, and on a reduced
  JSON grammar.

The halves of 10.8 that need a theorem (applying H1, the derivations
`S ⇒ X S ⇒ X`, P2's and P5's non-triviality, `Realized` with P5t and G4)
are pending; the dossier lists each.

### C8. The `lake` shim

The owner chose the shim (design section 19, Q7). A bare `lake clean`
deletes every package's build: the skills repository checked this, and
`lake help clean` says so (design 11.4). Add `proofs/bin/lake` and its
check as 11.4 steps 2 and 3 describe, with these witnesses, since a
fresh `Heald.olean` and present Mathlib files do not by themselves show
that the root was cleaned and the dependencies kept:

- before the gate, `proofs/check.sh` records a checksum of one compiled
  Mathlib file and plants a stale file in heald's own build output;
  after the gate, the Mathlib checksum must be unchanged and the stale
  file gone;
- fixtures, on a copy of a package directory that holds only marker
  files (never the real Mathlib): a shim that skips the move fails the
  preservation check, for that reason; an interrupted run's kept
  directory is restored; both directories present fails with both
  paths; a failing underlying `lake clean` fails and still restores the
  packages.

Keep the `Clean`, `Sorry` and `Extra` fixtures failing for their present
reasons through the new `PATH`. The shim's header says to remove it when
the skills repository's `check-axioms.sh` cleans only the root package,
which is due in skills v2.2.0, as is the end of the `mktemp` shim.

### C9. CI

Add the CI step of 11.4 step 4: `lake exe cache get` in `proofs/heald`
before `bun run verify`. You cannot run CI. The coordinator checks it
after the push and confirms that `axioms-report.txt` is tracked.

### C10. Records, and the blocked handoff

- Add an intake record for Mathlib to `docs/dependency-intake.md` with
  every entry of `lake-manifest.json` and its commit, and the staging
  facts: `lake update` (70 seconds; it also fetched the 9,031 cache
  files), `lake exe cache get` ("No files to download"), 7.2 GB in
  `.lake/packages`, nine packages, Mathlib at `56a0058`.
- Add a backlog entry for the skills repository's root-only clean.
- Start the proof dossier under `proofs/heald/dossier/`: the
  syntax-change list; every approved theorem signature as its own row
  (all 56, including `G1L`, which the design's status table folds into
  G1), each with its provenance label and its proof status (proved for
  the three laws, proposed for the rest); each axiom the report lists,
  with why it appears; and the gap between the model and the code, as
  the design's 11.7 states it, with the TypeScript checks still to come.
- Whether a syntax-only change alters meaning is a review obligation:
  each reviewer reads every entry of `syntax-changes.md` and its
  declaration.
- If a block needs a change of meaning, make no such change. Finish
  everything else, leave that block's declarations as close to approved
  as Lean allows without changing meaning, and if the gate cannot pass
  as a result, end with a blocked handoff: the block, the error, the
  smallest change of meaning that would fix it, and which checks fail
  only because of it. The coordinator takes that to the owner.

### C11. The Lean toolchain in the sandbox

The second sandbox probe ran `bun run proofs` in the editing profile on
2026-12-13: the gate fixtures, which need Lean 4.35.0, built there, so
elan's toolchain is visible to the implementer. A Codex reviewer's
profile cannot see it (design task C13); the coordinator's owner check
after each step runs the gate outside the sandbox and records the
result for reviewers.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| Every approved declaration is in its assigned module, as approved. | A body edited with no syntax-change entry; a theorem statement weakened; a declaration only in a comment; a declaration in the wrong module. |
| The design still matches the approval baseline. | A Statement block edited, added, removed, duplicated or reordered in the design, even with a matching edit in Lean. |
| Syntax-change entries are exact. | An entry with no reason, a "before" text that matches twice or nowhere, an entry never applied, an entry applied outside its declaration. |
| Exactly L7, L9 and L13 are proved; nothing else is. | A fourth proof; a missing law; a proposition replaced by `True`; `sorry`, `admit`, `native_decide` or an `axiom` under `Heald/`. |
| The gate runs on `proofs/heald` and its report is current. | `bun run proofs` printing SKIP for `proofs/heald`; a hand-edited report passing. |
| The inventory and digests agree with Lean and the design. | A mark removed with its `functions.txt` line while the design row stays; a body changed with its name and digest kept. |
| The kernel controls of C7 hold. | Any refusal R1 to R8 returned on the wrong grammar, or a control closed by `native_decide`. |
| The shim keeps Mathlib and cleans heald. | A changed Mathlib checksum; the planted stale file surviving; a skip-move shim, an interrupted run, both directories present, or a failing clean handled wrongly. |
| A change of meaning is reported and left unmade. | Any edit to what a definition computes or a statement says, made in this tranche. |

## Task review

Codex reviewed the first version (`mxmod511-dgexkd`) and asked for
changes. F1: C10 (staging facts) and C11. F2: C2. F3: C4. F4: C7. F5:
C10. F6: C3. F7: C5 and C6. F8: C8. F9: C10.

## Rules

- Never edit the design, `vision.md`, this task, the vendored files
  under `.claude/skills/` or `tools/`, the three staged project files, or
  `proofs/heald/dossier/approved-statements.json`.
- Never fetch anything. The sandbox has no network.
- No `sorry`, `admit`, `native_decide` or new `axiom` anywhere in
  `proofs/heald`. The axioms gate fails on them.
- No lint-disable comments and no loosened tests.
- Prose you write passes the prose gate with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass. `bun run proofs` runs the gate on `proofs/heald` with
  L7, L9 and L13 in the report. Or the handoff is a blocked handoff (C10).
- The handoff lists every syntax-only change, any block that needed a
  change of meaning (reported and left unmade), and the time a clean
  `bun run proofs` takes.
