# P-f: the parser never gets stuck, and is sound and complete

## Task

Add the proofs of five approved statements of `proofs/heald/Heald/Spec.lean` to
`proofs/heald/Heald/Theorems/Tables.lean`, and register them with the proofs check. For
every grammar that `check` accepts:

- `P2_parse_sound_holds`: a tree that `parse` gives derives the whole input from
  the start, and the value beside it is that tree's value.
- `P1_parse_not_stuck_holds`: `parse` never gives `stuck`.
- `P1f_fuel_holds`: with any fuel from `fuelFor` up, the run gives the same result.
- `P1p_prefix_not_stuck_holds`: `expectedNext` never gives `stuck`.
- `P3_parse_complete_holds`: when a tree derives the input from the start, `parse` gives
  that tree, with a value.

These are theorems about the Lean definitions. heald has no parser in TypeScript yet. T06
writes it, and extends T05's comparison to it.

Read AGENTS.md; `Lowered.lean`, `Analysis.lean`, `Parser.lean`, `Spec.lean` and
`Theorems/Tables.lean` in `proofs/heald/Heald`; the dossier's README; task P-e
(`docs/plans/2026-12-27-pe-unambiguous-task.md`), which this follows; and the skill
`proof-dossier`.

### What the coordinator tried on 2026-12-28

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-28-pf-parser.patch`. In a copy of the repository with the patch applied,
`bun run proofs`, `bun run check` and the tests under `test/docs` passed. Lean reports
`propext`, `Classical.choice` and `Quot.sound` for each of the five.

How the proofs go:

- `Ready` collects what the parser's proofs use of a checked grammar. It is admissible, its
  tables answer as the analysis does, and each nullable node has a valid empty tree
  (`epsilon_rounds`).
- Each step that goes on is one of four moves (`move_of_step`).
- `Good` says that the entries left on the stack can still build one valid tree of the start.
  Every move keeps it, so no step is stuck (`step_good`).
- `bound` is a number that every move lowers (`bound_move`): the height of the stack, and
  3 times the sum of what the unread tokens may cost and the rank of the node that
  accepts the lookahead. A left call lowers the rank, since an accepted grammar has no left
  cycle. The bound at the start is below the fuel (`bound_init`). P1, P1f and P1p follow.
- `Finish` says that the stack can read the rest of the input and leave one tree. P2 follows
  it backward through each move, and P3 forward. `Placed` gives P3 what FOLLOW
  allows after each entry, and U1 settles the tree of an empty completion.

The proofs were first written as a module of their own. Joined to `Tables.lean`, the lemmas
they share with the analysis stay private. Three forms were changed for the gates. `rank` counts
with the table `leftReach` and not with a classical choice, since `proofs.ts` allows no
noncomputable definition. `Ready` is an inductive proposition with a lemma for each part, since
it allows no structure. And `Good`, `need`, `symsOf` and `Placed` are folds over the stack,
since Lean gives a recursive definition an unsafe copy, which the identity check refuses.

## Input domain

- The statements are fixed, and so is every approved definition. What `Tables.lean` holds
  today does not change. The patch only adds to it.
- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean dependency
  already built, and no network. The coordinator sets `ELAN_HOME` and confirms before the
  launch that Lean answers there. If Lean does not start, report its message and stop. Never
  touch `proofs/heald/.lake/packages`.
- Never start two runs of `bun run proofs` at once.

## Rulings (coordinator, 2026-12-28; all settled)

### C1. The patch is applied as it is

From the worktree's root, run `git apply docs/plans/2026-12-28-pf-parser.patch`. If git
refuses, quote its message and stop. Then read every changed file against this task. A
shorter proof or a different style is not a finding. A false statement in a comment, a helper
that nothing uses, a count that no longer holds, or a change this task does not name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| `Theorems/Tables.lean` | 63 private helpers and the five theorems, after U1 |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `Identity.lean`, `axioms.test.ts` | the five theorems in file order (P2, P1, P1f, P1p, P3), after U1 and before `Heald.Admissible.sound` |
| `test/support/proofs.ts` | the 68 declarations, in file order |
| `proofs/check.sh` | 61 theorems in place of 56, twice |
| `generated.txt` | 118 rows for constants that Lean makes, all in `Heald.Theorems.Tables` |
| `parsed/` | Lean's parses of `Tables.lean` and `Axioms.lean` |

### C3. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that P-f proved P2, P1, P1f, P1p and P3 in
  `Heald/Theorems/Tables.lean`. The theorems of the proof modules are on lines 1 to 37 of the
  report, the accessors on lines 38 to 46 and the controls on lines 47 to 61. In the
  table of accessors each of the nine report lines goes up by five.
- Each of the five depends on `propext`, `Classical.choice` and `Quot.sound`, as the
  coordinator traced with `#print axioms` on 2026-12-28. Each statement uses `check`, which
  already depends on all three.
- The five rows become derived and proved, in the form of U1's row, with report lines 33 for
  P2, 34 for P1, 35 for P1f, 36 for P1p and 37 for P3. Each keeps its nearest published
  source. Their examples, which `docs/plans/2026-12-28-pf-witnesses.lean` proves, are these.
  Write R for the grammar `S -> a R`, `R -> ε | b`, whose value counts letters.
  - P1: `pure(0)` on the empty input takes both steps of its fuel of 2, and with 1 it is
    stuck. (M23 is another fault. It drops the `+ 2`, which leaves no fuel there.) A value of
    type `Checked` that `check` does not give, whose FIRST table still admits `a` while its
    lowering has no node to expand, is stuck at the first step on `a`. So P1 needs its condition.
  - P1f: on R and `ab` the fuel is 50. A run with 1 step is stuck, so the theorem needs its
    bound. With any fuel from 50 up, the run gives the tree and the value that `parse` gives,
    which says more than that it is not stuck.
  - P1p: on R, `expectedNext` gives `a` before any token, `b` or the end after `a`, and an
    error at 0 on `b`. On the value without nodes it is stuck on `ab`.
  - P2: on R, `a` has the value 1 and `ab` the value 2, so a parser that gives the right trees
    with one fixed value fails P2. The tree of `ab` is not a tree of `abb`, so a parser that
    gives it on `abb`, with its right value, fails P2 too.
  - P3: on R, `parse` gives the tree of `ab`. A parser that refuses `ab` can still be sound,
    and one that accepts it with another tree only recognizes it. Both fail P3. The
    refusals of the empty input and `b` at 0 and of `abb` at 2 show something else, that the
    parser does not accept everything.
- The first row of the gap table no longer says that the differential tests are planned or that
  nothing compares TypeScript with Lean. T05b compares the whole analysis on families E, R and
  D, by whole lines, at the end of `bun run proofs`. The parser's comparison comes with T06, and
  the correspondence gate is still planned. What the row says of K4 to K8, K14 and O4 stays.
- A sentence names that file beside P-e's.

Change no other row of any table. If the prose gate stops on a row that this task does not name, report
its message and leave the row. The coordinator runs the prose review that AGENTS.md asks for
after the handoff.

## Not here

- The statements about expected sets (P4, P5 and the others of P-g) and the laws of P-h.
- Any change to a statement, to `Heald/Examples.lean`, `src/`, the design, AGENTS.md,
  `docs/backlog.md`, vendored files or lint configuration.

## Checks

The gates are those of task P-e's table, and they show the same facts for these five. After
the handoff the coordinator plants these faults in copies. Each must fail at the stated check
with the message that check gives for it, and not at an earlier one:

| Fault | Caught by |
| --- | --- |
| one of the five left out of each table | the check that reads that table |
| one left out of the list, the axioms file and the report at once | the vendored gate run by itself |
| P2 stated with its proposition unfolded; a `sorry` | the identity check; the source scan |
| a private theorem that `proofs.ts` does not list | the comparison of commands, given a fresh parse of the changed file, since the whole gate stops earlier, at the committed parse |
| the row of `Heald.build.eq_1` removed from `generated.txt` | the identity check |
| one space added to a committed parse | the byte comparison |
| a fourth axiom added to the report and to `axioms-report.txt` alike | `axioms.ts --report`, given the two files |
| in `Spec.lean`, P1f without `hf`, and P3 without `h` | the statements test, for each. These pin the text. What the statements mean is shown by the witnesses |

A missing run of these is not a finding against the implementer. The build does not compile
the witnesses. The coordinator checks that file in Lean on the handoff's tree, as its first
comment says.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or allowlist entry. If
  a rule blocks you, report the line and the rule, and stop.
- No test is loosened. The test edits are the ones in the patch.
- Put the evidence into the handoff itself. A file in a scratch folder is deleted when the
  session step ends.

## Done when

- After the last edit to the dossier, `bun run check` and `bun run proofs` pass, and so do
  the files of `test/docs` that read what changed: `axioms`, `statements`, `boundary-review`,
  `identity`, `controls` and `functions`. Your brief gives two test commands, `bun` and `node`.
  They run `bun --bun vitest run` and `node node_modules/vitest/vitest.mjs run` on the files you
  give, as `test/docs/axioms.test.ts`, without `test/suite.config.ts`, which fails on a part of
  the suite. Run the six files with each. Do not run the full suites (AGENTS.md, "Working
  under tarlatan"). CI runs them.
- The handoff lists every file changed, says that the patch applied as it is, and reports
  anything in C2 or C3 that did not hold as written.

## Task review

Codex reviewed the first version at `8ad2ef2` (`my7e7opc-ychllf`), ran the patch through every gate,
and had eight findings. All are taken. F1: the test commands are written out. F2: the gap table
records the comparison of T05b. F3: two comments of the patch said too much and are corrected.
F4: a witness gave the wrong reason for a stuck parser. F5 to F7: the examples of P1f, P2 and P3
separate each from its nearest weaker claim. F8: two faults need a probe of their own.
