# T04s: a fast test command, an exhaustive command, and faster O3

## Task

Split the family E oracles between two commands, make O3 faster by two
exact reuses, and size every batch to the margin rule. All 168,510
grammars of family E stay covered on every code commit.

The owner chose this on 2026-12-21, after T04f2 landed: with O3 over
all of family E, `bun run test` took 19 minutes 16 seconds in the
owner's check and 83 minutes 47 seconds in CI, and 189 batches took over
6 seconds locally (`docs/backlog.md`, "O3's cost").

1. `bun run test` runs the catalog, every unit and rehearsal test, K10
   family R, and a fixed stratified sample of family E for O1, K10 E and
   O3 (S1 below).
2. A new script, `bun run test:exhaustive`, runs O1, K10 E and O3 over
   all of family E, with every denominator pinned today still asserted.
3. `bun run verify` runs `check`, `test`, `test:exhaustive` and
   `proofs`, in that order. CI runs `verify`, so it changes nothing in
   `.github/workflows/ci.yml`.
4. O3 reuses the span tables it already holds and reads short prefixes
   off longer words (S2). Every answer, witness and count stays the
   same.
5. Every batch, in both commands, takes at most a tenth of its limit in
   a full local run (S3).

Read AGENTS.md, the design (`docs/plans/2026-12-13-heald-design.md`),
section 11.6, the T04f2 task
(`docs/plans/2026-12-20-t04f2-viability-oracle-task.md`) and the code
under `test/oracle/`. Load the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`, `test-first` and
`gate-integrity`.

### What has been measured

The coordinator profiled O3's slowest batch, `[37875, 37900)`, alone
(3,530 ms):

| Part | Time | Calls |
| --- | ---: | ---: |
| `viability`, one per distinct queried prefix | 2,717 ms | 6,375 |
| ... of which `derive` on the prefix | 1,219 ms | 6,375 |
| ... of which `productivity` | 130 ms | 6,375 |
| O3's own span tables | 776 ms | 3,250 |
| Productivity comparison and tree search | 2 ms | 25 |
| Family generation for the batch | 21 ms | 1 |

Of the 6,375 prefixes, 3,200 have length 7: the length-7 words whose
span tables O3 has already built. In the full local run O3's batches
added up to 6,567 seconds, O1's to 689, K10 E's to 2,187 and K10 R's to
362.

## S1. The sample and the partition

- The sample is every one-rule grammar of family E (ordinals 0 to 409)
  and every two-rule grammar whose pool indices `i` and `j` (the id
  `E:2:i:j`) satisfy `(i + j) % 16 === 0`: 10,914 grammars, as the
  coordinator counted them. Each pool rule then appears as the first
  rule and as the second. Pin the size as a literal in a test, and assert that every pool index
  occurs in both positions.
- O1, K10 E and O3 run that same sample in `bun run test`, in batches
  that tile it, with every per-grammar count asserted as today.
- `bun run test:exhaustive` runs the batches as they are today (after
  S3's resizing), with the totals pinned today: 168,510 grammars;
  O1's 36 inputs and 220 spans per row; K10 E's 14,154,840 entries;
  O3's 5,223,810 prefix queries, 42,970,050 membership queries and
  960,570 productivity comparisons.
- The partition is a gate. A test in `bun run test` lists every test
  file under `test/` and checks that each is run by exactly one of the
  two commands, by the same rule the commands use (a file naming
  convention or a directory). Give it a must-fail case: a file that
  matches neither, or both.
- `test:exhaustive` is a package script with no globs on the command
  line beyond what `package.json` holds, as AGENTS.md requires.

## S2. Two exact reuses in O3

Design 11.6, item 1: whether a node derives a span depends only on the
tokens inside it. Both reuses rest on that, and the handoff states the
argument for each.

- Span tables: `viability` accepts an optional span table for its
  input. O3 passes the table it already holds for a word, or a view of a
  longer word's table restricted to `[0, j)` for the word's prefix of
  length `j`. Without the argument `viability` builds the table as
  today.
- Suffixes: in the fixpoint for input `x`, the facts at offset `i`
  read only offsets `i` and later, so they evolve exactly as the facts
  at offset 0 do for the input `x[i..]`. O3 may therefore answer a
  prefix query for `q` from `viability(x).node({ node: start, offset:
  |x| - |q| })`, for any computed `x` that ends with `q`. Check that the
  loop bound for `x` is at least the bound for `q`.
- A differential test compares each reuse with the direct call
  (`viability(grammar, algebra, q)` with no table) on the viability
  fixtures, the catalog grammars and the sample of S1, on every queried
  prefix: the same answer and the same witness, token by token.
- O3's coverage counts (`initial`, `members`, `prefixes`, `positives`,
  `productive`) stay exactly as they are. The rehearsal tests in
  `o3-rehearsal.test.ts` keep passing unchanged.
- Any change beyond these two reuses, such as a new fixpoint order, is
  out of scope. If the two reuses leave a batch over the margin, split
  the batch instead.

## S3. Batch margins

Every batch of O1, K10 E, K10 R and O3, in both commands, takes at most
6 seconds against its 60-second limit in a full local run of its
command (`docs/backlog.md`, "Batch margins"). K10 R's 41 batches of 50
took up to 20.8 seconds; size them for the margin. Keep each batch's
own count assertions and each family's total.

The coordinator's check measures every batch's time and stops on a
batch over 6 seconds, so report the slowest batch per oracle and
command as measured in your full runs.

## Tests

- The sample test of S1: its pinned size, both positions of every pool
  index, and the tiling of its batches.
- The partition gate of S1 with its must-fail cases.
- The differential tests of S2, written first and run red against a
  deliberately wrong reuse (offset off by one, restriction to
  `[0, j + 1)`) in a scratch copy, then green.
- The existing tiling and total tests, unchanged in what they assert.

## Rules

- Change only `test/`, `package.json` (the `test`, `test:exhaustive`
  and `verify` scripts) and `test/oracle/viable.ts`'s signature for the
  optional table. Never edit `src/`, `proofs/`, vendored files, lint
  configuration, `.github/`, the design or AGENTS.md. The coordinator
  updates AGENTS.md's command list in the records commit.
- Write every test before the code it covers.
- No casts, suppressions, non-null assertions, skipped tests or
  allowlist additions. If a rule blocks the work, report its line and
  the rule.
- Every export has TSDoc. Lines stay within 80 columns and modules
  within 250 lines.
- Run without network access.

## Done when

- `bun run check`, `bun run test`, `bun run test:exhaustive` and
  `bun run proofs`, exactly as written, pass.
- The handoff gives each command's wall time and its slowest batch per
  oracle, with the sample's size and every pinned total.
- The handoff states the locality argument for each reuse of S2 and the
  red runs of its differential tests.
