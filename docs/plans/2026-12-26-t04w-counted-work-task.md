# T04w: oracle batches limited by counted work

## Task

Each oracle batch must take at most 6 seconds in CI. That rule has failed
at least five times on slow runners and loaded machines, though the work
was the same. Replace it: count the steps the oracles take, give each kind of
batch a fixed limit on its steps, and make the suite's reporter require a
count from every batch. One wall-clock limit for each CI job stays, as an
alarm.

This is queued task 1 in `docs/backlog.md`. The owner approved it on
2026-12-25, and on 2026-12-26 approved counting the oracles' own steps in
place of the counts the batches print today.

Nothing in `src/` changes, and no grammar, input or comparison is added,
dropped or moved to another batch.

For this task, the counted limits replace AGENTS.md's rule of six seconds a
batch, and one more file is left out under Node than AGENTS.md says. The
coordinator changes AGENTS.md when the task lands.

Read AGENTS.md, the design's sections 11.5 and 11.6, and the skills
`gate-integrity`, `test-first`, `effect-v4` and `readable-functional-code`.

### What has been measured

- The printed counts do not predict time. Over eight CI logs, among the
  slowest tenth of the K6 E batches, the time for each printed span varies
  136 times. For O3 the best printed count varies 263 times.
- The coordinator put one shared counter in the oracles' inner loops and ran
  a sample of each kind of batch on a quiet machine. Among the slowest tenth
  of each kind, nanoseconds for each step:

| Kind | ns a step | Varies by |
| --- | ---: | ---: |
| O1 | 43 to 64 | 1.5 |
| O3 | 42 to 63 | 1.5 |
| O3 differential | 38 to 67 | 1.8 |
| K10 E | 52 to 82 | 1.6 |
| K10 R | 26 to 38 | 1.5 |
| K6 E | 47 to 59 | 1.3 |
| K6 R | 34 to 43 | 1.3 |
| K5 | 480 to 764 | 1.2 |
| K4 | 3,825 to 5,525 | 1.4 |

- K4 and K5 spend most of their time in the analyses under test, whose steps
  are not counted. Their steps still vary with their time, so each kind has a
  limit of its own.
- Family R has grammars with no production at all, `K6 R [4, 5)` among them.
  The oracle's rounds still run once on each. With rounds counted, none of
  709 grammars of family R had zero steps.
- Counting costs about 4% in time.
- Vitest gives a test's `task.meta` to the reporter, under Bun and under
  Node, for `it` and for `it.effect`.

## Rulings (coordinator, 2026-12-26; settled)

### C1. The counter

`test/oracle/work.ts` keeps one count for the process, which only rises.
`countStep()` adds one. `counted(run)` reads the count, calls `run`, and
returns its result with the difference. A second form does the same around
an Effect. Nothing is reset and no flag is set, so there is nothing to clean
up after a failure or an interruption, and a count inside another is part of
both. A failure of `run` passes through unchanged. Two batches never run at
once in one process, since a file's tests run in order.

The count depends only on the work, and never reads a clock. Passing
`Number.MAX_SAFE_INTEGER` is outside the domain.

### C2. What counts as a step

One call of `countStep()`, as the first statement of the body, at each site:

| File | Site |
| --- | --- |
| `divide.ts` | each turn of the `while` loop in `divide` |
| `derive.ts` | each turn of `while (changed)`; each production and span in it, before the test that skips a known fact; each production that `expansions` scans, before the test that skips another node's |
| `prefix-rows.ts` | each split in `entry`; each offset in a symbol's row, the end offset included |
| `search.ts` | each turn of the `while` loop in `solve`; each `k` in `binary` |
| `productive-search.ts` | each turn of the `while` loop in `solve` |
| `source-spans.ts` | each turn of `while (changed)` in `saturate`; each span in `scanNode`, before its test; each split in `binary`; each child in `alternatives` |
| `tree-graph.ts` | each application in `reachable`; in `expand`, each pair of a prefix with a tree, at every premise. The call of `build` is not a step |

The oracles' answers, order and exports do not change.

These loops are not counted: the rounds of `viability` and of the productive
witnesses, the walk over occurrences in K6, the reachability walk in K4, tree
keys, and all of `src/`. `work.ts` says so. Work that grows only there would
not move the count, and the job's time limit is then the only alarm.

### C3. The limits

- `test/oracle/limits.ts` gives each kind of batch its limit: O1, K10 E,
  K10 R, O3, O3 differential, O3 differential fixture, O3 differential
  catalog, O3 context, O3 rehearsal, K4 E, K4 R, K5 E, K5 R, K6 E and K6 R.
- A limit is the most steps any batch of that kind takes, rounded up to two
  significant figures. It is a literal with the observed maximum beside it.
  A batch can grow a little within the rounding, and no further.
- Family E's kinds have one limit for the sample and the full run together.
- `R corpus` and `R replay` generate grammars and run no oracle. Their limit
  is zero, and their existing assertions pin their size.
- Every other batch takes at least one step.
- The closing tests are listed by name, and need no count: `K4 E totals`,
  `K4 R totals`, `K5 E totals`, `K5 R totals`, `K6 E totals 0` to `3`,
  `K6 E sample totals 0` to `3`, `K6 R totals 0` to `3`, `R corpus totals`,
  and `R replay order and seeds`.

### C4. Every batch, and the gate

- Each batch runs its timed part through `counted`, sets `task.meta.steps`,
  and prints its steps in the line it already prints, as `<n> steps, <m> ms`.
  A line keeps its other counts. The time stays, for information.
- The batches register through one shared function, or one for `it` and one
  for `it.effect`, so that the counting is written once.
- `batchErrors`, `partBatchErrors` and `isBatch` stay as they are, and so do
  their tests. They check which batches ran.
- A new function, `countErrors`, checks the counts. It takes the completed
  tests with their `task.meta.steps`, as `unknown`, and reports, each with a
  message of its own: no count, a value that is not a whole number of zero or
  more, zero where the limit is not zero, a count above the limit, and a kind
  with no limit. Each message gives the batch, its steps and its limit.
- The reporter gives `countErrors` every passed test that `isBatch` accepts or
  that has a count. So a test that counts but is not registered is reported,
  and is not filtered out first. It finds a kind by the whole name before the
  first ` [`, never by a prefix.
- The gate reads only the counts, so a slow machine cannot fail it. Vitest's
  limit in C5 and the job's limit can still fail a run, and are meant to.

### C5. Time

- A batch's own time limit, 60 seconds today, becomes one constant of 30
  minutes for every batch and closing test, in `work.ts` or `limits.ts`. It
  only keeps Vitest's five-second default from applying. Time limits on
  other tests stay as they are.
- `.github/workflows/ci.yml` gets `timeout-minutes: 90` on the job `part`,
  and 15 on `plan` and `verify`. The slowest part has taken 28 minutes.
  `test/ci-workflow.test.ts` pins these three values. It reads the workflow
  with `Bun.YAML.parse`, checked on 2026-12-26 to work inside the test
  runner, and tests the parsed structure. Declare that one function in
  `test/support/`, returning `unknown`, and decode it with a Schema. Node
  has no such parser, so this file is left out under Node, in the lists
  that leave out `k10-r` today: `nodeExcludedFiles` and the list inside
  `partitionErrors`, with the reason beside it. This is the one exclusion
  the task allows, and the tests that refuse any other stay.

### C6. Fixed counts

Tests pin the exact steps of small cases, worked by hand from C2. Together
they reach every site of the table, and each early exit it names: a fact
already known, a production of another node, both sites of `search.ts`, all
four of `source-spans.ts`, and an `expand` with zero, one and two premises.
One case is a grammar with no productions. The same case run twice gives the
same count. These tests run under Bun and under Node.

### C7. Reading the maxima

Start with every limit but the two zeros set to one. Run `bun run test` and
`bun run test:exhaustive` once each. Both fail, since `countErrors` reports
each batch as over its limit, while every other check still holds. Those runs
are a measurement and count as no pass. Take each kind's maximum from the
printed lines, set the limits, and run both again.

The handoff gives a table: the kind, its batches in each command, its largest
count, the command, file and name of the batch that has it, and the limit.
Local times go beside it with the load. The coordinator compares the counts
with CI's log, where they must be the same, and compares CI's times with
earlier runs.

## Tests

| Fact | Counterexample |
| --- | --- |
| Each fixed count of C6. | a `countStep()` left out at any one site, doubled, or placed after a test that skips |
| `counted` returns the very object that `run` returned. Two runs of different sizes each give their own count, in either order. | steps carried over; the total returned in place of the difference |
| A count inside another gives the inner steps to both, for the plain form and the Effect form, in all four pairings. | a reset by the inner one |
| When `run` fails, through a failed assertion or a failed or interrupted effect, the failure comes through as it was, and the next count is right. | the failure replaced; the next count off |
| `countErrors` accepts a batch exactly at its limit. | a strict comparison |
| It reports, each alone and with its exact message: one step above the limit, no count, zero, a negative number, a fraction, `NaN`, and the text `"5"`. | any one of them let through; a comparison that is false for `NaN`; text turned into a number |
| It accepts zero for `R corpus` and `R replay`, and reports one step there. | every zero allowed; one step allowed there |
| It reports a completed batch whose kind has no limit, with that message. | an unknown kind passing, or caught only as unregistered |
| Every name in `expectedBatches`, for every command, gives the exact kind the test states or is a listed closing test. The cases include the four O3 kinds beside `O3`, and the split names of K10 R and K6 R. `K6 E totals 4` is neither. | a prefix match that takes the wrong kind; any name with `totals` let through |
| The whole list of kinds and limits is pinned as literals in a test, apart from `limits.ts`. | a limit raised, or a kind dropped, in one place |
| The suite's own reporter, run on small fixture files with valid counts, passes. With the count removed from one batch, and nothing else changed, it exits with a failure and that message. Both hold for `it` and for `it.effect`. | a reporter that drops the meta, seen by the first half; one that ignores it, seen by the second |
| Every real batch gets its count through the shared function. | one batch file that sets no count, which the real commands must refuse |
| The workflow's three time limits, each alone removed and changed in a copy of the text. Text that is not YAML fails too. | a check that passes on a missing key, or on a parse failure |

## Rulings from the task review (coordinator, 2026-12-26)

Task review `my4k642h-m4q8fp` made twelve findings. All are settled above.

- R1 (F1). Each round of `derive` is a step, so no oracle batch can take
  zero. This stays within the owner's approval to count the oracles' steps.
- R2 (F2), R12 (F12). The files that may change, the one Node exclusion and
  the lint rules for failing callbacks are named.
- R3 (F3). The proofs run where they ran for the earlier tasks.
- R4 (F4), R10 (F10). C7 says how the maxima are measured without weakening
  the gate, and what identifies each.
- R5 (F5). The counted limits replace the six-second rule for this task.
- R6 (F6), R7 (F7). C2 gives exact sites and says what is not counted.
- R8 (F8). The count only rises, so there is no state to clean up. The
  fixtures reach every site.
- R9 (F9), R11 (F11). The count check is a function of its own, the identity
  checks stay as they are, and the reporter is tested with both outcomes.

## Not here

Batch widths, the split plans and the corpus stay as they are. The other
queued tasks are separate.

## Rules

- Files that change: the oracles in C2, by `step()` calls and their import
  alone; the batch files and shared batch code under `test/oracle/`; the new
  files of C1 and C3; the `test/suite-*` files and `test/suite.config.ts`; one
  declaration in `test/support/`, for `Bun.YAML.parse`; the reporter's small
  fixtures, in a folder no command selects; new tests, on the fast list by
  full path; and `.github/workflows/ci.yml`, by the three limits alone.
- Never edit `src/`, `proofs/`, vendored files, lint configuration,
  `package.json`, the design, AGENTS.md or `docs/`.
- No existing assertion is loosened or removed, except the per-batch time
  limits of C5.
- No casts, suppressions, skipped or focused tests, new dependencies, or
  allowlist entries but the one of C5. The lint rules against `throw` and
  `try` hold in tests too: make a callback fail through an assertion. If a rule blocks the work, report the line and the rule and
  stop.
- Lines stay within 80 columns and modules within 250 lines.
- The worktree has the Lean toolchain and every dependency built, and
  `bun run proofs` has passed in it for earlier tasks. It may write its usual
  generated files. If it cannot, report the message. There is no network. Run at most one proof check at a time, and never edit
  `proofs/heald/.lake/packages`.

## Done when

- Every batch reports its steps, and the reporter enforces the limits in all
  the test commands.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as written,
  pass, and `bun run test:exhaustive` has passed once with the final limits.
- The handoff gives the failing test-first runs, the table of C7, the times
  of both final runs, and any loop of an oracle that does much work and is not
  in C2.
- The coordinator then runs every part in CI, compares the maxima, plants the
  faults above, and changes AGENTS.md's rule on batch times when it lands.
