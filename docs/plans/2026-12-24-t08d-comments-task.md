# T08d: comments in `src/` that a package user can read

## Task

Remove references to internal records from every comment in `src/`, and
write out the reason wherever such a reference stood in for one. No code
changes: with comments removed, every file in `src/` stays the same.

The owner approved this on 2026-12-24. The skill
`readable-functional-code`, at v5.1.0, says that the documentation of
anything exported omits references to internal rulings, findings and
tasks, because its reader cannot look them up. heald's comments cite the
design by section in 139 of 195 comments, for example "A grammar of
Unicode scalar values (design 9.1 and 9.4)". People will read these
comments in their editors, from the npm package, without the design.

It comes before the correspondence gate of design 11.2, whose digests
cover each function's source text, so that later comment changes do not
make its rows stale.

1. Rewrite the comments in `src/` (S1).
2. Add a gate that keeps such references out (S2).
3. Add `docs/source-map.md`, which keeps the link from each module to its
   design sections for people who work on heald (S3).

Read AGENTS.md, the skill `readable-functional-code` ("Writing
docstrings and comments", and "Document with TSDoc" in `typescript.md`)
and the skill `gate-integrity`.

## Input domain

Every comment in the 21 files of `src/`, private code included: TSDoc,
other block comments and line comments. Comments in `test/`, `docs/` and
`tools/` are out of scope, since they do not ship.

## S1. The comments

Remove from every comment:

- design sections, in any form: "(design 5.1)", "design 9.3 and 9.4",
  "as specified in design 5.2", a bare "(9.3, C5)";
- labels of rulings, tests and laws: C2, C5, C9, C11, K3;
- the words "ruling" and "finding" when they point to a record;
- paths into this repository, such as
  `docs/references/search-and-merge.md`.

Keep:

- the names of Lean definitions ("Lean NodeId") and every `@mirrors`
  line, unchanged. They tie the code to its proofs, and Lean's names
  are public;
- every fact a comment states now, such as an edge case, a bound or an
  order.

A comment that is only a fact plus a citation keeps the fact and loses
the citation. Do not pad it. Write a reason only where the citation or
label stood in for one. These are the places, with the reason to give as the
coordinator read it in the records:

| Place | Reason to state |
| --- | --- |
| `Natural.ts`, `Natural` (C2) | the type lets the compiler refuse a negative, fractional or non-finite index, so no function needs a check when it runs; it is exact below 2^53 |
| `chars.ts`, `CharProblem` and `char` (C5) | a helper that can refuse its argument says so in its type, so the caller handles the refusal as a value |
| `chars.ts`, `range` and `onePoint` (C9) | the problem that comes first in reading order is the one reported, so an unpaired surrogate is reported before a wrong count |
| `lower.ts`, `lower` (C11) | none to add: the comment already says what is outside the supported input; say "supported input" and drop the label |
| `lower.ts`, `lowerExpr` (11.2, C11) | every top-level function in `src/features` mirrors one Lean definition, so the helpers, which mirror none, stay inside the function; that is why it is long |
| `TerminalAlgebra.ts`, the laws (K3) | none to add: drop "which K3 tests" |
| `balanced.ts`, `balancedReducer` | the source, as a link: Sedgewick and Wayne, *Algorithms*, 4th edition, section 2.2, https://algs4.cs.princeton.edu/22mergesort/ |
| `sortedSearch.ts`, `lastReached` | the source, as a link: Orson Peters, "Bitwise Binary Search: Elegant and Fast", https://orlp.net/blog/bitwise-binary-search/ |

If another comment loses its reason with its citation, read the cited
section, state the reason in a sentence, and name the place in the
handoff. If the design gives no reason, say so in the handoff and add
nothing.

## S2. The gate

A test, `test/docs/source-comments.test.ts`, reads every `.ts` file under
`src/`, collects its comments from TypeScript's parser (`typescript`
6.0.3 is installed), never by matching text in the raw file, and
fails on any comment that holds:

- the word "design", in any case;
- a label: a capital letter followed by one to three digits, with an
  optional letter and digit after them, unless `U+` comes before it, so
  that `U+E000` passes;
- the words "ruling", "rulings", "finding" or "findings";
- `docs/`;
- a section number in parentheses, such as `(9.3, C5)`.

It names the file, the line and the text of each. It has a scan floor of
21 files and 150 comments. Its own tests give it these inputs:

- must fail, one for each form above, and a design citation in a line
  comment, in a comment inside a function body, and in a comment inside a
  template literal's `${...}`;
- must pass: `U+E000`, `U+10FFFF`, `UTF-16`, `LL(1)`, `@mirrors
  Heald.lower`, a link to `https://orlp.net/blog/bitwise-binary-search/`,
  and the text "(design 5.1)" inside a string literal, which is no
  comment.

A Node call or a TypeScript call a test needs is declared the way
AGENTS.md says. The new test file joins `fastFiles` in
`test/suite-selection.ts`.

## S3. The source map

`docs/source-map.md` has one table: a row for each file in `src/`, with
the design sections its comments cite today, taken from the code before
S1's change. Say above the table that it is for people who work on heald.
The gate's test also requires one row for each file in `src/`, no row for
a file that is gone, and in each row at least one section number that is
a heading of the design, or a file under `docs/references/` that exists.
`balanced.ts` and `sortedSearch.ts` cite no section; their rows name
`docs/references/search-and-merge.md`.

## Tests

| Fact | Counterexample |
| --- | --- |
| The gate reports each forbidden form | each form's must-fail input |
| It reads comments and not strings | "(design 5.1)" in a string literal |
| It finds comments anywhere in a file | a citation inside a function body, and inside `${...}` |
| It passes ordinary text | `U+E000`, `LL(1)` and the others above |
| It cannot pass by scanning nothing | an empty directory |
| Every source file has a row in the map, and each row points somewhere real | a row removed; a row for a file that does not exist; a section the design does not have |

## Rules

- Change only comments in `src/`, `test/docs/source-comments.test.ts`,
  `test/suite-selection.ts`, a declaration file under `test/support/` if
  one is needed, and `docs/source-map.md`. AGENTS.md
  still asks each TSDoc comment for the rule it implements; read that as
  the reason, stated in words. The coordinator changes the line at
  landing.
- Write the gate first and show it failing on today's `src/`.
- Every export keeps a TSDoc comment. No exceptions list for the gate.
- No casts, suppressions, non-null assertions or skipped tests. If a rule
  blocks the work, report its line and the rule.
- Lines stay within 80 columns and modules within 250 lines.
- Run without network access.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff gives the gate's failing run on the old comments, and each
  comment that gained a reason, old and new.
- The coordinator then checks that `src/` is unchanged once comments are
  removed (by printing both trees through TypeScript with comments off),
  plants each row of the table, and runs `bun run verify`.
