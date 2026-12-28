# T05b: the Lean runner, and the comparison with TypeScript

## Task

Build the Lean side of the shared text format, and compare the two sides on every
generated grammar at the end of `bun run proofs` (design 11.3 to 11.7). T05a landed the
TypeScript side in `test/differential/`. Nothing in `src/` changes, and no file
under `proofs/heald/Heald/` does.

Read AGENTS.md; the design's sections 11.3, 11.4, 11.5 and 11.7; rows 31 and 32 of
`docs/design-deltas.md`; `docs/plans/2026-12-27-t05a-wire-task.md`, whose C2 to C4 are the
format; all of `test/differential/`; `proofs/heald/Heald/Analysis.lean`, `Grammar.lean` and
`Lowered.lean`; `proofs/check.sh` and `proofs/functions.sh`; `test/oracle/families.ts` and
`populations.ts`; and the skills `gate-integrity`, `test-first`, `effect-v4` and
`readable-functional-code`.

### What the coordinator tried on 2026-12-27

A loose prototype of the runner, with rows read by position, gives all 13 lines of
`test/differential/fixtures/results.jsonl` byte for byte. Against the landed TypeScript it
agreed on every grammar of families E, R and D (C4), in 139 seconds on a loaded machine.
The faults M3, M9 and M44 were seen on slices of E and on D. A row read by its last
match was seen on D (9,161 grammars) and not on the slice of E. It has `partial` functions and no strict reader, and it is
not to be copied.

- `Lean.Json` writes U+0008, U+0009 and U+000C as `\u0008`, `\u0009` and `\u000c`. The format
  wants `\b`, `\t` and `\f`. So the runner needs its own writer of strings.
- `Lean.Json.parse` keeps the last value of a repeated key, reads `1.0` and `1e0` as 1 and
  `-0` as 0, and turns a lone surrogate into another character.
- The kernel decides FOLLOW, FIRST and nullable of the fixtures `tail` and `duplicate`
  in about a second.

## Rulings (coordinator, 2026-12-27; settled)

### C1. Where the runner lives

`proofs/heald/Runner.lean` is the root of a `lean_exe` named `heald-runner`, and its parts
are in `proofs/heald/Runner/`. `defaultTargets` stays `["Heald"]`. The design puts the
reader in `Heald/Wire.lean`. That directory holds approved text and proofs alone, and
its gates would each need an exception, so the runner stays outside. The coordinator
records the departure.

The runner imports, from this project, `Heald.Analysis` and its own parts, and from
elsewhere what it needs of `Lean` and `Mathlib`. No module of `Heald` imports it. It holds
no `sorry`, `admit`, `axiom`, `native_decide`, `partial`, `unsafe`, `implemented_by` or
`extern`: recursion on a line is structural, or on fuel of 200, the depth limit of the
format. The loop that reads standard input is the one exception. If Lean has no form of it
without `partial`, say so in the handoff, keep it to that one function, and let the
check name it. A test in `test/docs/` checks the imports and these words, with a case that
fails for each.

### C2. What it does

It reads one case from each line of standard input and writes one result line. For a line
it cannot accept it writes the line's number and the reason to standard error, and
exits 1 at once. It never skips a line and never prints a partial one.

1. It refuses a line nested more than 200 deep, by one pass, before it parses.
2. It parses into a data type of the format's own, where a named function is still a
   name. It refuses a missing or extra field, an unknown variant, a
   kind that the case does not list, and an owner other than 0 or 1.
3. It writes that data again and requires the same text as the line. So it refuses all
   that T05a's reader refuses, by the same rule.
4. It turns the data into a `Grammar`, with the total meaning of each named function in
   design 11.3.
5. One pure function, `result`, gives the analysis as data: `check`'s answer, the rows and
   the left cycles. Each field of row `i` comes from entry `i` of its table, never from a
   lookup by id, and a table whose length differs from the number of nodes is an
   error. The program prints what `result` gives.

### C3. The kernel

`proofs/heald/Runner/Kernel.lean` states, for the fixtures `tail` and `duplicate`, the
nullable, FIRST, FOLLOW and items rows that `result` gives, written out by hand, and
proves each with `decide`. So for these two, the kernel and the compiled
program are both held to the hand-written answer. The stage builds this
module, and checks that the axioms of each theorem are among `propext`,
`Classical.choice` and `Quot.sound`.

### C4. What is compared

- All 168,510 grammars of family E.
- All 2,000 of family R.
- Family D, new: the 10,504 grammars of `sampleOrdinals` with two rules, with the
  second rule renamed to the first rule's name. The id is `D:` and the id in E. Bodies and
  start stay as they are. Families E and R never repeat a name, so neither sees a row that is
  found by the last match in place of the first.
- The 13 hand-written cases, whose results both sides must give byte for byte.

### C5. The comparison

`test/differential/generate.ts` writes cases, and `test/differential/compare.ts` reads the
runner's lines and compares each with the text TypeScript writes for the same case.
Both take a family and a range, so the stage runs four lanes. The comparison is by whole
lines and in order. For the first difference it prints the case, both lines and the first
field that differs.

It fails, each with its own message, when a line differs; when there are too few lines
or too many; when a line is empty; and when the runner exits with another status than 0,
whatever it printed. A closing step adds up the lanes. It requires the ids seen to
be exactly the expected ids in order, and these counts, written out by hand:

| Family | Grammars | Accepted | Refused |
| --- | --- | --- | --- |
| E | 168,510 | 4,033 | 164,477 |
| R | 2,000 | 139 | 1,861 |
| D | 10,504 | 0 | 10,504 |

It also requires that each kind of refusal occurs, and each kind of conflict with each
form of hint that occurs today. Pin the count of each, as you measure it. The coordinator
measured for family E: `ForeignReference` in 80,598 grammars, `UnreachableRule` in 72,520,
`Nonproductive` in 40,893, `LeftRecursion` in 38,335, `UndefinedRule` in 114, and conflicts
first/first without a hint in 660, with a class in 129 and with a node in 69,
first/follow in 152 and follow/follow in 459. If yours differ, stop and say so.

### C6. The stage

`proofs/differential.sh`, in the form of `proofs/functions.sh`: with `--stage` it runs on the
build and in the TMPDIR it is given, and alone (`bun run proofs:differential`) it runs
`lake build` first and never cleans. `proofs/check.sh` runs it last, after the stage
on `proofs/heald`. It must come after the witness of the packages, since the runner's first
build writes compiled files into `.lake/packages`.

Its fixtures run first, each with a stand-in for the runner, and each must fail with its
own message: one byte of a line changed; the last line missing; two lines
exchanged; a line added; an empty line; a runner that stops early and exits 0; and one that
prints every line and exits 1. The unchanged output passes.

The Lean reader has its own fixtures, run through the real program: one line for each
refusal of C2, and a case whose names hold every escape that T05a's C4 pins. The result line of
that case is written by hand.

### C7. Rows and ids in `result.ts`

T05a's gate review found that `buildResult` trusts the order of the tables. It must also
refuse a table in which the id of row `i` is not the id of node `i`, and a table with more
rows than there are nodes. Add a test for each.

### C8. Files

`proofs/heald/Runner.lean`, `proofs/heald/Runner/`, `proofs/heald/lakefile.toml` (the
`lean_exe` alone), `proofs/differential.sh`, `proofs/check.sh`, `test/differential/`, one
file in `test/docs/`, `package.json` (the script alone), and declarations in
`test/support/node.d.ts`, one line at a time. If a test pins a list that a new file
or script belongs to, extend that list and say so. Nothing else.

## Not here

- `parses`, `expected`, `inputs` and `prefixes`, which come with T06 and T07.
- AGENTS.md, `docs/`, `src/`, `proofs/heald/Heald/`, vendored files, lint configuration.

## Checks

The coordinator plants these in copies after the handoff.

| Fact | A counterexample that the comparison must refuse |
| --- | --- |
| FIRST passes a nullable node (M3). | `firstSeq` stops there. |
| Items pass a nullable node (M44). | `itemsSeq` stops there. |
| A label hides what is inside (M9, M43). | Items look inside labels. |
| A repeated id is read by its first row. | `indexTable` reads the last match. Family D alone sees it. |
| Rows go by position in Lean too. | The runner reads rows with `valueAt`. |
| No case is skipped. | The runner drops one line; a lane's range ends one early. |
| Strings agree. | The runner writes strings as `Lean.Json` does. |
| The reader is strict. | Step 3 of C2 is left out. |

## Rules

- No cast, suppression, skipped test or allowlist entry. If a rule blocks you, report the
  line and the rule, and stop.
- No existing check is loosened, and no existing limit changes.
- Never delete `proofs/heald/.lake/packages`, and never run `bun run proofs` twice at once.
- Put the evidence into the handoff itself. A file in a scratch folder is deleted when the
  session step ends.

## Done when

- After the last edit, `bun run check` and `bun run proofs` pass, and so do the test files
  that cover the change, under Bun and under Node. Do not run the full suites
  (AGENTS.md, "Working under tarlatan"). CI runs them on the handoff.
- The handoff lists every file, the test files you ran, the message of each fixture, the
  measured counts, how long the stage took, and every departure from this task.
