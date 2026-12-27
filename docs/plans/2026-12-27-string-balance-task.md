# Balance the nesting of `string`

## Task

Change how `string(text)` in `src/format/chars.ts` nests its scalars. Today it
nests one level for each scalar. After this task it pairs them in balanced rounds, so
a literal of k scalars is about log2 k levels deep. What it matches and what it
yields do not change.

The owner queued this on 2026-12-25 (`docs/backlog.md`, "Queued tasks", entry 1) and
moved it ahead of T05 on 2026-12-27. The reason is cost. In an analysis such as FIRST,
a fact passes through one level in each round, so a deep literal needs many rounds,
and each round visits every node.

Read AGENTS.md; the design's sections 9.3 and 10.6; `src/format/chars.ts` and
`balanced.ts`; `src/domain/Derived.ts` and `Grammar.ts`; the tests named in C4; and the
skills `effect-v4`, `readable-functional-code`, `exact-and-total`, `test-first` and
`compose-published-primitives`.

### What the coordinator measured on 2026-12-27

A prototype of C1 passed the type checker and ESLint with no cast. Times of `check` on
a grammar that is one literal, on a loaded machine:

| Scalars | Today | Balanced |
| ---: | ---: | ---: |
| 50 | 231 ms | 41 ms |
| 100 | 1,158 ms | 87 ms |
| 200 | 6,733 ms | 195 ms |
| 1,600 | not run | 2,283 ms |

The whole suite ran under Bun on a first prototype with the same nodes. The six tests that failed are in
four of the files that C4 names, and each spells out the old shape or counts reducers.

## Input domain

- Any JavaScript string. Text with an unpaired surrogate is refused as today, with
  the same value.
- Text of 0 scalars, 1, a power of two, one more or one less than that, and thousands.
- Text with scalars outside the basic plane, and with repeated scalars.

## Rulings (coordinator, 2026-12-27; settled)

### C1. The construction

- Text of no scalars is one `Pure` node with the empty string as its value, as today.
  The branch for it can use `pure(text)`, since ESLint refuses a bare empty string.
- For k scalars, k at least 1, the terminals are combined in order, and one `as` at the
  root yields `text`. So the lowering has a map at the root, k - 1 sequences and k
  terminals, which is 2k nodes. No terminal's path is longer than ceil(log2 k) + 1.
- Two grammars are combined by `zipRight`, which is associative and has no identity:
  `zipRight(a, pure(x))` yields x and not a's value. `balancedReducer` asks for an
  identity. So lift `Combiner.make(zipRight)` with Effect's `Option.makeReducer`,
  whose identity is `none`, and give its `combine` and `initialValue` to
  `balancedReducer`. `none` stands for no grammar yet, and it is the case of empty text.
  A comment beside the reducer says why the `Option` is there.
- The reducer is built once, when the module loads, as `classes` is.
- No cast, and no new export.

This is bottom-up merging, which `balanced.ts` already cites. Nothing here is new.

### C2. Why the meaning stays

Both constructions match the same terminals in the same order. For the values: today
the first node is `pure(text)` and each `zipLeft` keeps the left value, so every prefix
yields `text`. After the change the root's `as` yields `text` whatever its parts yield.
Law L5 is what lets the sequences nest either way: its condition, that the composed
actions agree, holds for `zipRight`, which keeps the last value however it is nested.
Law L4 covers a `pure` that leaves a sequence, with a map in its place. Lean has both as
statements and no proof yet, so do not write that they are proved. The evidence for this
change is the tests of C4.

### C3. The TSDoc

The comment on `string` says that the scalars are paired in balanced rounds, how deep
that nests, and why: facts such as FIRST pass through one level in each round of an
analysis. It does not say this of every analysis, since `nullable` can settle in fewer
rounds. It cites no task and no design section.

### C4. Tests

Existing tests that spell out the old shape take the new one. Loosen none.

- `test/format/class-work.test.ts`: `chars` now builds two reducers when it loads.
  The first test expects both, each with its arguments, and the tests on `anyOf` and
  `noneOf` find the reducer whose first argument is `codePoints.union`. A new test
  calls `string` on nonempty text twice, and expects one call of the other reducer's
  `combineAll` each time and no new reducer.
- `test/catalog/size.test.ts`: the test of a 4,096-scalar literal was also the test that
  `lower` handles deep nesting. Keep that test whole, with its paths, on a left-nested
  grammar built in the test by the old construction. Add one for the literal: 8,192
  nodes, no path longer than 13, and the terminals in order.
- `test/oracle/catalog-productions.ts`: `literal` gives, for two scalars, the map at
  the node, the sequence at 0, and the terminals at 0, 0 and 0, 1. It stays written by
  hand and reads neither `productions` nor an oracle.
- `test/oracle/oracle-catalog.test.ts`: the exact count of queries is 7,656 in place of
  8,048. Each of the two factoring grammars loses two nodes over 98 spans. The
  coordinator ran it. No limit of counted steps changes.
- `test/features/check-success.test.ts`, K14a: `factoring().factored` has 25 rows in
  place of 27, and 3 empty trees in place of 5. The two `pure` nodes of its two
  literals are gone.

New tests, in `test/format/chars.test.ts` unless a better place exists:

- For every k from 1 to 40, over distinct scalars, one of them outside the basic plane,
  in three separate tests: the lowering has 2k nodes; no terminal's path is longer than
  ceil(log2 k) + 1; and the terminals, in preorder, are the scalars in order.
- For three scalars, every node in full: the map at the root, the sequences at 0 and at
  0, 0, and the terminals at 0, 0, 0, then 0, 0, 1, then 0, 1.
- For every k from 0 to 9: the text is read with its value. With one more scalar after it,
  the value is the same and that scalar is left over. Each proper prefix, and the text
  with any one scalar changed, is refused.
- The same for `a𝄞a`, whose scalars repeat.

A test of these that passes on the old construction shows that behavior is kept. The
tests on depth and node count must fail on it. Give the failing output in the handoff.

### C5. Files

`src/format/chars.ts`, the tests above, `test/suite-selection.ts` only if a new file
needs its row, and no other. The coordinator writes the records: the row in
`docs/design-deltas.md`, the backlog, the landing note.

## Not here

- `src/format/balanced.ts` and every analysis.
- `lower`, whose handling of deep nesting stays tested.
- The proofs of L3, L4 and L5.
- AGENTS.md, `docs/backlog.md`, the design, vendored files and lint configuration.

## Checks

| Fact | A counterexample that a test must refuse |
| --- | --- |
| The scalars are matched in order. | The two operands of `zipRight` turned round. |
| The nesting is balanced. | A left fold of the same terminals under the same `as`, which has as many nodes. |
| Neighbors are paired from the left. | Three scalars nested to the right, which is as deep. |
| The value is the text. | Another string given to the root's `as`. |
| Empty text is one `Pure` node. | An `as` over a `pure`. |
| No scalar is lost at an odd length. | The last scalar dropped when k is odd. |
| One reducer is built for each use, at load, and used. | The sequence reducer built on each call. |
| `lower` handles deep nesting. | `lower` cutting each path at 100 steps, which the deep test must refuse by its own assertion. |

After the handoff the coordinator plants each of these in a copy.

In Codex's sandbox `bun run test` exits 1 with exactly five failures, all in
`test/ci-workflow.test.ts` with `ReferenceError: Bun is not defined`, and never reaches
the Node phase (`docs/backlog.md`). The sandbox keeps those tests from working. Do not
work around them, change no script or test for them, list them in the handoff as not
verified, and do not mark the work incomplete for them. CI decides on the whole suite.
Any other failure is a real one. Run
`bun run test:node` as well, on its own. It must pass.

## Rules

- No cast, suppression, skipped test or allowlist entry. If a rule blocks you, report
  the line and the rule, and stop.
- If a batch of an oracle passes its limit of counted steps, report the count. Do not
  change a limit.
- Put the evidence into the handoff itself. A file in a scratch folder is deleted when
  the session step ends.

## Done when

- After the last edit, `bun run check`, `bun run proofs` and `bun run test:node`
  pass, and `bun run test` passes but for the five tests named above.
- The handoff lists every file changed, the tests that failed on the old
  construction, and anything here that did not hold as written.

## Task review

Codex reviewed the first version at `f1b6ebe` (`my6b1ytr-s5wwtp`). Its findings are
all taken:

- F1: the first construction gave `balancedReducer` a seed that is no identity. An
  `Option` now supplies one.
- F2: C2 gives the argument for the values, and the conditions of the laws.
- F3: the claim on cost is about analyses whose facts pass through the literal.
- F4 to F7: exact nodes for three scalars, separate tests for depth and count, a test
  that the reducer is used, a fault in `lower` itself, and text with a repeated scalar.
- F8: the count of queries in `oracle-catalog.test.ts` changes, and the file is in scope.
- F9: the branch for empty text uses `pure(text)`.
- F10 asks for nothing.
