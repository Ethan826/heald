# T02g: a proofs check that does not overload the machine

## Task

`bun run proofs` starts its Lean probes all at once: 20 in the identity
stage, 23 in the functions stage, 37 in the controls stage and 11 in the
commands stage. Each holds about 1.7 GB resident, though much of that is
Mathlib's files, shared between them. On the owner's laptop (10 cores, 16
GB) the load passed 40 and swap nearly filled, and on 2026-12-16 a run
was stopped because memory ran out.

Three of the tools also search all of Mathlib for heald's constants. A
probe of 2026-12-16 counted 269,611 constants and 1,166 of heald's. The
search took 7.1 of the identity probe's 10 seconds.

Make three changes, and change no verdict and no message:
1. run at most four probes at a time (C1);
2. read heald's constants from heald's own modules (C2);
3. look rows up by key in the identity tool (C3).

Read AGENTS.md; `proofs/check.sh` (`identity_stage` and the commands
probes); `proofs/functions.sh`; `proofs/controls.sh`;
`proofs/tools/Identity.lean` (`foundIn`, `generatedEntries`,
`linkTargets`, `linked`, `problems`); `proofs/tools/Functions.lean`
(`covered`); `proofs/tools/Controls.lean` (`declared`); and the skill
`gate-integrity`.

### What the coordinator tried

All three changes ran together in a separate copy on 2026-12-16. The full
check passed five times, and its verdict lines were the same at limits of
4 and 8. The identity probe went from 10.1 to 1.5 seconds of processor
time. Wall times were not comparable, because other jobs shared the
machine: 954 seconds before, and 273 to 494 after. Limits of 3, 4, 6 and
8 took 291, 292, 273 and 312 seconds.

## Input domain

- The tree at this task's commit, the pinned Lean 4.35.0 and Mathlib.
- `sh` on macOS and `dash` on GitHub's Ubuntu machines. Use no shell
  feature that either lacks.
- The sandbox runs only the three check commands, and has no network.
  `bun run proofs` writes `proofs/.tmp` and rebuilds
  `proofs/heald/.lake/build`. Never touch `.lake/packages`.

Out of scope: merging probes into fewer Lean runs, the gate's own builds,
and Lean's threads inside one process. The saving in time is measured on
GitHub after landing, and is not a condition of this task.

## Rulings (coordinator, 2026-12-16; all settled)

### C1. Four probes at a time

One new file, `proofs/slots.sh`, which the three scripts source, gives a
function `slot <command>`. It waits for one of four slots, runs the
command, frees the slot whatever the command's result, and returns the
command's own exit status. Every probe now started in the background goes
through it: the two lines in `identity_stage`, the commands probe, and
the two lines each in `functions.sh` and `controls.sh`. The limit is a
constant in that file, with no environment variable.

A pipe holding one byte per slot worked in the coordinator's copy: `read`
takes a byte, and `echo` gives it back. Make the pipe under `$TMPDIR`
after that folder exists, open it on one descriptor, and close that
descriptor for the probe. If the pipe cannot be made or opened, the
script fails with its own message before any probe starts.

The scripts still wait for every probe, and their output stays the same,
line for line and in the same order. The probe-order and probe-writing fixtures keep passing.

### C2. Constants from their own modules

Lean's environment holds, for each imported module, its name
(`env.header.moduleNames`) and its constants
(`env.header.moduleData`, fields `constNames` and `constants`). Read the
wanted modules' constants from there in `foundIn`, `covered` and
`declared`. The part of each that covers the file being elaborated
(`map₂`) stays as it is.

Two guards, since a wrong list would hide a constant from a check:
- `zip` drops the tail of a longer array, so each tool first requires the
  two header arrays to have one length, and fails with its own message
  otherwise;
- one probe in each full run, the functions stage's `inventory`, also
  does the old search over every constant. It fails unless both give the
  same names, and prints any name that only one of them has. This keeps
  one 7-second search per run, on purpose.

### C3. Rows by key

In `Identity.lean`, a constant's written name is made once, and
`generated.txt`'s rows, its rows without an owner, and the constants
found are looked up by module and written name in hash tables. The meaning
of each rule stays: a duplicate row, a row for a constant that is gone, a
constant declared more than once, and the link rule of T02b's ruling R6.

## Tests

`proofs/check.sh` gains one fixture for the slots, before any real
probe runs. It needs no Lean and takes at most a few seconds:
- twelve short commands through `slot`, each recording how many run at
  once: the highest count is exactly four;
- a command that exits 3 gives status 3 through `slot`, in the background
  and waited for;
- eight commands that fail, and then one that passes, all finish, which
  shows that a failure frees its slot.

For C2's guard, the comparison is a function of two lists of names. One
case in an existing functions probe gives it a list missing one name and
requires the message that names it. No new Lean process starts.

The coordinator runs these mutants in an isolated copy after the handoff
and records the results. A missing mutant run is not a finding against
the implementer. In the handoff, name what should catch each.

| Fact | Counterexample that must not pass |
| --- | --- |
| At most four probes run at once. | A limit of five; a limit of one; `slot` that runs its command at once. |
| A failed probe frees its slot and keeps its status. | The slot kept on failure; the status always 0. |
| Every heald constant is read. | One module left out of C2's read; the first constant of each module left out; the old search removed along with the guard. |
| The identity rules hold. | Each of C3's tables built from the wrong rows: all rows as ownerless, no rows, and the first of two equal constants only. |

Every existing fixture keeps its verdict and its message.

## Task review

Not yet reviewed.

## Rules

- Files that change: `proofs/slots.sh` (new), `proofs/check.sh`,
  `proofs/functions.sh`, `proofs/controls.sh`, the three tools named
  above, `test/support/functions.ts` if C2's case needs it, and the
  records below. Never edit anything under `proofs/heald` except
  `dossier/README.md`, or the vendored files.
- Remove no probe, fixture or check, and loosen no message.
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- `docs/backlog.md`'s follow-up on the time `bun run proofs` takes says
  what T02g changed and that GitHub's timing is still to be compared.
- The handoff gives the time `bun run proofs` took, names what catches
  each mutant, and lists anything for AGENTS.md.
