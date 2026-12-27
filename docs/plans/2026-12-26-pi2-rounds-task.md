# P-i2: stopping the rounds of the empty trees

## Task

Add the approved statement I2 to the design and to the Lean project, with
its proof. I2 says that once a round changes nothing, no later round does:

```lean
def I2_repeat_stops : Prop :=
  ∀ {α : Type} (step : α → α) (j k : Nat) (a : α), j ≤ k →
    step (repeatSteps step j a) = repeatSteps step j a →
      repeatSteps step k a = repeatSteps step j a
```

The table of empty trees (6.9) runs one round more than the grammar has
nodes. On grammars shaped like a play grammar it settles after two rounds, and
the coordinator measured about two seconds for all rounds at 1,448 nodes. The
owner approved on 2026-12-26 that the TypeScript stops at the first round
that changes nothing, and approved this statement for it, with its place in
the design's section 10. The approved Lean definitions do not change.

I2 is about equal tables. That the TypeScript's comparison of two entries at
their top node implies equal trees is not part of it. Task T04d2, which
writes that code, gives the reason and tests it. No text may claim more.

Read AGENTS.md; the design's sections 6.5, 6.9 and 10.8; `Analysis.lean`,
`Spec.lean` and `Theorems/Tables.lean` in `proofs/heald/Heald`; the dossier's
README; task P-b2 (`docs/plans/2026-12-26-pb2-index-task.md`), which added the
last statement the same way; and the skill `proof-dossier`.

### What the coordinator tried on 2026-12-26

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-26-pi2-rounds.patch`. In a copy of the repository with the
patch applied, `bun run proofs`, `bun run check` and the tests under
`test/docs` passed. Lean reports no axiom for `I2_repeat_stops_holds`. The
proof is an induction on the rounds up to the stop, then on those after it.

## Input domain

- The statement is fixed, and so is every other approved statement and
  definition.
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

## Rulings (coordinator, 2026-12-26; all settled)

### C1. The patch is applied as it is

From the worktree's root, run
`git apply docs/plans/2026-12-26-pi2-rounds.patch`. If git refuses, quote its
message and stop. Then read every changed file against this task. A
different proof or style is not a finding. A false statement in a comment, a
count that no longer holds, or a change this task does not name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| the design | section 10.12 with Statement block 15. In 10.8, a row for I2, derived and proved, and the sentence on statuses counts it. In 6.5 and 6.9, the fixed count of the Lean rounds and the early stop of the TypeScript, with what I2 gives and what T04d2 must show |
| `approved-statements.json` | block 15, with its own `approvedBy` |
| `placement.json` | `I2_repeat_stops` in `Heald/Spec.lean` |
| `Spec.lean`, `Theorems/Tables.lean` | the proposition and its proof, each last in its module |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `proofs.ts`, `Identity.lean`, `axioms.test.ts` | the theorem, after A5 and before `Heald.Admissible.sound` |
| `proofs/check.sh` | 42 theorems in place of 41, twice |
| `closure.ts` | block 15 among the blocks it restates, and 58 theorems |
| `statements.ts`, `statements.test.ts` | their header comments name the later approvals. In the test, the counts, and I2 as the last declaration of `Spec.lean` |
| `crosscheck.test.ts` | the counts that a fifteenth block moves, and the census of the design |
| `parsed/` | Lean's parses of the three modules that change |

No row of `generated.txt` is needed, and `functions.txt` does not change.

### C3. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that the owner approved block 15, the statement
  I2, on 2026-12-26, and that P-i2 proved it in `Heald/Theorems/Tables.lean`.
  The theorems of the proof modules are on lines 1 to 19 of the report, the
  accessors on lines 20 to 28 and the controls on lines 29 to 42. In the table
  of accessors each of the nine report lines goes up by one.
- A sentence says that I2 depends on no axiom.
- A row for `I2_repeat_stops`, block 15, after A5's and in the form of I1's:
  derived, report line 19, proved. The nearest published result is Mathlib's
  `Function.iterate_fixed`, with `Function.iterate_add_apply`, for its own
  iteration. Its examples, which Lean checked on 2026-12-26:
  - The step `n + 1` from 0 still changes after one round, and two rounds give
    2 in place of 1. It separates I2 from the variant that does not ask that a
    round change nothing.
  - The step `min (n + 1) 1` from 0 settles after one round. With one and
    three rounds it meets both conditions of I2, and both give 1. With no
    round at all it gives 0, which separates I2 from the variant without
    `j ≤ k`.
- The file table's row for `approved-statements.json` names block 15 beside
  block 14.
- In "The gap between the model and the code", a row for the early stop: the
  TypeScript is to compare entries at their top node. That entries which pass
  are equal trees is not proved. T04d2 is to argue it and test it, and until
  then nothing in the TypeScript uses I2.

The coordinator reviews the new prose after the handoff.

## Not here

- Any change to `src/`, `docs/backlog.md`, `docs/design-deltas.md` or
  AGENTS.md. The coordinator updates the records at the landing.
- `epsilonTable` in TypeScript, which is T04d2.

## Checks

| Fact | What shows it |
| --- | --- |
| The design holds the approved text, and Lean holds the same. | The hash of block 15, and the statements test. |
| The proposition is the type Lean gives the approved signature. | The closure check, with block 15 among its blocks. |
| The theorem proves the approved proposition. | The identity check. |
| The proof has no gap, and rests on no axiom. | The source scan refuses `sorry` and `admit`. The report must equal `axioms-report.txt` byte for byte. |
| Every public theorem in the sources is listed and reported. | The vendored gate, which reads the theorems back from Lean. |
| The parses are Lean's own. | The parse stage, byte for byte. |
| Two readers agree on how many blocks the design has. | `crosscheck.test.ts`, whose second reader is the CommonMark parser. |

Controls that already run show that these checks bite. The identity fixtures
include a theorem stated with its proposition unfolded. The closure stage has
a pair whose target is swapped. The gate's own fixtures have a placeholder in
a source, one that only the report shows, and a changed report.
`crosscheck.test.ts` leaves out one block, now the fifteenth, and swaps two.

After the handoff the coordinator plants these faults in copies, one at a
time, and requires the stated check to fail:

| Fault | Caught by |
| --- | --- |
| `repeatSteps` applies the step once more than asked | the statements test; the proof stops building, though I2 stays true of the changed function |
| I2 in `Spec.lean` without its condition | the statements test; the proof stops building |
| block 15 edited in the design | the statements test |
| one digit of block 15's hash | the statements test |
| block 15 left out of `closure.ts` | the closure generator's test |
| the theorem left out of each table | the check that reads that table |
| the theorem left out of the list, the axioms file and the report at once | the vendored gate |
| one space added to a committed parse | the real parse stage of `check.sh`, whose fixture only runs `cmp` on its own |

A missing run of these is not a finding against the implementer.

## Task review

Codex reviewed the first version at `d956be4` (`my59c0h3-2s53wz`). Lean
accepted the proof there with no axiom, and the document tests passed.
- F1: the design keeps apart the Lean count, the early stop, what I2 gives
  and what T04d2 must show.
- F2: the row for I2 gives Mathlib's result on iteration.
- F3: I2 has an example that meets its conditions and one for each condition.
- F4: the controls that already run are listed, and two faults are added.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in the patch.

## Done when

- After the last edit to the dossier, `bun run check`, `bun run proofs` and
  `bun run test` run as written. The first two pass. The third passes but for
  the five tests named above.
- The handoff lists every file changed, says that the patch applied as it
  is, and reports anything in C2 or C3 that did not hold as written.
