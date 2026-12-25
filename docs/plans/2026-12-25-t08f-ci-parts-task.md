# T08f: CI runs the parts of verify side by side

## Task

CI judges every change to heald now, because the owner's machine is too
loaded to time tests on (`docs/backlog.md`, "CI in place of the local
verify"). One CI run takes 69 to 98 minutes, since it runs every part of
`bun run verify` in turn. The owner approved on 2026-12-25 running the
parts as separate jobs before the next analysis slice, T04b.

1. CI runs six parts as six jobs, and together they run everything that
   `bun run verify` runs (S1, S3).
2. The exhaustive tests get three part commands, and a gate proves that
   the three cover the exhaustive command exactly once (S2).
3. Two slow tests over family R run in ten batches each (S4).
4. Two comments that are no longer true are corrected (S5).

Read AGENTS.md, `.github/workflows/ci.yml`, `package.json`,
`test/suite-selection.ts`, `test/suite.config.ts`,
`test/suite-registration.ts`, `test/suite-gates.test.ts` and
`test/oracle/families.test.ts`. Load the skills `gate-integrity`,
`test-first`, `effect-v4` and `readable-functional-code`.

### What has been measured

The coordinator ran a prototype of S1 to S3 on GitHub's runners (run
51849283902). The whole run took 24 minutes 44 seconds, and every batch
ran: 3,371 for K10 E, 675 for O1 and 16,851 for O3 in the exhaustive parts.

| Part | Job time |
| --- | ---: |
| `check` | 1 min 6 s |
| `test` | 22 min 14 s |
| `test:exhaustive:o3-a` | 20 min 7 s |
| `test:exhaustive:o3-b` | 19 min 24 s |
| `test:exhaustive:k10-o1` | 12 min 46 s |
| `proofs` | 7 min 36 s |

The `test` job had a slow runner: the same command took 13 to 16
minutes in the two runs before. There, "replays every R case and
independently seeded effects" took 43,431 ms and "covers the R corpus,
input bounds, prefixes and actions" took 25,120 ms, of a 60-second limit.

## Input domain

The commands in `package.json`, run on CI's Linux runners and on macOS. A
Vitest mode is one of the names in S2. Any other mode is an error.

## S1. The parts

- A new file, `tools/ci/parts.json`, holds a JSON array of six script
  names, in this order: `check`, `test`, `test:exhaustive:o3-a`,
  `test:exhaustive:o3-b`, `test:exhaustive:k10-o1`, `proofs`. The workflow
  reads its jobs from this file, so the file is the only list of them.
- `package.json` gets the three `test:exhaustive:<part>` scripts. Each is
  the text of `test:exhaustive` with `:<part>` after
  `--mode exhaustive`. `verify`, `test`, `test:node` and `test:exhaustive`
  keep their text, so a local `bun run verify` still runs everything.
- A test in `test/suite-gates.test.ts` decodes both files through Schema
  and requires the exact array, and the exact text of `verify`, `check`,
  `test`, `test:node`, `test:exhaustive`, the three part scripts and
  `proofs`. S3 says where this test runs, since a list or a script that is
  wrong can keep the `test` part from running it.

## S2. The exhaustive parts

- `o3-a` runs `o3-e0` to `o3-e3`, `o3-b` runs `o3-e4` to `o3-e7`, and
  `k10-o1` runs the eight K10 files and the four O1 files. An O3 file
  takes 15 to 20 minutes, so each O3 part gives each of Vitest's four
  workers one file.
- The three lists are written out in `test/suite-selection.ts` as data.
  None is derived from the others or from a file name's prefix.
- The partition gate requires that the three lists together hold every
  file of `exhaustiveFiles` exactly once, that no list is empty, and that
  each list equals the files named above. It reports exact errors for a
  file missing from every part, a file in two parts, and a file that is
  not exhaustive.
- The modes are `test` (Vitest's own default, which runs the internal
  command `fast`, whose name stays), `node`,
  `exhaustive` and `exhaustive:<part>` for the three parts. Any other mode
  makes the command exit with a failure that names the mode. Today an
  unknown mode silently runs the fast tests.
- For a part, the reporter compares the files that ran with that part's
  list, and the completed batches with the batches expected of those
  files. A test requires that the expected batches of the three parts,
  joined, equal the exhaustive command's, with none repeated, and that
  each part expects at least one.

## S3. The workflow

`.github/workflows/ci.yml` gets three jobs. Its triggers, permissions,
pinned actions and versions stay as they are.

- `plan` checks out the repository, sets up Bun and Node as today, and
  installs with `bun install --frozen-lockfile`. It then runs
  `bun --bun node_modules/vitest/vitest.mjs run test/suite-gates.test.ts`,
  written out in the workflow. Neither command goes through a package
  script, so no change to `parts.json` or `package.json` can skip the test
  that checks them. Only when it passes does the next step write the array
  to the job's output, with `jq -ce .`.
- `part` needs `plan` and runs once for each name, through a matrix from
  `fromJSON`, with `fail-fast: false`, so that one failure does not hide
  another. It has today's steps. The three Lean steps (elan, the restored
  checkouts and Mathlib's compiled files) run only for `proofs`. The last
  step passes the name through an environment variable and runs
  `bun run "$PART"`.
- `verify` needs `part`, which is skipped when `plan` fails. It has `if: always()`, and fails unless
  `needs.part.result` is exactly `success`. Without `always()` the job
  would be skipped after a failure, and GitHub counts a skipped check as
  passing.

A push to `main` still runs everything, though its commit passed on a
pull request first. Skipping it would add a way around the gate.

No test reads the workflow. The coordinator checks it by running it, with
the faults in the table below planted on a trial branch.

## S4. The family R tests

"covers the R corpus, input bounds, prefixes and actions" and "replays
every R case and independently seeded effects" move from
`test/oracle/families.test.ts` to a new file,
`test/oracle/families-r.test.ts`, on the fast list. Each becomes ten tests
of 200 cases and one closing test, 22 tests in all.

- The names are `R corpus [0, 200)` to `R corpus [1800, 2000)` and
  `R corpus totals`, and `R replay [0, 200)` to `R replay [1800, 2000)` and
  `R replay order and seeds`.
- A batch holds the cases whose index is in its half-open range. Each
  case's effect is seeded by its own index, so a batch runs only its own
  effects. The coordinator replayed the corpus in ten such slices, and it
  passed.
- Every assertion made on a case today is made on it in its batch. Each
  batch also asserts the ids of its 200 cases in order, built from the seed
  and the index.
- `R corpus totals` joins the ten batches' tallies and makes today's
  assertions on the totals: 2,000 ids, 400,000 inputs, the maximum size of
  10, the rule counts, the payloads, the coverage set and a member count
  above zero. It first requires all ten tallies.
- The function that joins tallies is in a module of its own,
  `test/oracle/r-tally.ts`. A test gives it made-up tallies in which each
  field has a value that only a later batch supplies. The real corpus
  cannot show this: its first 200 cases already hold all 24 coverage
  labels.
- `R replay order and seeds` makes today's assertions on the first three
  cases, run out of order, and on the four other seeds. It also requires
  that the generator gives exactly 2,000 effects, without running them, so
  a further case fails.
- The registration gate expects all 22 names, in the fast and the Node
  commands, once each. `isBatch` recognizes them. The Node command then
  expects 677 batches, where a test pins 655 today.
- Each of the 22 tests keeps the 60-second limit and prints
  `<name>: <n> ms`. The coordinator's time check reads those lines, holds
  each to the 6,000 ms margin in CI, and fails unless a run has all 22.

## S5. Two comments

- The comment on `widths` in `test/oracle/populations.ts` says that they
  are sized for the local margin. The margin holds in CI.
- The header of `ci.yml` says that every download is pinned by hash. That
  is true of elan. Bun, Node and Mathlib's compiled files are pinned by
  version or commit, and the header should say so. It should also describe
  the jobs.

## Tests

| Fact | Counterexample |
| --- | --- |
| CI's list of parts is complete | `proofs` removed; `test` removed; two names swapped; `[]`; `"check"`; text that is not JSON |
| Each script runs what its name says | one part script given another part's mode; `proofs` dropped from `verify`; `test` made `bun run check` |
| The parts cover the exhaustive files once | a file missing from every part; a file in two parts; a file twice in one part; a fast file added |
| Each part holds its own files | one O3 file swapped between the O3 parts, the union intact; an empty part whose files are in another |
| A part runs its own files and batches | in the real part command: a file dropped in `suite.config.ts` only; a batch of `o1-a` missing; one repeated with none missing |
| The parts' batches join to the whole | a repeat with the union intact; an empty part with the union intact; two batches swapped across parts |
| An unknown mode fails | real commands with `--mode exhaustive:o3-c` and `--mode exhaustve`; the controls are no mode and `--mode test` |
| The family R batches cover all 2,000 cases | a batch of 199 cases; two batches of the same range; a replay batch or a closing test not registered; a generator of 2,001 cases |
| The closing totals are of all ten batches | one tally left out; each field of the joined tally taken from the first alone, on the made-up tallies |
| One failed part fails the run | on a trial branch, a failing `check`: `verify` fails and the other parts still finish |
| A wrong list stops the run | on trial branches, `test` removed from `parts.json`, and `[]`: `plan` fails, and `verify` runs and fails |

The gate's own tests give its functions made-up inputs and assert the
exact errors, as T08e's do. The existing wrong-worker and repeat-only
tests stay as they are.

## Rulings from the task review (coordinator, 2026-12-25)

Task review `my3j1v45-kj3c3d` made ten findings. All are settled in the
sections above and below.

- R1 (F1). The coordinator provides the pinned tools, the locked
  dependencies and the Lean builds, and checks them before the launch.
- R2 (F2). All 22 tests print a time, and the time check requires them.
- R3 (F3). The width rule covers TypeScript files alone.
- R4 (F4, F5, F9). `plan` runs the gate's test file directly before it
  publishes the list. The coordinator tried this on the prototype: a list
  without `test`, `[]`, `"check"`, broken JSON, `test` made
  `bun run check` and a missing gate file each stop it.
- R5 (F6). The table separates coverage, membership, emptiness and
  repeats.
- R6 (F7). The 22 names are registered batches, and the generator's length
  is asserted.
- R7 (F8). The joining function is tested on made-up tallies.
- R8 (F10). Vitest's mode `test` runs the internal command `fast`.

## Rules

- Change only `package.json` (the three scripts), `tools/ci/parts.json`,
  `.github/workflows/ci.yml`, the three `test/suite-*` files,
  `test/suite.config.ts`, `test/oracle/families.test.ts`,
  `test/oracle/families-r.test.ts`, `test/oracle/r-tally.ts`, and the one
  comment in `test/oracle/populations.ts`. Never edit `src/`, `proofs/`, vendored
  files, lint configuration, the design or AGENTS.md. The coordinator
  updates AGENTS.md and the backlog at landing.
- Every test that runs today still runs, and no assertion or time limit is
  loosened.
- No casts, suppressions, non-null assertions, skipped tests or allowlist
  additions. If a rule blocks the work, report its line and the rule.
- Lines in TypeScript files stay within 80 columns, and modules within 250
  lines. Neither rule covers `package.json` or the workflow.
- Run without network access.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and so does `bun run test:exhaustive:k10-o1`.
- The handoff lists the test for each row of the table that a test
  covers, and gives the time of each part that was run.
- The coordinator then plants every row, runs all parts in CI on the exact
  files, and checks every batch time and every count in CI's logs.
