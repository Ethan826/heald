# P-c: FOLLOW and the items

## Task

Add the proofs of two approved statements of `proofs/heald/Heald/Spec.lean`
to `proofs/heald/Heald/Theorems/Tables.lean`, and register them with the
proofs check.

| Theorem | Proves | What it says |
| --- | --- | --- |
| `A7_items_holds` | `A7_items` | In a well-formed form with no left cycle, what a node's items stand for, joined, is its FIRST set, and each item stands for something. |
| `A5_follow_holds` | `A5_follow` | In a well-formed, closed form whose nodes are all productive, `follow` holds a kind `k` at a node `n` exactly when the start derives `u n k z`, where `u` and `z` are strings of kinds. It holds end of input at `n` exactly when the start derives `u n`. |

These are theorems about the Lean definitions. For the TypeScript there are
bounded checks today. K6 shows that every follower an oracle sees in a short
member is in the FOLLOW table, and says nothing of the other direction. K8
compares what the items stand for with the TypeScript FIRST table, on grammars
where its oracle finds no left cycle. No check compares TypeScript with Lean
yet.

Read AGENTS.md; `Mathlib.lean`, `Analysis.lean`, `Spec.lean` and
`Theorems/Tables.lean` in `proofs/heald/Heald`; the dossier's README; tasks
P-b1 (`docs/plans/2026-12-26-pb1-tables-task.md`) and P-b2
(`docs/plans/2026-12-26-pb2-index-task.md`), which this follows; and the
skill `proof-dossier`.

### What the coordinator tried on 2026-12-26

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-26-pc-follow-items.patch`. In a copy of the repository
with the patch applied, `bun run proofs`, `bun run check` and the tests under
`test/docs` passed. Lean reports `propext`, `Classical.choice` and
`Quot.sound` for both theorems.

How the proofs go:

- A7. Round by round, what each list stands for is the entry of a FIRST table
  whose label rows read the finished FIRST (`kinds_of_items`). That table
  equals FIRST (`label_table`). Each item stands for some kind and never for
  end of input, in every round (`shown_items`).
- A7's hypothesis that no node left-calls itself is not used. The lists may
  change order in every round, and what they stand for still settles. The
  statement stays as approved.
- A5, from the table to derivations: the table holds no more than any reading
  that its rows preserve (`least`). A reachable production has a context. Every
  node around it derives some string, since the form is closed and its nodes
  are productive, so the context can be made of kinds alone.
- A5, from derivations to the table: `Begins` says which lookaheads a
  sentential form begins with by syntactic FIRST, the one the table computes,
  whether or not the rest can finish. By induction on the derivation,
  whatever begins the part after a node is in that node's set
  (`follow_of_derives`). This direction uses closure and not productivity.

## Input domain

- The statements are fixed, and so is every approved definition. What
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

## Rulings (coordinator, 2026-12-26; all settled)

### C1. The patch is applied as it is

From the worktree's root, run
`git apply docs/plans/2026-12-26-pc-follow-items.patch`. If git refuses, quote
its message and stop. Then read every changed file against this task. A
shorter proof or a different style is not a finding. A false statement in a
comment, a helper that nothing uses, a count that no longer holds, or a
change this task does not name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| `Theorems/Tables.lean` | 34 private helpers and the two theorems, A7 and then A5, after I1 |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `Identity.lean`, `axioms.test.ts` | the two theorems, in that order, after I1 and before `Heald.Admissible.sound` |
| `test/support/proofs.ts` | the 36 declarations, in file order |
| `proofs/check.sh` | 41 theorems in place of 39, twice |
| `generated.txt` | 15 rows: equation lemmas, and a case splitter with its lemmas, that Lean makes for `followOf`, `itemsSeq` and `Item.denote` |
| `parsed/` | Lean's parses of `Tables.lean` and `Axioms.lean` |

### C3. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that P-c proved A7 and A5 in
  `Heald/Theorems/Tables.lean`. The theorems of the proof modules are on lines
  1 to 18 of the report, the accessors on lines 19 to 27 and the controls on
  lines 28 to 41. In the table of accessors each of the nine report lines
  goes up by two, from 17 to 25 to 19 to 27.
- A paragraph says that A7 and A5 each depend on `propext`,
  `Classical.choice` and `Quot.sound`, as the coordinator traced with
  `#print axioms` on 2026-12-26. A5 is written with `FollowSpec`, which rests
  on `toCFG`, and A7 with `first`. Both already depend on all three.
- The rows of `A7_items` and `A5_follow` become derived and proved, in the form
  of A4's row, with report lines 17 and 18. Their examples stay, and each row
  gains these, which the coordinator checked in Lean on 2026-12-26:
  - `A5_follow`: with `S = map f A` and `A` a terminal, end of input follows
    `A`, and a table that never passes on what follows the whole misses it.
    With `S = A b` and `A` the terminal `a`, only `b` follows `A`, and a table
    that always passes it on adds end of input. The two separate A5 from each of its directions.
  - `A7_items`: with `S = A b` and `A` matching only the empty input, a scan
    that stops after `A` gives `S` no item, while FIRST has `b`. A label over
    `pure 0` shown as an item would stand for nothing. The first separates A7
    from the variant that asks only that each item stand for something, and
    the second from the variant that asks only for the union.
  - `A5_follow` without `AllProductive` fails. With `S = a D` and `D = b D`,
    the table puts `b` after `a`, while the start derives no string of kinds.
    The control `Closed_A5` already covers closure.
  - Both theorems' conditions can be met together: `S = A b` with `A` the
    terminal `a` is well formed, closed, wholly productive and has no left
    cycle.
- The last two are proved in `docs/plans/2026-12-26-pc-witnesses.lean`, whose
  header says how to check them. The dossier names that file. They are not
  among the fourteen controls, which only the owner extends.
- The row of `A7_items` also says that the proof does not use the hypothesis
  about left cycles. The hypothesis is kept because the owner approved the
  statement with it, and because `check` refuses the other grammars.

- In "The gap between the model and the code", the first row says that
  the differential tests and the correspondence gate are planned and not
  built, and that the oracles of K4 to K8 are the checks that run today, with
  the limits on K6 and K8 that this task's first section gives.

The coordinator reviews the new prose after the handoff.

## Not here

- A6, H1 to H3, and every theorem about the parser.
- Any change to a statement, to `src/`, the design, AGENTS.md,
  `docs/backlog.md`, vendored files or lint configuration. The coordinator
  updates the records at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| Each theorem proves the approved statement itself. | The identity check, against the named proposition. |
| No proof has a gap. | The gate's source scan refuses `sorry` and `admit`, and the report made again on every run may not list `sorryAx`. |
| The theorems rest on the agreed axioms alone. | The report must equal `axioms-report.txt` byte for byte, and `check.sh` and `axioms.test.ts` refuse any other axiom. |
| Every generated constant that needs a row has one. | The identity check. |
| Every public theorem in the sources is listed and reported. | The vendored gate, which reads the theorems back from Lean and not from a list. |
| The module's top-level commands are those the table lists. | The command check, against `test/support/proofs.ts`. |
| The approved definitions are unchanged. | The digests in `functions.txt` and the statements test. |
| The parses are Lean's own. | The parse stage, byte for byte. |

The coordinator planted these faults in `Analysis.lean` in copies on
2026-12-26. Each makes the proofs named fail to build, and each gives a wrong
answer on the grammar named, checked in Lean. The coordinator repeats them
after the handoff, with the statements test, which must fail on each.

| Fault | Proofs that fail | Wrong answer on |
| --- | --- | --- |
| `followOf` drops what follows the whole | `mem_followOf` | `S = map f A`, `A = a`: end of input after `A` |
| `followOf` drops FIRST of what comes after | `mem_followOf` | `S = A b`: `b` after `A` |
| `followOf` always passes on what follows the whole | `mem_followOf` | `S = A b`: end of input after `A` |
| `followTable` gives the start no end of input | `follow_eq`, `mem_follow`, `A5_follow_holds` | `S = pure 0`: end of input after `S` |
| `followTable` reads unreachable productions | the same | `S = map f A`, `U = A b`: `b` after `A` |
| `itemsSeq` stops at a nullable node | `kind_itemsSeq`, `shown_itemsSeq` | `S = A b`, `A = pure 0`: no item at `S` |
| `itemsSeq` shows an empty class | the same | `S = term {}`: an item at `S` |
| `itemsTable` shows a label over nothing | `items_eq`, which ties the row model to `items` by definition | `S = label (pure 0)`: an item at `S` |
| `itemsTable` opens a label | the same | `S = label a`: the class at `S`; A7 itself stays true |

The coordinator also repeats, for the two new theorems, P-b1's faults on the
registration: each left out of each table, one stated unfolded, one row of
`generated.txt` removed, an unlisted private helper added, and a `sorry`. Two
more: one theorem left out of the list, the axioms file and the report at
once, which the vendored gate must refuse, and one space added to a committed
parse, which the parse stage must refuse. A missing run of these is not a
finding against the implementer.

## Task review

Codex reviewed the first version at `b42b317` (`my55haue-eivuz8`). It applied
the patch in a copy, where the checks and the document tests passed.
- F1: the task and two comments of the module say lookaheads and syntactic
  FIRST where they mean them, and A5's summary gives its contexts.
- F2: the task and C3 say what K6 and K8 show.
- F3: the table of faults names only proofs. The coordinator's script had
  taken an error on a doc comment for one on the declaration above it.
- F4: the examples are exact. The witnesses are in a file of their own, with
  the control for productivity.
- F5: the checks table has the vendored gate's inventory. Three faults are
  added.
- F6: the document tests are part of the handoff.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in the patch.

## Done when

- After the last edit to the dossier, `bun run check`, `bun run proofs` and
  `bun run test` run as written. The first two pass. The third passes but for
  the five tests named above, and so covers the tests under `test/docs`.
- The handoff lists every file changed, says that the patch applied as it
  is, and reports anything in C2 or C3 that did not hold as written.
