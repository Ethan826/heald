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
  frontier uses up one row not yet seen. When it puts none there, no node on
  the frontier calls anything, so everything the first node reaches is seen,
  and no call leads back to it. So the `L + 1` rounds are enough. Nothing is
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
| H1c | `S -> X*` with no rule `X`: its lowering is not closed. A `check` without its first stage would keep it. |
| H2 | A `check` that adds a refusal of `S` as nonproductive to every list satisfies H2c, H2n and H2l, and breaks H2. No grammar is needed. |
| H2c | the group's example stays. `S -> a \| b \| b \| a`: the pairs (0,3) and (1,2). A `check` that stops at the first conflict satisfies H1 and H2, and breaks H2c. |
| H2n | `S -> a \| D`, `D` a sequence of two empty choices: three nodes are dead, and the sequence alone is reported. A `check` that looks at rule roots alone would report none of them, since `S` is productive. |
| H2l | A6c's grammar: a `check` that reports one cycle satisfies H1 and H2, and breaks H2l. |
| H3 | the group's example stays. `S -> A c \| A d`: with `A -> a` the hint is `A`. With `A -> ε \| a` there is none, which separates H3 from the variant that asks only for a shared symbol. |
| H3k | the group's example stays. |

- In "The controls that wait", H1 is proved now. The first bullet says that the
  witnesses of P-d prove `Admissible` for `S -> a R`, `R -> ε | b`. It becomes
  a control when the owner approves its statement, and so do the others.
- In "The gap between the model and the code", the first row names the bounded
  checks that run today: K4 to K8, K14 and O4. It keeps what it says of K6 and
  K8, and that nothing compares TypeScript with Lean directly yet. The row on the
  early stop says that `epsilonTable` in TypeScript stops early since T04d2. That
  task argues that entries which pass are equal trees, and `K14` compares the
  result with every round on families E and R. It is not proved.
- "Every other statement in the table is proposed and unproved" stays true.
- A sentence says that A6s does not say that a cycle is a shortest one. The
  TypeScript test K8 checks that on families E and R.

The coordinator reviews the new prose after the handoff.

## Not here

- U1, and every theorem about the parser.
- Any change to a statement, to `Heald/Examples.lean`, `src/`, the design,
  AGENTS.md, `docs/backlog.md`, vendored files or lint configuration. The
  coordinator updates the records at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| Each theorem proves the approved statement itself. | The identity check, against the named proposition. |
| No proof has a gap, and none rests on another axiom. | The source scan refuses `sorry` and `admit`. The report must equal `axioms-report.txt` byte for byte. |
| Every public theorem in the sources is listed and reported. | The vendored gate, which reads the theorems back from Lean. |
| Every constant Lean made is approved, a helper or listed. | The identity check, by `generated.txt`. |
| The parses are Lean's own. | The parse stage, byte for byte. |

After the handoff the coordinator plants these faults in copies, and requires the
stated check to fail:

| Fault | Caught by |
| --- | --- |
| each theorem left out of each table; three lists at once | the check that reads that table; the vendored gate |
| H1 stated with its proposition unfolded; an unlisted helper; a `sorry` | the identity check; the commands stage; the source scan |
| a generated row removed | the identity check |
| in the definitions: `leftHeads` that stops at a nullable node; a search that starts with no rounds; `leftCycles` that keeps one leader; each stage of `check` with one of its lists dropped; `conflictsOf` that asks for the left index above the right; `factorHint` without the test for the empty input; `conflictKind` with its last two cases swapped | the statements test; and a proof named in the handoff stops building |

A missing run of these is not a finding against the implementer.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in the patch.
- Put the evidence into the handoff itself. A file in a scratch folder is
  deleted when the session step ends.

## Done when

- After the last edit to the dossier, `bun run check`, `bun run proofs` and
  `bun run test` run as written. The first two pass. The third passes but for
  the five tests named above.
- The handoff lists every file changed, says that the patch applied as it
  is, and reports anything in C2 or C3 that did not hold as written.
