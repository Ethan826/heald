# Backlog

Open decisions, follow-ups and queued tasks until the owner authorizes
filing issues. Landed tasks and settled episodes are recorded in
`docs/landings.md`; each departure of the code from the approved design
is a row in `docs/design-deltas.md`.

## Delegation

All work on this repository runs as tarlatan sessions, with the session
agent as coordinator. The owner confirmed on 2026-12-13 that fourth-out's
grants hold here.

Standing grants: without asking, `session open` once the owner approves
a task, a waived `implement`, the check, and waived review and correct
rounds within the session's correction limit. Ask first: any product
decision, `session close --finished`, each commit and push, any release
switch, any edit to tarlatan's configuration, and any live run outside
the loop such as a probe.

Late findings (owner, 2026-12-15, replacing the earlier grant of two
rounds for minor findings):

- After the session's first gate, a review whose open findings are all
  minor gets no further round. Overrule them with a note and record
  them in this file or a later task. One exception: a minor finding that is
  the third instance of one cause may get one round to fix the whole
  class, and the grant's note says so.

- Before the first gate, or with any major finding, a further round
  needs the owner.

- When a session's rulings pass about ten, or a gate's major findings
  are new cases of the domain and not defects in the corrections, stop
  and bring the owner a revision of the task.

Records commits (owner, 2026-12-18): a records commit that changes only
Markdown runs `bun run check` and `bun run test`, not `bun run proofs`,
and its message says so. Code commits still run the full verify, and CI
runs it after each push.

Task drafting (owner, 2026-12-18): split tasks may be drafted by Codex,
run read-only with `codex exec --sandbox read-only` on the main checkout,
outside tarlatan. The coordinator checks each draft before its task
review.

CI in place of the local verify (owner, 2026-12-25): the owner's machine
runs other sessions, whose load distorts every time measured there and
has made tests pass their limits. A CI pass on the identical tree replaces
the local `bun run verify`, before a review and before a landing.
Oracle batches are limited by counted steps, since T04w. heald is public, so its standard GitHub
runners are free. The coordinator may push `ci/` branches, open pull
requests from them and merge them. It merges to `main` only work that has
passed its final review and CI. A records commit that changes only
Markdown runs `bun run check` locally, and CI runs the rest.

The measurement study is finished (2026-12-25). heald enrolls no more
tasks and needs no opt-outs, and the owner chooses each task's roles.

## Queued tasks (owner, 2026-12-25)

The owner reviewed the whole project on 2026-12-25 and directed that
the review's recommendations become actionable work. Each entry below
is a small task of its own, drafted by the coordinator and run under
the usual gates. AGENTS.md states the forward order, which now
includes the proof tranches P-b to P-h, the differential link T05
after T04e, and the Retrosheet spike before T06.

1. Balance `string`: landed on 2026-12-27 (`docs/landings.md`).
2. Tighten the layer gate, before the rendering tranche. The standing
   note is under "Open items" below: AGENTS.md lets Format import only
   the result types of Features, while `eslint.layers.json` allows any
   import. Format imports nothing from Features today, so the gate can
   match the stated rule now and be relaxed deliberately when rendering
   needs a result type. Decide in the same task where the generic
   algorithms live (`src/format/balanced.ts` and
   `src/format/sortedSearch.ts`, against Domain's `Natural` and
   `Stack`): Domain, or a base layer the owner approves. Update
   `docs/diagrams/layers.ts` and the drawing with the config.
3. Read the missing prior art. What the deployed tools themselves
   claim about expected sets is now recorded in
   `docs/references/expected-next-prior-art.md` (2026-12-25). Still
   owed, from the book itself: Grune and Jacobs, section 16.6.3,
   "Acceptable-Sets Derived from Continuations", the nearest published
   treatment of expected-next, read for content, so that what heald
   claims as novel in P5 rests on a reading of the section. Record the
   result in `docs/references/parsing-sources.md`, entry 11.
4. A Retrosheet-scale spike: done on 2026-12-27 (`docs/landings.md`).
5. Refuse a token that the caller's equality does not hold equal to itself
   (owner, 2026-12-27). With `representatives(Equivalence.strictEqual())` and
   the token `NaN`, `check` accepts a choice between `NaN` and `NaN`, which is
   ambiguous. Lean's tokens have a decidable equality, so no proof
   sees it. Building the class of one token can then fail, which changes the
   public API. No analysis calls `only`, so it can leave the shared
   interface: `representatives` and `kinds` give a result (for `kinds`, a
   token of an unlisted kind is refused), and `codePoints` stays total. The
   TSDoc states the rest of what an equality owes, and the table of
   section 11.7 gains the gap.
6. The faster analysis, after T05b and before T06. Its section is below.

## The gaps in the gates (owner, 2026-12-29)

An agent planted faults in heald's checks on 2026-12-29, and the owner
approved closing every gap that it found, in three groups. Group 1 has landed.
Before each other group starts, the coordinator gives the owner its cost and
waits for a yes.

Group 2 is for checks that can fail for the wrong reason or cover too little:

- Tests of the oracles and of the Lean checks that compare only part of a
  message. Such a test still passes when the rest of the message is wrong.
- The recursion check's own test, which passed with two recursive functions
  where it expects one, and the prose check's own test, which passed with 1 of
  its 96 rules left.
- heald's own ESLint settings, which have no files that must fail and none
  that must pass.
- The prose check, which passed when it read 7 files in place of 94.
- `test-baseline.sh` and `test-clean.sh`, the tests that come with the
  vendored `baseline.sh` and `check-axioms.sh`. heald never runs them.

Group 3 is for facts that nobody checks, and for one time limit:

- The oracles use the function `productions` from the code that they test, and
  no comment in them says so.
- 48 `@mirrors` tags in `src/` name a Lean function, and a name can be wrong.
- The counts in the comments of `test/oracle/limits.ts` can be wrong.
- Most records of planted faults in `docs/landings.md` do not name the test
  that failed or give its message.
- AGENTS.md does not tell the author of a plan to name, for each oracle, the
  code that the oracle checks.
- A sound test can fail on a busy machine, since Vitest stops a test after 5
  seconds.

Two proposals are for the skills repository:

- The lint check has 97 files that must fail, and it compares every finding
  for only 43 of them. It should do so for all 97.
- `baseline.sh` and `check-axioms.sh` should have a test in that repository
  that makes their setup fail.

The reviewers and the coordinator found three more gaps during group 1:

- Seven scripts still run `cd` on `$(dirname "$0")` or a path below or above
  it, without clearing `CDPATH` first. In `proofs/` they are
  `differential.sh`, `controls.sh`, and `probes.sh`. In `tools/` they are the
  `check.sh` of `recursion`, `tsdoc`, `lint-check`, and `prose`. When the
  coordinator ran `proofs/differential.sh` with `CDPATH` set, the script
  changed to another project's folder and ran there. The coordinator had put a
  stand-in in place of `rm`. The script passed it only a temporary folder that
  the script had made. Nobody has tried the other six. `proofs/check.sh`
  clears `CDPATH` before it starts `probes.sh`.
- No check enforces the limit of 250 lines for a module. 19 TypeScript files
  in `test/` are longer, and none in `src/`. Add a check that lists those
  files and fails when one of them gets longer.
- When a tracked file is deleted and the deletion is not staged,
  `tools/setup-failures/scan.py` stops with a Python traceback, and
  `bun run check` fails. The traceback has the file's name, but the check's
  own message does not explain the failure. The scan should skip a deleted
  file or say that it is deleted. `tools/setup-failures/check.sh` needs a case
  with a deleted file.

## Small items (2026-12-29)

- Move `effect` from 4.2.1 to 4.2.2. The agent of another project reported on
  2026-12-29, from its own tests, that `Effect.forEach` with limited
  concurrency can run an item twice before 4.2.2. heald does not set
  `concurrency` today.
- Replace `heald-parser` 0.0.0 on npm, a placeholder that only reserves the
  name. [npm's policy](https://docs.npmjs.com/policies/disputes), read on
  2026-12-29, forbids publishing a package only to reserve its name. It says
  that accounts that do so "may be removed or renamed without notice". The
  owner decides what to publish and when. No version can replace the
  placeholder until the five claims in the next section are proved.
- During P-g, correct the row for G2 in `proofs/heald/dossier/README.md`. The
  row says that K10 "will compare" derivations, and K10 exists. Check first
  whether some of that comparison still has to be written in T06.

## Claims to prove before any release (owner, 2026-12-30)

The owner accepted five claims without their proofs, on the condition that
nobody releases heald until each is proved. The condition covers every
version, including an early 0.x version. The list is in
`proofs/heald/dossier/README.md`, under "Claims accepted without their proof."
The claim about `string` needs L3 and L5. Their proofs are part of task P-h.
Each of the other four needs a task of its own, and the owner approves the Lean
statements for the claim first:

- Two entries that pass the comparison in `epsilonTable` are equal trees.
- A grammar over `representatives` cannot separate two tokens in one block of
  the quotient.
- Every operation of the class algebra satisfies the laws of design 5.3 in each
  of the three instances.
- The Format layer decodes strings and gives positions as specified. A proof of
  this claim needs a Lean model of the layer first.

No check enforces the owner's condition. Today `"private": true` in `package.json` blocks a
release. Add a check that fails if that line is removed while the dossier's table
of accepted claims has rows.

## Lessons from the second readers (2026-12-30)

From group 1 of the gaps in the gates, to apply from P-g on:

- Give the first review of a task no list of known gaps, and let the reviewer
  run the changed check and single test files. In group 1 the coordinator gave
  the first review four known gaps, and the reviewer reported only those four.
- After a handoff that changes a script, the coordinator runs the affected check
  on the owner's Mac before the review. In group 1 a check passed in CI and in
  Codex's sandbox and failed on the Mac.
- A task says which planted faults run on the Mac and which in CI. If the place
  changes, the coordinator tells the owner. The task for group 1 said CI, the
  faults ran on the Mac, and the coordinator did not tell the owner.

From the update to skills v8.0.0:

- In P-g, extend the list of allowed syntax in
  `proofs/tools/ExamplesKeep.lean`. P-g's examples need `binderPred∈_`,
  `term∀__,_`, and `term_∪_`. For each new entry, write in a comment whether
  Lean can execute code that an example file puts inside that syntax. Add a
  test that fails on an entry that no example file uses.
- In P-g, make these changes to the check of the example files:
  - When Lean has not added a declaration, print the messages that Lean has
    recorded, and then exit.
  - Add a fixture for the refusal of a name that is already declared.
  - Refuse an example marked `private`. The check reads its axioms today but
    leaves it out of the count.
  - When Lean's kernel rejects a declaration, Lean can add an axiom with the
    same name and type, so the question to the kernel finds the name. A line
    in `ExamplesRead.lean` refuses every axiom of the file, and no fixture
    tests that line. Add the fixture, and let the question to the kernel
    refuse an axiom too. Write the three allowed axioms with `_root_`, since a
    file can declare a theorem named `propext`.
  - Say in the comments of `ExamplesKeep.lean` and `examples.sh` that Lean can
    discard an error inside a statement.
- Find a way to detect an error that Lean discards inside a statement or a
  proof step. The note in `docs/landings.md` on the check of the dossier's
  example files describes the fault.
- When a reviewer says that a gate accepts something wrong, run the reviewer's
  input before anyone decides how serious the fault is. Give a reviewer of a
  Lean check a copy of the repository in which Lean runs. The reviewer's
  report has to quote what the check printed for every input. Before the
  coordinator passes the report on, the coordinator runs all of the inputs and
  writes down for each finding whether it is repaired, in this file, or
  dropped with a reason.
- When a second fault has the same cause as an earlier one, propose a repair
  of the cause to the owner, beside the repair of the one case. The fifth and
  the sixth fault of the check of the example files are both errors that Lean
  discards. After the last change to a check, let a fresh agent try to fool
  the exact version that lands.
- For each negative control in the dossier, say whether Lean checks it or it is
  an argument.
- No check reads the dossier's gap table, and the table cited tests that did not
  exist. Add a document test that looks up each check named in the table, reads a
  range such as M73 to M79 as every check in it, and fails if no test has the
  check and the row does not name the task that adds it. Writing this test is a
  task of its own.
- At each skills update, list every action that the changelog requires of a
  project. Compare each row of the dossier's gap table with the code, and read
  the dossier's prose for false sentences. After an edit to a comment in a Lean
  file, run Lean again.

## The proof gate accepts a false helper (2027-01-01)

Repair this before P-g, in a task of its own. Before the task starts, the
coordinator gives the owner its design and cost and waits for a yes.
`bun run proofs` passed with each of two false helper theorems, planted in
`Laws.lean` and listed in `test/support/proofs.ts`:

- The proof `by set_option debug.skipKernelTC true in decide +kernel` of 1 =
  2. Lean adds the theorem without the kernel's check, and `#print axioms`
  reports that it depends on no axioms. `leanchecker`, which comes with Lean,
  refuses the module. On heald's modules it took between 34 and 78 seconds and
  8 to 9 GB of memory on GitHub. The owner's laptop has 16 GB, so no other
  Lean process may run beside it there.
- A theorem that Lean drops without an error, because the error's message
  contains `sorryAx T true`. `leanchecker` does not detect the missing
  theorem. The gate has to compare the declarations in the source with those
  in the environment.

In the same task, correct the dossier's sentence, under "Controls," that the
kernel checks every proof against its statement.

## The faster analysis (owner, 2026-12-27)

`check`
must not be slow on deep nesting or long chains of rules. Each table
now takes about one round for each level, and every round visits every node
and hashes whole paths: about 1,030 rounds in all for a nesting of 100, and
400 for a chain of 40 rules. Measured before: 1.9 seconds for a
play grammar of 1,640 nodes, 6.3 for one of 3,570, 10.7 for a chain of 400
rules, and 0.4 for the Retrosheet event field of 521 nodes.
Methods, by a prototype that agreed with `src/` on families E and R:
counts of unmet symbols for nullable and productive, a search for
reachable, components in dependency order for FIRST and FOLLOW, one pass
for items and empty trees (the last not tried), and components with a
breadth-first search for left cycles. One plain queue for all of them can still be
quadratic. Under left recursion the items have no fixed point, so T05b's comparison of
items there needs a decision when their method changes.
The sources need a cited note first.

The owner approved two statements for section 10. `...Step` names the function
that an approved table already passes to `iterate` or `repeatSteps`. For any `g`:

```lean
def IsLeast (le : α → α → Prop) (step : Table α → Table α) (tb : Table α) : Prop :=
  step tb = tb ∧ ∀ tb', step tb' = tb' →
    ∀ i r r', tb[i]? = some r → tb'[i]? = some r' → le r.2 r'.2

IsLeast (· ⊆ ·) (followStep g) tb ↔ tb = followTable g
```

The same for FIRST and `leftReach`, and for nullable, productive and
reachable with `fun a b => a = true → b = true` as the order. And without left
recursion:

```lean
g.WF → (∀ m, ¬ Relation.TransGen (LeftCalls g) m m) →
  (itemsStep g tb = tb ↔ tb = itemsTable g)
```

The same for FIRST and the empty trees. Both are proved in scratch files.

The owner also decided which token a conflict shows: the shared token written
first in the grammar. Under `representatives` it now depends on the
length of rules outside the conflict. Join the classes of all `Term` nodes in lowered
order, intersect that class with the shared one, and take its witness. End
of input still comes first, and `kinds` keeps its witnesses.

## T04 split and decisions (owner, 2026-12-18)

The owner approved splitting design tranche T04 into ten slices, run in
this order: T04a1 lowering, the first Features code and the layer
drawing; T04g the generators for families E and R; T04f1 the span oracle
with a bounded top-down search (O1); T04a2 the source interpreter (K10);
T04f2 productivity and viability (O2, O3); T04b nullable, productive and
reachable; T04c FIRST and FOLLOW; T04d1 left cycles and items; T04d2
factoring hints and empty-tree tables; T04e `check`. The planning record
is in the coordinator's checks folder (`T04/phase1-answer.md`). Decisions:

1. The generators for families E and R move from T05 to T04 (T04g). T05
   keeps the wire format, the Lean runner and the comparison. Design
   11.5's size rule applies as written: family E's count is reported
   before the first run, and above 200,000 grammars the expression size
   drops to three, recorded before running.

2. K7's confirmation of each shared lookahead gets an exact, independent
   context oracle (does `start` derive `u n t z` for the node `n` and
   lookahead `t`), specified and run through
   `adversarial-procedure-review` before it is built, in its own slice
   T04f3 before T04e.

3. Three parts of checks that need code T04 does not write move: K8's
   "accepted grammars never exhaust fuel" and K10's comparison against
   the real evaluator to T06, and the factoring-hint message wording of
   K9 and K15 to the rendering tranche.

4. The generated families use a typed, uniform test representation; the
   few mixed-type catalog grammars are settled case by case. Untyped
   action calls stay confined to test code, as in
   `test/support/source.ts`.

5. `string` keeps its structure; lowering is written as a loop with an
   explicit work list, so a long literal cannot overflow the stack. A
   long literal is measured before balancing `string` is reconsidered.
   It was measured, and `string` nests in balance since 2026-12-27.

## Open items

- No test in the suite of `check` defines a rule named `__proto__` twice (found on 2026-12-27).
  It is refused as it should be, since Effect's `groupBy` assigns that
  key safely, and a test should pin that.

- The named functions of the text format (`fst`, `count` and the others) have a
  meaning on both sides, and no analysis applies them. T06 compares values,
  and with them these meanings.

- Three minor findings of T05b's gate review, for one small task. The source check of
  `test/docs/runner.test.ts` looks for `while` and `repeat`, and should look for `Loop`
  too, since both words expand to `for _ in Loop.mk do`. The numbered header of
  `proofs/check.sh` lacks an entry for the differential stage. And the approved kernel
  text is compared with a copy in `test/differential/fixtures/kernel.txt` alone. A test
  should take the block from the plan of T05b and require the same text, as
  `test/docs/statements.test.ts` does for the statements.

- T03a uses a weaker typing option in the test reader
  (`test/support/source.ts`). Lookup by name loses the rule's result type
  and keeps the reader independent of `resolve`. The reader invokes
  stored actions with values the compiler has not checked against their
  parameters. This choice is confined to the test file.

- Skills v3.0.0 (re-vendored 2026-12-18) names identity values: a bare
  `[]` is a magic constant, written `Arr.empty()`. Landed code has nine:
  `src/format/codePoints.ts:29`, `src/domain/Derived.ts:89`,
  `src/domain/TerminalAlgebra.ts:171` and `:216`,
  `src/domain/Checked.ts:99`, `src/domain/Lowered.ts:101` and `:106`,
  `src/domain/Rules.ts:60` and `:76`. No lint rule enforces this yet, so
  nothing failed. Fix them in one small task, and ask the skills
  repository for a rule, so that review is not the only check.

- Times the margin check does not see (2026-12-25). The two slowest
  tests, over family R, took up to 43,431 ms of a 60-second limit on a slow
  runner; T08f (`239952c`) split them into batches, which print their times. Others
  still print none. On that runner "builds classes from 100,000 distinct
  points without stack growth" took 16,243 ms and "F1: agrees with
  codePointAt on every unit and surrogate pair" 13,090 ms, each of a
  30-second limit, and in `test/oracle/exhaustive.test.ts` "enumerates the
  reduced ordered rule products exactly once" took 15,086 ms of 60. Split the
  ones that divide, in the next task that touches those files.

- Shared rules for hosted CI (2026-12-25). The owner's Claude sessions
  agreed on 25 rules, which will be proposed to the owner as a skill. When
  it is released, review it as a vendored skill.

- Indentation (T08f's review, 2026-12-25): no lint rule checks it, and a
  review found a block indented wrongly. Add it to the request for a
  formatting rule in the skills repository.

- Layers (coordinator's review, 2026-12-23, asked for by the owner; no
  decision yet). Two points. AGENTS.md lets Format import only the
  result types of Features, but `eslint.layers.json` allows any import;
  tighten the lint before the rendering work. Domain also holds general
  tools (the persistent stack, natural numbers), and T08c put two
  generic algorithms in Format; if Features needs one, move it to Domain
  or ask the owner for a base layer.

- Whether the Domain builders should refuse an array with holes, which
  TypeScript types as dense without a cast, is open from T04a1's task
  review (`docs/landings.md`); a refusal would turn total builders into
  ones returning a `Result`. Decide before 1.0.

From T03d's gate (`mxtf6apb-l9ty6g`, F1, minor, overruled):
`test/domain/stack.test.ts` and `test/domain/cursor.test.ts` build the
unfrozen baseline of their freezing tests with an object spread, which
for a class instance or prototype gives an unrelated object.
`test/domain/checked-snapshots.test.ts` copies the target's own property
descriptors onto its prototype instead. The tests still assert
`Object.isFrozen`, and every freeze removal was caught, so coverage
holds. T04's tests should use the descriptor copy, and the next task
that touches these two files should switch them to it.

Follow-up from T02f's gate review (`mxpic8ya-142vof`, minor, recorded
under the owner's rule on late findings): three tests in
`test/docs/boundary-review.test.ts` pair depth six with a second defect
and then show that the defect alone is refused. That second check accepts
any refusal. Build the deep and the shallow input from one shared defect,
and assert the shallow input's whole message.

## For T06 and T07

- `fuelFor` gives the parser's fuel, which is the number of steps that the
  parser may take. The owner approved 4 L n + 2 steps for L nodes and n tokens
  with the design on 2026-12-13. On 2026-12-28 the coordinator proved in Lean
  that 3 L n + 2 steps are enough on every grammar that `check` accepts, and
  the owner approved that smaller fuel the same day. The proof is
  `smaller_fuel` in `PF/bound-joined.lean`, a file in the coordinator's folder
  `heald-checks`, outside this repository. The file compiles with the Lean
  project at `ed12680`, the commit before P-f, and no gate checks it.

  After P-h and before T06, the coordinator will prepare the task that makes
  the change. It changes the definition in section 10 of the design and in
  `proofs/heald/Heald/Parser.lean`, and the digest of `fuelFor` in
  `proofs/heald/functions.txt`. In P1f's row of the dossier and in P-f's
  examples, a fuel of 50 becomes 38. This search finds the other text and tests
  that depend on the definition:

  ```sh
  git grep -nE "4 · L|4 \* c\.lowered|4 L n" docs test proofs
  ```

  The coordinator tried the smaller fuel in a copy: `lake build` passed with no
  proof edited. Nobody has run the full gates on it.

- Follow-up of T02c's ruling C1: nothing mechanical checks
  `proofs/heald/dossier/functions-required.txt` against the design's
  tables, so the same two names swapped in it and in a regenerated
  `functions.txt` would pass, and review guards the list. When the
  correspondence gate lands, the Lean column of
  `test/correspondence/required.json` (design 11.2) must equal that
  file, and a check of that equality retires this blind spot.

For T07, the owner must approve adding these to the correspondence gate's
exclusion list (design 11.2), since they build or compare data and decide
nothing: `nodeId`, `childOf`, `nodeIdEquivalence` and the private helpers
`classSymbol`, `nonterminal`, `production` and `samePath` of
`src/domain/Lowered.ts`; and `zero`, `succ`, `naturalEquivalence`,
`enumerate` and the private `natural` of `src/domain/Natural.ts`.
T03d (`docs/plans/2026-12-18-t03d-cursor-stack-checked-task.md`, C8)
adds, for the same approval: the static methods `empty`, `push` and
`uncons` of `PersistentStack` in `src/domain/Stack.ts`; `Checked.make`,
the getter `Checked.source` and the private freezing helpers of
`src/domain/Checked.ts`.

For T06 and the owner (T03d's C9): design 7.6 counts each parser step as
constant work through hash lookups, and 6.9 has a map from FIRST to the
alternative. The approved Lean tables are lists searched from the front,
and T03d's `valueAt` mirrors them, so each lookup costs up to `L`
comparisons. Parsing stays linear in the input for a fixed grammar, but
with a larger factor of the grammar's size. A character-level Retrosheet
grammar may have hundreds of nodes, and fourth-out imports 2.4 million
play lines, so T06 should measure it and, if needed, bring the owner an
indexed lookup proved or tested equal to `valueAt`.

## Proofs: open obligations and gotchas

The two points below are open from P-a0's rehearsal (gate review
`mxqwb2vw-bwtoim`; the context is in `docs/landings.md`):

- Each new proof module imports the one before it. Two that both import
  only `Heald.Spec` can each get the same generated lemmas, and the
  comparison with the search then fails with their names.

- A new proof module also changes the committed parses `Root.json` and
  `Axioms.json`. Delete the two and run `bun run proofs`, which writes
  them and fails once, so that they can be reviewed.

- Deferred controls of T02e (ruling C7). Each waits on a theorem or a
  definition: `Admissible` for the C1 grammar of 8.1, the grammar of 14.2
  and a reduced JSON grammar, and `Realized` for the same three. They have no
  Lean definition yet. Each statement then needs the owner. The control
  for `S -> a R`, `R -> ε | b` has landed (`Admissible_aR`).

Codex runs under tarlatan with its own home folder, where Lean's version
manager cannot start. Set `ELAN_HOME` to the owner's `~/.elan` before a
launch of Codex that runs `bun run proofs`.

In Codex's sandbox `bun run test` runs under Node and does not say so.
`bun --bun` puts a stand-in for `node` in `/tmp`, which the sandbox does
not let it write, and the five tests of `test/ci-workflow.test.ts` then
fail because `Bun` is not defined. T04w's handoff mentioned it, and P-b1's
first session was closed over it. The coordinator reproduced it on
2026-12-26, and `bun node_modules/vitest/vitest.mjs run` started under Bun in
the same conditions. A small task: use that form in the scripts of
`package.json`, and make a Bun run of the suite fail at once when it is not
under Bun.

Two sessions cannot share the state directory's lock, and both Lean
tasks rebuild `proofs/heald`, so the sessions run one at a time.

## Waiting on the skills repository

- `check-axioms.sh` counts as theorems the field accessors of a
  structure whose fields are propositions, since Lean makes each one a
  theorem with a declaration range. Ask the skills repository for a gate
  that leaves out structure projections, as it already leaves out
  private and generated theorems (option (b) of the T02b blocked
  handoff). Until then the coordinator's ruling R2 of 2026-12-14 holds:
  `theorems.txt`, `Heald/Axioms.lean` and the report list the nine
  accessors of `Admissible` and `NamesSound` after the three laws, and
  `proofs/tools/Identity.lean` checks that each is Lean's projection of
  its field.

Also owed to the skills repository, consolidated on 2026-12-25; each
item's record is in `docs/landings.md` or under "Open items" above:

- An end-of-file rule (`eol-last`, or `no-multiple-empty-lines` with
  `maxEOF: 0`), so the gate catches a trailing blank line.
- A formatting rule for spacing around operators and for indentation
  (`@stylistic/space-infix-ops`, or a formatter check).
- A named-identity-values rule, so a bare `[]` or `""` fails the lint
  rather than review. The Skills session reports (2026-12-25) that this
  exists upstream as `rigor/named-values` in the TypeScript core
  profile, unreleased; vendor it when released, and fix the nine bare
  `[]` under "Open items" in the same change.
- Settled, removed from the asks (2026-12-25): the root-only clean in
  `check-axioms.sh` shipped in skills v2.2.0, heald's vendored copy
  removes only `.lake/build`, and the `proofs/bin/lake` shim is
  already gone from the repository.

Open in heald since skills v7.0.0:

- Before the coordinator opens P-g, the owner decides who runs the prose review
  for text that Codex writes. Version 6 of the block in AGENTS.md requires that
  review. In P-f the coordinator had that duty and landed the task without the
  review.
- Under the same block, a Codex session that finds its own mistake may stop
  partway. Tarlatan then cannot use the attempt, and the coordinator has to
  start a new session from the saved work. The owner decided on 2026-12-28 that
  Codex gets no exception from the rule to stop after a mistake.
- The coordinator still has to do the following, which came out of the second
  readers' reports on P-f and on the skills update. The first two come before
  P-g lands:
  - make the landing script refuse to run until the record of a prose review
    exists, if the task file says that the coordinator does that review;
  - after a script plants a fault, write the ruling about that fault from the
    script's output, and never before the run;
  - run the script that plants faults on a throwaway copy, so that a killed run
    leaves nothing behind;
  - write a script that lists the private Lean declarations that nothing uses;
  - make the script that collects rows for `generated.txt` accept only known
    kinds of generated names and print the others;
  - for each Lean comment that says why something holds, add an example that
    shows it, or delete the comment;
  - say in each landing record who wrote the patch;
  - from now on, tell the owner at once when a review finds a problem in an
    approved design;
  - check every factual claim in a text against its source before the first
    prose round and again at the end, and keep the command behind each count;
  - read every vendoring note again before the commit, against the final diff,
    because `vendor-check.py` cannot tell that a note is out of date.

The skill-level updates from the owner's 2026-12-25 review (timing
gates, proof scheduling, digest inventories and the rest) are a
separate list the owner holds; they change the skills repository, and
heald sees them by re-vendoring.

## Moved from T01 to the implementation tranches

The owner's scope ruling of 2026-12-13 moved these gate-review findings
(review `mxmkjvxc-q74i8f`) out of T01. They were overruled in session
`mxmg5mrw-bgodtd` with that note, and each goes verbatim into the task
of the tranche that meets it. The findings, verbatim:

```text
mxmkjvxc-q74i8f:F1 (major): Section 6.8 gives a false reason for withholding a factoring hint. Let A → a | ε and S → A b | A c. The original alternatives conflict on a, but the factored S → A (b | c) passes: A predicts a to consume and b or c to skip, and the suffix alternatives are disjoint. Keep the conservative hint rule if desired, but make the message say the hint procedure does not cover nullable leads. Add this case beside K15's example where factoring really does leave a conflict.

mxmkjvxc-q74i8f:F2 (major): The M20 fixture in section 15.3 cannot catch the stated scan defect. On empty input the initial S is nullable, so step scans an empty stack tail and completes S using its precomputed empty tree. It never visits R or the repetition. The Retrosheet check that does exercise the defect arrives in T10, after M20 is due in T06. Use a K11 fixture such as S = zip(ref(A), pure(1)), A = zip(token(a), pure(0)), on input a. After the match, the EOF scan must pass the second pending pure node.

mxmkjvxc-q74i8f:F4 (major): Section 17 schedules K18's owner and check cases in T03 and T04, but sections 5.2 and 15.2 specify a public-API fixture using char, which arrives in Format in T08, and the public facade arrives in T09. M29 also depends on the character-based numbers fixture in T04. Specify early fixtures using the Domain builders and a structured terminal alphabet, then schedule public-entry-point coverage once the facade exists.

mxmkjvxc-q74i8f:F5 (minor): Sections 7.7, 16.3, and claims row 22 say nullable repetition reports both R6 and R7. The Statement definition of check returns at stage 2 with R6, before conflictsOf runs. Leave the staged behavior intact and distinguish the reported left-recursion refusal from the prediction overlap that would exist if stage 3 were reached.

mxmkjvxc-q74i8f:F6 (minor): Section 6.6 promises that a conflict message counts the other shared lookaheads. The generic algebra in section 5.3 supplies a witness and emptiness, but has no cardinality operation. With representatives over structured tokens, a single equality class can contain infinitely many actual tokens. Specify a generic message that shows the witness and can indicate further shared lookaheads without promising an exact count.
```

## fourth-out's Retrosheet grammar reference (2026-12-18)

fourth-out's coordinator sent `docs/references/retrosheet-grammar.md` in
its repository for alignment, on the owner's instruction. heald's answer:
every form it lists can be written for heald once its shared prefixes are
factored by hand, and pitch matching across lines and the game-state
layer stay with fourth-out. Open:

- Settled the same day: a location always starts with a digit, over all
  2,402,116 play lines, so `/FL` is always the foul modifier and `/FDP`
  the double play. After the first digit a location holds digits and the
  letters D F L M R S W X, then an optional + or -. A type with no
  location may still end in + or -; `P!5F` occurs once.

- For T10, heald asked for the event field as productions, the full list
  of forms with counts, must-accept and must-reject lines by layer with the
  expected error position, and the Retrosheet notice requirement. fourth-out
  recorded the request; whether it produces them is its owner's decision.
  Retrosheet asks for its notice wherever its data is distributed, and
  fourth-out commits only synthetic fixtures for that reason. The
  current wording, which fourth-out confirmed from
  retrosheet.org/game.htm on 2026-12-18: "The information used here was
  obtained free of charge from and is copyrighted by Retrosheet.
  Interested parties may contact Retrosheet at 20 Sunset Rd., Newark, DE
  19711." Older copies end with the web address instead. Synthetic
  strings would keep heald clear of the notice too; the owner decides,
  under dependency-intake.

## After 1.0: ABNF export and import (owner, 2026-12-19)

- ABNF export (asked through fourth-out, 2026-12-19): should heald emit
  RFC 5234 ABNF from a grammar, so fourth-out's Retrosheet event-field
  grammar (its roadmap item 8) comes from the heald grammar instead of
  a second hand-written one? The coordinator's reading: heald's choice
  is context-free alternation, as in ABNF; PEG's ordered choice is a
  different reading. So the exported language would be the same language. Actions, values and
  labels have no ABNF form and would be dropped, the labels perhaps as
  comments. Only grammars over code points fit. Points needing care:
  case-insensitive ABNF strings (write %x, or %s per RFC 7405), the
  restricted ABNF rule names, and references across rule sets. To
  verify before relying on it: that PEG and CFG readings agree on LL(1)
  grammars, which the coordinator knows only from memory. If added, it
  fits after T04e and T09, perhaps in rendering, with a tested claim
  that the export's language equals heald's. Owner, 2026-12-19: after
  1.0. The owner also asked about the reverse, ABNF to heald. The
  coordinator's reading: it is feasible, since every ABNF form except
  `<prose>` has a heald counterpart. Counted repetition becomes copies
  followed by nested optionals, and a quoted string becomes a sequence
  of {lower, upper} classes. The main limit is that much real ABNF is
  not LL(1) and `check` would refuse it with its reasons. Automatic
  rewriting, such as left-factoring or the removal of left recursion,
  would be an invented algorithm needing review, so not in a first version.
  Imported grammars yield a parse tree or the matched text, since ABNF
  has no actions. Suggested as a companion to the export, after 1.0, with a
  round-trip test between the two that keeps the language. Not
  decided. Asked whether the post-1.0 context-sensitive work (the
  `Dynamic` stages) would help: not with non-LL(1) ABNF, which is a
  context-free problem. A monadic or backtracking parser reads `/` as
  ordered choice, which changes the language. Accepting any ABNF needs a
  general CFG algorithm such as Earley, GLL or GLR, which would be a
  separate design question. (The T04f1 span oracle is such a recognizer,
  but as test code: roughly cubic, with no trees.) The stages do fit
  the parts RFC grammars leave to `<prose>` because ABNF cannot express
  them, such as HTTP's chunk-size then chunk-data. An import could turn
  the context-free part into checked rules and leave those holes to
  hand-written `Dynamic` stages, so the import belongs after the
  bounded stages.

## After 1.0: context-sensitive parsing (owner, 2026-12-18)

The owner asked how heald could later parse formats where a value read
earlier decides how later input is read, and had Codex survey the prior
art. The brief, report, 23 source notes and search log are in
`docs/research/context-sensitive/`. Codex wrote them; their wording was
edited only to pass the prose gate. Their citations are as Codex
recorded them, each marked verified or unverified, and the design task
checks each one it relies on. Agreed with the owner: a separate
`Dynamic` type that `check` refuses, closed upward, entered from a
namespace or a pipeable function. The report's findings:

- Checking each stage alone is not enough. A stage "optional `a`"
  followed by a stage "`a`" passes both checks and fails on the valid
  input `a`; per-stage checks also leave ambiguous splits, endless
  zero-width stages and exact expected-next unsettled.

- Recommended order: two passes (parse, then validate) until a consumer
  needs value-dependent framing; then bounded stages, each an exact-length
  region parsed by an ordinary checked grammar, a case from a finite
  table, or a counted repetition of self-delimiting elements; general
  bind only for a consumer that needs it.

- Closest proved precedents: EverParse's exact-length truncation (F*),
  Vest's prefix lemma (Verus), and Sarracino, Tan and Morrisett's
  dependent regular grammars (Coq). None proves heald's combination, so
  the Lean statements the report sketches are proposals for the owner.

## After 1.0: what heald would still lack (2026-12-19, no decisions)

The owner asked whether two-way ABNF would make heald do everything a
modern parser library does. The coordinator's answer: no. heald is
ahead of most libraries on analysis before input, exact expected-next,
positioned diagnostics and proof-backed correctness. It would still
lack the following, roughly in the order a typical user would feel the
lack. The comparisons with other libraries are from memory unless
`docs/prior-art.md` checked them.

1. Lexing and longest match: telling the keyword `if` from the
   identifier `iffy` needs a lexer or more than one character of
   lookahead. Libraries offer a token layer, or whitespace and word
   helpers (megaparsec's `lexeme`, parser-ts's `char` and `string`
   modules).

2. Operator precedence: an expression builder, Pratt parsing, or
   precedence declarations (Menhir, bison). In heald, chains of rules
   are written by hand.

3. Error recovery: several errors and a partial tree after the first
   error (tree-sitter, Lezer, Roslyn, Chevrotain). The parser and the
   analysis would have to agree on what recovery means.

4. Grammars beyond LL(1): LR and LALR (bison, Menhir), general
   context-free parsing (GLR, Earley), adaptive lookahead (ANTLR).

5. Incremental reparsing after an edit.

6. Lossless syntax trees that keep whitespace and comments.

7. Printing back: grammars that both parse and print, with a
   guaranteed round trip.

8. Layout sensitivity, such as indentation rules (perhaps in part
   through the `Dynamic` stages).

9. Speed through generated or table-driven parsers, and streaming
   input.

10. Other grammar formats: W3C and ISO EBNF, ANTLR `.g4`, tree-sitter.

Items 1 and 2 fit heald's LL(1), analysis-first design without
changing its foundations. Item 3 is harder, and the rest are larger
design questions. Against parser-ts (`docs/prior-art.md`), heald
already matches the error shape and positions. It lacks the
convenience layer (numbers, quoted strings, whitespace and word
helpers) and `chain`, which arrives as `Dynamic`. Chevrotain,
recorded there as the main competitor, covers items 1 and 3 and sets
the bar. The owner ranks these later.

Phasing (owner, 2026-12-19: "Do the pragmatic ordering, but never
losing rigor"). Every item carries 1.0's full rigor: a design, Lean
statements the owner approves, proofs, independent oracles and planted
faults. No release trades any of these for scope. Sizes are the
coordinator's judgment, as shares of 1.0, give or take half.

- 2.0, everyday grammars and exchange (about 60%): lexing and longest
  match, the precedence builder, error recovery, and ABNF export. Each
  extends the LL(1) model that 1.0 proves; none adds a second model.

- 3.0, formats where earlier values decide later framing (about 55%):
  the `Dynamic` bounded stages, ABNF import (its `<prose>` holes need
  the stages) and layout sensitivity.

- Later, only for a named consumer that needs it (about 190%):
  grammars beyond LL(1); incremental reparsing; printing with a
  guaranteed round trip; generated parsers; lossless trees; other
  grammar formats.

The alternative was `Dynamic` in 2.0 and recovery in 3.0, right if a
consumer needs value-dependent framing first. The owner chose the
order above, since recovery and lexing reach more users and
fourth-out's text formats do not need `Dynamic`.

## Decided (owner, 2026-12-13)

- `vision.md` approved.

- License: MIT.

- Publish to npm: yes, as `heald-parser`. `heddle` is taken, and npm
  refused `heald` as too similar to `read`. A `0.0.0` placeholder
  reserves the name.

- The second grammar is JSON.

- The project folder will be renamed from `heddle` to `heald` by the
  owner, later. Paths in these docs already say `heald`.

- Lean: in scope and early. The design tranche plans for it, so the
  proposal in `docs/lean.md` to ship 1.0 without proofs is superseded.
  The Skills session answered on 2026-12-13. No in-flight skill covers
  Lean, so `proof-dossier` governs that work. Its rules: statements
  first, each labeled and approved before any proof; no `sorry` or
  `admit`; an axioms report gated from the start (waxwing lacks that
  gate: Ethan826/waxwing#3); and the gap between the model and the
  code stated. The in-flight skill `exact-and-total` (due in skills
  v2.1.0) covers the TypeScript core: termination measures for every
  loop and recursion, and exhaustive, total matching. Vendor it from
  the v2.1.0 tag once it exists; the draft in the worktree may still
  change. Skills will say when the tag
  is pushed.

- fourth-out's tarlatan grants hold here. Copy them into a "Delegation"
  section before the first session.

- Moving the existing projects under `~/Desktop/projects`: later.

## Bootstrap exceptions

None remain. The axioms gate checks `proofs/heald` on every run, and the
TSDoc gate requires `src/` and at least one documented export.
