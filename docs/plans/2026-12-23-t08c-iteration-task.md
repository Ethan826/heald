# T08c: iterate instead of recurse in Format, and two test fixes

## Task

Replace the two recursive helpers in `src/format` with iteration through
Effect's combinators, and close the two test gaps T04s left. No answer,
refusal or type that a caller can see changes.

The owner chose the rewrite on 2026-12-20 (`docs/backlog.md`, "Skills
v4.0.0"): both helpers become iteration through abstracted looping
constructs, never `while` or `for` statements and never an approval
record. The skills re-vendor that comes next turns on the rule
`rigor/no-unbounded-recursion`, which refuses both helpers as they are.

1. `search` (`src/format/codePoints.ts`, lines 76 to 90) is a binary
   search that calls itself on half the interval. It becomes a fold and
   keeps its logarithmic step count (S1).
2. `classOf` (`src/format/chars.ts`, lines 117 to 132) unites a text's
   code points by splitting them in half and calling itself on each
   part. It becomes rounds that unite neighbors, and stays O(k log k)
   for k points (S2).
3. K10 family R's case 1985 is split by input, since it broke the batch
   margin (S3).
4. The control for repeated batches in `test/suite-gates.test.ts` is
   made able to fail (S4).

Read AGENTS.md, the design (`docs/plans/2026-12-13-heald-design.md`),
sections 5.3, 9.3 and 9.4, and the code and tests under `src/format/`
and `test/format/`. Load the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`, `test-first` and
`gate-integrity`.

### What has been measured

The coordinator tried both rewrites in a scratch clone. The format
tests passed unchanged, `rigor/no-unbounded-recursion` at skills v5.0.0
reported both helpers before the rewrite, and it reported nothing in
`src/` after.

| | Recursive, as now | As S1 and S2 say | First attempt |
| --- | ---: | ---: | ---: |
| `member`, a class of 1 range | about 30 ns | about 125 ns | about 255 ns |
| `member`, 3 ranges | about 55 ns | about 145 ns | about 305 ns |
| `member`, 100,000 ranges | about 485 ns | about 850 ns | about 1,970 ns |
| `anyOf`, 100,000 distinct points | about 930 ms | about 990 ms | about 2,690 ms |

The first attempt searched with `Iterable.unfold` over intervals, which
allocates a pair and an iterator result for each probe. It paired
neighbors with `Array.chunksOf`, which copies the rest of the array for
every chunk, so its work is quadratic.

No test today would notice a linear search or a one-by-one union,
because both give the right answers. The steps must therefore be
counted, and S1 and S2 put each algorithm where a test can count them.

## Input domain

- S1: any readonly array, the empty one included, and any predicate that
  holds for a prefix of the array and fails after it. A class's ranges
  are canonical (sorted, disjoint, nonadjacent), so "starts at or below
  the scalar" is such a predicate. A predicate that breaks this is
  outside the domain: the search still ends within its step bound, and
  its answer is unspecified. The TSDoc says so.
- S2: any iterable of values, empty and single ones included, in any
  order and with duplicates, and any associative combine whose identity
  is the initial value. A combine without those laws is outside the
  domain, and the TSDoc says so.

## S1. The search

A new module, `src/format/sortedSearch.ts`, exports one function:

```ts
export const lastReached: <A>(
  sorted: ReadonlyArray<A>, reaches: (entry: A) => boolean,
) => Option.Option<A>
```

- It returns the last entry for which `reaches` holds, or none.
- It is a binary search with a fixed list of step sizes: the powers of
  two from the largest that is at most n down to 1, folded with
  `Arr.reduce` from the position before the first entry. A step is taken
  when the entry it lands on exists and `reaches` holds for it. The
  source is Knuth, TAOCP volume 3, section 6.2.1 (the uniform binary
  search and Shar's variant of it). This citation is from memory; the
  handoff says so, and the coordinator adds it to `docs/prior-art.md`.
- For n entries it calls `reaches` at most floor(log2 n) + 1 times, and
  never for an empty array.
- Count the step sizes with exact integer arithmetic (`Math.clz32`),
  never a floating-point logarithm.

`codePoints.member` asks for the last range that starts at or below the
scalar, and holds when that range exists and ends at or after it.

## S2. The balanced union

A new module, `src/format/balanced.ts`, exports one function, which
builds Effect's own `Reducer`:

```ts
export const balancedReducer: <A>(
  combine: (left: A, right: A) => A, initialValue: A,
) => Reducer.Reducer<A>
```

- `combineAll` unites neighbors in rounds, in order, until at most one
  value is left. An odd value at the end of a round passes to the next
  round uncombined. An empty collection gives `initialValue`, and a
  single value is returned as it is.
- For k values it calls `combine` exactly max(0, k - 1) times, in
  ceil(log2 k) rounds.
- Pair neighbors in time linear in the round's length. `Array.chunksOf`
  is not allowed here, for the reason measured above;
  `Iterable.chunksOf` reads each element once.
- The source is the bottom-up merge of merge sort (Knuth, TAOCP volume
  3, section 5.2.4), also from memory.

`classOf` becomes `combineAll` of the reducer for `codePoints.union` and
`codePoints.empty`, over the points' one-scalar classes.

## S3. Family R's case 1985

Case 1985 has 243 inputs in one batch. It took 6,889 ms in T04s's
landing verify and 6,509 ms in CI, against a margin of 6,000 ms. The next
slowest unsplit case took 2,244 ms. Add `[1985, 243]` to `splitInputs`
in `test/oracle/r-batch-plan.ts`, at the width of 10 the other two split
cases use. Alone, its slowest part of ten inputs took 386 ms.

The totals in `k10-r.test.ts` stay as they are: 2,000 cases, 455,676
pairs and 55,676 sampled members. The two literals that pin the split
cases in `r-batch-plan.test.ts` gain the third entry.

## S4. The control for repeated batches

In `test/suite-gates.test.ts`, the input for a repeated group also leaves
out the first worker's own batches, and the test asserts only that some
error exists. It would pass if `batchErrors` stopped reporting repeats.
`batchErrors` itself is right and does not change.

- Require the exact errors: `missing: <file>: <name>` for every omitted
  batch, and `unexpected or repeated: <file>: <name>` for every batch
  registered under the wrong file.
- Add two inputs that omit nothing: every expected batch with one of
  them repeated, and every expected batch plus one of another worker's
  batches under the first worker's file. Each must give exactly one
  error, `unexpected or repeated:`, naming that batch.
- Both commands are covered, as now.

Also fix the spacing of `const picks =(size` in
`test/oracle/tree-count.test.ts`, line 28, which the backlog gives to
the next code commit.

## Tests

Each row is a fact and a change that must make a test fail.

| Fact | Counterexample |
| --- | --- |
| `lastReached` is right for every array length from 0 to 129 and every target below, on, between and above the entries | one step size too few |
| It calls `reaches` at most floor(log2 n) + 1 times | a linear search |
| `combineAll` keeps the order of its values (use a combine that is not commutative, such as joining text) | the two sides swapped |
| It calls `combine` max(0, k - 1) times for every k from 0 to 129, and the sizes it combines sum to at most k ceil(log2 k) | a left fold |
| An odd value and a last pair are never lost | rounds that stop at two values |
| Classes agree with independent bit sets, and 100,000 ranges and points are handled | the existing tests, unchanged |
| A repeated batch is reported when nothing is missing | `batchErrors` ignoring a batch it has already seen |

Do not plant the left fold under `chars.test.ts`: its test of 100,000
points then runs for many minutes. Run it on the new counting tests alone.

New test files go into `fastFiles` in `test/suite-selection.ts`, or the
partition gate fails.

## Rulings (coordinator, 2026-12-23)

- C1. A fold for the search, not `Iterable.unfold`. The owner's ruling
  allows either, and the fold is about twice as fast.
- C2. Each algorithm gets a small module of its own, so that a test
  counts the steps of the code that ships. Neither module is part of the
  public API.
- C3. `member` stays about 90 ns slower per call than the recursive form
  on small classes. That is the price of the owner's rule. The owner
  saw the figures and accepted them on 2026-12-23.
- C4. The 100,000-entry tests stay as they are. A time limit is not
  evidence of a bound; the counts are.

## Rules

- Change only `src/format/codePoints.ts`, `src/format/chars.ts`, the two
  new modules, tests under `test/format/`, and in `test/`:
  `suite-selection.ts`, `suite-gates.test.ts`, `oracle/r-batch-plan.ts`,
  `oracle/r-batch-plan.test.ts` and `oracle/tree-count.test.ts`. Never
  edit `proofs/`, vendored files, lint configuration, `package.json`,
  `.github/`, the design or AGENTS.md.
- Existing tests in `test/format/` pass unchanged.
- Write every test before the code it covers.
- No recursion, no `while` or `for` in `src/`, no approval records.
- No casts, suppressions, non-null assertions, skipped tests or
  allowlist additions. If a rule blocks the work, report its line and
  the rule.
- Every export has TSDoc. Lines stay within 80 columns and modules
  within 250 lines.
- Run without network access.

## Done when

- `bun run check`, `bun run test`, `bun run test:exhaustive` and
  `bun run proofs`, exactly as written, pass.
- The handoff shows each row of the test table failing for its
  counterexample, run in a scratch copy.
- The coordinator's check then runs `bun run verify` and stops on any
  batch over 6 seconds, and runs the v5.0.0 recursion rule on `src/`.
