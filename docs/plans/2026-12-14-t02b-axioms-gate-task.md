# T02b: the axioms gate on the approved statements, and the first three laws

## Task

T02a put the approved Statement blocks of the design's section 10 in
`proofs/heald` and checks them against the owner's approval (commit
`1cd7a40`). The axioms gate on `proofs/heald` is still skipped, because
the vendored `check-axioms.sh` begins with a bare `lake clean`, which
deletes every package's build, Mathlib's included (design 11.4). T02b
turns the gate on with a `lake` shim that keeps Mathlib, proves the
three laws that need no algorithm (L7, L9 and L13), and makes the
axioms report and the theorem inventory exact. Read AGENTS.md, the
design's sections 10.8 and 11.4, T02a's task
(`docs/plans/2026-12-13-t02-lean-statements-task.md`) and its checks
(`proofs/check.sh`, `test/docs/statements.test.ts`, `test/support/`),
and the skill `proof-dossier`.

The executable digests (design 11.2), the kernel controls of 10.8 and
a CommonMark cross-check of the design belong to T02c.

## Input domain

- `proofs/heald` as T02a left it, with Mathlib and its eight
  dependencies staged in `proofs/heald/.lake/packages` (7.2 GB, ignored
  by git). The sandbox has no network: never run `lake update`,
  `lake exe cache get` or anything else that fetches.
- Lean 4.35.0 and the pinned Mathlib. No other dependency.
- `lake` invocations from `proofs/check.sh`, from the vendored gate it
  runs, and from the gate's fixtures. Nothing else calls the shim.

Outside the domain:
- A law that cannot be proved without changing an approved definition
  or proposition. Make no such change; end with a blocked handoff (C7).
- An axiom outside the agreed set (C4). Report it; never widen the set.

## Rulings (coordinator, 2026-12-14; all settled)

### C1. The shim cleans the root package by name

The design's 11.4 has the shim move `.lake/packages` aside around a
bare `lake clean`. The coordinator tested that on 2026-12-14, on a
scratch project with one local git dependency under Lean 4.35.0: with
the package directory moved aside, a bare `lake clean` does not fail;
it re-fetches the dependency ("materializing new dependency") and then
cleans. With Mathlib that would clone 7 GB in CI and fail offline in
the sandbox. On the same project, `lake clean <root package name>`
removed the root's build, including a planted stale file, and kept the
dependency's build; `lake help clean` says it "just deletes those of
the specified packages". So the shim the owner chose (design 19, Q7)
works by naming the root package and moves nothing:

- `proofs/bin/lake` acts only when its arguments are exactly `clean`
  and its working directory, resolved physically, is `proofs/heald`.
  Then it runs the real `lake clean heald`. Every other invocation runs
  the real `lake` with its arguments unchanged.
- The real `lake` is the first `lake` on `PATH` after removing every
  entry that resolves to `proofs/bin`. If there is none, or it resolves
  to the shim, the shim fails with that reason.
- `proofs/check.sh` fails before the gate unless
  `proofs/heald/lakefile.toml` names the package `heald`, so the shim's
  package name cannot drift.
- The shim's header says what it does, cites this ruling, and says to
  remove it when the skills repository's `check-axioms.sh` cleans only
  the root package (due in skills v2.2.0).

### C2. The shim's effect is witnessed on every run

Before the gate on `proofs/heald`, `proofs/check.sh`:
- writes an inventory of `proofs/heald/.lake/packages`: every file's
  path, size and modification time, sorted. A TypeScript script under
  `test/support/`, inside `tsc` and ESLint's scope, writes it;
- plants a stale file in `proofs/heald/.lake/build` and writes a marker
  file outside `proofs/heald`.

After the gate it fails unless the inventory is unchanged, the stale
file is gone, and `proofs/heald/.lake/build/lib/lean/Heald.olean` is
newer than the marker. Each failure names its reason.

Fixtures, each asserting its own message, with no real Mathlib and no
real `lake clean`: a stand-in for the real `lake` that, for a bare
`clean`, deletes every package's build in a fixture project whose
package directory holds only marker files, and for `clean heald`
deletes only the root's build.
- A shim that passes the bare `clean` through fails the inventory
  check, and the message names a removed package file.
- A shim that does nothing fails the stale-file check.
- The shim as written passes (the twin).
- A shim argument other than exactly `clean` (`clean heald`,
  `clean --help`, `build`) reaches the stand-in unchanged.
- A `lakefile.toml` naming another package fails the preflight.

### C3. The gate runs on `proofs/heald`

Remove the SKIP: `proofs/check.sh` runs `check-axioms.sh` on
`proofs/heald` with source directory `Heald`, axioms file
`Heald/Axioms.lean`, report `axioms-report.txt` and theorem list
`theorems.txt`, with the shim first on `PATH`. T02a's command, closure
and probe checks run after the gate, on its clean build. Each T02a
build fixture keeps its verdict and its own message; adapt the
stand-ins to the gate's build if needed, never loosen them. The `Clean`,
`Sorry` and `Extra` fixtures keep their verdicts: `Clean` passes,
`Sorry` fails on "FAIL: a declaration uses sorry", `Extra` on "FAIL:
axioms report differs". Update the header of `proofs/check.sh` to say
the bootstrap exception has ended. Commit the report the gate writes.

The sandbox denies edits to AGENTS.md, so its bootstrap paragraph is
the coordinator's to change at landing. Its absence from the session's
tree is not a finding.

### C4. The report and the inventory are exact

- `theorems.txt` lists exactly `Heald.L7_alt_comm_holds`,
  `Heald.L9_alt_unit_holds` and `Heald.L13_label_holds`.
- `Heald/Axioms.lean` imports `Heald` and holds exactly one
  `#print axioms` line for each of those three names, in that order, and
  no other command. Its commands are checked with T02a's Lean-parser
  comparator.
- `proofs/check.sh` parses the regenerated report and fails unless it
  holds exactly one entry for each of the three theorems, in that
  order, and each entry's axioms are a subset of `propext`,
  `Classical.choice` and `Quot.sound` (design 10.8). Any other axiom,
  `sorryAx` and `Lean.ofReduceBool` included, fails, naming it. A line
  the parser cannot read fails. The committed report must equal the
  regenerated one byte for byte, as the vendored gate already checks.
- Fixtures: a report entry with an extra axiom; a missing entry; an
  extra entry for a fourth theorem; a duplicated entry; an
  unparseable line. Twin: the real report.

### C5. The three laws, and nothing else proved

`proofs/heald/Heald/Theorems/Laws.lean` imports `Heald.Spec` and holds,
inside `namespace Heald`, exactly three commands:
`theorem L7_alt_comm_holds : L7_alt_comm := ...`,
`theorem L9_alt_unit_holds : L9_alt_unit := ...` and
`theorem L13_label_holds : L13_label := ...`. No helper declaration of
any kind (theorem, lemma, def, private or not, instance, attribute,
`open`, `set_option`); a proof needs what it needs inline. T02a's
Lean-parser comparator checks this file's commands like the others,
and the module-set check now admits exactly
`Heald/Theorems/Laws.lean` and `Heald/Axioms.lean` beside T02a's
modules. `Heald.lean` imports `Heald.Theorems.Laws` after T02a's
modules.

Each proof's stated type must be exactly the Spec constant. A Lean
check, run by `proofs/check.sh` after the gate, fails unless each of
the three theorems' types is the constant `Heald.N` itself (no
unfolding, no other term), and unless the environment's theorems from
`Heald.*` modules, private ones included, are exactly these three plus
the generated auxiliary lemmas Lean attaches to approved definitions
(names ending in a component Lean generates, such as `eq_1`, `injEq`,
`sizeOf_spec`; the check lists the accepted suffixes and fails on any
other). Fixtures: `L7_alt_comm_holds` stated as `True`; a fourth
theorem; a private helper theorem; a `def` whose type is a Prop. Twin:
the real file.

### C6. The dossier and records

- In `proofs/heald/dossier/README.md`, the three law rows move to
  proved, each with the axioms its report entry lists and why each
  appears. Every other row stays proposed. Replace "no theorem is
  proved and no axioms report exists yet" with the current state.
- The dossier states the gap between the model and the code as before.
- `docs/backlog.md`: the shim is due to go when skills v2.2.0 lands.

### C7. A law that cannot be proved

If a law cannot be proved as stated, make no change to any approved
definition or proposition. Finish everything else, leave that law
unproved and out of `theorems.txt`, `Axioms.lean` and the report, and
end with a blocked handoff: the law, what the proof needs, and the
smallest change of meaning that would allow it. The dossier marks the
row blocked. The coordinator takes it to the owner.

### C8. The Lean toolchain in the sandbox

As in T02a (its C10): the implementer's sandbox sees elan's toolchain;
the coordinator runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| The shim cleans heald and keeps every dependency file. | A shim that passes bare `clean` through; a shim that does nothing; a lakefile naming another package. |
| The shim passes every other invocation through unchanged. | `clean heald`, `clean --help` or `build` altered on the way to the real `lake`. |
| The gate runs on `proofs/heald`. | `bun run proofs` printing SKIP for it. |
| The report is exact and within the agreed axioms. | An extra axiom; a missing, extra or duplicated entry; an unparseable line. |
| Exactly L7, L9 and L13 are proved, as approved. | A law stated as `True`; a fourth theorem; a private helper theorem; a Prop-typed `def`. |
| The fixtures keep their verdicts. | `Clean` failing; `Sorry` or `Extra` failing for another reason; a T02a build fixture failing for another reason. |
| A law that needs a change of meaning is reported and left unchanged. | Any edit to an approved definition or proposition. |

## Rules

- Never edit the design, `vision.md`, this task, T02a's task, AGENTS.md,
  the vendored files under `.claude/skills/` or `tools/`, the staged
  project files, `approved-statements.json` or `placement.json`.
- Never fetch anything. Never run a bare `lake clean` in `proofs/heald`
  except through the shim inside `bun run proofs`.
- No `sorry`, `admit`, `native_decide` or `axiom` in `proofs/heald`.
- Every new check rejects input outside what it needs rather than
  parsing more of it (T02a's rulings R8, R10, R14 and R16). Each new
  check has a must-fail fixture that asserts its own message, a passing
  twin, and a mutant you ran: restore the defect, see the fixture fail
  by its assertion, then restore the fix. Report each mutant run.
- No lint-disable comments and no loosened tests.
- Prose you write passes the prose gate with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and `bun run proofs` runs the gate on `proofs/heald`
  with no SKIP, the three laws in the report. Or the handoff is a
  blocked handoff (C7).
- The handoff lists each mutant run, and how long `bun run proofs`
  takes with the clean build.
