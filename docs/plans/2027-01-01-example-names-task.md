# Refuse internal names in the dossier's example files

## Task

`proofs/examples.sh` compiles the dossier's example files. It must refuse a file
when Lean fails on it, and the coordinator wrote a test file for which it does
not. The file is:

```lean
def _root_.Nat.recDiagAux_zero_right._auto_1._closed_44 : Lean.Syntax := Lean.Syntax.missing
theorem needs (h : autoParam (1 = 1) Nat.recDiagAux_zero_right._auto_1._closed_44) : True := True.intro
example : True := needs
```

A library that the proof modules import contains compiled code with the long
name, but it declares nothing with that name. So Lean accepts the new definition,
runs the library's code for it, and prints an internal error that starts with
`PANIC`. Lean then reads the rest of the file and exits with 0, and the stage
accepts the file.

Rulings N1 and N2 below each make the stage refuse this file. Implement both. Add
fixtures for it and for two other attacks, which the stage already refuses but no
fixture covers.

Read AGENTS.md, `docs/plans/2026-12-31-examples-task.md`, and the skills
`gate-integrity` and `test-first`. The older task says that an example file may
contain `inductive`, `open`, and `namespace`. That is out of date. The scan in
`proofs/tools/ExamplesKeep.lean` refuses `inductive` and `namespace`, and the only
`open` that it accepts is `open Classical in`.

## Rulings (coordinator, 2027-01-01; settled)

- N1. The scan refuses a `theorem`, `def`, or `abbrev` whose name is not one plain
  word. A plain word has only ASCII letters, ASCII digits, `_`, `'`, and the
  subscript digits `₀` to `₉`, and does not start with `_`. The rule reads the name
  as Lean parses it, so `«abc»` is the plain word `abc`. The scan refuses the name
  before Lean elaborates any command of the file. Its message is
  `line LINE: examples: the name NAME is not one plain word`, with the name as Lean
  prints it.
- N2. Set `LEAN_ABORT_ON_PANIC=1` for every Lean run of the stage and of its
  fixtures. Lean then ends with a failing status at its first `PANIC`.
- N3. Keep the rule in `ExamplesKeep.lean` that makes each `def`, `abbrev`, and
  `example` noncomputable.
- N4. Rewrite the comments at the top of `ExamplesKeep.lean` and `examples.sh`.
  Each has to list these protections and say what each one stops: the list of
  allowed syntax, the limits on `open`, `namespace`, and commands after `end`, the
  rule on names, the rule of N3, the axiom audit, and the abort of N2. Each also
  has to say why N3 is needed: Lean can run a definition through syntax on the
  list, for example when a function has an automatic argument, and N3 keeps Lean
  from compiling the file's own definitions. N3 does not stop code that a library
  has already compiled under the same name. N1 and N2 do. Keep what the comments
  say about weakened statements, false comments, and dossier rows without examples.
- N5. In point 7c of the comment in `proofs/check.sh`, delete the reason given for
  running the fixtures first. It is wrong. The order stays.

## What the coordinator tried

A prototype of N1 and N2 accepted the five real files. It also gave the expected
result on 71 test files of the coordinator, of which 5 have to pass and the others
are attacks or contain refused syntax.

N1 leaves no name that could be used as in the file above. Among the compiled
functions that the proof modules import, 131,475 have no declaration. None of them
has a plain word as its whole name or as the part after `Heald.`, the namespace in
which an example file is compiled.

## Fixtures

"Without the scan" means with the helpers that `write_helpers_without_preflight`
makes. Each fixture that must fail also gets a repaired version that passes.
`normalize_log` replaces the line number in the scan's message, so compare the
number separately where the table asks for it.

| Behavior | Fixtures | Required result |
|---|---|---|
| A name that is not one plain word is refused. | seven files: a `def` with each of the names `_root_.Nat.recDiagAux_zero_right._auto_1._closed_44`, `Lean.collectAxioms`, `«a.b»`, and `_x`; and a `theorem`, a `private theorem`, and an `abbrev` with the name `a.b` | N1's message |
| The scan refuses the name before Lean elaborates an earlier command. | `#print axioms L7_alt_comm_holds`, then a `def` with the name `a.b` | N1's message with the line of `a.b`, and nothing else in the log |
| A letter outside ASCII is refused. | a `def` with the name `é` | N1's message |
| A plain word is accepted. | one file with the names `a_b`, `a'`, `G₀`, `G₉`, and `«abc»` | the file passes |
| The stage fails when Lean reports an internal error. | the file above, without the scan | a recorded Lean status other than 0, and the word `PANIC` in the log. Do not compare the whole log, since it contains memory addresses |
| `--stage` passes the setting of N2 to Lean. | the stand-in for `lake` in the runner fixtures fails when `LEAN_ABORT_ON_PANIC` is not `1`, and the fixture runs it through `--stage` | the stage fails in a copy of `examples.sh` without N2, and passes with it |
| Lean does not run a definition of the file as a tactic. | without the scan: `def tac : Lean.Syntax` whose value is the tactic `trace "RAN CODE"`, the theorem `needs (h : autoParam True tac) : True := h`, and `example : True := needs` | the error `(interpreter) unknown declaration 'Heald.tac'`, and no line `RAN CODE` |
| A definition in the file does not replace a function that the audit calls. | without the scan: a `def Lean.collectAxioms` that returns an empty array, and `example : (1 : Nat) = 2 := sorryAx _ false` | an error that Lean cannot compile the audit, because it depends on the noncomputable `Lean.collectAxioms` |

Show in the handoff that the fixtures for the internal error, the tactic, and the
audit need their protection. In a scratch copy, remove N2 for the first of these,
and the rule of N3 for the other two. Quote the runs. Without its protection, the
stage accepts the files for the internal error and the audit, and the log for the
tactic contains `RAN CODE`.

## Rules

- Change only `proofs/examples.sh`, `proofs/check.sh`, and
  `proofs/tools/ExamplesKeep.lean`. If another file needs a change, stop and
  report it.
- Do not loosen or remove a fixture, and do not change the list of allowed syntax.
- Use no casts, suppressions, or allowlist entries. If a rule blocks the work,
  report the line and the rule and stop.
- There is no network. Never edit `proofs/heald/.lake/packages`. The supervisor's
  worktree has Mathlib's compiled files and a finished build of the proof modules,
  and the last session ran `bun run proofs` there.

## Done when

- `bun run check` and `bun run proofs` pass.
- For N1 and N2, the handoff quotes a run from before you wrote the code for each
  file that must fail, in which the stage wrongly accepts it. `check_cases` stops at
  the first wrong result, so run each file by itself. The fixtures for N3 succeed at
  once, and the runs in the scratch copy take the place of that run.
