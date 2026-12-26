# P-b2: the indexed lookup

## Task

Add the approved statement I1 to the design and to the Lean project, with
its proof. I1 says that reading a node from the bucket of its own hash
gives what reading the whole table gives. It holds for every hash,
collisions included, and for tables that repeat an id.

`indexTable` in `src/domain/Checked.ts` reads its tables that way. The owner
approved it on 2026-12-25 as tested and not proved, and approved the
statement below, and its place in the design's section 10, on 2026-12-26:

```lean
def Table.bucket {α : Type} (hash : NodeId → Nat) (tb : Table α) (k : Nat) : Table α :=
  tb.filter fun p => decide (hash p.1 = k)

def I1_index : Prop :=
  ∀ {α : Type} (hash : NodeId → Nat) (d : α) (tb : Table α) (n : NodeId),
    (tb.bucket hash (hash n)).valueAt d n = tb.valueAt d n
```

I1 proves one step of the argument. That `indexTable` builds buckets that
hold exactly the rows of one hash, in the table's order, rests on reading
its grouping loop. The tests check its answers, on bounded inputs, and not
its buckets: with each row stored twice, all eight tests of
`test/domain/index-table.test.ts` still pass. No text may claim more.

Read AGENTS.md; the design's section 10, its introduction and 10.8 above
all; `Analysis.lean`, `Spec.lean` and `Theorems/Tables.lean` in
`proofs/heald/Heald`; the headers of `test/support/statements.ts` and
`test/support/closure.ts`; the dossier's README; task P-b1
(`docs/plans/2026-12-26-pb1-tables-task.md`); and the skill
`proof-dossier`.

### What the coordinator tried on 2026-12-26

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-26-pb2-index.patch`. In a copy of the repository with the patch applied,
`bun run proofs`, `bun run check` and the tests under `test/docs` passed.
Lean reports `propext` and `Quot.sound` for `I1_index_holds`. The proof is
Lean's `List.find?_filter`, then a case on whether a row has the id sought.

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
`git apply docs/plans/2026-12-26-pb2-index.patch`. If git refuses, quote its
message and stop. Then read every changed file against this task. A
different proof or style is not a finding. A false statement in a comment, a
count that no longer holds, or a change this task does not name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| the design | section 10.11 with Statement block 14. In 10.8, a row for I1, derived and proved. A new sentence there dates the other statuses to 2026-12-13. In the introduction to section 10, the paragraph on `indexTable` separates what I1 proves from what is tested, and from what rests on reading the code |
| `approved-statements.json` | block 14, with its own `approvedBy`, since the file's commit and date cover blocks 1 to 13 |
| `placement.json` | `Table.bucket` in `Heald/Analysis.lean` and `I1_index` in `Heald/Spec.lean` |
| `Analysis.lean`, `Spec.lean` | the definition and the proposition, each last in its module |
| `Theorems/Tables.lean` | `I1_index_holds`, last |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `proofs.ts`, `Identity.lean`, `axioms.test.ts` | the theorem, after A3n and before `Heald.Admissible.sound` |
| `proofs/check.sh` | 39 theorems in place of 38, twice |
| `statements.ts` | a sentence in its header comment on the later approval of block 14; no code changes |
| `closure.ts` | block 14 among the blocks whose theorems the closure file restates, and 57 theorems |
| `crosscheck.test.ts`, `statements.test.ts` | the counts that a fourteenth block moves, the census of the design, and I1 as the last declaration of `Spec.lean` |
| `parsed/` | Lean's parses of the four modules that change |

`Table.bucket` is not marked `@[heald_exec]`. It is part of a statement and
has no TypeScript counterpart, so `functions.txt` does not change. No new
row of `generated.txt` is needed.

### C3. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that the owner approved block 14, the statement
  I1, on 2026-12-26, and that P-b2 proved it in `Heald/Theorems/Tables.lean`.
  The theorems of the proof modules are on lines 1 to 16 of the report, the
  accessors on lines 17 to 25 and the controls on lines 26 to 39. The table
  of accessors follows.
- The paragraph on the axioms of `Tables.lean` speaks of six theorems. I1
  is a seventh. It depends on `propext` and `Quot.sound` alone, as the
  coordinator traced with `#print axioms` on 2026-12-26: it mentions
  neither derivations nor `Finset`.
- A row for `I1_index`, block 14, after A3n's and in its form: derived,
  report line 16, proved. Its nearest published result is none, and the row
  says that the proof rests on Lean's library lemma `List.find?_filter`. Its examples,
  which the coordinator checked in Lean on 2026-12-26: with two rows for one
  id, a bucket in reverse order gives the later row where the table gives the
  first. A bucket of another hash misses the row. A bucket that keeps one row
  fails when two ids share a hash.
- The file table's row for `approved-statements.json` says that block 14
  was approved later than the commit it names.
- In "The gap between the model and the code", a row for `indexTable`
  against I1's buckets. Its answers are compared with `valueAt` in
  `test/domain/index-table.test.ts`, and through the analyses in K4 to K6,
  which is bounded evidence. No test sees a bucket's rows or their order.
  That rests on review of the grouping loop in `src/domain/Checked.ts`.

The coordinator reviews the new prose after the handoff.

## Not here

- Any change to `src/`, `docs/backlog.md`, `docs/design-deltas.md` or
  AGENTS.md. The coordinator updates the records at the landing.
- A proof about the TypeScript.

## Checks

| Fact | What shows it |
| --- | --- |
| The design holds the approved text, and Lean holds the same. | The hash of block 14, and the statements test, which compares Lean with the block. |
| The proposition is the type Lean gives the approved signature. | The closure check, with block 14 among its blocks. |
| The theorem proves the approved proposition. | The identity check. |
| The proof has no gap. | The gate's source scan refuses `sorry` and `admit`, and the report made again on every run may not list `sorryAx`. |
| It rests on the agreed axioms alone. | The report must equal `axioms-report.txt` byte for byte, and `check.sh` and `axioms.test.ts` refuse any other axiom. |
| Every theorem in the sources is listed. | The vendored gate compares `theorems.txt` with the theorems Lean finds. |
| The parses are Lean's own. | The parse stage, byte for byte. |
| Two readers agree on how many blocks the design has. | `crosscheck.test.ts`, whose second reader is the CommonMark parser. |

Controls that already run show that these checks bite. The identity
fixtures include a theorem stated with its proposition unfolded. The closure
stage has a pair whose target is swapped, and one left out. The parse stage
compares a copy with one byte added. `crosscheck.test.ts` leaves out one
block, now the fourteenth, and swaps two.

The coordinator planted these faults in copies on 2026-12-26, each caught
by the check named, and repeats them after the handoff:

| Fault | Caught by |
| --- | --- |
| the bucket in reverse order, or of every other hash, in `Analysis.lean` | the statements test; the proof stops building |
| the bucket keeps only its first row | the proof stops building |
| block 14 edited in the design | the statements test |
| I1 in `Spec.lean` reads the bucket of hash 0 | the statements test |
| one digit of block 14's hash | the statements test |
| block 14 left out of `closure.ts` | the closure generator's test |

A missing run of these is not a finding against the implementer.

## Task review

Codex reviewed the first version at `9e45178` (`my4wwapz-b0j4la`). It applied
the patch in a copy, where the checks and the document tests passed.
- F1: the design and the dossier claim only what the tests see, and name
  what rests on reading the code.
- F2: C2 lists the comment in `statements.ts`.
- F3: the design's row for I1 is derived and proved, and names the library
  lemma.
- F4: the checks table names the scan, the axioms and the inventory, and
  the controls that already run.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in the patch.

## Done when

- `bun run check` and `bun run proofs` pass, and `bun run test` passes but
  for the five tests named above.
- The handoff lists every file changed, says that the patch applied as it
  is, and reports anything in C2 or C3 that did not hold as written.
