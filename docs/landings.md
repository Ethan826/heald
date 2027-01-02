# Landing record

The notes below record each landed task and each settled episode. They
moved verbatim from `docs/backlog.md` on 2026-12-25, and new notes are
appended as landings happen: a landing's records commit adds its note
here, adds any departure from the design to `docs/design-deltas.md`,
and keeps `docs/backlog.md` for open work. Within each section the
notes keep their original order.

## The measurement study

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

## T02 and the early tranches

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

The detail of the second review is in
`~/Desktop/projects/heald-state/task-review.mxmoomel-fya5ns.last-message.txt`;
each task quotes what it needs, since that file is outside the
repository.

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

## Settled notes from the owner's list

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

- CI in parallel (2026-12-25): done in T08f (`239952c`). A push to `main` still
  repeats the whole run on files that already passed. The coordinator
  keeps it, because a skip would be a way around the gate.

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

## T04 landings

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

T04c (`docs/plans/2026-12-25-t04c-first-follow-task.md`) landed on
2026-12-26 as `bdb6f55`, in session `my3u88sj-emy7zp`. Codex implemented and
corrected, and Claude reviewed. FIRST equals syntactic FIRST on all 168,510
grammars of family E and all 2,000 of family R, and equals language FIRST
where every node is productive (K5). FOLLOW holds every follower seen in a
member of up to five tokens (K6). The other direction of FOLLOW rests on
A5, which P-c is to prove. The coordinator's prototype, written apart from
this code, gave the same totals on family R. All 70 planted faults are
caught. At 3,170 nodes FIRST took 0.3 seconds and FOLLOW 4.5, on a loaded
machine. CI ran the session's files in run 51900193926.

The correction in T04c had two causes. The coordinator had sized the K6
batches from times on the local machine, and CI ran the slow ones two to
three times slower: nine batches passed six seconds, one by four. Family E
now runs 100 grammars a batch, and family R one, with the eleven slowest
grammars split by words. The planted tables that the task asked for were
also all on productive grammars, so none could show the loss of the exact
FIRST check. The coordinator's planted faults found that. The final review's
one finding, two rows of the source map out of order, is fixed in the
records commit.

T04w (`docs/plans/2026-12-26-t04w-counted-work-task.md`) landed on
2026-12-26 as `d43afcd`, in session `my4kf2n5-o6mdtp`. Codex implemented, and Claude
reviewed. It replaces the rule of six seconds a batch, which had failed at
least five times on slow machines with the work unchanged. Each oracle
counts its steps, and each kind of batch has a limit just above the most
steps any of its batches takes. The plan had been to limit the counts that the
batches already printed. In eight CI logs those did not predict time, so the
owner approved counting steps on 2026-12-26. Among the slowest batches of a
kind, the time for one step varies by less than two. Counting adds about 4%
to the time.

CI ran the landed files in run 51973948031, and every kind's largest count there
equals the one measured locally. All 64 planted faults are caught. The task
asked for the new tests' failing runs, and none were recorded: the first
attempt was interrupted. The count leaves out some loops, which
`test/oracle/work.ts` names. Work that grows only there shows in the time
limit of the CI job.

P-b1 (`docs/plans/2026-12-26-pb1-tables-task.md`) landed on 2026-12-26 as
`9aec118`, in session `my4u5o82-sqye0r`. Codex implemented, and Claude reviewed.
It proves A1, A2, A2r, A3, A4 and A3n, for the Lean tables. The coordinator
wrote the proofs before the task. One description of a round serves all four
tables, and FOLLOW fits it too, for P-c. No fixture of the identity check had
to move. CI ran the landed files in run 51999896037, and every planted fault is
caught.

An earlier session, `my4tait8-a1kl28`, held the same work and was closed:
its implementer marked it incomplete over five tests that cannot pass in
Codex's sandbox (`docs/backlog.md`). The coordinator's module also held
string literals at first, which no proof module may. The document tests
found them, and the next proof task runs those tests before the long proofs
run.

P-b2 (`docs/plans/2026-12-26-pb2-index-task.md`) landed on 2026-12-26 as
`89e568b`, in session `my4x7wsx-x53rk4`. Codex implemented, and Claude reviewed.
It adds the statement I1 to the design as block 14, approved by the owner on
2026-12-26, and proves it: reading a node from the bucket of its own hash
answers as reading the whole table does. The approved `Table.valueAt` is
unedited, and the fast lookup stands beside it, which is the pattern for
later refinements. CI ran the landed files in run 52011275420, and every planted
fault is caught.

The task review found that the tests see the lookup's answers and not its
buckets. With each row stored twice, the lookup's eight tests pass, and so do
the 4,095 tests of K4 to K6 in the default suite. The design and the dossier
say so. The edits came as a patch, since a new Statement block moves about
sixty pinned counts and four committed parses.

T04d1 (`docs/plans/2026-12-26-t04d1-cycles-items-task.md`) landed on
2026-12-26 as `3b59d98`, in session `my508vfl-jlea5y`. Codex implemented and
corrected, and Claude reviewed. On all 168,510 grammars of family E and all
2,000 of family R, `leftCycles` reports each group of left calls that the
oracle finds, once, with a shortest cycle: 118,535 cycles. Where a grammar has
no cycle, the items of each row stand for its FIRST class. A6, A6s and A6c
are still to be proved. P-c proved A7.

The first review found that two planted cycles had the wrong length, so no
test of the comparison needed its check on edges. The coordinator's planted
faults had shown it, and one correction closed it. All 45 faults are caught.
CI ran the landed files in run 52028309414. At 3,170 nodes the cycles took 0.23
seconds and the items 0.52, on a loaded machine.

The task review found that Effect's sets compare every field of a node id,
where heald compares its rule and path. No set or map in the analyses holds
node ids as keys. The search for left calls grows as the cube of their depth:
in the coordinator's trial of this code, a literal of 200 letters took 1.1
seconds and one of 100 letters 0.15. The queued task on `string` removes
that depth.

P-c (`docs/plans/2026-12-26-pc-follow-items-task.md`) landed on 2026-12-26 as
`c258c00`, in session `my55zdzx-vg07qf`. Codex implemented, and Claude reviewed.
It proves A5 and A7 for the Lean definitions. FOLLOW holds exactly what can
come after a node, in a closed form whose nodes are all productive. What a
node's items stand for is its FIRST set, and each stands for something. With
P-b1, each table that `check` compares is proved, and K6 now has the other
direction it could not test, for the Lean table. CI ran the landed files in
run 52038892292, and every planted fault is caught.

A7 holds on every well-formed form. Its hypothesis about left cycles is not
used, since what the lists stand for settles even where their order does not.
The statement stays as the owner approved it. A5 needs productive nodes, and
`docs/plans/2026-12-26-pc-witnesses.lean` has a form that shows it, beside one
that meets every hypothesis of both theorems.

P-i2 (`docs/plans/2026-12-26-pi2-rounds-task.md`) landed on 2026-12-26 as
`b66b6d6`, in session `my59wz1h-t18lpm`. Codex implemented, and Claude reviewed.
It adds the statement I2 to the design as block 15, approved by the owner on
2026-12-26, and proves it with no axiom: once a round of `repeatSteps` changes
nothing, no later round does. T04d2 needs it, since its table of empty trees is
to stop at the first such round. CI ran the landed files in run 52054678542, and
every planted fault is caught.

I2 is about equal tables. The TypeScript is to compare entries at their top
node, and T04d2 must argue and test that entries which pass are equal trees.
The early stop gets its row in `docs/design-deltas.md` when T04d2 lands.

T04d2 (`docs/plans/2026-12-26-t04d2-hints-epsilon-task.md`) landed on
2026-12-27 as `786a6f5`, in session `my5d8fhx-p81w9o`. Codex implemented and
corrected, and Claude reviewed. On all 168,510 grammars of family E and all
2,000 of family R, stopping early gives the same empty trees as every round.
Each tree is a derivation that the oracle confirms, and in a grammar with no
left cycle every nullable node has one. Of 89,579 pairs of alternatives, 7,962
get a hint, and each is the one that a separate walk finds. H1 to H3 are still
to be proved. CI ran the landed files in run 52065813717.

The coordinator planted 64 faults, and 11 passed the tests that Codex first
wrote. The task had listed faults for the code and too few for the comparisons
that check it. With its five checks removed one at a time, the comparison of
the two tables failed no test. One correction closed all 11, and the source
did not change. At 3,170 nodes the empty trees took 57 ms, the median of five
runs. The coordinator puts every round at about nine
seconds, by an estimate from the smaller grammars.

The task review found two tests that could not tell an early stop from every
round. They now count the rounds by the reads of a shape.

T04f3 (`docs/plans/2026-12-27-t04f3-context-oracle-task.md`) landed on
2026-12-27 as `e5a62c9`, in session `my5hkex1-xafadi`. Codex implemented and
corrected, and Claude reviewed. The oracle decides whether a lookahead can
follow a node, and whether it predicts a production. On all 168,510 grammars of
family E and all 2,000 of family R it finds 635,393 contexts, and the span
oracle accepts the word of each. Where every node is productive it equals the
tables of FIRST and FOLLOW. On 7,120 grammars whose sentential forms could all be
listed, it finds the same contexts. CI ran the landed files in run 52079868467.

The procedure went through `adversarial-procedure-review` first, by the owner's
decision of 2026-12-18. The reviewer found no wrong answer. It found that an
absent token stood for end of input, that words doubled in length with each
rule, and that no form with a repetition could show a missed context. The task
settled each. Its basic construction is Bar-Hillel, Perles and Shamir's
(`docs/references/parsing-sources.md`, entry 20).

The coordinator planted 53 faults, and 9 passed the tests that Codex first
wrote. One correction closed them. The most telling one needs a grammar of 13
rows on which a prediction takes more rounds than there are nodes.

T04e (`docs/plans/2026-12-27-t04e-check-task.md`) landed on 2026-12-27 as
`100d834`, in session `my5pfiv9-q2p5iv`. Codex implemented, and Claude reviewed.
`check` refuses a grammar with every reason of the first stage that has one, or
gives what a parser needs. On all 168,510 grammars of family E and all 2,000 of
family R its refusals are those the oracles give, in order. It accepts 4,172 of
them, and no word tried has two trees in any of these. Of the 1,463 it refuses for
a conflict, 1,312 have a word with two trees. `conflictsOf` alone, on every form,
gives 67,243 conflicts, and the context oracle confirms each where every node is
productive. H1 to H3 are still to be proved. CI ran the landed files in run 52096624982.

The first session, `my5o6vev-fuwdak`, was closed as abandoned. The implementer had
finished the work and marked it incomplete, for want of failing runs of some
tests, and tarlatan does not review such work. The next session restored it. The
coordinator planted 77 faults. Six had passed the first tests, and all are caught
now but one, which can show only when `check` is wrong.

`check` is slow on large grammars: `docs/backlog.md` has the times, for the
Retrosheet spike.

P-d (`docs/plans/2026-12-27-pd-check-proofs-task.md`) landed on 2026-12-27 as
`56dac9d`, in session `my5tr2ql-jgiefj`. Codex implemented and corrected, and
Claude reviewed. It proves twelve statements for the Lean definitions. `check`
accepts exactly the admissible grammars, each refusal is true, and once names are
sound no dead node and no cycle found goes unreported. Once the structure is
sound too, no conflict does. A hint names a symbol that both alternatives begin
with and that cannot match the empty input. The search for left cycles finds one
in every group of nodes that has one. CI ran the landed files in run 52117851436, and
every planted fault is caught.

Three things stay open. Nothing says that a cycle is a shortest one, which K8
tests in TypeScript. Nothing yet compares the TypeScript with Lean, which is
T05. And U1, that an accepted grammar is unambiguous, is P-e.

P-e (`docs/plans/2026-12-27-pe-unambiguous-task.md`) landed on 2026-12-27 as
`649d16a`, in session `my62ew98-869j3w`. Codex implemented, and Claude reviewed. It
proves U1 for the Lean definitions: in an admissible grammar, two trees that a node
derives from the same tokens are equal. By H1 that covers every grammar that `check`
accepts. The proof never reads the condition on left recursion. CI ran the landed
files in run 52144174658, and every planted fault is caught.

Nothing yet compares the TypeScript with Lean, which is T05. That the parser finds
the one tree is for the proofs about the parser, from P-f on.

The control `Admissible_aR` (`docs/plans/2026-12-27-control-task.md`) landed on
2026-12-27 as `389c5a8`, in session `my68jr1m-u94mk4`. Codex implemented, and Claude
reviewed. The owner approved it on 2026-12-27 as the fifteenth. It shows that
`S -> a R`, `R -> ε | b` is admissible, so H1 and U1 are about something. It rests on
H1, so `Heald/Examples.lean` now imports `Heald.Theorems.Tables`, and its approved
text is the appendix of this task. The first fourteen statements and their digests
did not change. CI ran the landed files in run 52160709423, and every planted fault is
caught.

The balanced nesting of `string` (`docs/plans/2026-12-27-string-balance-task.md`)
landed on 2026-12-27 as `11918e9`, in session `my6b9oyo-a9z5ak`. Codex implemented and
corrected, and Claude reviewed. A literal of k scalars is now about log2 k levels deep. On a loaded
machine `check` took 6.7 seconds on a literal of 200 letters before and about 0.2
after, and 2.3 seconds on 1,600. `zipRight` has no identity, so Effect's
`Option.makeReducer` supplies one for the balanced reducer. CI ran the landed files in
run 52175083540, and every planted fault is caught.
The catalog grammars lost nodes, so the limit of `O3 differential catalog` went from
570,000 to 530,000 steps. The task had left that out, and the counts of CI showed it.

The laws behind the change, L3 and L5, are approved statements without a proof yet. The
task names L4 where L3 applies, since the old `pure` stood on the left. That settles
the question of long literals that was to be decided before 1.0.

The Retrosheet spike ran on 2026-12-27, as scratch material that lands nowhere. The event
field, written from the forms in fourth-out's reference with each form as an
alternative, has 628 nodes, and `check` finds 187 conflicts in three rules. It gives a hint
for 185 of them. With the shared prefixes factored by hand it has 15 rules and 521 nodes.
`check` accepts it in about 0.4 seconds on a quiet machine. The test reader read 70
made-up lines, each in one way, and refused 32 others. Rare forms that the reference
counts and does not list are not covered. So neither the cost of `check` nor the
factoring needs design work before the parser.

T05a, the shared text format in TypeScript (`docs/plans/2026-12-27-t05a-wire-task.md`),
landed on 2026-12-27 as `038f47c`, in session `my6g07g6-mwmsd9`. Codex implemented and
corrected, and Claude reviewed. One line of JSON holds a grammar, and one its analysis. The
round trip runs on all of family R and on the fixed sample of family E. CI ran the landed
files in run 52197065572, and every planted fault is caught.
The first review found that the writer dropped a kind outside the alphabet, which would have
hidden such a fault from T05b. It now stays in the line, and the reader refuses it.

The 13 hand-written results were checked against a Lean prototype, which shares no code with
them. Twelve have the same bytes. The thirteenth defines a rule name twice, where that
prototype looks rows up by id and the format takes them by position. The review judged that
line by hand from the Lean definitions.

T05b, the Lean runner and the comparison (`docs/plans/2026-12-27-t05b-runner-task.md`),
landed on 2026-12-28 as `f49bb38`, in session `my6rm4bp-8lbul8`. Codex implemented and
corrected, and Claude reviewed. `bun run proofs` now ends by comparing the whole analysis of
both sides, byte for byte, on 168,510 grammars of family E, 2,000 of family R and
10,504 of the new family D, with every count of refusals pinned. The stage takes about three
minutes on the owner's machine. It is bounded evidence that the TypeScript does what
the proved model does, and no proof of it. CI ran the landed files in run 52234974472.

Ten faults were planted, each on the stage alone, and each gives the message meant for it. A
row found by its last match passes families E and R and fails on D. The first review found that
the Lean writer dropped a kind outside the alphabet, as the review of T05a had found of the
TypeScript writer. It now stops with an error.

This was the first task whose implementer ran no full suites. Tarlatan allowed it no command
for single test files, which the coordinator had not foreseen, so the coordinator ran
those.

P-f (`docs/plans/2026-12-28-pf-parser-task.md`) landed on 2026-12-28 as `76c1324`, in session
`my7fh078-dqvw01`. The coordinator wrote the proofs as a patch. Codex reviewed the task and had
eight findings, and the coordinator corrected the patch for them. Codex then applied the patch
and wrote the dossier's text, and Claude reviewed the result. The proved theorems are P1, P1f,
P1p, P2, and P3 for the Lean parser. On every grammar that `check` accepts, the parser never
gets stuck, its fuel is enough, and it gives exactly the trees that derive the input, each with
its value. CI ran the landed files in run 52327625784. The coordinator planted 40 faults in
copies of the landed files. For each fault the task gives the check that must catch it and
requires that check's own failure message. The checks caught all 40. For 16 faults the
coordinator checked the message only after the landing, and all 16 messages were the required
ones.

heald has no parser in TypeScript yet. In T06 the implementer will write one from the
definitions in `proofs/heald/Heald/Parser.lean` and add it to T05b's comparison with Lean. The
fuel that the owner approved is 4 L n + 2 for L nodes and n tokens. The coordinator proved in
Lean that 3 L n + 2 is enough and kept the approved fuel. That proof is in the coordinator's
own files, and no gate checks it. After the landing the owner decided to use the smaller fuel.
`docs/backlog.md` has the task for this change, under "For T06 and T07."

The coordinator added the proofs to `Tables.lean`, where their helpers stay private. For a
recursive definition Lean also makes a partial copy, named `_unsafe_rec`, and the identity
check refuses a partial helper. So `Good` and `need` are written as folds, `symsOf` with
`flatMap`, and `Placed` with `List.rec`.

In P-f's session an implementer could run single test files for the first time, with commands
that the owner had approved for tarlatan. The commands worked under Bun and Node.

T-g1 (`docs/plans/2026-12-29-g1-task.md`) landed on 2026-12-29 as `e4017d3`,
in session `my9cpz87-9edzak`. An agent had planted faults in heald's own
checks and found gaps, and this task closes the first of three groups of them.
The other two are in `docs/backlog.md`, under "The gaps in the gates". Codex
wrote the code, and Claude reviewed it.

Before T-g1, a run could pass although a test was skipped or deleted. Now the
suite's reporter compares the tests that ran with the names in
`test/suite-tests.json`. Other tests compare three more things with a reviewed
copy: the whole CI workflow, Vitest's settings in every mode, and each command
that `bun run check` runs. `proofs/check.sh` and `proofs/functions.sh` now
stop before they delete anything when the folder that they run in is not
heald's `proofs/`.

The new check `tools/setup-failures/check.sh` covers the eight scripts that
delete a folder. For each one it has a case that makes the script's setup fail
and compares what the script then tries to delete with an expected list. It
also searches the repository for a script that may delete a folder, and fails
when that script has no case. The search reports every `rm` that is not
plainly a deletion of files. The owner accepted a limit on 2026-12-29: the
search does not find a command in a variable, another program that deletes, or
an `rm` that is split up or written as a character code. A comment in
`tools/setup-failures/scan.py` lists these forms.

The coordinator had written a version of this check for the task. In its
review of the task, Codex removed two protections from the proof scripts, one
at a time, and the coordinator's check still passed. So the coordinator
changed the task, and Codex wrote a stricter check. The first version by Codex
passed in CI, but it failed under macOS's default temporary folder and missed
two faults that the coordinator planted. Its search also listed bad spellings
of `rm`, although the task said to accept `rm` only when it plainly deletes
files. So it missed eight ways to write a deletion, and the second, third, and
fourth reviews each found one more. The coordinator did not see until after
the last review that this broke the task's own rule, and had asked the owner
for a third correction as if it were a new rule. Tarlatan allows two
corrections in a session, and the owner approved two more for T-g1. The final
review had one minor finding, about a tracked file that is deleted and not
staged, and the owner moved that finding to `docs/backlog.md`.

CI passed on the landed files in run 52667545936. In copies of those files the
coordinator planted 14 faults in the scripts and 39 in TypeScript and the
workflow, and gave the search 36 ways to write a deletion. The checks caught
every fault, and the search found all 36.

The check of the dossier's example files landed on 2027-01-01 in two commits:
`8ee0156`, from `docs/plans/2026-12-31-examples-task.md`, and `8d00871`, from
`docs/plans/2027-01-01-example-names-task.md`. The sessions are
`myc5rpt0-fblhde` for the first and `mydcwttc-a1ufs2` and `myddt543-ja0emd`
for the second. In the first, the owner approved one correction more than
tarlatan's limit of two.

`bun run proofs` now compiles the five example files that the dossier links
to. `proofs/heald/dossier/example-files.txt` gives each file's expected number
of examples. The check fails if Lean finds another number, or if an example
uses an axiom other than `propext`, `Classical.choice`, and `Quot.sound`. A
document test requires that list, the files `docs/plans/*-witnesses.lean`, and
the dossier's links to name the same files.

Before Lean elaborates an example file, the check scans the file's syntax.
Reviews and runs found five faults, one after another, with test files written
to fool the check. Each is repaired:

- A test file defined a tactic, Lean ran it, and a false example passed. Lean
  still checks the definitions of an example file, but it no longer generates
  code that could run.
- Lean also ran code written inside a proof. An example file may now use only
  the kinds of syntax on a fixed list. A run by the coordinator had shown this
  fault, and the coordinator did not report it until a review found it.
- A command that opens a namespace can turn on syntax for the lines after it,
  and the scan did not take that into account. Only `open Classical in` is
  allowed now.
- A test file gave a definition the name of code that a library had compiled.
  Lean ran the library's code, reported an internal error, and exited with 0,
  and the check accepted the file. A declared name may now have only ASCII
  letters, digits, `_`, `'`, and subscript digits, and may not start with `_`.
  Lean also aborts at its first internal error.
- Lean dropped a false theorem and reported no error, because it discards an
  error whose message contains a certain placeholder for a missing proof.
  After each declaration, the check now asks Lean's kernel whether the
  declaration is there.

The coordinator, a Claude session, designed the check and wrote the first
versions of `proofs/tools/ExamplesKeep.lean`,
`proofs/tools/ExamplesRead.lean`, and the list of files. Codex built the first
commit from them, and Claude reviewed it, so Claude reviewed a design of
Claude's. In the second commit, Codex wrote the two repairs for the fourth
fault: the rule on names, and the setting that makes Lean abort. It declined
to write or run tests that reproduce a working attack. Claude wrote those
tests and the repair for the fifth fault. The coordinator had designed and
tried out all three of these repairs. Codex and Claude both reviewed the
second commit.

AGENTS.md requires `adversarial-procedure-review` for a new decision
procedure. The coordinator skipped it for the first version, and its
retrospective said that no required step was missing. A second reader found
the omission. The coordinator then ran the review with fresh agents. Their
test files showed the last two faults in the list. The coordinator's scripts,
which are outside this repository, now refuse to open a session for such a
task without a record of that review.

A sixth fault remains. In one test file, a theorem's statement named an
identifier that does not exist. Lean discarded that error, replaced the faulty
part, and proved `1 = 1` in place of the written statement. The check accepted
the file. So an example file can show a reader a statement that Lean did not
prove. A third agent found this fault. Neither that agent nor the coordinator
could use the fault to get a false theorem past the check. Nobody has tested a
repair. The owner accepted the fault on 2027-01-01.

CI passed on the landed files in run 53209290506. Before the sixth fault was
found, the coordinator made 184 runs against the final check, with the five
real files, the coordinator's own test files, and those of the first two
agents that tried to fool it. An expected result was written down for 73 of
the runs, and each of them gave it. The other 111 runs, most of them on the
agents' files, had no expected result. In 14 of them the check accepted the
file, and the coordinator read each of these files and found only true
statements. It refused the other 97. Eleven of those have a dropped
declaration. For the other 86, nobody has confirmed on this version that the
refusal is right. The coordinator also ran 65 test files with the scan and the
rule against generated code turned off, and where needed with the axiom audit
off too. In 39 of them, the file's code ran, a false statement passed, or only
the audit or Lean's exit status stopped the file, so these files show that a
part of the check is needed. The other 26 do not show that.

heald's tarlatan wrapper moved from v0.3.15 to v0.3.17 (pin `2f719c3`) on
2026-12-26, with no session open. The Tarlatan session made the switch and
reported the owner's approval.

## For the design session (before T01)

- Choice semantics: unordered with a determinism check, or ordered as
  in PEG (`docs/prior-art.md`).

- One level or a separate lexer.

- Verify every citation in `docs/prior-art.md` marked "from memory"
  that the design relies on, through a cited note in the repository.

- Where the Lean model sits in the design, given that Lean comes early.
