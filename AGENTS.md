# heald: agent instructions

heald is an applicative parser library for TypeScript on Effect v4. A
grammar is a value built from a small set of combinators, so heald can
analyze it before any input arrives: which rules match the empty input,
what each rule can start with, and what may come next after a prefix.
It is published to npm as `heald-parser`. `vision.md` is the owner's
statement of what to build. When this file and `vision.md` disagree
about what is being built, `vision.md` wins. When they disagree about
how, this file wins.

Status (2026-12-26): the owner approved the design,
`docs/plans/2026-12-13-heald-design.md`, including the Lean statements
and definitions in its section 10, on 2026-12-13, and the statements I1
and I2 on 2026-12-26. The statements are in `proofs/heald` under the gates of `bun run proofs`. The proved theorems
are the laws (L7, L9, L13), the lowering (G2, G3, G3c), the bridge
to Mathlib (G1, G1L, G4), the nullable, productive, reachable and
FIRST tables (A1, A2, A2r, A3, A4, A3n), the indexed lookup (I1),
FOLLOW (A5), the expectation items (A7), the stop of repeated rounds
(I2), left cycles (A6, A6s, A6c), `check` with its hints (H1 to H3 and
their parts), unambiguity (U1) and the Lean parser (P1, P1f, P1p, P2, P3).

In `src/` are the Domain layer, the Format layer's start (code points,
the string cursor, positions) and the first Features code: the
lowering, then nullable, productive, reachable, FIRST, FOLLOW, left
cycles, expectation items, factoring hints, empty trees and `check` itself,
each checked against independent oracles on the generated families E and R.
`docs/landings.md` records every landed task. `docs/design-deltas.md`
lists each departure from the design as approved. Open work and the
queued tasks stay in `docs/backlog.md`, with the T04 split.

T05 has landed: `bun run proofs` ends by comparing the analysis in TypeScript
with the Lean model on every generated grammar. The order from here (owner,
2026-12-25, 2026-12-27, and 2026-12-29): P-g, P-h, the parser's smaller
step limit, groups 2 and 3 of the gaps in the gates, and the faster
analysis. Then come T06, rendering, T07, T09, and T10.
T05 lands before fourth-out depends on heald. The queued small tasks
in `docs/backlog.md` run between slices.

## Principle

Always do the most rigorous thing (`vision.md`, "Principle"). Where
there is a choice between a proof and a test, a gate and a convention,
an exact type and a loose one, or a checked claim and an assumed one,
take the more rigorous option. If you take the weaker one, name it,
give the reason, and ask the owner.

## Commands

```
bun run setup        # dependencies, exactly as the lockfiles record them
bun run check        # tsc, ESLint, the lint-rule, recursion, TSDoc and prose gates, the baseline check and the setup-failure check
bun run test         # vitest: every test, with the oracles on a fixed sample of family E, then test:node
bun run test:node    # vitest under Node: the same files, except the workflow test and nine that run oracle populations
bun run test:exhaustive    # vitest: the oracles on all of family E
bun run test:exhaustive:o3-a      # one of the three parts CI runs; also :o3-b and :k10-o1
bun run proofs       # the Lean axioms gate on its fixtures, then on proofs/heald
bun run proofs:functions   # the functions stage alone, after a lake build that never cleans
bun run proofs:differential   # the comparison of TypeScript with Lean alone, in the same way
bun run verify       # check, test, test:exhaustive and proofs; CI runs it before a commit lands
bun run diagram      # rewrite docs/diagrams/layers.svg after editing layers.ts
```

`bun run proofs` runs its Lean probes four at a time
(`proofs/probes.sh`). Never start two runs of it at once.

Before a commit lands on `main`, `bun run verify` must pass on exactly its
files. CI (`.github/workflows/ci.yml`) runs all of it, the Lean gate
included, on a pull request from a `ci/` branch, as the six jobs that
`tools/ci/parts.json` lists. A pass of its last job, `verify`, is the one
that counts. The first job runs `test/suite-gates.test.ts` and
`test/ci-workflow.test.ts` by name, so keep the tests of the list of
parts and of the workflow in those files. The owner's machine runs other
work, so a time measured there proves nothing.

`test/suite-tests.json` lists every test by name, except the oracle
batches. When you add, rename, or remove a test, change the list too.
Otherwise the run fails and prints each name that differs.

Oracle batches are limited by counted work and not by time. The oracles
count their steps, `test/oracle/limits.ts` gives each kind of batch its limit,
and the suite fails on a batch that is over its limit or reports no count. If
a change to an oracle, a corpus or a batch's width moves a maximum, set the
limit from the new count and give the reason in the commit. Each CI job also
has one time limit, as an alarm.

Run `bun run check` locally before each commit, and for a change
to Markdown also `bun --bun vitest run test/docs`, whose tests read the
documents. Open no session on a commit until both have passed. The Node
tests need the version in `.node-version`.

## Architecture

Use the decision-core architecture (skill `decision-core-architecture`):
a pure, total core of decisions under a thin facade that holds no logic.
heald is a library, so it has no app shell and no Native layer, and the
facade is its public API. The owner approved these layers on
2026-12-13:

| Layer | Holds | May import |
| --- | --- | --- |
| Domain | The grammar as plain data, smart constructors and invariants; positions, diagnostics, conflicts, checked grammars | nothing |
| Features | Nullable, FIRST, FOLLOW, the LL(1) check, the predictive parser, expected-next; each mirrors one Lean function | Domain |
| Format | Strings to Unicode code points with line, column and offset; the character helpers; diagnostics rendered as text | Domain, and the result types of Features |
| Facade | The public API: data-first and data-last forms, TSDoc, re-exports | Domain, Features, Format |

heald does no input or output, so it has no Runtime or Program layer.
The table is `eslint.layers.json`; ESLint enforces it, and
`docs/diagrams/layers.ts` draws it, with a test that fails if the two
differ. These also hold:

- The core is pure, total code on Effect v4 (skill `exact-and-total`):
  no throwing, no partial functions, exhaustive matches, and a
  structurally smaller argument or a decreasing natural-number measure
  on every recursion and loop.
- The grammar type, the parse interpreter and the analysis are separate,
  and the analysis never disagrees with the parser (`vision.md`,
  "Anti-goals").
- Nothing in the core knows any one grammar. fourth-out's Retrosheet
  grammars and the JSON grammar live outside it.
- Compose published components and name their sources (skill
  `compose-published-primitives`). Flag any invented algorithm, and run
  any new decision procedure through `adversarial-procedure-review`.

Load the skills `effect-v4`, `readable-functional-code` and
`exact-and-total` before writing or reviewing code in `src/` or `test/`,
`decision-core-architecture` before placing a new module or designing a
boundary, and `test-first` before changing behavior.

- TypeScript with Effect v4, exact pins, `bun.lock` committed.
- No Node type package. A Node call a test needs is declared in
  `test/support/node.d.ts`, one reviewed line at a time. A package that
  ships no types is declared the same way in its own file:
  `test/support/commonmark.d.ts` declares only the part of `commonmark`
  that the T02d cross-check uses, and `test/docs/crosscheck.test.ts`
  checks it against the installed package.

## Proofs

Lean work follows the skill `proof-dossier`: prior art first, every
statement written, labeled and approved by the owner before any proof,
no `sorry` or `admit`, and an axioms report that `bun run proofs`
regenerates and compares on every run. Follow the principle above
to decide what evidence a claim needs, even where less would be
enough under the skill `pyramid-of-proof`. The toolchain is pinned in each
project's `lean-toolchain`. `docs/lean.md` lists the claims to prove.

## Lint

`eslint.config.js` sets this project's parameters for the reference
rules in `.claude/skills/effect-v4/lint/eslint.rules.js`. Never edit the
vendored rules; a rule change goes into the skills repository and
arrives by re-vendoring. The skills repository's must-fail and
clean fixtures for those rules are in `tools/lint-check/`, and `bun run
check` requires each to report what its `expected.json` lists. No
lint-disable comments; the rules turn inline directives off.

## Vendored code

Third-party copies are pinned by hash and checked by
`test/docs/vendored.test.ts`. Each directory's `VENDORED.json` names the
skills tag and commit, every copied file's digest, and the project's own
files kept beside them. Refresh a copy from the commit named in its
manifest, rewrite the manifest, and record the change in
`docs/dependency-intake.md`; never edit a copy in place.

- `.claude/skills/`: the house skills from github.com/Ethan826/skills.
  Codex reads them through the relative link `.agents/skills`. They are
  vendored because Claude Code launched by tarlatan reads only project
  and local settings.
- `tools/lint-check/`: the effect-v4 lint check's fixtures and runner.
- `tools/prose/`: the prose linter.
- `tools/tsdoc/`: the TSDoc gate, its cases, and the TypeScript 7.0.2 it
  needs, installed apart from the lint toolchain's TypeScript 6.0.3.

## Working under tarlatan

tarlatan is the owner's supervisor that runs implement, review and
correct cycles on this repository. It runs from a tagged release
outside the repository, its configuration lives outside it too, and each
live client run needs the owner's authorization.

These hold for every agent tarlatan launches here, and for anyone else:

- If Bash is denied a read or an edit inside the worktree, use the Read,
  Edit and Write tools instead. If the denial is of the effect itself (a
  path outside the worktree, a protected path, a git commit), quote the
  denial and stop.
- The supervised step has no tool for deleting files. List any deletion
  in the handoff report for the supervisor to make.
- The sandbox has no network. Anything a session must cite goes into the
  repository as a cited note first.
- Before a handoff the implementer runs `bun run check`, the test files
  that cover its change, and `bun run proofs` only if it changed anything
  under `proofs/`. The handoff names the test files it ran. CI runs the
  full suites on the handoff's exact tree, and the review waits for it to
  pass (owner, 2026-12-27). Wrap anything else that needs globs, redirects
  or file arguments in a package script.

## Prior art and provenance

`docs/prior-art.md` records what was studied and how each entry was
checked. An entry marked "from memory" is verified, through a cited note
in the repository, before a design relies on it. Licenses decide what may
be taken (skill `dependency-intake`); from anything whose license does not
allow copying into an MIT project, take only the ideas.

## Documentation

Every exported declaration in `src/` has a TSDoc comment that says what
it is or does, its edge cases where they matter, and the reason for the
rule it implements. No comment in `src/` cites the design, a ruling, a
finding, a task or a path in this repository, since a package user cannot
look them up; `test/docs/source-comments.test.ts` enforces this. Every
file in `src/` has a row in `docs/source-map.md` that names its design
sections. `bun run tsdoc` enforces presence; accuracy rests on review.

## Records

Findings, follow-ups and deferred decisions go in `docs/backlog.md`
until the owner authorizes filing issues in github.com/Ethan826/heald
(skill `decisions-as-issues`). Design decisions and their reasons go in
`docs/`. A landing's records commit writes the task's note in
`docs/landings.md`, adds any departure from the design as a row in
`docs/design-deltas.md`, and clears what the landing settled from
`docs/backlog.md`.

## Writing

American spelling. Run the humanized-prose-review skill on README and
documentation prose. `bun run prose` fails on a blocking finding in any
Markdown file outside the exclusions listed in `tools/prose/check.sh`;
fix the wording rather than adding a keep entry.

## Commits

Conventional commits, `type(scope): subject`. The body gives the reason
for the change; the diff already shows what changed. Each commit passes
`bun run verify` on its own.

<!-- agent-baseline:start v6 -->
## Agent baseline

These rules hold in every session and every subagent. They live here
because skills load only when they trigger, and this file is always read.
The agent-baseline skill installs this block from its source file, so
change that file and reinstall.

- Own every failure you see: name it in your report, then fix it or file
  it. "Already broken" exempts nothing, and a check that fails and then
  passes on a rerun has still failed. Fix every instance of a pattern,
  including the ones nobody pointed at. Writing a limitation down instead
  of fixing it keeps the failure. Treat each check as a floor: never
  loosen a tolerance, weaken an assertion, or delete a test to get green
  (root-cause-debugging).
- When a check, a review, or the user finds a defect, or you find your own
  mistake, ask at once what let it through: which rule, skill, or gate
  should have caught it, and why it did not. Say so in your report, say
  where else it occurs, and fix that cause as well as the instance: name
  the test, script, or gate that now stops it. A promise, a note, or firmer
  wording for a rule that was already broken is not a fix. If the change
  needs approval, propose it in the report and ask
  (root-cause-debugging).
- When you find that you made a mistake, broke a rule, or reported
  something wrongly, in this session or in a step that your log records,
  you must open the retrospective skill before you commit. Where the skill
  is not installed, tell your human partner what you did and wait for
  their answer before you commit (retrospective).
- Never use an escape hatch: no lint-disable or type-checker suppression
  comments, no casts or non-null assertions to silence the compiler, no
  skipped or focused tests, no new allowlist entries, and no edits to
  checks or configs to get green. Overriding a rule on your own judgment
  is worse than a mistake, however good the reason. If a rule blocks you,
  stop and report the line and the rule.
- In coding practice, take the stricter option without asking. Product
  decisions, such as a threshold, a default, or behavior a user would
  notice, go to the human.
- Run the command that proves a claim before you make the claim
  (verify-before-claiming).
- You must run the humanized-prose-review skill on any prose that other
  people will read (a README, documentation, release notes, a pull request
  description) before you show it, commit it, or paste it into a task. Put
  the summary line of its linter beside the text. Prose with no summary line
  has not been reviewed. Running the examples on a page checks its facts,
  and says nothing about whether a reader can follow it. For a commit
  message, you must run the linter, with `--plain`. Where the skill is not
  installed, say that the prose is unreviewed.
- Stage explicit paths, never a directory. Leave the user's untracked
  files alone; they are the user's work in progress.
- Never push, publish, or file anything remotely without an explicit OK
  for that action. One OK covers one action. If CI or deploys are
  billed, batch commits and wait to be asked (landing-a-branch).
- If a tool call is denied, stop and quote the denial. Never reach the
  same effect another way, since that defeats the policy behind the
  denial. A message that only asks you to reshape a command
  is not a denial; follow it.
- Brief every subagent as if it sees only this file and its brief. Some
  harnesses pass memory or the conversation to a subagent and some do
  not, so never rely on either. Put the rules a subagent needs in this
  file or in its brief (dispatching-agents).
- Before expensive agent work, state the cost, and wait for a yes when
  the cost is large; the human pays for it. Answer status questions
  cheaply.
- Count a finding as captured only once it has a durable record, such as
  an issue. A chat message or an agent report does not count
  (decisions-as-issues).
- Use no emoji anywhere. Write words such as PASS and FAIL instead.
<!-- agent-baseline:end -->
