# T08d: comments in `src/` that a package user can read

## Task

Remove references to internal records from every comment in `src/`, and
write out the reason wherever such a reference stood in for one. No code
changes: with comments left out, the tokens of every file in `src/` stay
the same.

The owner approved this on 2026-12-24. The skill
`readable-functional-code`, at v5.1.0, says that the documentation of
anything exported omits references to internal rulings, findings and
tasks, because its reader cannot look them up. heald's comments cite the
design by section in 139 of 195 comments, for example "A grammar of
Unicode scalar values (design 9.1 and 9.4)"; a few more hold a bare
section number or a label. People will read these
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
| `Natural.ts`, `Natural` (C2) | a value of this type is made only from `zero` and `succ`, so it is never negative or fractional, and the compiler refuses a plain number in its place; `succ` is exact below 2^53. The compiler does not inspect the number itself |
| `chars.ts`, `CharProblem` and `char` (C5) | a helper that can refuse its argument says so in its type, so the caller handles the refusal as a value |
| `chars.ts`, `range` and `onePoint` (C9) | problems are reported in reading order: `first` is checked completely, then `last`, then their order. Within one argument an unpaired surrogate is reported before a wrong count, so a wrong count in `first` is reported before an unpaired surrogate in `last` |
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
`src/`, at any depth, and collects its comments from the syntax tree
that TypeScript's parser builds (`typescript` 6.0.3 is installed), never
by matching text in the raw file. Collect the comments before and after
every token, punctuation and the end of the file included: a walk over
syntax nodes alone misses a comment in an empty function body. A file
that does not parse fails the gate.

It fails on any comment that holds:

- the word "design", in any case;
- a label: a capital letter, one to three digits, then an optional small
  letter and an optional digit, as a whole word, unless `U+` comes just
  before it. So `C5`, `K14b`, `T08d` and `T04a1` fail, and `U+A1` passes;
- "ruling", "rulings", "finding" or "findings", in any case;
- `docs/`;
- a section number that opens a parenthesis, such as `(9.3)`.

It reports the file, the line and the text of each. It has a scan floor
of 21 files and 150 comments, and requires `src/features/lower.ts` and
`src/domain/Grammar.ts` among the files.

The bans are on words, and they are broad on purpose. They also refuse
honest text, such as "design" in its ordinary sense or "Unicode (15.1)";
reword it. They cannot see a reference spelled another way, such as
"section 9.3" or "P-a0". The names of files in `src/`, such as
`Rules.ts`, are allowed, since they ship. The test's header says all of
this.

Its own tests give the checker source text and assert the exact list of
file, line and text it reports:

- each form alone, so that no input can fail for a second reason: `(9.3)`
  without a label, `Design` and `design`, each of the four words, `A1`,
  `K14b` and `T08d`;
- a citation in a line comment, after code on the same line, in an empty
  function body, between arguments, inside a template literal's `${...}`,
  and at the end of the file;
- one real citation beside the same text in a string, in the text of a
  template literal and in a regular expression: exactly one report;
- ordinary text that passes: `U+A1`, `U+E000`, `U+10FFFF`, `UTF-16`,
  `LL(1)`, `@mirrors Heald.lower`, and a link to
  `https://orlp.net/blog/bitwise-binary-search/`;
- a file that does not parse, 20 files with enough comments, 21 files
  with 149 comments, no files, and a missing named file: each fails;
- a violation in a nested directory;
- each failing input, repaired, passes.

A Node call or a TypeScript call a test needs is declared the way
AGENTS.md says. The new test file joins `fastFiles` in
`test/suite-selection.ts`.

## S3. The source map

`docs/source-map.md` has one table: a row for each file in `src/`, with
the design sections its comments cite today, taken from the code before
S1's change. Say above the table that it is for people who work on heald.
`balanced.ts` and `sortedSearch.ts` cite no section; their rows name
`docs/references/search-and-merge.md`. `Natural.ts` cites only a ruling
of a task; its row names `docs/plans/2026-12-17-t03c-data-task.md`.

A second test, in the same file as the gate, requires exactly one row for
each file in `src/`, no row for a file that is gone, at least one target
in each row, and every target to be real: a section number that is a
heading of the design, or a file under `docs/references/` or
`docs/plans/` that exists. Its own cases: a missing row, a repeated row, a
row for a file that is gone, a row with no target, a row with one real
section and one that the design does not have, and a file that does not
exist. It cannot tell a wrong heading from the right one, so the
coordinator compares the first map with the old comments.

## Tests

| Fact | Counterexample |
| --- | --- |
| The gate reports each forbidden form | a checker with that form's pattern removed, one at a time |
| It reads comments and not strings, templates or regular expressions | a checker that matches the raw text |
| It finds comments anywhere in a file | a checker that reads comments at syntax nodes only |
| It passes ordinary text | the `U+` exemption removed |
| It cannot pass by scanning too little | each floor and the named files removed, one at a time; a scan of the top directory only |
| It refuses a file it cannot parse | the parse check removed |
| Every source file has one row, and every target is real | the checks for a repeated row, and for every target instead of any, removed |

## Rulings from the task review (coordinator, 2026-12-24)

Task review `my1ups0x-w1ngg4` found ten defects in the task. All are
settled in the sections above and below.

- R1 (F1). A row may name a task file; `Natural.ts` needs one.
- R2 (F2). The 80-column limit holds for new and edited lines. Three code
  lines are over it: `Checked.ts` line 99 and `Rules.ts` lines 51 and 60.
  Rewrap them, and change no token.
- R3 (F3) and R4 (F4). The two reasons are corrected in S1.
- R5 (F5). The bans are broad and on words. The false positives are
  accepted and the blind spots are written in the test's header.
- R6 (F6). Comments are collected at every token. The coordinator tried
  this on each case listed in S2, with the results it states.
- R7 (F7). The floors, the named files, the parse failure, exact reports
  and repaired inputs are listed in S2. The failing run on the old
  comments must show the comment test failing by its own report, whether
  or not the map exists.
- R8 (F8). Rows are unique and every target is checked.
- R9 (F9). The coordinator compares the tokens of `src/` before and
  after, with comments and spacing left out, and requires that no comment
  holds a compiler or lint directive.
- R10 (F10). The implementer runs `bun run prose` on the new Markdown
  file through `bun run check`. The coordinator runs the prose review
  that AGENTS.md asks for, and edits AGENTS.md, at landing.

## Rules

- Change only comments in `src/`, the spacing of the three lines R2 names, `test/docs/source-comments.test.ts`,
  `test/suite-selection.ts`, a declaration file under `test/support/` if
  one is needed, and `docs/source-map.md`. AGENTS.md
  still asks each TSDoc comment for the rule it implements; read that as
  the reason, stated in words. The coordinator changes the line at
  landing.
- Write the gate first and show it failing on today's `src/`.
- Every export keeps a TSDoc comment. No exceptions list for the gate.
- No casts, suppressions, non-null assertions or skipped tests. If a rule
  blocks the work, report its line and the rule.
- New and edited lines stay within 80 columns, and modules within 250
  lines.
- Run without network access.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff gives the gate's failing run on the old comments, and each
  comment that gained a reason, old and new.
- The coordinator then makes the comparison of R9, plants each row of the
  table, compares the map with the old comments, and runs
  `bun run verify`.
