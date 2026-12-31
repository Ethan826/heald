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
  `proofs/tools/ExamplesKeep.lean` makes Lean keep each example as a
  theorem, or as a definition when it has no type.
  `proofs/tools/ExamplesRead.lean` then reads the axioms of every constant in the
  file and prints `examples: OK: ` with the number of examples.
- With those two files, Lean refused all four of the examples that use `sorry`, an
  added `axiom`, or `native_decide`. After `#exit` Lean still exits with 0, but the
  line `examples: OK: ` is missing. The five real files passed with 3, 14, 7, 20,
  and 41 examples. With 50 changed to 51 in an example of P-f, that
  file failed.

## Input domain

The files that match `docs/plans/*-witnesses.lean`, and the proof modules
directly under `proofs/heald/Heald/Theorems`. Each module ends with the line
`end Heald`, and the stage fails on a module that does not. An example file may
leave the namespace open, as P-f's file does. The scripts run under macOS's `sh`
and Ubuntu's `dash`.

## Rulings (coordinator, 2026-12-31; settled)

- E1. `proofs/heald/dossier/example-files.txt` has one line for each file: its
  path, the module that it is appended to, and its number of examples. No command
  writes this list.
- E2. The new script `proofs/examples.sh --stage` runs in `proofs/check.sh` right
  after the controls stage, on the gate's build, with a `TMPDIR` of its own under
  that of `check.sh`. Lean runs through `proofs/probes.sh`. Every probe is written
  before any starts, and every probe has ended before the stage reports a
  failure.
- E3. A probe is the module without its last line, `ExamplesKeep.lean`, the example
  file, and `ExamplesRead.lean`, in that order. It passes only if Lean exits with 0
  and the last line of its log is exactly `examples: OK: N`, where N is the number
  in the list.
- E4. The last line of the stage gives the number of files and of examples.
  `check.sh` fails unless the stage exits with 0 and ends with exactly
  `proofs: examples OK: 5 files, 85 examples`.
- E5. A new test, `test/docs/example-files.test.ts`, requires three sets to be
  equal: the paths in the list, the files that match the pattern, and the
  dossier's links to such files. It also requires the total in `check.sh` to be
  the sum of the list, each module to be in the table of
  `test/support/proofs.ts`, and each number to be at least 1.
- E6. The stage's fixtures use a copy of `Laws.lean`, which is short. Each
  must-fail fixture has an expected log. The stage compares the whole log with it,
  after replacing the path of the probe, line and column numbers, and the number in
  `example_N`. A comment in the script lists these replacements.
- E7. The comment at the top of `proofs/examples.sh` says what the stage cannot
  detect: an edit that makes an example's statement weaker, a comment in an example
  file that is false, and a row of the dossier that no example supports. A
  reviewer has to check for these three.

## The patch

`docs/plans/2026-12-31-examples.patch` adds the list and the two Lean files. The
coordinator wrote them. Read them as you would your own work, and correct what is
wrong.

## Tests

| Fact | Counterexample |
| --- | --- |
| The stage passes on the five files, and on one fixture that has four examples: a plain one, one with a doc comment, one after `open Classical in`, and one without a type. | a stage that always fails |
| An example that Lean refuses fails the stage. | `example : (1 : Nat) = 2 := by decide` |
| An example that uses an axiom outside the allowed three fails the stage. The message gives the example and the axiom. | each alone: `sorry`; `sorry` after `set_option warn.sorry false in`; `native_decide`; an added `axiom`; `sorry` in an example without a type; `sorry` in a private theorem that no example uses |
| A file that Lean does not read to its end fails the stage. | `#exit` before a false example; a comment that is never closed |
| The number of examples is the one in the list. | one example deleted; one added; the number in the list changed |
| The module ends with `end Heald`. | a module without that line |
| The list, the folder, and the dossier have the same files. | each alone: a file removed from the list; a file in the folder that the list lacks; a link removed from the dossier; a path in the list twice |
| `check.sh` requires the stage. | the call removed; the stage's last line changed; `exit 0` at the start of `proofs/examples.sh` |
| When a probe was not written, or has no status, the stage fails and its message gives the probe's name. | a stand-in for `probes.sh` that leaves out the status of one probe |

Run every counterexample, and quote each failing run in the handoff. Run Bun tests
as `bun node_modules/vitest/vitest.mjs run`, since `bun --bun` can run
them under Node in Codex's sandbox. For the
counterexamples that change the list, the folder, or the dossier, use copies in a
scratch folder. CI runs the full suites on the handoff's tree.

## Outside this task

The example file of P-g, any change to an example or to its statement, the
dossier's text, and the check of the dossier's gap table.

## Rules

- Files that change: `proofs/check.sh`, the new `proofs/examples.sh`, the files of
  the patch, the new `test/docs/example-files.test.ts`, a new module in
  `test/support/` if the test needs one, `test/suite-fast.ts`,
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
