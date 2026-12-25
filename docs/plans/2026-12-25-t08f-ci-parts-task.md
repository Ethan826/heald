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
  `proofs`.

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
- The modes are `test` (Vitest's own default, the fast command), `node`,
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

- `plan` checks out the repository and writes the array from
  `tools/ci/parts.json` to its output, with `jq -ce .`, so that a file jq
  cannot read stops the run.
- `part` needs `plan` and runs once for each name, through a matrix from
  `fromJSON`, with `fail-fast: false`, so that one failure does not hide
  another. It has today's steps. The three Lean steps (elan, the restored
  checkouts and Mathlib's compiled files) run only for `proofs`. The last
  step passes the name through an environment variable and runs
  `bun run "$PART"`.
- `verify` needs `part`, has `if: always()`, and fails unless
  `needs.part.result` is exactly `success`. Without `always()` the job
  would be skipped after a failure, and GitHub counts a skipped check as
  passing.

No test reads the workflow. The coordinator checks it by running it, with
the faults in the table below planted on a trial branch.

## S4. The family R tests

In `test/oracle/families.test.ts`, "covers the R corpus, input bounds,
prefixes and actions" and "replays every R case and independently seeded
effects" each become ten tests of 200 cases and one closing test.

- Batch `n` holds the cases whose index runs from `200 * n` up to but not
  including `200 * (n + 1)`. Each case's effect is seeded by its own index,
  so a batch runs only its own effects. The coordinator replayed the
  corpus in ten such slices, and it passed.
- Every assertion made on a case today is made on it in its batch. Each
  batch also asserts the ids of its 200 cases in order, as literals built
  from the seed and the index.
- The closing test of the first group joins the ten batches' tallies and
  makes today's assertions on the totals: 2,000 ids, 400,000 inputs, the
  maximum size of 10, the rule counts, the payloads, the coverage set and
  a member count above zero. It first requires that all ten tallies are
  there, so it cannot pass when a batch did not run.
- The closing test of the second group makes today's assertions on the
  first three cases, run out of order, and on the four other seeds.
- Every batch and closing test keeps the 60-second limit. Each batch prints
  its time in the form `R corpus [0, 200): <n> ms` or
  `R replay [0, 200): <n> ms`, which the coordinator's time check reads.
- If the file passes 250 lines, move the family R tests to a new file,
  `test/oracle/families-r.test.ts`, and add it to the fast list.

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
| CI's list of parts is complete | `proofs` removed from `parts.json`; two names swapped |
| Each script runs what its name says | one part script given another part's mode; `proofs` dropped from `verify` |
| The parts cover the exhaustive files once | a file dropped from its part; a file in two parts; a fast file added to a part |
| A part runs its own files and batches | a file dropped in `suite.config.ts` only, the lists intact; a batch of `o1-a` missing |
| The parts' batches join to the whole | the expected batches of `o3-b` made those of `o3-a` |
| An unknown mode fails | `--mode exhaustive:o3-c`; `--mode exhaustve` |
| The family R batches cover all 2,000 cases | a batch of 199 cases; two batches of the same range; one batch not registered |
| The closing totals are of all ten batches | one tally left out; coverage taken from the first batch alone |
| One failed part fails the run | on a trial branch, a failing `check`: `verify` fails and the other parts still finish |
| A run without parts fails | on a trial branch, a `parts.json` that is not JSON: `verify` fails, and is not skipped |

The gate's own tests give its functions made-up inputs and assert the
exact errors, as T08e's do.

## Rules

- Change only `package.json` (the three scripts), `tools/ci/parts.json`,
  `.github/workflows/ci.yml`, the three `test/suite-*` files,
  `test/suite.config.ts`, `test/oracle/families.test.ts` and, if it is
  needed, `test/oracle/families-r.test.ts`, and the one comment in
  `test/oracle/populations.ts`. Never edit `src/`, `proofs/`, vendored
  files, lint configuration, the design or AGENTS.md. The coordinator
  updates AGENTS.md and the backlog at landing.
- Every test that runs today still runs, and no assertion or time limit is
  loosened.
- No casts, suppressions, non-null assertions, skipped tests or allowlist
  additions. If a rule blocks the work, report its line and the rule.
- Lines stay within 80 columns and modules within 250 lines.
- Run without network access.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and so does `bun run test:exhaustive:k10-o1`.
- The handoff lists the test for each row of the table that a test
  covers, and gives the time of each part that was run.
- The coordinator then plants every row, runs all parts in CI on the exact
  files, and checks every batch time and every count in CI's logs.
