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

1. A line is bytes that end in LF. It refuses bytes that are not UTF-8, a last line without
   LF, and an empty line. A CR is not removed, so step 4 refuses it.
2. It refuses a line nested more than 200 deep, by one pass, before it parses.
3. It parses into a data type of the format's own, where a named function is still a
   name. It refuses what T05a's schema refuses: a missing or extra field, an unknown
   variant, a tuple of another length, a kind other than `a`, `b`, `c` and `d`, a repeated kind in
   `kinds`, a class with a kind that the case does not list, a grammar whose owner is
   not 0, a reference whose owner is not 0 or 1, and a number above 9,007,199,254,740,991.
4. It writes that data again and requires the same text as the line. So a repeated key,
   another order, a space, another spelling of a number or a string, and an escaped lone
   surrogate are refused.
5. It turns the data into a `Grammar`, with the total meaning of each named function in
   design 11.3. No analysis applies those functions, so nothing here tests their
   meaning. That comes with the values of T06, and the handoff says so.
6. One pure function, `result`, gives the analysis as data: `check`'s answer, the rows and
   the left cycles. Each field of row `i` comes from entry `i` of its table, never from a
   lookup by id, and a table whose length differs from the number of nodes is an
   error. The program prints what `result` gives.

A refusal gives the line number and the step, of 1 to 4 and 6, that refused the line. Delta 32 asks
for a path or an offset. That stays with the TypeScript reader, and the coordinator records it.

A case nests at most 200 deep, but its result may nest deeper: a chain of 202 references
to `pure(null)` is accepted, and its empty tree is 202 deep. Both writers write such a result in
full, and the comparison compares texts and never calls `readResult`. A test compares
such a chain of 300 rules on both sides.

### C3. The kernel

`proofs/heald/Runner/Kernel.lean` is the text below and nothing else. The kernel proves the
rows that the hand-written fixtures `tail` and `duplicate` give, and the compiled program must
print the same rows (C4). These are controls in the sense of design 10.8: they claim
nothing about grammars in general. The owner approved the text on 2026-12-27. The stage
builds the module, compares its text with this one, and requires the axioms of each theorem to be
among `propext`, `Classical.choice` and `Quot.sound`.

```lean
import Heald.Analysis

open Heald

namespace Runner.Kernel

/-- The fixture `tail`: S is a R, and R is empty or b. -/
def tail : Grammar Char Char Nat :=
  ⟨0, [("S", .seq (fun _ _ => 0) (.term {'a'} fun _ => 0) (.ref 0 "R")),
    ("R", .alt [.pure 0, .term {'b'} fun _ => 0])], "S"⟩

/-- The fixture `duplicate`: S is a, and again S is b. -/
def duplicate : Grammar Char Char Nat :=
  ⟨0, [("S", .term {'a'} fun _ => 0), ("S", .term {'b'} fun _ => 0)], "S"⟩

theorem tail_nullable : (nullableTable (lower tail)).map (·.2) =
    [false, false, true, true, true, false] := by decide

theorem tail_first : (firstTable (lower tail)).map (·.2) =
    [{'a'}, {'a'}, {'b'}, {'b'}, ∅, {'b'}] := by decide

theorem tail_follow : (followTable (lower tail)).map (·.2) =
    [{none}, {none, some 'b'}, {none}, {none}, {none}, {none}] := by decide

theorem tail_items : (itemsTable (lower tail)).map (·.2) =
    [[.cls {'a'}], [.cls {'a'}], [.cls {'b'}], [.cls {'b'}], [], [.cls {'b'}]] := by decide

theorem duplicate_nullable : (nullableTable (lower duplicate)).map (·.2) =
    [false, false] := by decide

theorem duplicate_first : (firstTable (lower duplicate)).map (·.2) =
    [{'a'}, {'b'}] := by decide

theorem duplicate_follow : (followTable (lower duplicate)).map (·.2) =
    [{none}, {none}] := by decide

theorem duplicate_items : (itemsTable (lower duplicate)).map (·.2) =
    [[.cls {'a'}], [.cls {'b'}]] := by decide

end Runner.Kernel
```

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

When the two lines hold the same value in another spelling, or one is not JSON, it gives the
first differing index in place of a field.

It fails, each with its own message, when a line differs; when there are too few lines
or too many; when a line is empty; and when the runner exits with another status than 0,
whatever it printed. A closing step adds up the lanes. It takes the expected ids from
`populations.ts` and the seed, never from the lanes' ranges, and requires the ids seen to
be exactly those, in order. It prints the seed of family R. These counts are written out by
hand:

| Family | Grammars | Accepted | Refused |
| --- | --- | --- | --- |
| E | 168,510 | 4,033 | 164,477 |
| R | 2,000 | 139 | 1,861 |
| D | 10,504 | 0 | 10,504 |

Pin these too. Each is the number of grammars that hold at least one refusal of the kind,
as the coordinator and Codex measured them. If yours differ, stop and say so.

| Refusal | E | R | D |
| --- | --- | --- | --- |
| `DuplicateRule` | 0 | 0 | 10,504 |
| `UndefinedRule` | 114 | 431 | 5,015 |
| `ForeignReference` | 80,598 | 124 | 5,027 |
| `UndefinedStart` | 0 | 0 | 0 |
| `Nonproductive` | 40,893 | 1,086 | 0 |
| `UnreachableRule` | 72,520 | 937 | 0 |
| `LeftRecursion` | 38,335 | 870 | 0 |
| first/first, no hint | 660 | 4 | 0 |
| first/first, a class as hint | 129 | 0 | 0 |
| first/first, a node as hint | 69 | 0 | 0 |
| first/follow | 152 | 5 | 0 |
| follow/follow | 459 | 7 | 0 |

`UndefinedStart` occurs only in the hand-written case `names`, and the closing step requires it
there.

### C6. The stage

`proofs/differential.sh`, in the form of `proofs/functions.sh`: with `--stage` it runs on the
build and in the TMPDIR it is given, and alone (`bun run proofs:differential`) it runs
`lake build` first and never cleans. `proofs/check.sh` runs it last, after the stage
on `proofs/heald`. It must come after the witness of the packages, since the runner's first
build writes compiled files into `.lake/packages`.

Its fixtures run first, each with a stand-in for the runner. Each must fail with the
message named here: one byte of a line changed, and two lines exchanged (a line
differs); a runner that stops early and exits 0 (too few lines); a line added (too many);
an empty line; and one that prints every line and exits 1 (the status). Then lanes that each pass
but together leave out a range, and lanes that repeat one (the ids of the closing
step). The unchanged output passes.

The Lean reader has its own fixtures, run through the real program: one line for each
refusal of C2, and a case whose names hold every escape that T05a's C4 pins. The result line of
that case is written by hand. A stream of a good line, a bad one and a good one must give the
first result alone, the number 2 and exit 1.

### C7. Rows and ids in `result.ts`

T05a's gate review found that `buildResult` trusts the order of the tables. It must also
refuse a table in which the id of row `i` is not the id of node `i`, and a table with more
rows than there are nodes. Add a test for each.

### C8. Files

`proofs/heald/Runner.lean`, `proofs/heald/Runner/`, `proofs/heald/lakefile.toml` (the
`lean_exe` alone), `proofs/differential.sh`, `proofs/check.sh`, `test/differential/`, one
file in `test/docs/`, `package.json` (the script alone), and declarations in
`test/support/node.d.ts`, one line at a time. The lists that a new file or script belongs to are extended:
`test/suite-selection.ts` with the tests that pin it, and the script inventory of
`test/docs/functions.test.ts`. The test in `test/docs/` runs without Lean, which CI installs for the
proofs part alone. Its samples of forbidden words stay in strings of the test, since the
vendored search reads every `.lean` file of the project. Nothing else.

## Not here

- `parses`, `expected`, `inputs` and `prefixes`, which come with T06 and T07.
- AGENTS.md, `docs/`, `src/`, `proofs/heald/Heald/`, vendored files, lint configuration.

## Checks

The coordinator plants these in copies after the handoff.

| Fact | A counterexample that the comparison must refuse |
| --- | --- |
| FIRST passes a nullable node (M3). | `firstSeq` stops there. |
| Items pass a nullable node (M44). | `itemsSeq` stops there. |
| A label hides what is inside (M9). | Items look inside labels. |
| A repeated id is read by its first row. | `indexTable` reads the last match. Family D alone sees it. |
| Rows go by position in Lean too. | The runner reads rows with `valueAt`. |
| No case is skipped. | The runner drops one line; a lane's range ends one early. |
| Strings agree. | The runner writes strings as `Lean.Json` does. |
| The reader is strict. | Step 4 of C2 is left out, on a case with one space added. |

The coordinator runs the stage alone (`bun run proofs:differential`), so that no earlier gate
rejects a fault first, and looks for the case and the field that each should give: `first` for
M3, and `items` for M44 and M9. The design gives M43 to this comparison too. It changes
`items`, which reads one entry and which no result line calls. Three tests of
`test/features/items.test.ts` catch it, as the coordinator tried, and the record of departures
will say so.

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

## Task review

Codex reviewed the first version at `3b0e888` (`my6n3d5h-pd1h93`) and had ten findings. All are
taken. F1: the kernel's text is written out for the owner's approval. F2 and F7: what the
runner refuses, and how lines are framed. F3: M43 is caught by existing tests. F4: one
message for a truncated output. F5: a result may nest deeper than a case. F6: the ids of the closing
step, and all the counts. F8: the lists to extend. F9: the meaning of the named functions
waits for T06. F10: faults run on the stage alone.
