# P-d: left recursion, `check` and the hints

## Task

Add the proofs of twelve approved statements of `proofs/heald/Heald/Spec.lean`
to `proofs/heald/Heald/Theorems/Tables.lean`, and register them with the proofs
check.

| Theorem | What it says |
| --- | --- |
| `A6s_leftCycles_sound_holds` | Each cycle that `leftCycles` gives is a cycle of left calls. |
| `A6c_leftCycles_cover_holds` | A node that reaches itself by left calls is in one group with a node of some cycle given. |
| `A6_leftCycles_none_holds` | `leftCycles` gives nothing exactly when no node reaches itself. |
| `H1_check_ok_holds` | `check` accepts exactly the admissible grammars. |
| `H1l_check_lowered_holds` | What it keeps is the grammar given and its lowering. |
| `H1c_check_closed_holds` | That lowering is well formed and closed. |
| `H2_refusals_hold_holds` | A refusal is never empty, and each one is true. |
| `H2c_conflicts_complete_holds` | Once names and structure are sound, each lookahead that predicts two alternatives of a node is reported for that pair. |
| `H2n_nonproductive_complete_holds` | Once names are sound, each nonproductive node is reported, itself or by an ancestor in its rule. |
| `H2l_leftRecursion_reported_holds` | Once names are sound, each cycle of `leftCycles` is reported. |
| `H3_factorHint_sound_holds` | A hint is a symbol that both alternatives begin with, and it cannot match the empty input. |
| `H3k_hint_firstFirst_holds` | A conflict with a hint is first/first, and the hint is that of `factorHint`. |

These are theorems about the Lean definitions. For the TypeScript, K7, K8, K14
and O4 are bounded checks. Nothing compares TypeScript with Lean yet.

Read AGENTS.md; `Mathlib.lean`, `Analysis.lean`, `Spec.lean`, `Examples.lean`,
`Theorems/Lowering.lean` and `Theorems/Tables.lean` in `proofs/heald/Heald`; the
dossier's README; task P-c (`docs/plans/2026-12-26-pc-follow-items-task.md`),
which this follows; and the skill `proof-dossier`.

### What the coordinator tried on 2026-12-27

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-27-pd-check-proofs.patch`. In a copy of the repository with
the patch applied, `bun run proofs`, `bun run check` and the tests under
`test/docs` passed. Lean reports `propext`, `Classical.choice` and `Quot.sound`
for each of the twelve.

How the proofs go:

- The reach table is a table of the same kind as FOLLOW's, and holds what a node
  reaches by one or more left calls (`mem_leftReach`).
- Each path of the search began at its first node, and a call from its newest
  node ends a chain from there (`Trail`). So what the search gives is a cycle.
- For completeness, each node seen is on the frontier, or all it calls is seen
  and is not the first node (`Kept`). A round that puts a listed node on the
  frontier uses up one row not yet seen. When it puts none there, no node on the
  new frontier calls anything. Then every call from a seen node leads to a seen
  node other than the first one, so no cycle goes through that one. So the
  `L + 1` rounds are enough. Nothing is
  proved about the cycle being a shortest one.
- `predict` is `PredictSpec` on a closed form whose nodes are all productive
  (`mem_predict`), by A1, A3, A4 and A5.
- The first two stages of `check` are named lists (`nameFaults`,
  `structureFaults`). The first is empty exactly when the names are sound, and
  then the second is empty exactly when the structure is. In a lowering each
  node below a root has its parent, so a dead node leads up to a reported one.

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

## Rulings (coordinator, 2026-12-27; all settled)

### C1. The patch is applied as it is

From the worktree's root, run
`git apply docs/plans/2026-12-27-pd-check-proofs.patch`. If git refuses, quote
its message and stop. Then read every changed file against this task. A
shorter proof or a different style is not a finding. A false statement in a
comment, a helper that nothing uses, a count that no longer holds, or a
change this task does not name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| `Theorems/Tables.lean` | 51 private helpers and the twelve theorems, after I2 |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `Identity.lean`, `axioms.test.ts` | the twelve, in the order of the table above, after I2 and before `Heald.Admissible.sound` |
| `test/support/proofs.ts` | the 63 declarations, in file order |
| `proofs/check.sh` | 54 theorems in place of 42, twice |
| `generated.txt` | 58 rows: what Lean makes for the definitions that the proofs take apart, and one matcher of `H1_check_ok_holds` |
| `parsed/` | Lean's parses of `Tables.lean` and `Axioms.lean` |

### C3. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that P-d proved the twelve in
  `Heald/Theorems/Tables.lean`. The theorems of the proof modules are on lines 1
  to 31 of the report, the accessors on lines 32 to 40 and the controls on lines
  41 to 54. In the table of accessors each of the nine report lines goes up by
  twelve.
- A paragraph says that each of the twelve depends on `propext`,
  `Classical.choice` and `Quot.sound`, as the coordinator traced with
  `#print axioms` on 2026-12-27. Their statements use `LeftCalls`, `Admissible`,
  `Refusal.Holds` or `first`, which rest on `toCFG` or `Finset`, or the proofs
  use the theorems above that do.
- The twelve rows become derived and proved, in the form of A4's row, with
  report lines 20 to 31 in the order above. Each keeps its nearest published
  source, and gains the example below in place of any text that says there is
  none yet. `docs/plans/2026-12-27-pd-witnesses.lean` proves each one that is a
  grammar.

| Theorem | Example, and what it separates |
| --- | --- |
| A6s | `S -> A S x \| y`, `A -> ε`: the cycle read backwards has the same nodes and is no cycle of left calls. It separates A6s from the variant that asks only for the right nodes. |
| A6c | `S -> S x \| T \| y`, `T -> T x \| z`: two cycles are given. A search that stops at the first satisfies A6s and A6, and misses the group of `T`. |
| A6 | the group's example stays. |
| H1 | the group's examples stay. `S -> a R`, `R -> ε \| b` is admissible, by H1 itself, so the theorem is about something. `S -> a \| b \| b \| a` is not. |
| H1l | A `check` that keeps the rows in another order accepts the same grammars, and breaks H1l. No grammar is needed. |
| H1c | No rule at all and the start `S`: the lowering is not closed, and the lists of stages 2 and 3 are empty. A `check` without its first stage would keep it. |
| H2 | A `check` that adds a refusal of `S` as nonproductive to every list satisfies H2c, H2n and H2l, and breaks H2. No grammar is needed. |
| H2c | the group's example stays. `S -> a \| b \| b \| a`: the pairs (0,3) and (1,2). A `check` that stops at the first conflict satisfies H1 and H2, and breaks H2c. `S -> [ab] \| [abc]`: one pair, with `a` and `b` shared. One that reports a single lookahead for a pair breaks H2c too. |
| H2n | `S -> a \| D`, `D` a sequence of two empty choices: three nodes are dead, and the sequence alone is reported. A `check` that looks at rule roots alone would report none of them, since `S` is productive. |
| H2l | A6c's grammar: a `check` that reports one cycle satisfies H1 and H2, and breaks H2l. |
| H3 | the group's example stays. `S -> A c \| A d`: with `A -> a` the hint is `A`. With `A -> ε \| a` there is none, which separates H3 from the variant that asks only for a shared symbol. |
| H3k | the group's example stays. H3's grammar with `A -> a` gives a conflict that is first/first and has the hint `A`, so the theorem's condition is met. A `conflictKind` that gives first/follow for two alternatives that are not nullable satisfies H1 to H3, and breaks H3k. |

- In "The controls that wait", H1 is proved now. The first bullet says that the
  witnesses of P-d prove `Admissible` for `S -> a R`, `R -> ε | b`. It becomes
  a control when the owner approves its statement, and so do the others.
- In "The gap between the model and the code", the first row names the bounded
  checks that run today: K4 to K8, K14 and O4. It keeps what it says of K6 and
  K8, and that nothing compares TypeScript with Lean directly yet. The row on the
  early stop says that `epsilonTable` in TypeScript stops early since T04d2. That
  task argues that entries which pass are equal trees, and `K14` compares the
  table with the one that all `L + 1` rounds give, on families E and R. That is
  bounded evidence, and nothing is proved of it.
- "Every other statement in the table is proposed and unproved" stays true.
- A sentence says that A6s does not say that a cycle is a shortest one. The
  TypeScript test K8 checks that on families E and R.

The skill `humanized-prose-review`, which AGENTS.md asks for on a README, is not
in the worktree. The coordinator runs that review after the handoff, so it is not
the implementer's.

## Task review

Codex reviewed the first version at `2df298d` (`my5te4ih-m5udeg`). In a copy the
patch applied, Lean built it with the same report, and the witnesses held.
- F1: the example for H1c was wrong, since stage 2 refuses it too. A grammar
  without rules takes its place.
- F2: the task and a comment in the patch say which frontier is meant.
- F3: K14 compares with the table after all rounds.
- F4 and F7: three facts are added to the checks, and each fault is an exact edit.
- F5: H2c has a pair with two shared lookaheads.
- F6: H3k has a reported conflict with a hint.
- F8: the prose review is the coordinator's.
- F9: the document tests run after the last edit.

## Not here

- U1, and every theorem about the parser.
- Any change to a statement, to `Heald/Examples.lean`, `src/`, the design,
  AGENTS.md, `docs/backlog.md`, vendored files or lint configuration. The
  coordinator updates the records at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| Each theorem proves the approved statement itself. | The identity check, against the named proposition. |
| No proof has a gap. | The source scan refuses `sorry` and `admit`. The report must equal `axioms-report.txt` byte for byte. |
| None rests on another axiom. | `test/support/axioms.ts` refuses a report with an axiom outside the agreed three, also when it equals the committed one. |
| Each module holds the listed commands and no other. | The commands stage and `statements.test.ts`, by `test/support/proofs.ts`. |
| The approved definitions are as they were. | `statements.test.ts`, against the approved blocks. |
| Every public theorem in the sources is listed and reported. | The vendored gate, which reads the theorems back from Lean. |
| Every constant Lean made is approved, a helper or listed. | The identity check, by `generated.txt`. |
| The parses are Lean's own. | The parse stage, byte for byte. |

After the handoff the coordinator plants these faults in copies, and requires the
stated check to fail:

| Fault | Caught by |
| --- | --- |
| each theorem left out of each table; three lists at once | the check that reads that table; the vendored gate |
| H1 stated with its proposition unfolded; a `sorry` | the identity check; the source scan |
| a private theorem that `proofs.ts` does not list, which the identity check takes for a helper | the commands stage |
| the row of `H1_check_ok_holds.match_1_1` removed from `generated.txt`, and one of a private matcher | the identity check |
| one space added to a committed parse | the byte comparison |
| an axiom outside the three added to the report and to `axioms-report.txt` alike | `axioms.ts` |

And in the definitions of `Analysis.lean`, each caught by the statements test, with
a proof that stops building:

| Definition | Edit |
| --- | --- |
| `leftHeads` | nothing after a node, nullable or not |
| `shortestCycle` | `go 0` in place of `go g.rounds` |
| `leftCycles` | the first leader alone |
| `check`, stage 1 | `3 ≤` in place of `2 ≤`; and each of its other three lists empty, in turn |
| `check`, stage 2 | each of its three lists empty, in turn |
| `conflictsOf` | `q'.alt < q.alt` |
| `factorHint` | `a = b` alone |
| `conflictKind` | `.firstFollow` for `false, false` |

A missing run of these is not a finding against the implementer.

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
