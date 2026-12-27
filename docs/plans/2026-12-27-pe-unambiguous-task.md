# P-e: an accepted grammar is unambiguous

## Task

Add the proof of one approved statement of `proofs/heald/Heald/Spec.lean` to
`proofs/heald/Heald/Theorems/Tables.lean`, and register it with the proofs check.

`U1_unambiguous_holds` proves `U1_unambiguous`: in an admissible grammar, two
trees that a node derives from the same tokens are equal. By H1, that covers every
grammar that `check` accepts.

It is a theorem about the Lean definitions. For the TypeScript, K7 counts the trees
of short words from the start node of accepted generated grammars, while U1 speaks of
every node. Nothing compares TypeScript with
Lean yet.

Read AGENTS.md; `Lowered.lean`, `Mathlib.lean`, `Spec.lean`,
`Theorems/Lowering.lean` and `Theorems/Tables.lean` in `proofs/heald/Heald`; the
dossier's README; task P-d (`docs/plans/2026-12-27-pd-check-proofs-task.md`),
which this follows; and the skill `proof-dossier`.

### What the coordinator tried on 2026-12-27

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-27-pe-unambiguous.patch`. In a copy of the repository with the
patch applied, `bun run proofs`, `bun run check` and the tests under `test/docs`
passed. Lean reports `propext`, `Classical.choice` and `Quot.sound`.

How the proof goes:

- In an admissible grammar every node is reachable (`all_reachable`). Its rules'
  roots are, by the definition, and reach passes from a node to those that its
  productions name (`lower_named`).
- `Before g n z` says that the start derives some string, then `n`, then the kinds
  `z`. It passes from a node to the parts of its productions, with what the later
  parts derive put before `z`.
- When a production derives what comes next, the next lookahead predicts it
  (`predicts_next`). An admissible grammar has no lookahead that predicts two
  alternatives of a node. So two trees that read one input from the same place
  take the same alternative there.
- `tree_unique` is the induction, on the first tree. It speaks of the rest of the
  input after each tree, since the parts of two sequences could end at different
  places. It shows that they end at the same one.
- For a node and a word alone, some string can come after the node, because it is
  reachable and every node is productive. The theorem uses one such string for
  both trees.

## Input domain

- The statement is fixed, and so is every approved definition. What
  `Tables.lean` holds today does not change. The patch only adds to it.
- The worktree has Bun, `node_modules`, the Lean toolchain and every
  Lean dependency already built, and no network. The coordinator sets
  `ELAN_HOME` and confirms before the launch that Lean answers there. If
  Lean does not start, report its message and stop. Never touch
  `proofs/heald/.lake/packages`.
- Never start two runs of `bun run proofs` at once.
- In Codex's sandbox `bun run test` exits 1 with exactly five failures, all
  in `test/ci-workflow.test.ts` with `ReferenceError: Bun is not defined`, and
  never reaches the Node phase (`docs/backlog.md`). The sandbox keeps those
  tests from working. Do not work around them, change no script or test for
  them, list them in the handoff as not verified, and do not mark the work
  incomplete for them. CI decides on the whole suite. Any other failure is a
  real one.

## Rulings (coordinator, 2026-12-27; all settled)

### C1. The patch is applied as it is

From the worktree's root, run
`git apply docs/plans/2026-12-27-pe-unambiguous.patch`. If git refuses, quote its
message and stop. Then read every changed file against this task. A shorter proof
or a different style is not a finding. A false statement in a comment, a helper
that nothing uses, a count that no longer holds, or a change this task does not
name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| `Theorems/Tables.lean` | 10 private helpers and the theorem, after H3k |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `Identity.lean`, `axioms.test.ts` | the theorem, after H3k and before `Heald.Admissible.sound` |
| `test/support/proofs.ts` | the 11 declarations, in file order |
| `proofs/check.sh` | 55 theorems in place of 54, twice |
| `generated.txt` | one row, `Heald.Admissible.congr_simp` |
| `parsed/` | Lean's parses of `Tables.lean` and `Axioms.lean` |

### C3. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that P-e proved U1 in `Heald/Theorems/Tables.lean`. The
  theorems of the proof modules are on lines 1 to 32 of the report, the accessors
  on lines 33 to 41 and the controls on lines 42 to 55. In the table of accessors
  each of the nine report lines goes up by one.
- U1 depends on `propext`, `Classical.choice` and `Quot.sound`, as the coordinator
  traced with `#print axioms` on 2026-12-27. Its statement uses `Admissible`, which
  already depends on all three.
- The row of U1 becomes derived and proved, in the form of A4's row, with report
  line 32. It keeps its nearest published source and its example `S -> a | a b`,
  which separates U1 from its converse: the grammar is not admissible, and what U1
  concludes holds of it, for every kind function, node and word. It gains two more
  examples. `docs/plans/2026-12-27-pe-witnesses.lean` proves all three:
  - `S -> a R`, `R -> ε | b` is admissible, and `ab` has one tree, so the theorem
    is about something.
  - `S -> a | a` is not admissible, and `a` has two trees. `S -> E*`, `E -> ε` is
    not admissible, and the empty word has more than one. So U1 needs its
    condition. Do not write that left recursion alone causes the second, since end of
    input also predicts both another turn and the stop.
- A sentence names that file beside P-d's.

Change no other row. If the prose gate stops on a row that this task does not
name, report its message and leave the row.

The skill `humanized-prose-review`, which AGENTS.md asks for on a README, is not
in the worktree. The coordinator runs that review after the handoff, so it is not
the implementer's.

## Not here

- Every theorem about the parser.
- Any change to a statement, to `Heald/Examples.lean`, `src/`, the design,
  AGENTS.md, `docs/backlog.md`, vendored files or lint configuration. The
  coordinator updates the records at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| The theorem proves the approved statement itself. | The identity check, against the named proposition. |
| The proof has no gap. | Lean's kernel checks it in the build. The source scan refuses `sorry` and `admit`, and the vendored gate refuses `sorryAx` in the report that Lean makes anew. The new report must equal `axioms-report.txt` byte for byte. |
| It rests on no other axiom. | `test/support/axioms.ts` refuses a report with an axiom outside the agreed three, also when it equals the committed one. |
| Every public theorem in the sources is listed and reported. | The vendored gate, which reads the theorems back from Lean. |
| Each module holds the listed commands and no other. | The commands stage and `statements.test.ts`, by `test/support/proofs.ts`. |
| Every constant Lean made is approved, a helper or listed. | The identity check, by `generated.txt`. |
| The parses are Lean's own. | The parse stage, byte for byte. |
| The approved definitions are as they were. | `statements.test.ts`, against the approved blocks. |

After the handoff the coordinator plants these faults in copies, and requires the
stated check to fail:

| Fault | Caught by |
| --- | --- |
| the theorem left out of each table | the check that reads that table |
| the theorem left out of the list, the axioms file and the report at once | the vendored gate run by itself, since `proofs/check.sh` stops earlier, at its own list |
| the theorem stated with its proposition unfolded; a `sorry` | the identity check; the source scan |
| a private theorem that `proofs.ts` does not list | the commands stage |
| the new row removed from `generated.txt` | the identity check |
| one space added to a committed parse | the byte comparison |
| a fourth axiom added to the report and to `axioms-report.txt` alike | `axioms.ts` |
| in `Spec.lean`, `Admissible` without `ll1`, `productive`, `reachable` or `noLeftRec`; and U1 without `hG` | the statements test, for each |

A missing run of these is not a finding against the implementer.

The last row shows that an approved definition cannot change unseen. It does not show
that U1 needs each field. The coordinator built each edit on 2026-12-27. H1's proof
stops for each of the four fields. U1's proof stops without `ll1`, `productive`,
`reachable` or `hG`, and it never reads `noLeftRec`.

The build does not compile the witnesses. The coordinator checks that file in Lean on
the handoff's tree, as its first comment says.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in the patch.
- Put the evidence into the handoff itself. A file in a scratch folder is
  deleted when the session step ends.

## Done when

- After the last edit to the dossier, `bun run check`, `bun run proofs`,
  `bun --bun vitest run test/docs` and `bun run test` run as written. The first
  three pass. The last passes but for the five tests named above.
- The handoff lists every file changed, says that the patch applied as it
  is, and reports anything in C2 or C3 that did not hold as written.

## Task review

Codex reviewed the task on 2026-12-27 and had six minor findings. All six are taken:

- F1: the witness for `S -> a | a b` covered the start node and one kind function.
  It now covers all of them.
- F2: K7 counts trees from the start node, and the task says so.
- F3: the row on gaps names the kernel and the refusal of `sorryAx`.
- F4: the vendored gate is run by itself on the triple omission.
- F5: the faults in `Admissible` are about the definition, and the task says which
  proofs read which fields. A comment in the witnesses blamed left recursion alone,
  which was false, and is corrected.
- F6: the coordinator compiles the witnesses on the handoff's tree.
