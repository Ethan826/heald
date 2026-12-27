# Balance the nesting of `string`

## Task

Change how `string(text)` in `src/format/chars.ts` nests its scalars. Today it
nests one level for each scalar. After this task it pairs them in balanced rounds, so
a literal of k scalars is about log2 k levels deep. What it matches and what it
yields do not change.

The owner queued this on 2026-12-25 (`docs/backlog.md`, "Queued tasks", entry 1) and
moved it ahead of T05 on 2026-12-27. The reason is cost. Every analysis repeats its
rounds until facts have passed through each level, so the depth of a literal
multiplies its length.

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
| 200 | 6,733 ms | 201 ms |
| 1,600 | not run | 2,589 ms |

The whole suite ran on the prototype under Bun. The six tests that failed are in the
four files that C4 names, and each spells out the old shape or counts reducers.

## Input domain

- Any JavaScript string. Text with an unpaired surrogate is refused as today, with
  the same value.
- Text of 0 scalars, 1, a power of two, one more or one less than that, and thousands.
- Text with scalars outside the basic plane, and with repeated scalars.

## Rulings (coordinator, 2026-12-27; settled)

### C1. The construction

- `string("")` is `pure("")`, as today, and no other node.
- For k scalars, k at least 1, the terminals are combined in order by a reducer from
  `balancedReducer`, and one `as` at the root yields `text`. So the lowering has a map
  at the root, k - 1 sequences and k terminals, which is 2k nodes. No terminal's path is
  longer than ceil(log2 k) + 1.
- The parts are `TextGrammar<unknown>`, combined by `zipRight`, with `pure(undefined)`
  as the identity. The root drops their values, so the identity needs to match only
  the empty input. A comment beside the reducer says this.
- The reducer is built once, when the module loads, as `classes` is.
- No cast, and no new export.

This is bottom-up merging, which `balanced.ts` already cites. Nothing here is new.

### C2. Why the meaning stays

Law L5 says that a sequence can be nested either way when the actions agree, and L3 and
L4 that a `pure` can leave a sequence. Lean has the statements of all three, and no
proof yet, so do not write that they are proved. The evidence for this change is the tests of C4.

### C3. The TSDoc

The comment on `string` says that the scalars are paired in balanced rounds, how deep
that nests, and why: an analysis repeats its rounds until facts have passed through each
level. It cites no task and no design section.

### C4. Tests

Existing tests that spell out the old shape take the new one. Loosen none.

- `test/format/class-work.test.ts`: `chars` now builds two reducers when it loads.
  The first test expects both, each with its arguments, and the tests on `anyOf` and
  `noneOf` find the reducer whose first argument is `codePoints.union`.
- `test/catalog/size.test.ts`: the test of a 4,096-scalar literal was also the test that
  `lower` handles deep nesting. Keep that test whole, with its paths, on a left-nested
  grammar built in the test by the old construction. Add one for the literal: 8,192
  nodes, no path longer than 13, and the terminals in order.
- `test/oracle/catalog-productions.ts`: `literal` gives, for two scalars, the map at
  the node, the sequence at 0, and the terminals at 0, 0 and 0, 1. It stays written by
  hand and reads neither `productions` nor an oracle.
- `test/features/check-success.test.ts`, K14a: `factoring().factored` has 25 rows in
  place of 27, and 3 empty trees in place of 5. The two `pure` nodes of its two
  literals are gone.

New tests, in `test/format/chars.test.ts` unless a better place exists:

- For every k from 1 to 40, over distinct scalars, one of them outside the basic plane:
  the lowering has 2k nodes, no terminal's path is longer than ceil(log2 k) + 1, and the
  terminals, in preorder, are the scalars in order.
- For every k from 0 to 9: the text is read with its value and nothing left over, also
  with one more scalar after it; and each proper prefix, and the text with any one
  scalar changed, is refused.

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
| The scalars are matched in order. | The reducer's arguments turned round. |
| The nesting is balanced. | The old left nesting, with the same `as` at the root. |
| The value is the text. | The root's `as` left out, or given another text. |
| Empty text is `pure("")`. | An `as` over the identity. |
| No scalar is lost at an odd length. | The last scalar dropped when k is odd. |
| One reducer is built for each use, at load. | The sequence reducer built on each call. |
| `lower` handles deep nesting. | The deep test left on `string`. |

After the handoff the coordinator plants the first six in copies.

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
