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
- Counting costs about 4% in time.
- Vitest gives a test's `task.meta` to the reporter, under Bun and under
  Node, for `it` and for `it.effect`.

## Rulings (coordinator, 2026-12-26; settled)

### C1. The counter

`test/oracle/work.ts` keeps one count for the process. `step()` adds one,
and `counted(run)` sets it to zero, calls `run`, and returns the result with
the steps taken. An Effect batch needs a form that does the same around an
effect. `counted` inside `counted` is an error, since the inner one would
lose the outer one's steps. The count is a plain number, and passing
`Number.MAX_SAFE_INTEGER` is outside the domain.

The count depends only on the work. It never reads a clock.

### C2. What counts as a step

One call of `step()` at the top of each of these loops' bodies:

| File | Loop |
| --- | --- |
| `divide.ts` | the main loop of `divide` |
| `derive.ts` | each production and span in a round; each production scanned by `expansions` |
| `prefix-rows.ts` | each split in `entry`; each offset of each symbol's row |
| `search.ts` | each turn of `solve`; each division offered by `binary` |
| `productive-search.ts` | each turn of `solve` |
| `source-spans.ts` | each span in `scanNode`; each split in `binary`; each child in `alternatives` |
| `tree-graph.ts` | each application in `reachable`; each product in `expand` |

A step is counted before any `continue`, `return` or test in the body, so
that skipped work still counts. The oracles' answers, order and exports do
not change.

### C3. The limits

- `test/oracle/limits.ts` gives each kind of batch its limit: O1, K10 E,
  K10 R, O3, O3 differential, O3 differential fixture, O3 differential
  catalog, O3 context, O3 rehearsal, K4 E, K4 R, K5 E, K5 R, K6 E and K6 R.
- A limit is the most steps any batch of that kind takes, rounded up to two
  significant figures. It is a literal with the observed maximum beside it.
  So a batch that grows fails, and the limit changes only in review.
- Family E's kinds have one limit for the sample and the full run together.
- `R corpus` and `R replay` generate grammars and run no oracle. They take no
  steps. Their limit is zero, and their existing assertions pin their size.
- The closing tests, whose names hold `totals` or `order and seeds`, do no
  counted work and are left out by name.
- No batch may take zero steps except those two kinds.

### C4. Every batch, and the gate

- Each batch runs its timed part through `counted`, sets `task.meta.steps`,
  and prints its steps in the line it already prints, as `<n> steps, <m> ms`.
  A line keeps its other counts. The time stays, for information.
- The batches register through one shared function, or one for `it` and one
  for `it.effect`, so that the counting is written once.
- `batchErrors` in `test/suite-registration.ts` takes each completed batch's
  steps with its file and name. It reports a batch with no count, a count
  that is not a whole number, a zero where the limit is not zero, and a count
  above the limit. Each message gives the batch, its steps and its limit. The
  reporter passes the count from the test's meta. A kind with no limit is an error.
- The gate reads only the counts, so a slow machine cannot fail it.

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
  that leave out `k10-r` today, with the reason beside it.

### C6. Fixed counts

Tests pin the exact steps of small cases worked by hand from C2: `divide`
with zero, one and two symbols; `derive` on `S -> a` with the input `a`, and
one call of `expansions`; and one small case for each other file in C2. They
keep a `step()` from being dropped or moved. The same case run twice gives
the same count, and Bun and Node agree, since both run these tests.

### C7. Reading the maxima

Run `bun run test` and `bun run test:exhaustive` once with the counters in,
and take each kind's maximum from the printed lines. The handoff gives a
table: the kind, its batches, its largest count, the batch that has it, and
the limit. CI's log must show the same maxima, which the coordinator checks.

## Tests

| Fact | Counterexample |
| --- | --- |
| Each fixed count of C6. | a `step()` left out, doubled, or placed after a `continue` |
| `counted` starts from zero each time and returns the result unchanged. | steps carried over from the batch before |
| `counted` within `counted` fails. | the outer count silently reset |
| When `run` throws or its effect fails, the next `counted` works and starts from zero. | a flag left set |
| `batchErrors` accepts a batch exactly at its limit. | a strict comparison |
| It reports one step above the limit, a missing count, zero, a negative number, a fraction and `NaN`, each with its own message. | a comparison that is false for `NaN` and so passes |
| It accepts zero for `R corpus` and `R replay`, and reports one step there. | every zero allowed |
| It reports a registered batch whose kind has no limit. | an unknown kind passing |
| Every name in `expectedBatches`, for every command, has a kind with a limit or is a closing test. `O3 differential`, `O3 differential fixture` and `O3 context` are three kinds. | a prefix match that takes the wrong kind |
| The limits are pinned as literals in a test, apart from `limits.ts`. | a limit raised in one place |
| A run of the reporter with one batch that sets no count exits with a failure. | a reporter that drops the meta |
| The workflow's three time limits. The test also fails on a copy of the workflow's text with one limit removed, and with one changed. | a check that passes on a missing key |

## Not here

Batch widths, the split plans and the corpus stay as they are. The other
queued tasks are separate.

## Rules

- Files that change: the oracles in C2, by `step()` calls and their import
  alone; the batch files and shared batch code under `test/oracle/`; the new
  files of C1 and C3; the `test/suite-*` files; new tests, on the fast list by
  full path; and `.github/workflows/ci.yml`, by the three limits alone.
- Never edit `src/`, `proofs/`, vendored files, lint configuration,
  `package.json`, the design, AGENTS.md or `docs/`.
- No existing assertion is loosened or removed, except the per-batch time
  limits of C5.
- No casts, suppressions, skipped or focused tests, allowlist entries or new
  dependencies. If a rule blocks the work, report the line and the rule and
  stop.
- Lines stay within 80 columns and modules within 250 lines.
- There is no network. Run at most one proof check at a time, and never edit
  `proofs/heald/.lake/packages`.

## Done when

- Every batch reports its steps, and the reporter enforces the limits in all
  the test commands.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as written,
  pass, and `bun run test:exhaustive` has passed once with the final limits.
- The handoff gives the failing test-first runs, the table of C7, the times
  before and after, and any loop of an oracle that does much work and is not
  in C2.
- The coordinator then runs every part in CI, compares the maxima, plants the
  faults above, and changes AGENTS.md's rule on batch times when it lands.
