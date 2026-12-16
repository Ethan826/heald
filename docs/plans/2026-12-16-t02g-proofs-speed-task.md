# T02g: a proofs check that does not overload the machine

## Task

`bun run proofs` starts its Lean probes all at once: 20 in the identity
stage, 23 in the functions stage, 37 in the controls stage and 11 in the
commands stage. On the owner's laptop (10 cores, 16 GB) the load passed
40 and swap nearly filled, and on 2026-12-16 a run was stopped because
memory ran out.

Three of the tools also search all of Mathlib for heald's constants. A
probe of 2026-12-16 counted 269,611 constants, of which 1,166 are
heald's. The search took 7.1 of the identity probe's 10 seconds.

Make two changes, and change no verdict:
1. run at most four probes at a time (C1);
2. read heald's constants from heald's own modules (C2).

Read AGENTS.md; `proofs/check.sh` (`identity_stage`, `probe_stage` and
its two fixtures, `controls_stage`); `proofs/functions.sh`;
`proofs/controls.sh`; `foundIn` in `proofs/tools/Identity.lean`,
`covered` in `Functions.lean`, `declared` in `Controls.lean`; how
`test/support/identity.ts`, `functions.ts` and `controls.ts` join the
tools into a probe; and the skill `gate-integrity`.

### What the coordinator tried on 2026-12-16

- C1's script below, with a stand-in for `lake` and twelve jobs, under
  macOS `sh` and `dash`. At a limit of four the overlap test passed. At
  three and at one it reported too few at once, and at five too many. The
  exit statuses of two failing jobs were kept, in order.
- C2 in the identity tool: processor time fell from 10.1 to 3.9 seconds,
  and the direct read gave the same 1,166 module and name pairs as the
  search.
- An earlier version of both changes passed the full check five times at
  limits from 3 to 8, with the same verdict lines. The limit made little
  difference to the time: 273 to 312 seconds in one series.

## Input domain

- The tree at this task's commit, the pinned Lean 4.35.0 and Mathlib.
- `sh` on macOS and `dash` on GitHub's Ubuntu machines, and the `xargs`
  of each.
- The sandbox has the Lean toolchain, Bun, `node_modules` and Mathlib's
  compiled files installed. It runs only the three check commands, and
  has no network. `bun run proofs` writes `proofs/.tmp`, where one
  fixture makes and deletes a mock package tree, and rebuilds the
  `.lake/build` of `proofs/heald` and of the gate's fixture projects.
  Those writes are expected. Never touch `proofs/heald/.lake/packages`.

Out of scope: the vendored gate's own search and builds, fewer Lean runs,
faster lookups inside the tools, and Lean's threads within one process.
The time saved is measured on GitHub after landing, and is no condition
of this task.

## Rulings (coordinator, 2026-12-16; all settled)

### C1. `proofs/probes.sh`

One new script runs every probe of the four stages, four at a time, with
`xargs -P 4`. No queue or semaphore is written by hand.

- `sh probes.sh <prefix>` reads lines of three words from its standard
  input: a probe's name, its file under `$TMPDIR`, and its root under
  `$TMPDIR`, or `-` for none. These are the lines `--probes` already
  prints for the functions and controls stages.
- For each line it runs `lake env lean` in `proofs/heald`, with `--root`
  when there is one. It writes the output to `<prefix>-<name>.log` and
  the exit status to `<prefix>-<name>.status`, both in `$TMPDIR`. One
  probe's failure stops no other.
- It returns after every probe has ended, and exits nonzero if `xargs`
  itself fails.
- The limit is a constant in the script.

Each stage first writes all its probes, as now, and then calls the script
once. It reads the statuses from the files in place of `wait`. A probe
whose status file is missing or holds anything but a number counts as
failed, with the stage's usual message for that probe. The log names stay
as the scripts and `controls.ts` use them. No `&` starts a background job
in the three scripts any more.

`functions.sh` keeps both ways of running: alone with its own temporary
folder, and as a stage with its caller's. `controls.sh` keeps its
list-wiring fixture and its exact last line.

The probe-writing fixture checked that no job had started, through
`probe_pids`. It now checks that no `.status` and no probe `.log` file
exists, which shows the same. The probe-order fixture stays as it is.

### C2. One direct read, checked against the search

A new file, `proofs/tools/Modules.lean`, in the namespace
`HealdFunctions.Modules`, which `declaredHere` already leaves out:
- `constantsOf env modules` gives the constants of the named modules,
  each with its module. It goes through `env.header.moduleNames` by index
  and takes `env.header.moduleData[i].constants`. A constant's name comes
  from the constant itself, so no two arrays are joined but these;
- `searchOf env modules` is the search in use today, over every constant;
- `readProblems search read` compares two lists of module and name pairs,
  and names each pair that only one of them has, and each repeated one.

The three generators put the file before their tool. `foundIn`,
`covered` and `declared` use `constantsOf` for imported constants. The
part that covers the file being elaborated stays as it is.

Three probes gain one line that runs `readProblems` on the modules their
tool reads, and fail on any problem: the real identity probe, the
functions stage's `inventory`, and the controls stage's `real`. No other
probe does, the fixtures that run in real mode included. So each tool's
own read is checked once in every run, at a cost of one search each.

`cases_refused` gains three rows for `readProblems`: a missing pair, an
extra pair, and the same name in the wrong module. They start no new Lean
process.

### C3. What stays the same

Every line the check prints today stays, with the same text and in the
same order, except for the elapsed time. Inside the log of a failing
probe, the order of several findings may change, because the direct read
lists constants in another order. No fixture depends on that order.

## Tests

`proofs/check.sh` gains one fixture for `probes.sh`, with a stand-in for
`lake` first on `PATH`, before any real probe runs. The stand-in records
its start and its end in files. It waits until four have started, for at
most five seconds, then a moment longer, and records a fault if it never
saw four or if more than four run at once. Twelve probes run, two of them
failing. The fixture requires no fault, twelve status files with the
expected numbers, and twelve logs. A unit test requires that no line of
the three scripts ends in a single `&`.

The coordinator runs these mutants in an isolated copy after the handoff,
runs `bun run proofs:functions` alone, and records the results. A missing
mutant run is not a finding against the implementer. In the handoff, name
what should catch each.

| Fact | Counterexample that must not pass |
| --- | --- |
| Four probes run at once, and no more. | A limit of three; of five. |
| A probe's failure is kept and stops no other. | The status always 0; `xargs` stopped by the first failure. |
| A probe that never ran is a failure. | One line dropped from a stage's list; one status file not written. |
| Each tool reads every constant of its modules. | In each of the three tools in turn: one module left out; the first constant of each module left out; one module's constants given to another. |
| `readProblems` finds both directions and wrong modules. | Each direction removed; the comparison made by name alone. |

## Task review

Codex reviewed the first version at `ac9e715` (`mxq5fkgs-3eyoqb`) and
asked for changes. The hand-written queue and the lookup tables for the
identity tool are gone, which removes most of what it found:
- F1: the Input domain says what is installed and which writes are
  expected.
- F2: no queue, so no pipe to open. `xargs` sets the limit.
- F3: C3 states what stays the same. Duplicate rows and the link rule
  are untouched.
- F4: C2 names the three probes that run the search.
- F5: the fixture waits for overlap, ends within seconds, and catches
  three and five. The unit test covers a probe started some other way.
- F6: each tool's own read is checked against the search, by module and
  name, in both directions.
- F7: the identity lookups do not change.
- F8: C1 keeps both entry points, the list-wiring fixture and the last
  line.

## Rules

- Files that change: `proofs/probes.sh` and `proofs/tools/Modules.lean`
  (new), the three scripts, the three tools, the three TypeScript
  generators, their unit tests, and the records below. Never edit
  anything under `proofs/heald`, or the vendored files.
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
