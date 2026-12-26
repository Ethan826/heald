# Backlog

Open decisions and follow-ups until the owner authorizes filing issues.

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

Random roles (owner, 2026-12-16): for each new code or proof task, a draw
of tarlatan's measurement study picks which client implements, and the
other runs every review. The owner approved the pushes that each drawn
session's draw, outcome and deviations make to the `measurement-anchors`
branch of tarlatan's repository. Pushes of heald's commits still need the
owner each time.

Draws resume (owner, 2026-12-19): the measurement study's live draws
resumed in period 2 with Codex's share at one half. T04g finishes with
the roles it opened with (Codex implements, Claude reviews); draws
start with T04f1. heald's tarlatan wrapper moves from v0.3.12 to v0.3.13
after T04g lands. Before heald's first draw (owner, 2026-12-19): heald's code
tasks are enrolled in wave 1, and the study may push T04f1's draw,
outcome and any deviations to the `measurement-anchors` branch of
tarlatan's repository. The wrapper moved to tarlatan v0.3.14 (pin `91fe65e`) on
2026-12-20 with the owner's OK, at a step boundary, and to v0.3.15 (pin
`3df3c4e`) on 2026-12-21, between sessions, with the owner's OK. Wave 1's implementer cap (12 draws, across every target) was
reached at T04f2's draw on 2026-12-20; the owner opted T04f2 out, logged
with the study's opt-out command, and ran it with fixed roles (Codex
implements and corrects, Claude reviews). Later tasks follow the same
path until the owner and the Tarlatan coordinator start a wave 2.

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
the local `bun run verify`, before a review and before a landing, and CI's
log alone judges the batch margin. heald is public, so its standard GitHub
runners are free. The coordinator may push `ci/` branches, open pull
requests from them and merge them. It merges to `main` only work that has
passed its final review and CI. A records commit that changes only
Markdown runs `bun run check` locally, and CI runs the rest.

The measurement study is finished (2026-12-25). heald enrolls no more
tasks and needs no opt-outs, and the owner chooses each task's roles.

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

T04a1's task review (owner, 2026-12-18): a grammar too large to unfold
into one array, and a sparse array given to a builder, are outside the
domain and stated in TSDoc; no refusal is added. Open: whether the Domain
builders (`oneOf`, `fromList` and the other array-taking builders)
should refuse an array with holes, which TypeScript types as dense
without a cast; that would turn total builders into ones returning a
`Result`. Decide before 1.0. In `src/features`, a function that mirrors
a Lean definition may exceed the readable-functional-code declaration
budget as far as its local helpers need, since design 11.2 allows no
other top-level function there; its TSDoc says so. M1 splits into M1a
(`lowerAlts`) and M1b (the walk inside `lowerExpr`) for T07's inventory.

T04a1 (`docs/plans/2026-12-18-t04a1-lowering-task.md`) landed on
2026-12-18 as `7ff6dc8`, from session `mxttw5ek-2z2ua6`, after one
correction. Codex implemented and Claude reviewed, by the owner's choice.
The coordinator planted 29 faults and 28 were caught. The miss was a
lowering walk that recurses once per node: the 4,096-element tests fit
Bun's stack, so ruling R12 added a 100,000-alternative test, which fails
with RangeError against that walk (R13). The gate found nothing. The
other ten T04 drafts are in the coordinator's checks folder
(`T04/draft-*.md`); each is reconciled against the landed code before
its own task review, and T04f3's procedure goes through
`adversarial-procedure-review` before its session. T04g is next.

Family E's size (design 11.5; coordinator record, 2026-12-19, from
T04g's handoff, session `mxukwcu9-hhea33`): the generator, run at the
design's bound of four constructors per rule body, yielded 3,450
expressions (10, 40, 360 and 3,040 by exact size) and 11,905,950
grammars (3,450 with one rule and 11,902,500 with two). That exceeds
200,000, so as design 11.5 directs and the owner's decision 1 confirms,
family E uses expressions of at most three constructors: 410
expressions and 168,510 grammars (410 and 168,100), each with 84 input
entries (77 distinct inputs) and 31 prefixes. Recorded before any
semantic run on family E. Family R at seed `heald-T04g` gave 2,000
grammars, 400,000 random inputs, 55,676 sampled members, and 127
foreign references among 2,276.

T04g (`docs/plans/2026-12-19-t04g-families-task.md`) landed on
2026-12-19 as `e5a6cbe`, from session `mxukwcu9-hhea33`, after one
correction; test code only, under `test/oracle/`. Codex implemented and
Claude reviewed. The coordinator planted 150 faults; 137 were caught at
first. Of the 13 misses, 8 a caller could observe: a `list` action that
reversed its elements (the test used a palindrome) and seven freezes on
returned values, the choice node and the sample tokens. The correction's
tests catch all eight (R14). The other 5 freeze module-private
containers no caller sees (R12). A minor finding about timeouts was
traced to concurrent planted-fault runs under machine load and settled
with measurements (R15): 9.5 seconds alone against a 60-second limit.
The gate found nothing. T04f1 is next, the first slice under the
resumed role draws.

T04f1 (`docs/plans/2026-12-19-t04f1-span-oracle-task.md`) landed on
2026-12-19 as `3fc696b`, from session `mxusvs22-3bqd9x`, heald's first
session under live role draws: Claude implemented and corrected, Codex
reviewed (receipts beside the task file). The study recorded both the
first attempt and the first correction as successes. Three corrections:
the second finished minor test and cost items, and the third, granted by
the owner, made every cell and memo index in both oracles exact, after
Codex found two numeric keys that pass 2^53 inside the task's domain.
The coordinator's planted faults caught 34 of 39 at first; the rest
were fixed or shown unobservable, and each exact-index regression fails
against its restored flat key. The coordinator misread one line in its
first planted-fault ruling and corrected it (R17, R18). The full O1 run
adds about a minute to `bun run test`. T04a2 is next.

T04a2 (`docs/plans/2026-12-19-t04a2-source-interpreter-task.md`) landed
on 2026-12-20 as `5847a24`, from session `mxv26cbz-fa4wmq`, the second drawn
session: Codex implemented, Claude corrected and reviewed (receipts
beside the task file); the study recorded both outcomes as successes,
after one correction. K10 catches every lowering fault it exists for
(M1b, M29, M30) through its own tests. The source and lowered sides share
one counting core, so faults there are invisible to K10; the
coordinator's planted faults found three (a count by maximum, the
10,000 boundary, only first trees kept) and three unfrozen records,
and the correction's direct tests catch them all. The planted-fault run
was stopped twice for low memory, caused by the coordinator's own
count fault making a 2^32-tree test build every tree; the witnesses
therefore leave out the two 2^32-tree tests. The full suite takes about
five minutes. T04f2 is next.

T04f2 (`docs/plans/2026-12-20-t04f2-viability-oracle-task.md`) landed
on 2026-12-20 as `73bbed3`, from session `mxwj53ae-54he3i`. It was not
drawn: wave 1's implementer cap was reached, the owner opted it out, and
it ran on fixed roles (Codex implemented and corrected, Claude reviewed).
The coordinator's planted faults were caught 16 of 19 times (R13); R14
added a harness test that feeds the comparison a productivity
disagreement in each direction. Review 1 found four defects, one
correction fixed them, and review 2 and the gate found none. O3 still
covers all 168,510 family E grammars. The owner's check measured the
full suite at 19 minutes 16 seconds (R15); the handoff had reported
10 minutes 57 seconds. The speed task below comes next.

T04s (`docs/plans/2026-12-21-t04s-suite-split-task.md`) landed on
2026-12-23 as `11c90e5`, from session `mxxxa2rq-em47lg`, the first heald
task drawn in the study's wave 2: Codex was drawn to implement and to
correct, and Claude reviewed. Review 1 found three defects, one
correction fixed them, and review 2 found none. The final review found
one minor gap, overruled under the late-findings rule and recorded
under "Duplicate control" below. In the owner's check of the final tree
`bun run test` took 505 seconds and `bun run test:exhaustive` 1,637
seconds, on a machine shared with other sessions; the check of the
first handoff measured 384 and 1,102. The slowest batches were 5,361 ms
(K10 family E), 3,032 ms (K10 family R), 2,524 ms (O3) and 1,777 ms
(O1), against a margin of 6,000. The recursion rewrite comes next.

T08c (`docs/plans/2026-12-23-t08c-iteration-task.md`) landed on
2026-12-23 as `adea4a4`, from session `my0mkvb5-3nkohf`. Draws in wave 2
chose Claude to implement and Codex to correct, and Codex ran every
review. Review 1 found four defects, one correction fixed them, and
review 2 and the final review found none. The coordinator planted 17
faults and all were caught. `codePoints.member` is slower, as the owner
accepted on 2026-12-23: about 125 ns a call for a class of one range,
against about 30 before. The skills re-vendor comes next.

T08d (`docs/plans/2026-12-24-t08d-comments-task.md`) landed on
2026-12-25 as `e126ce4`, from session `my1zm2er-phnbk5`. The study's wave 2
had reached its implementer cap, so the owner opted it out and chose the
roles: Codex implemented and corrected, Claude reviewed. Review 1 found
one minor defect, one correction fixed it, and review 2 and the final
review found none. All 27 planted faults were caught, and a comparison
of tokens showed that no code in `src/` changed.

T08e (`docs/plans/2026-12-25-t08e-node-task.md`) landed on
2026-12-25 as `05d1e0f`, from session `my3cny6v-m2fsct`. It was not drawn: the
owner chose the roles. Codex implemented, and Claude's one review, of the
whole tree, found no defects. All 26 planted faults were caught. CI ran the
full verify on the same files (run 51837399229): 80 files passed under
Node in 49 seconds, and the slowest oracle batch took 4,410 ms.

T08f (`docs/plans/2026-12-25-t08f-ci-parts-task.md`) landed on
2026-12-25 as `239952c`, from session `my3j94cu-jkegc7`. Codex implemented and
corrected, and Claude reviewed. The task review found that the test
guarding the list of parts ran inside one of them; CI's first job now runs
it. Review 1 found three untidy places and no defect in behavior, and one
correction moved the code. All 42 planted faults were caught, and three
more made CI fail as they should. CI ran the landed files in 25 minutes (run
51864230355), against 69 to 98 minutes before.

T04b's draft searched each table from the front for every symbol, as the
Lean definitions do. The coordinator timed it on 2026-12-25 on made-up
grammars shaped like a play grammar, and `reachable` took 5,660 ms on 243
nodes. The owner approved an indexed lookup that day, `indexTable`, tested
equal to `valueAt` and not proved; the design's section 10 lists it. The
later analyses use it too, and T06 should measure the parser with it.
Because it runs `valueAt` on one bucket of the table, a short Lean lemma
could prove the step, if the owner wants that.

Long literals (owner's decision 5 above asks for a measurement;
2026-12-25): `string` nests one level for each letter, and the rounds grow
with the depth. In the prototype `reachable` took about 50 ms on one
literal of 50 letters, 0.6 to 1.7 seconds on 150 and 14 to 32 seconds on
400, on a loaded machine. Three hundred words of five letters took 0.2
seconds. Before 1.0, decide whether `string` should nest in balance, or
whether the documentation should give a length.

A document broke a test (2026-12-25). Listing `indexTable` in the design
changed the census that `test/docs/crosscheck.test.ts` pins, from 14,126
nodes to 14,159, and T04b's first session stopped on the seven failures.
The added item holds exactly the 33 nodes: one item, one paragraph, seven
code spans, nine line breaks and 15 texts. It got through because the rule
of that day had left the tests to CI, and the coordinator opened the
session before CI had finished. AGENTS.md now asks for the tests in
`test/docs` with any change to Markdown.

T04b (`docs/plans/2026-12-25-t04b-analyses-task.md`) landed on
2026-12-25 as `3d9190f`. Codex implemented and corrected, and Claude reviewed. Its
first session, `my3pcn56-2fqjlm`, was abandoned over the broken document
test above, and `my3q6ztl-711ksm` restored the same work. K4 agrees with
the oracles on all 168,510 grammars of family E and all 2,000 of family R,
under Bun and under Node. Review 1 found two gaps in tests and none in the
source, and one correction closed them. All 55 planted faults are caught.
CI ran the landed files in run 51882623325. At 3,170 nodes the slowest table,
`reachable`, took 2.8 seconds on a loaded machine. T04c is next.

## Bootstrap exceptions

None remain. The axioms gate checks `proofs/heald` on every run, and the
TSDoc gate requires `src/` and at least one documented export.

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

## For the owner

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
- Stack-safety tests run only under Bun, whose JavaScriptCore performs
  proper tail calls, so a function that recurses once per element in
  tail position passes them; under Node's V8 it overflows. Found
  2026-12-18 by T08b's planted faults (ruling R11): a tail-recursive
  `positionAt` walk passed the 100,000-line test, while the non-tail
  form failed with RangeError. Every stack-safety test in heald shares
  the blind spot. Options: run those tests under Node as well, which
  needs Node in CI, or a lint rule against self-recursion in `src/`.
  The owner chose running them under Node as well (2026-12-18), as a
  small task after T08b, and asked whether to require trampolining; see
  the coordinator's answer in that task. T04a1's 100,000-alternative
  test builds its choice with `oneOf(...alternatives)`, a call with
  100,000 arguments; under Node, check that V8 accepts it, or build the
  test's choice another way.
  Done in T08e (`05d1e0f`): every fast test file but the five oracle
  population files runs under Node, and V8 accepts that call.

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

- Two files T04g landed end with a blank line (`test/oracle/alphabet.ts`,
  `test/oracle/build.test.ts`); `git apply` warned at the landing. No
  gate refuses it: the lint has no rule for blank lines at the end of a
  file. The two lines were removed with the Bun 1.5.0 intake commit
  (2026-12-19). Still owed: ask the skills repository for the rule (ESLint's `no-multiple-empty-lines`
  with `maxEOF: 0`, or `eol-last`), so the gate catches it.

- Bun 1.5.0: done on 2026-12-19, before T04f1 landed, because the
  machine's `bun` was upgraded during T04f1's session to escape 1.4.5's
  JIT miscompile of Effect code (`docs/dependency-intake.md`). CI pins
  1.5.0. T04f1's recursive-search fault is planted again on 1.5.0 as
  part of that session's own planted-fault run.

- T04a2's gate noted `const picks =(size` in
  `test/oracle/tree-count.test.ts:28`, with no space after `=`; no gate
  enforces spacing around operators. Fix it in the next code commit,
  and ask the skills repository for a formatting rule (ESLint's
  `@stylistic/space-infix-ops`, or a formatter check), together with
  the blank-line rule asked for above. The spacing was fixed in T08c
  (`adea4a4`); the rule is still to be asked for.

- Batch margins (2026-12-20). `bun run test` failed on main while other
  sessions loaded the machine (load average 40 to 46): K10 family E
  batches that take 12 to 18 seconds unloaded passed their 60-second
  limit, at about 77 seconds. The batches were sized from an unloaded
  rehearsal with a margin of three to five. With the owner's OK, K10's
  batches went from 2,000 cases to 250 and O1's from 10,000 grammars to
  1,250, under a 60-second limit each (O1's was 90), with coverage and
  denominators unchanged. A first cut to 500 and 2,500 still took up to
  10.4 seconds in a full parallel run, so both were halved again. Size
  future batches the same way: the time in a full `bun run test` at
  most a tenth of the limit.

- Skills v4.0.0 (released 2026-12-20) adds `rigor/no-unbounded-recursion`
  at error level, with an audit command that every check must run. On
  heald's main it flags two recursive helpers: `search` in
  `src/format/codePoints.ts` (binary search over a class's ranges) and
  `classOf` in `src/format/chars.ts` (balanced unions over a text's code
  points). Owner, 2026-12-20: rewrite both as iteration, through
  abstracted looping constructs (Effect's `Iterable.unfold`, `Arr.unfold`
  or a fold), never `while` or `for` statements and never an approval
  record. `search` keeps its logarithmic steps; `classOf` unites
  neighbors in rounds and keeps O(k log k). Do it as one small task after
  T04f2 lands, then re-vendor v4.0.0 with its audit in `bun run check`.
  The rewrite landed in T08c (`adea4a4`), as folds and not `unfold`, which
  was slower for `search`.
  The Node stack-safety gate the owner chose is its own task, right
  after the recursion rewrite (owner, 2026-12-20); the Skills
  coordinator says it blocks enrollment.
- O3's cost (owner, 2026-12-20). T04f2's first attempt ran O3 over all
  of family E as ruled; `bun run test` grew from about 5 minutes to
  about 18, and its slowest batch took 19.6 seconds against 60. The
  owner chose to keep full coverage and make it faster in T04f2's
  correction (one span-oracle run on each length-7 string answers
  membership for all its prefixes), with batches split to the margin
  rule. If the suite is still too slow after that, the owner sees the
  measurements before any coverage is cut.
  Outcome: the correction cut O3's summed batch time from 8,880 s to
  6,567 s, and its slowest batch from 36.2 s to 9.6 s, but the suite
  still took 19 minutes 16 seconds against about 6 before T04f2, and
  106 O3 batches took over 6 seconds. The owner chose on 2026-12-20 to
  land T04f2 as it stood and to make the suite faster in a small task of
  its own, ahead of the recursion rewrite: speed up O3 again without
  dropping any case, and split K10's family R batches, 39 of whose 41
  take over 6 seconds (the slowest 20.7 s), which breaks the margin rule
  T04a2 set. Every batch must meet the margin rule in a full run, and
  the owner's check must measure that itself instead of taking it from
  the handoff.
- Why the timing slipped through (2026-12-20). T04f2's handoff reported
  a 10 minute 57 second suite and a 4.5 second slowest batch; the owner's
  check measured 19 minutes 16 seconds and recorded it as R15, yet both
  later reviews repeated the handoff's figures, since neither may run
  the suite. The check script printed the slowest batch of any oracle,
  not O3's, and compared neither number with the target. Fix: the
  coordinator's check scripts compare the measured suite time and every
  batch time with the stated target, per oracle, and stop when one
  misses; review briefs cite the measured ruling in place of the
  handoff's figures.
- Suite split (owner, 2026-12-21). T04f2's push took 83 minutes 47
  seconds of tests in CI against 19 minutes 16 seconds locally. The owner
  chose to split the family E oracles: `bun run test` runs a fixed
  stratified sample of family E, and `bun run test:exhaustive` runs all
  168,510 grammars; `verify`, and so the owner's check and CI, runs both
  on every code commit. Markdown-only records commits skip the
  exhaustive run, as they skip the proofs. Task T04s
  (`docs/plans/2026-12-21-t04s-suite-split-task.md`) also makes O3
  faster by two exact reuses and sizes every batch to the margin rule.
- Load failure (2026-12-21). Before T04s, `bun run test` failed on main
  (`08d5256`) while other sessions held the load average as high as 82:
  one K10 family R batch passed its 60-second limit, and 746 batches took
  over 6 seconds. A rerun at a load of 12 passed. T04s split those
  batches, and the coordinator's scripts now wait for a one-minute load
  under 12 before a full run.
- Duplicate control (T04s final review, 2026-12-22). In
  `test/suite-gates.test.ts`, the control for repeated batches also
  leaves out a worker's own batches and asserts only that some error
  exists, so it would pass even if `batchErrors` stopped reporting
  repeats. Run directly, `batchErrors` does report them in both modes.
  In the next code task, assert the `unexpected or repeated:` error by
  name and add a case that repeats a batch and omits none.
  Done in T08c (`adea4a4`).
- One batch over the margin (2026-12-23). K10 family R's batch
  `[1985, 1986)` is the slowest of its oracle in every full run measured:
  2,532 and 3,032 ms in the owner's checks, then 6,889 ms in T04s's
  landing verify and 6,509 ms in CI, against a margin of 6,000 and a
  limit of 60,000. So T04s's landing note above, which gives 3,032 ms,
  describes the owner's check and not the landing. The batch holds one
  grammar with 243 pairs, so a split must divide its pairs. It got
  through because the landing script ran `bun run verify` without the
  batch-time check that the correction script runs. Fix: split the batch
  in the next code task, with its totals unchanged, and run the batch-time
  check on the landing's verify log and on CI's.
  Done in T08c (`adea4a4`): the case runs in parts of ten inputs, and the
  landing script checks both logs.
- The margin under load (2026-12-23). In T08c's second full check, three
  O3 differential batches took 6,267 to 6,733 ms while other work held
  the load average near 30; that whole group ran at about twice its
  usual time. On a quiet machine the slowest batch of any oracle took
  3,122 ms. The scripts wait for a low load before a run, but nothing
  stops load that arrives during one. If it happens again, halve the
  differential batches, which hold four grammars each.
- The margin on CI (2026-12-24). T08c's CI run passed, but five K10
  family E batches took 6,043 to 6,239 ms on a slow runner, where every
  oracle took 1.7 to 1.9 times its time in T04s's CI run. The next CI run
  met the margin (slowest 4,085 ms), and T08d's, on
  2026-12-25, missed it again on a slow runner: six K10 family E batches
  took 6,083 to 6,459 ms. T04s set the margin for a full local
  run. The owner decided on 2026-12-25 that it binds CI too. Done in T08e
  (`05d1e0f`), which halved the K10 family E and O3 differential batches.
- Times the margin check does not see (2026-12-25). The two slowest
  tests, over family R, took up to 43,431 ms of a 60-second limit on a slow
  runner; T08f (`239952c`) split them into batches, which print their times. Others
  still print none. On that runner "builds classes from 100,000 distinct
  points without stack growth" took 16,243 ms and "F1: agrees with
  codePointAt on every unit and surrogate pair" 13,090 ms, each of a
  30-second limit, and in `test/oracle/exhaustive.test.ts` "enumerates the
  reduced ordered rule products exactly once" took 15,086 ms of 60. Split the
  ones that divide, in the next task that touches those files.
- CI in parallel (2026-12-25): done in T08f (`239952c`). A push to `main` still
  repeats the whole run on files that already passed. The coordinator
  keeps it, because a skip would be a way around the gate.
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
- Skills v5.0.0 (released 2026-12-21) makes literal empty strings, empty
  arrays and bare fold seeds errors, and adds
  `rigor/no-string-concatenation`, which exempts test files. Owner,
  2026-12-21: the re-vendor queued after the recursion rewrite goes to
  v5.0.0 in place of v4.0.0, and fixes the new errors in the same change.
  Owner, 2026-12-23: v5.1.0 instead. Done on 2026-12-24
  (`docs/dependency-intake.md`). The owner decided on 2026-12-24 to
  drop the design citations from the comments in `src/`; done in T08d
  (`e126ce4`).
- The recursion check could delete the repository (2026-12-24, fixed in
  `ec16a7a`). `tools/recursion/check.sh`, new with skills v5.1.0, nested
  `mktemp` inside `cd "$(...)"`. When `mktemp` failed, `cd` stayed in the
  repository, which became the work directory that the script deletes on
  exit. A read-only task review ran into it, and its sandbox prevented
  the deletion. It got through because the script was tried only with a
  working temporary folder. Ask the skills repository for a shell rule in
  gate-integrity: a script that deletes a directory is also run with its
  setup made to fail.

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

## T02b findings for the coordinator

Settled: the shim's mode 755 (set by the coordinator's logged change of
2026-12-14; the shim itself went with skills v2.2.0), the nine
accessors (ruling R2), and the owner column of
`generated.txt` with its link rule (ruling R6, which supersedes R5 and
R3). No T02b finding is open.

- The link rule, as `proofs/tools/Identity.lean` implements it: an owned
  entry passes only when the entry is referred to by, or itself refers
  to, the type or value of its owner or of a constant that
  `generated.txt` lists without an owner under the owner's name as a
  proper prefix. On the real build the 21 `DecidableEq` entries pass
  through their owners, and the two `PSigma.casesOn._arg_pusher`
  helpers pass through `Heald.seval._unary.eq_def` and
  `Heald.eval._unary.eq_def`, the equation lemmas Lean generated under
  their owners' names. R5's rule had failed on those two helpers,
  because neither `seval` nor `eval` refers to them. The fixture
  `other_prefix` gives Grammar's helper the owner `Heald.eval`. Its only
  referrer is then `Heald.seval._unary.eq_def`, which sits under another
  declaration's name, and the check fails, naming that referrer.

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

## T02b and T02c: the gates around the approved statements

The owner split T02 on 2026-12-13. T02a
(`docs/plans/2026-12-13-t02-lean-statements-task.md`) placed and
checked the approved text; it landed as `1cd7a40`. The rest was split
again on 2026-12-14, under the owner's instruction to size each task to
converge in about two corrections:

- T02b (`docs/plans/2026-12-14-t02b-axioms-gate-task.md`): the axioms
  gate on `proofs/heald` with its clean build, ending the bootstrap
  exception; the `lake` shim, now cleaning the root package by name
  (its ruling C1 records the coordinator's test that the design's
  move-aside re-fetches the dependency); the proofs of L7, L9 and L13
  and nothing else; the exact report and the agreed axiom set; the
  dossier's proved rows. It answers F2 (the move-aside is replaced),
  F5, F6 (the report part) and F9 (the shim part), and F3's
  axiom-per-theorem part.
- T02c, whose task the coordinator writes once T02b closes: the
  inventory of executable definitions with digests (`functions.txt`,
  design 11.2), answering F7; the kernel controls of 10.8 that need no
  theorem, answering F8; and the CommonMark cross-check below.

The second T02 task review's findings these two answer, verbatim:

```text
mxmoomel-fya5ns:F2 (major): Recover kept packages before taking the checksum, exercise that order through the full proof command, and verify the move-aside clean with real Lake offline.

mxmoomel-fya5ns:F3 (minor): Record actual proof status on blocked handoff, link the dossier evidence and axiom dependencies, and complete the dependency intake beyond staging facts.

mxmoomel-fya5ns:F5 (major): Check each law proof's type against its approved proposition and cover additional proofs that the public theorem inventory omits.

mxmoomel-fya5ns:F6 (major): Require exact axioms report entries and enforce the agreed axiom set. Include the root Heald.lean in the forbidden-construct checks.

mxmoomel-fya5ns:F7 (major): Define the executable digest boundary and show that a change confined to a marked definition's where helper changes its digest.

mxmoomel-fya5ns:F8 (major): Pin the required kernel controls and prove that deletion or a vacuous replacement is detected. Use the design's separating refusal grammars.

mxmoomel-fya5ns:F9 (minor): Require Clean to pass and preserve the reason-specific failures for Sorry and Extra. Update the bootstrap and dependency intake notes when enabling the gate.
```

Also for T02c (owner, 2026-12-14): cross-check the 13 Statement
blocks, their count and contents, against a pinned CommonMark reference
parser, after a dependency-intake review. T02a's extractor fails closed
on any Markdown outside the subset the design uses (session ruling R16);
the parser is the second line of defense against the hiding class that
five of T02a's reviews found.

The owner split this work four ways on 2026-12-14, again to converge
in about two corrections. The tasks run in this order:

- T02d (`docs/plans/2026-12-14-t02d-commonmark-task.md`): the
  CommonMark cross-check, on `commonmark` 0.31.2, which is pinned as a
  devDependency and reviewed in `docs/dependency-intake.md`.
  Done on 2026-12-14: implemented and reviewed in session
  `mxnl5rbt-2oheh5`, not yet landed; the coordinator records the
  landing. `test/support/crosscheck.ts` is the check. Its fixtures, its
  scan floor and the contract test of `test/support/commonmark.d.ts` are
  in `test/docs/crosscheck.test.ts`. Every must-fail fixture fails by
  the parser alone and its repaired counterpart passes. Correction 1
  fixed the reader of the declaration's signatures and added checks of
  node identity and source positions. Correction 2 made each
  "refuses ... in the declaration" probe also assert that the unedited
  read equals C2's table and that the edited read differs from the
  unedited read. The coordinator ran the mutants in a scratch copy
  outside the worktree: 40 for the task's Tests table (ruling R9), 28
  for correction 1 (R10) and 8 for correction 2 (R12). An assertion
  killed every one, and none survived. That settles the blocker the
  first handoff recorded. The Codex gate review then found two gaps in
  the contract test. Corrections 4 to 6, on rounds the owner granted,
  check every node against the exported `Node` constructor and against
  the walk (`Node` became a class, ruling R14), require the
  `declare module` wrapper, and add probes with nodes from a separate
  parse on entering and exit events. The coordinator's mutants for them
  (R15, R17, R19) were all killed in the end; the gate review
  `mxnoau2u-28h7bp` passed with no findings, and the session closed
  finished. Landed on 2026-12-14.
- T02c (`docs/plans/2026-12-14-t02c-digests-task.md`): the digests,
  answering F7. Implemented on 2026-12-14, not yet reviewed or landed:
  `proofs/functions.sh` regenerates `proofs/heald/functions.txt` on
  every `bun run proofs`, and its fixture `go_body` shows that a change
  confined to `shortestCycle`'s `where go` body changes
  `shortestCycle`'s digest and no other of the 41 entries declared in
  `Heald/Analysis.lean`, the set the fixture compares. Entries of later
  modules are outside the copy and outside that claim (ruling C6).
- Follow-up of T02c's ruling C1: nothing mechanical checks
  `proofs/heald/dossier/functions-required.txt` against the design's
  tables, so the same two names swapped in it and in a regenerated
  `functions.txt` would pass, and review guards the list. When the
  correspondence gate lands, the Lean column of
  `test/correspondence/required.json` (design 11.2) must equal that
  file, and a check of that equality retires this blind spot.
- T02e (`docs/plans/2026-12-14-t02e-controls-task.md`): the kernel
  controls. They answer F8. It reuses T02c's serialization. It landed on
  2026-12-15 as `f917c84`, from session `mxo2mxi6-mly4sd`, after eleven
  corrections. `tl account` found the session's record complete and no
  path in the commit from outside the session. The fourteen
  controls the owner approved are in `Heald/Examples.lean`, and
  `proofs/controls.sh` pins them by name, reachability, axioms, a second
  kernel check and the digests of their statements
  (`proofs/heald/controls.txt`). Its fixtures show that the gate fails
  when R6 is deleted, renamed, weakened, reversed or replaced with
  `True`. The permanent fixtures `m6` and `m47` show that R6 and R7 tell
  M6 and M47 from the analysis. Under coordinator rulings R13 and R16 of
  that task, the stage uses Lean's parse of the committed `Examples.lean`
  and of five variants of R6's proof: a column-0 line comment, a column-0
  block comment, `apply Eq.symm`, `by` alone in column 0, and `by rfl`.
  Lean's ranges place every edit a focused fixture makes to a copy of
  `Examples.lean` (R6's whole declaration, its name, its value, `cycleOf`
  and the closing `end`), the blocks of `Examples.lean` that `m6`, `m47`
  and their twin copy, the span inside which `m6` and `m47` must report
  their `decide` failure, and every part the statement pin slices. Exact
  anchors, each required to occur once, make two kinds of edit. The M6
  and M47 defects go into the staged copy of `Analysis.lean`, as ruling
  C5 requires. The statement pin's cases edit the appendix's text, and
  the pin then reads each result through Lean's ranges. A string's
  interpolation is the syntax kind Lean gives it. Lean's parse output
  tags every command with its variant (`declaration`, `type` or
  `plain`). The reader requires the fields and kinds of that variant
  alone (review `mxozfqlt-ss4swa` F1). Both consumers read the output
  through one function, `readParses` in `test/support/parse.ts`
  (coordinator ruling R28). It rejects a repeated key in the raw JSON,
  decodes the output, and checks every span against the source text it
  describes: each lies in the text, nests inside its command, and the
  commands come in order without overlap. Under coordinator ruling R29,
  both read the bytes with T02c's fatal UTF-8 decoder. `readParses` takes
  the exact list of files it must find. It refuses numbers written in any
  form but plain integers and lone surrogates, a header or literal of
  another kind, and empty spans. It also refuses a name that ends after
  its value starts, a name span that does not spell the name, a literal
  whose text is not of its kind, and code outside every command. Every
  refusal quotes the raw parse, cut to 600 characters with its length
  given. `test/docs/boundary-review.test.ts` runs the coordinator's
  reject list on Lean's own parses. Each probe of `bun run proofs` writes
  them, and the run fails unless each equals its committed copy in
  `test/docs/fixtures/boundary/parsed`.
- Deferred controls of T02e (ruling C7). Each waits on a theorem or a
  definition: `Admissible` for `S -> a R`, `R -> ε | b`, the C1 grammar
  of 8.1, the grammar of 14.2 and a reduced JSON grammar, which needs H1;
  `Realized` for the last three, which have no Lean definition yet and
  arrive with their `Admissible` controls; and A3n as the negative
  control for A4, which is itself an unproved proposition and comes with
  the tranche that proves it.
- T02f (`docs/plans/2026-12-14-t02f-digest-rejections-task.md`): a test
  for every refusal of the digest tool and its readers. With T02c it
  answers finding F8 of T02c's task review `mxnjsv5j-d6dssk`. It also
  fixes T02e's last finding (`mxpc5o7f-y77i9g`, F1): a parse output
  nested 45,000 deep crashed `readParses`, which now refuses nesting
  deeper than the five levels Lean writes before any other scan. It
  landed on 2026-12-15 as `e04f5a4`, from session `mxpfk3fb-kju77f`,
  after one correction. The coordinator's 57 mutants were all caught.
  `tl account` found the session's record complete and no path in the
  commit from outside the session.

Follow-up from T02f's gate review (`mxpic8ya-142vof`, minor, recorded
under the owner's rule on late findings): three tests in
`test/docs/boundary-review.test.ts` pair depth six with a second defect
and then show that the defect alone is refused. That second check accepts
any refusal. Build the deep and the shallow input from one shared defect,
and assert the shallow input's whole message.

Follow-up: the time `bun run proofs` takes. On GitHub the run for
`545ec65` took 580 seconds, against 216 for the run before it. That
runner was also slower on the stages T02e left unchanged: the gate's
build took 54 seconds against 34, and the functions stage 83 against 45.
The rest is T02e's controls stage (156 seconds) and its boundary stage
(19). The identity stage, unchanged by T02e, was the longest at 224
seconds. The identity, functions and controls stages start about 80 Lean
processes between them, each stage all at once, whatever the machine's
core count. Two candidates to try: run several fixtures in one Lean
process, as T02f's ruling C1 does, and limit how many run at a time.

T02g took the second candidate and one more change. Every probe of the
identity, functions, controls and command stages now runs through
`proofs/probes.sh`, at most four at a time (`xargs -P 4`), where before
each stage started all its probes at once, up to 37. That load ran the
owner's laptop out of memory on 2026-12-16. And the identity, functions
and controls tools read heald's constants from each module's own data
(`proofs/tools/Modules.lean`) instead of searching all 269,611 constants
of the environment; three probes still run the search once each, to
check the direct read against it. The verdicts did not change.

T02g (`docs/plans/2026-12-16-t02g-proofs-speed-task.md`) landed on
2026-12-16 as `6076f12`, from session `mxq6izps-us68kr`, after four
corrections, two of them on rounds the owner granted. `tl account`
accepted the commit against the session's record.

On GitHub, `bun run proofs` took 310 seconds for `7f017dd`, the push that
landed T02g, against 387 for `87fe651`, 433 for `ac9e715` and 432 for
`3f9a9aa`, the three runs before it. The whole workflow took 7m20s,
against 8m44s, 9m46s and 9m35s. One run after the change is a small
sample, since GitHub's runners differ in speed.

Follow-up from T02g's gate review (`mxq9kd0n-8o2xeu`, F2, minor, recorded
under the owner's rule on late findings): the shell drops a NUL byte in a
`.status` file before the digit check sees it. Only `proofs/probes.sh`
writes those files, from an exit status, so no run can produce one.

P-a0 (`docs/plans/2026-12-16-pa0-proof-helpers-task.md`) landed on
2026-12-16 as `48aee99`, from session `mxqm3bmf-m94e96`, after three
corrections, the third on a round the owner granted. `tl account`
accepted the commit against the session's record. A rehearsal that added
L8 in a second proof module found defects that the reviews, the tests and
the mutants had missed. P-a0b fixed two of the four points below. Two
remain open.

- Fixed in P-a0b (gate review `mxqwb2vw-bwtoim`, F1). The identity check
  refuses a row for a proof module when Lean records a declaration range
  for that constant. The L8 fixtures cover `where` and `let rec`, and
  the built L7 fixture checks that the new message takes precedence.
  Before the fix, `bun run proofs` failed because the `l8_where`
  fixture passed. The `l8_let_rec` probe also accepted its row, and
  the built L7 probe printed the older message about listed theorems.
- Each new proof module imports the one before it. Two that both import
  only `Heald.Spec` can each get the same generated lemmas, and the
  comparison with the search then fails with their names.
- A new proof module also changes the committed parses `Root.json` and
  `Axioms.json`. Delete the two and run `bun run proofs`, which writes
  them and fails once, so that they can be reviewed.
- Fixed in P-a0b (review `mxqw9glr-1tiqfe`, P1). The
  `prefixed_owner` fixture checks the full message for a row with a
  proper prefix and an owner, including the space after the comma.

P-a0b (`docs/plans/2026-12-16-pa0b-nested-rows-task.md`) landed on
2026-12-17 as `b0e50e7`, from session `mxqzxz12-xnlxue`, after one correction
of wording. Codex implemented and Claude reviewed, by the owner's choice.
`tl account` exited 3, since it does not support a session that was
backed up, as this one was when Codex could not run Lean. The commit's
tree, `83b28f1d`, is the one the final review's brief names. The owner
allowed the push on 2026-12-17.

Codex runs under tarlatan with its own home folder, where Lean's version
manager cannot start. Set `ELAN_HOME` to the owner's `~/.elan` before a
launch of Codex that runs `bun run proofs`.

T03a (`docs/plans/2026-12-16-t03a-grammar-task.md`) landed on 2026-12-17
as `134d8b9`, from session `mxrr3xpz-d6630o`, after one correction. Codex
implemented and Claude reviewed, by the owner's choice. `tl account`
accepted the commit against the session's record. T04 and T06 take these
departures from the design with them:

- `Grammar<T, C, A>` has a parameter for classes, and
  `define<T, C, R>()(build, start)` has two calls (the owner, 2026-12-16
  and 2026-12-17).
- A rule set's `root` gives the start rule at its own type, and `lookup`
  is a property of the rule set. Both work when taken from the object.
- A record's resolver gives `none` for a name that is not its own key.
- `Owner` has a private brand, and the derived combinators have a module
  of their own, `src/domain/Derived.ts`.

P-a1 (`docs/plans/2026-12-17-pa1-lowering-task.md`) landed on 2026-12-17
as `93ad0c2`, from session `mxrxgndg-i2aib4`, after one correction. Codex
implemented and Claude reviewed, by the owner's choice. The coordinator
wrote the proofs before the task. The gate found two stale lines in
`test/docs/statements.test.ts`
(`mxryzdaq-skjhgp`, F1), which the commit after `93ad0c2` corrects.

T03b (`docs/plans/2026-12-17-t03b-terminals-task.md`) landed on 2026-12-17
as `0ebbbbc`, from session `mxs3anza-q734ij`, after one correction. Codex
implemented and Claude reviewed, by the owner's choice. T04 and T09 take
these departures from design 5.3 with them:

- `kinds` takes a record `samples` with a token for each kind, in place of
  the function `sample`, and returns a `Result` that lists every fault in
  its parts (the owner, 2026-12-17).
- Class values are built only by the module: both class types have a
  private field and are exported as types only.
- Equivalent classes of representatives may differ in witness, since they
  may list their tokens in other orders.

The gate asked for the laws in the TSDoc (`mxs4eb0f-mwte0x`, F1), which
the commit after `0ebbbbc` adds.

P-a2 (`docs/plans/2026-12-17-pa2-bridge-task.md`) landed on 2026-12-17 as
`c6fda43`, from session `mxs7z3pu-3vtvtg`, after one correction of wording in
the dossier. Codex implemented and Claude reviewed, by the owner's choice.
The coordinator wrote the proofs before the task. The new rows of
`generated.txt` link `instDecidableEqNodeId` to `Heald.Shape`, so the
identity fixture `unlinked_shape` stopped failing; the owner approved
moving it to `Heald.Prod` as `unlinked_prod`. A later proof module may do
the same to another fixture: the trial run of `bun run proofs` finds it.

T03c (`docs/plans/2026-12-17-t03c-data-task.md`) landed on 2026-12-17 as
`22ad76f`, from session `mxsciyp2-jol36p`, after one correction. Codex
implemented and Claude reviewed, by the owner's choice. The owner approved
splitting the rest of T03 into T03c and T03d. T04 and T06 take these with
them:

- Every index, path element and position is a `Natural`, built only from
  `zero` by `succ` (`src/domain/Natural.ts`).
- `Refusal` takes the token type, `Refusal<T, C>`, so that R7 holds the
  concrete witness of design 6.6 and 6.8. `check`'s result type changes with
  it.
- Lowered shapes hold no functions (design 5.4).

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

From T03d's gate (`mxtf6apb-l9ty6g`, F1, minor, overruled):
`test/domain/stack.test.ts` and `test/domain/cursor.test.ts` build the
unfrozen baseline of their freezing tests with an object spread, which
for a class instance or prototype gives an unrelated object.
`test/domain/checked-snapshots.test.ts` copies the target's own property
descriptors onto its prototype instead. The tests still assert
`Object.isFrozen`, and every freeze removal was caught, so coverage
holds. T04's tests should use the descriptor copy, and the next task
that touches these two files should switch them to it.

For T06 and the owner (T03d's C9): design 7.6 counts each parser step as
constant work through hash lookups, and 6.9 has a map from FIRST to the
alternative. The approved Lean tables are lists searched from the front,
and T03d's `valueAt` mirrors them, so each lookup costs up to `L`
comparisons. Parsing stays linear in the input for a fixed grammar, but
with a larger factor of the grammar's size. A character-level Retrosheet
grammar may have hundreds of nodes, and fourth-out imports 2.4 million
play lines, so T06 should measure it and, if needed, bring the owner an
indexed lookup proved or tested equal to `valueAt`.

The order toward fourth-out's first use of heald, approved by the owner on
2026-12-17 after fourth-out's session said no date waits on heald: T03d,
then T08, T04, T06, T07 and T09, with T05 before fourth-out depends on
heald. fourth-out needs `parse` with positioned diagnostics first, then
`expectedNext`, and its input is strings.

T03d (`docs/plans/2026-12-18-t03d-cursor-stack-checked-task.md`) landed
on 2026-12-18 as `b9784b6`, from session `mxtdyx5f-ri0lte`, after one
correction. Codex implemented and Claude reviewed, by the owner's choice.
The coordinator's 72 planted faults were all caught. It used skills
v2.6.0, which the owner asked for so that the stack keeps the name
`push`. T04 and T06 take these with them:

- `Checked` holds the terminal algebra as a seventh field, since the
  public `parse` takes none and `firstOf` needs the empty class.
- `makeChecked` copies and freezes every container, keeps the rule set,
  the algebra, classes and epsilon trees by identity, and never freezes
  Effect's shared `None`. Epsilon trees must be built by `Tree.ts`.
- The tables are searched from the front, as Lean's are (see the note
  for T06 below).

On 2026-12-18 the owner approved splitting T08 in three: T08a (code
points, classes and the character helpers), T08b (the string cursor and
positions), and rendering diagnostics as text after T06, since rendering
reads the checked grammar's tables and the refusals `check` produces. The
order toward fourth-out is now T08a, T08b, T04, T06, rendering, T07 and
T09, with T05 before fourth-out depends on heald. The parser-level half
of check F4 (which problem comes first in reading order) moves to T06.
The same day the owner ruled that a character helper that can refuse its
argument returns a `Result`, composed with Effect's `Result.all` and
`Result.gen`: explicit over implicit, with ergonomics through well-known
ADTs and their instances, never a combinator or overload of heald's own.

T08a (`docs/plans/2026-12-18-t08a-code-points-task.md`) landed on
2026-12-18 as `68a96a6`, from session `mxtjen9b-yj3bhg`, after one correction.
Codex implemented and Claude reviewed, by the owner's choice. All 58 of the
coordinator's planted faults were caught. The gate's two minor findings
were overruled under the owner's rule: the records commit corrects four
doc comments in `src/format/codePoint.ts`, and this note records the other.
`string(text)` nests one `zipLeft` per code point, so a long literal makes
a grammar as deep as it is long. T04's lowering and T06's passes must not
recurse once per code point of such a grammar, or `string` must build a
balanced sequence; T04's task decides which. T08b builds the lazy string
cursor on `decodeAt` in `src/format/codePoint.ts`.

T08b (`docs/plans/2026-12-18-t08b-cursor-positions-task.md`) landed on
2026-12-18 as `e13be2f`, from session `mxtp56k1-f3b2p4`, after one correction.
Codex implemented and Claude reviewed, by the owner's choice. The
coordinator planted 35 faults and 34 were caught; the miss, a
tail-recursive walk that Bun's tail calls let pass, is recorded under "For
the owner". The first review could not run commands, because no ruling yet
recorded the owner's check. Its finding about TSDoc was corrected, and its
finding about the handoff's failing runs was settled by ruling R13, since
those runs cannot be reproduced now. The gate found nothing. `positionAt`
returns none past the end of the text and past a lone surrogate, which is
this task's reading of design 9.2. The parser half of check F4 is T06's.

Two sessions cannot share the state directory's lock, and both Lean
tasks rebuild `proofs/heald`, so the sessions run one at a time.

The detail of the second review is in
`~/Desktop/projects/heald-state/task-review.mxmoomel-fya5ns.last-message.txt`;
each task quotes what it needs, since that file is outside the
repository.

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

## For the design session

- Choice semantics: unordered with a determinism check, or ordered as
  in PEG (`docs/prior-art.md`).
- One level or a separate lexer.
- Verify every citation in `docs/prior-art.md` marked "from memory"
  that the design relies on, through a cited note in the repository.
- Where the Lean model sits in the design, given that Lean comes early.
