# Compile the dossier's example files in the proof gate

## Task

The proof dossier (`proofs/heald/dossier/README.md`) says that Lean checked the
examples of its rows, and it links to five files, `docs/plans/*-witnesses.lean`,
with 85 examples. The examples use private lemmas of
`proofs/heald/Heald/Theorems/Tables.lean`, so the coordinator checked each file by
appending it to a copy of that module. No check in the repository compiles these
files. The next proof task, P-g, changes `Tables.lean`. If that change broke an
example, no check would fail.

Add a stage to `bun run proofs` that compiles each file, reads the axioms of
each example, and compares the number of examples with a list. The allowed axioms
are the three that the gate allows for theorems: `propext`, `Classical.choice`, and
`Quot.sound`.

Read AGENTS.md and the skills `gate-integrity`, `test-first`, `effect-v4`, and
`readable-functional-code`.

### What the coordinator tried

- At `e15cfc8` all five files compile. With four at a time they take about
  30 seconds together on the owner's Mac.
- An exit code of 0 is not enough. Lean exited with 0 on an example proved by
  `sorry`, on one that uses an added `axiom`, on one proved by
  `native_decide`, and on a file with `#exit` before a false example. With
  `set_option warn.sorry false in` before an example, Lean did not warn about its
  `sorry` either.
- Lean discards an `example` after checking it, so its axioms cannot be read
  later. The coordinator's patch, described below, has two Lean files for this.
  `proofs/tools/ExamplesKeep.lean` makes Lean keep each example as a definition.
  `proofs/tools/ExamplesRead.lean` then reads the axioms of every constant in the
  file and prints the number of examples.
- An example file can write a line such as `examples: OK: 1` to the log itself and
  then end Lean with exit code 0. It can also declare a theorem with a name like
  those of the kept examples. So both Lean files contain the word `RUNMARK`, which
  the stage replaces by a word that is new in each run.
- A command such as `#eval` runs code while Lean reads the file. That code could read
  the probe and learn the word, or end Lean before an error is printed. The five
  files need no such command, so `ExamplesKeep.lean` parses the rest of the probe
  first and ends Lean with exit code 1 at the first command that is not in its list.
- With those two files the coordinator ran 33 fixtures and the five real files.
  The seven fixtures that should pass did, and the other 26 failed, each with the
  message meant for it. The real files passed with 3, 14, 7, 20, and 41 examples.
  After 50 was changed to 51 in one example of P-f, the file of P-f failed.

## Input domain

The files that match `docs/plans/*-witnesses.lean`, and the proof modules
directly under `proofs/heald/Heald/Theorems`. Each module ends with the line
`end Heald`, and the stage fails on a module that does not. An example file may
leave the namespace open, as P-f's file does. An example file may contain only
`example`, `theorem`, `def`, `abbrev`, `inductive`, `open`, `namespace`, `end`,
`#print axioms`, and comments. The stage refuses attributes, `unsafe`, `run_tac`,
`by_elab`, and native evaluation anywhere in an example file. The scripts run under macOS's `sh`
and Ubuntu's `dash`.

## Rulings (coordinator, 2026-12-31; settled)

- E1. `proofs/heald/dossier/example-files.txt` has one line for each file: its
  path, the module that it is appended to, and its number of examples. No command
  writes this list.
- E2. The new script `proofs/examples.sh --stage` runs in `proofs/check.sh` right
  after the controls stage, on the gate's build. `check.sh` gives it a `TMPDIR` of
  its own and deletes that folder. Lean runs through `proofs/probes.sh`. Every
  probe is written before any starts, and every probe has ended before the stage
  reports a failure.
- E3. The stage makes a new mark for each run from `/dev/urandom`. A probe joins four
  texts in this order: the module with its last line removed, `ExamplesKeep.lean`,
  the example file, and `ExamplesRead.lean`. The mark replaces `RUNMARK` in the two
  Lean files. A probe passes only if Lean exits with 0 and the last line of its log is
  exactly `MARK examples: OK: N`, where MARK is the mark and N is the number in the
  list.
- E4. The last line of the stage's output gives the number of files and of examples. A
  function in `check.sh` runs the stage and fails unless the stage exits with 0 and
  ends with exactly `proofs: examples OK: 5 files, 85 examples`. The function takes
  the script to run as an argument, so that fixtures can give it a stand-in. A
  document test requires the lines in `check.sh` that call the function to be there
  exactly once, and a comment beside the test says that it compares text.
- E5. A new test, `test/docs/example-files.test.ts`, reads the list and refuses an
  empty list, a malformed line, a repeated path, a module that is not in the table
  of `test/support/proofs.ts`, and a number below 1. Then it requires three sets to
  be equal: the paths in the list, the files that match the pattern, and the
  destinations of the dossier's links to such files. It reads the links with the
  Markdown parser, so a path in a comment or a code span does not count. It also
  requires the total in `check.sh` to be the sum of the list.
- E6. The stage's fixtures use a copy of `Laws.lean`, which is short. Each
  must-fail fixture has an expected log. The stage compares the whole log with it,
  after replacing the mark, the path of the probe, line and column numbers, and the
  number in `example_N`. A comment in the script lists these replacements.
- E7. The comment at the top of `proofs/examples.sh` says what the stage cannot
  detect: an edit that makes an example's statement weaker, a comment in an example
  file that is false, a row of the dossier that no example supports, and code that
  runs through syntax that `ExamplesKeep.lean` does not refuse. A reviewer has to
  check for all of these.

## The patch

`docs/plans/2026-12-31-examples.patch` adds the list and the two Lean files. The
coordinator wrote them. Read them as you would your own work, and correct what is
wrong.

## Tests

| Fact | Counterexample |
| --- | --- |
| The stage passes on the five files and on fixtures with each of these: a plain example; one with a doc comment; one after `open Classical in`; one without a type; one in a nested namespace; one whose type is `Nat`. | a stage that always fails; a version of `ExamplesKeep.lean` that makes a theorem of each example |
| An example that Lean refuses fails the stage. | `example : (1 : Nat) = 2 := by decide` |
| Any other error in the file fails the stage. | a correct example and then `#print axioms` of an unknown name, after which the last line is still the expected one |
| A command outside the input domain fails the stage before Lean runs it. The message gives the line and the kind of syntax. | each alone: `#eval`; `run_cmd`; `run_cmd` after `open Nat in`; `macro`; `initialize`; `axiom`; `section`; `unsafe def`; `set_option` before an example; an attribute on a `def`; `run_tac`; `by_elab`; `native_decide`; `decide +native`; `#exit` before a false example |
| An example that uses an axiom outside the allowed three fails the stage. The message gives the example and the axiom. | each alone: `sorry`; `sorry` in a proof that starts with `set_option warn.sorry false in`; an axiom added to the copy of the module; `sorry` in an example without a type; `sorry` in a private theorem that no example uses |
| A file that Lean does not read to its end fails the stage. | a comment that is never closed; an `#eval` that writes `examples: OK: 1` to `/dev/stdout` and ends Lean with exit code 0; the same `#eval` with a version of `ExamplesKeep.lean` that has no list of commands |
| The number of examples is the one in the list. | one example deleted; one added; one deleted and a theorem `example_1` added; the number in the list changed |
| The last line of the module is `end Heald`. | a module with that line earlier and another line at its end |
| The list, the folder, and the dossier have the same files. | each alone: a file removed from the list; a file in the folder that the list lacks; a link removed from the dossier; a link with the same label and another destination; a link moved into a comment |
| The list is well formed. | each alone: an empty list; a repeated line; a line with two fields; an unknown module; the number 0 |
| `check.sh` requires the stage. | the lines of the call removed; a stand-in that prints the expected last line and exits with 1; a stand-in that exits with 0 and prints another last line; `exit 0` at the start of `proofs/examples.sh` |
| No probe starts when one could not be written. | the last probe's file cannot be written |
| A failure is reported only after every probe has ended. | the first probe fails at once and the last one is slow |
| When a probe has no status, the stage fails and its message gives the probe's name. | a stand-in for `probes.sh` that leaves out the status of one probe |

`check.sh` already has fixtures for the last probe that cannot be written and for
the order of reports. Follow them.

Run every counterexample, and quote each failing run in the handoff. For each
must-fail fixture, also run it with the fault repaired. Run Bun tests as
`bun node_modules/vitest/vitest.mjs run`, since `bun --bun` can run them under Node
in Codex's sandbox. For the counterexamples that change the list, the folder, or
the dossier, use copies in a scratch folder. The supervisor's worktree has the Lean
toolchain, Mathlib's compiled files, and `node_modules`, and `bun run proofs` runs
there without a network. After the handoff the coordinator runs the changed checks
on the owner's Mac, outside the sandbox. CI runs the full suites on the handoff's
tree.

## Outside this task

The example file of P-g, any change to an example or to its statement, the
dossier's text, and the check of the dossier's gap table.

## Rules

- Files that change: `proofs/check.sh`, the new `proofs/examples.sh`, the files of
  the patch, the new `test/docs/example-files.test.ts`, a new module in
  `test/support/` if the test needs one, `test/docs/functions.test.ts` for the list
  of proof scripts that start no background job, `test/support/commonmark.d.ts` and
  `test/docs/crosscheck.test.ts` for the destination of a link, `test/suite-fast.ts`,
  `test/suite-gates.test.ts` for the pinned number of tests, and
  `test/suite-tests.json`.
- Never edit `src/`, the Lean modules under `proofs/heald/Heald`, vendored files,
  lint configuration, AGENTS.md, `docs/`, or the dossier's README.
- No existing assertion is loosened or removed.
- No casts, suppressions, skipped or focused tests, new dependencies, or allowlist
  entries. If a rule blocks the work, report the line and the rule and stop.
- Lines in TypeScript files stay within 80 columns, and new modules within 250
  lines.
- There is no network. Never edit `proofs/heald/.lake/packages`.

## Done when

- `bun run check`, `bun run proofs` and the changed test files pass.
- Write each new test before the code that it checks, and quote its failing run.
  Where a test passes at once, plant a fault in a scratch copy and quote the run
  that fails. List the test files that you ran in the handoff.
