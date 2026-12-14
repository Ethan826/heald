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
theorems with their full signatures (design ruling 14, C14, R4). This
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
  syntax-only change (C14: a renamed library function, a `decide` the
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

### C2. Where each block goes

Each Statement block goes in the file its `-- Statement.` line names,
under `proofs/heald/Heald/`, with `proofs/heald/Heald.lean` importing
every module. Definitions are written as definitions. Theorems are
written as named propositions, as the design's section 10 introduction
says: `def G1 : Prop := ...` in `Heald/Spec.lean` (skill `proof-dossier`,
section 7). The proposition's text is the theorem's statement, unchanged.
Lean's own definitions in the blocks keep their `@[heald_exec]` marks.
Define that attribute in `proofs/heald`, with a doc comment saying what
it marks (the correspondence inventory of 11.2).

### C3. The approval text is checked against the Lean sources

Add `test/docs/statements.test.ts`. It reads the design, extracts every
Lean block whose first line starts `-- Statement.`, and requires each
declaration in it to appear in `proofs/heald` exactly. The only
exceptions are:

- the mechanical rewrite of a theorem into a named proposition (C2),
  which the test applies itself, by a rule stated in the test's header;
- the syntax-only changes listed in `proofs/heald/dossier/syntax-changes.md`,
  each with the block, the text before and after, and the reason.

The test must fail on an edited definition body, a dropped declaration,
a changed theorem statement, and a change missing from the list. It
must also fail if it finds fewer than the 13 blocks. Give it must-fail
fixtures in the style of the repository's other gate tests, and say in
its header what it cannot see. This test is the link between the text
the owner approved and the code the proofs are about.

### C4. The inventory file

Write `proofs/heald/functions.txt` with every `@[heald_exec]`
definition in it, and check it from Lean: a small Lean script, run by
`proofs/check.sh`, prints the definitions marked with the attribute, and
the check fails unless that list equals `functions.txt` and equals the
two tables in the design's section 10 introduction. The TypeScript side
of this gate is T07's.

### C5. The first theorems

Prove L7, L9 and L13 as theorems, against the Statement text, in the
module the design places them in. They are the first entries in
`proofs/heald/theorems.txt` and the axioms report. Every other theorem
of section 10 stays a named proposition in this tranche. Add the
negative controls of the design's 10.8 that need no proof.

### C6. The gate on `proofs/heald`

Remove the proof bootstrap exception from `proofs/check.sh`, so that
`bun run proofs` runs `check-axioms.sh` on `proofs/heald` (source
directory `Heald`, axioms file `Heald/Axioms.lean`, `axioms-report.txt`,
`theorems.txt`), as the script's header already describes. Write the
axioms file and commit the report the gate generates.

### C7. The `lake` shim

The owner chose the shim (design section 19, Q7). A bare `lake clean`
deletes every package's build: the skills repository checked this, and
`lake help clean` says so (design 11.4). Add `proofs/bin/lake` and its
check exactly as the design's 11.4 steps 2 and 3 describe, including
the recovery of an interrupted run, the failure when both directories
exist, and the must-fail fixture that never touches the real Mathlib.
Its header says to remove it when the skills repository's
`check-axioms.sh` cleans only the root package. That fix is due in
skills v2.2.0, which will also retire the `mktemp` shim.

### C8. CI

Add the CI step of 11.4 step 4: `lake exe cache get` in `proofs/heald`
before `bun run verify`. You cannot run CI. The coordinator checks it
after the push.

### C9. Records

- Add an intake record for Mathlib to `docs/dependency-intake.md`
  that gives every entry of `lake-manifest.json` with its commit, and the
  staging facts in this task.
- Add a backlog entry for the skills repository's root-only clean.
- Start the proof dossier under `proofs/heald/dossier/`, with the
  syntax-change list and the status of every statement (proposed, or
  proved for L7, L9 and L13). It also states the gap between the model
  and the code, as the design's 11.7 does.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| Every Statement block is in the Lean sources as approved. | A definition body edited to make it elaborate, with no entry in the syntax-change list; a theorem statement weakened; a block left out. |
| The statement test sees every block. | A test that passes after the design loses a block, or that finds 12. |
| Every theorem of section 10 except L7, L9 and L13 is a named proposition, and nothing is proved with `sorry`, `admit` or an added axiom. | A `theorem` with `sorry`; a proposition replaced by `True`; an `axiom` introduced to close a proof. |
| The axioms gate runs on `proofs/heald` and its report is committed. | `bun run proofs` still printing SKIP for `proofs/heald`. |
| `functions.txt` equals the Lean attribute's list and the design's tables. | A definition marked `@[heald_exec]` that is missing from the file, or listed but unmarked. |
| The `lake` shim keeps Mathlib through the clean and heald is rebuilt. | A run after which `Heald.olean` is older than the marker; a run that rebuilds Mathlib; the must-fail fixture passing. |
| A syntax-only change is recorded with its reason. | A renamed function with no entry, or an entry with no reason. |
| A change of meaning is reported and left unmade. | Any edit to what a definition computes or a statement says, made in this tranche. |

## Rules

- Never edit the design, `vision.md`, this task, the vendored files
  under `.claude/skills/` or `tools/`, or the three staged project files.
- Never fetch anything. The sandbox has no network.
- No `sorry`, `admit`, `native_decide` or new `axiom` anywhere in
  `proofs/heald`. The axioms gate fails on them.
- No lint-disable comments and no loosened tests.
- Prose you write passes the prose gate with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass. `bun run proofs` runs the gate on `proofs/heald` with
  L7, L9 and L13 in the report.
- The handoff lists every syntax-only change, any block that needed a
  change of meaning (reported and left unmade), and the time a clean
  `bun run proofs` takes.
