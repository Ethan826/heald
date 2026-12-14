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
a CommonMark cross-check of the design belong to T02c. T02a's task
(its C2) named `Examples` as T02b's module; the 2026-12-14 split moves
it to T02c with the kernel controls, so T02b writes no `Examples`.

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
  and its working directory, resolved physically, is `proofs/heald`,
  also resolved physically. Then it runs the real `lake` with the single
  argument vector `clean heald`. Every other invocation runs the real
  `lake` with its argument vector unchanged.
- The real `lake` is the first `lake` on `PATH` after removing every
  entry that resolves physically to `proofs/bin`, however it is spelled
  (a repeated entry, a trailing slash, a symlinked alias). If there is
  none, or the one found resolves to the shim, the shim fails with that
  reason and runs nothing.
- `proofs/check.sh` fails before the gate unless
  `proofs/heald/lakefile.toml` names the package `heald`, so the shim's
  package name cannot drift.
- The shim's header says what it does, cites this ruling, and says to
  remove it when the skills repository's `check-axioms.sh` cleans only
  the root package (due in skills v2.2.0).

Fixtures run the shim in an isolated tree that mirrors the layout: a
`proofs/bin` holding a copy of the shim, a `proofs/heald`, a decoy
directory beside it, and a stand-in real `lake` that records its own
path, its working directory and its exact argument vector. Each asserts
the recorded executable and argument vector exactly:
- bare `clean` in the mirrored `proofs/heald` becomes `clean heald`;
- bare `clean` in the decoy, and `clean heald`, `clean --help` and
  `build` in `proofs/heald`, arrive unchanged;
- bare `clean` from a symlink to the mirrored `proofs/heald` is
  rewritten (physical resolution);
- `PATH` holding `proofs/bin` twice, with a trailing slash and through a
  symlinked alias, still selects the stand-in;
- no real `lake` on `PATH`, and a `PATH` whose only `lake` is the shim
  through an alias, each fail with their reason and run nothing;
- a `lakefile.toml` naming another package fails the preflight.

### C2. The shim's effect is witnessed on every run

Before the gate on `proofs/heald`, `proofs/check.sh`:
- writes an inventory of `proofs/heald/.lake/packages`: for every
  entry, found without following symlinks, its path, its type (file,
  directory or symlink), and for a file its size and modification time,
  for a symlink its target text; sorted. A TypeScript script under
  `test/support/`, inside `tsc` and ESLint's scope, writes it. The
  staged packages hold symlinks (one in `batteries/docs`), which this
  covers;
- plants a stale file in `proofs/heald/.lake/build` and writes a marker
  file outside `proofs/heald`.

After the gate it fails unless the inventory is unchanged, the stale
file is gone, and `proofs/heald/.lake/build/lib/lean/Heald.olean` exists
and is newer than the marker. Each failure names its reason. The check's
header states its limit: it compares metadata, so a rewrite that keeps a
file's size and restores its modification time would pass. Hashing 7.2
GB on every run is out of proportion to the defect it guards against,
which is a clean that deletes builds.

Fixtures, each asserting its own message, with no real Mathlib and no
real `lake clean`, in a fixture project whose package directory holds
marker files and one symlink, against a stand-in real `lake` that, for
a bare `clean`, deletes every package's build, and for `clean heald`
deletes only the root's build and writes a fresh `Heald.olean`:
- a shim that passes the bare `clean` through fails the inventory
  check, and the message names a removed package file;
- a shim that does nothing fails the stale-file check;
- a gate run that succeeds but leaves an old `Heald.olean`, and one
  that leaves none, each fail the freshness check;
- a retargeted package symlink fails the inventory check;
- the shim as written passes (the twin).

### C3. The gate runs on `proofs/heald`

Remove the SKIP: `proofs/check.sh` runs `check-axioms.sh` on
`proofs/heald` with source directory `Heald`, axioms file
`Heald/Axioms.lean`, report `axioms-report.txt` and theorem list
`theorems.txt`, with the shim first on `PATH`. It fails unless the
gate exits 0 and its last line is exactly
`OK: clean build, no placeholders, 3 theorems in an unchanged axioms report`,
so a path that bypasses the vendored gate fails. Mutant to run: replace
the gate call with T02a's `lake build`; the check must fail on the
missing line.

The vendored gate deletes its regenerated report when it exits. So,
after the gate, on the same clean build, `proofs/check.sh` runs
`lake env lean Heald/Axioms.lean` itself into `proofs/.tmp`, fails on a
nonzero exit, fails unless that output equals the committed
`axioms-report.txt` byte for byte, and runs C4's report check on it.
The first report is made by this same command and committed.

T02a's command, closure and probe checks then run, on the gate's clean
build. T02a's build stand-ins are adapted to the gate: each succeeds at
`clean`, then fails at the build invocation it targets (the warning
stand-in prints the `sorry` warning on the gate's build; the failing
one exits nonzero there with no output), and each keeps its present
diagnostic and stop point: no SKIP, no closure check. The `Clean`,
`Sorry` and `Extra` fixtures keep their verdicts: `Clean` passes,
`Sorry` fails on "FAIL: a declaration uses sorry", `Extra` on "FAIL:
axioms report differs". Update the header of `proofs/check.sh` to say
the bootstrap exception has ended.

The sandbox denies edits to AGENTS.md, so its bootstrap paragraph is
the coordinator's to change at landing. Its absence from the session's
tree is not a finding.

### C4. The report and the inventory are exact

- `theorems.txt` is exactly three lines, in this order, with nothing
  else (no comment, blank line or duplicate):
  `Heald.L7_alt_comm_holds`, `Heald.L9_alt_unit_holds`,
  `Heald.L13_label_holds`. `proofs/check.sh` compares it byte for byte
  with that text before the gate; the vendored gate sorts and removes
  duplicates, so it cannot see a duplicate.
- `Heald/Axioms.lean` is exactly `import Heald` followed by one
  `#print axioms Heald.<name>` line for each of those three names, in
  that order. It is compared byte for byte with that text.
- C4's report check reads a report file and fails unless it holds
  exactly one entry for each of the three theorems, in that order, and
  each entry's axioms are a subset of `propext`, `Classical.choice` and
  `Quot.sound` (design 10.8). Any other axiom, `sorryAx` and
  `Lean.ofReduceBool` included, fails, naming it. A line it cannot read
  fails.
- Fixtures call the report check directly on fixture files, so the
  vendored gate's diff cannot take credit: an entry with an extra
  axiom; a missing entry; an entry for a fourth theorem; a duplicated
  entry; reordered entries; an unparseable line. `theorems.txt`
  fixtures: a duplicated line, a reordered list, a comment line. An
  `Axioms.lean` fixture with a changed command (`#print` of another
  name, an extra `#check`). Twins: the real files.

### C5. The three laws, and nothing else proved

`proofs/heald/Heald/Theorems/Laws.lean` imports `Heald.Spec` and holds,
inside `namespace Heald`, exactly three commands:
`theorem L7_alt_comm_holds : L7_alt_comm := ...`,
`theorem L9_alt_unit_holds : L9_alt_unit := ...` and
`theorem L13_label_holds : L13_label := ...`. No helper declaration of
any kind (theorem, lemma, def, private or not, instance, attribute,
`open`, `set_option`); a proof needs what it needs inline.
`Heald.lean` imports T02a's modules in C2's order, then
`Heald.Theorems.Laws`. `Heald/Axioms.lean` is C4's.

T02a's checks take the two new files as follows. Their command plans
are their own, stated here, and T02a's placement, `variable`-line and
approved-text rules do not apply to them. The module-set check admits
exactly `Heald/Theorems/Laws.lean` and `Heald/Axioms.lean` beside
T02a's modules. The root-import checks, in the TypeScript statement
suite and in the Lean-parser comparator, both expect the new last
import. The Lean-parser comparator checks Laws.lean's commands: its two
import-free header lines, `namespace Heald`, the three theorems by
name, `end Heald`. Probe identifiers are flat and unique
(`Theorems_Laws`, `Axioms`), never a path with a slash. T02a's plans,
scans and fixtures for its own modules stay as they are.

Exact identity, checked in Lean after the gate by a script under
`proofs/tools/`:
- each law's type is the expression `Heald.N` itself, a constant with
  no arguments, compared as an expression, never by definitional
  equality;
- every constant (of any kind: theorem, definition, opaque, inductive,
  constructor, recursor, axiom) declared in a `Heald.*` module, private
  ones included, is an approved declaration of `placement.json`, the
  attribute's declaration in `Heald/Attr.lean`, one of the three law
  theorems, or a name in `proofs/heald/dossier/generated.txt`.
  `generated.txt` lists, by module and full name, the constants Lean
  generated for the approved declarations (structure projections,
  recursors, `match_` and equation lemmas and the like). It is written
  once from the build, each entry's name has an approved declaration's
  name as a proper prefix, the check fails on an entry that no longer
  exists, and reviewers read it.

Fixtures: `L7_alt_comm_holds` stated as `True`; it stated as the
unfolded `∀` form of `L7_alt_comm`; a private theorem whose name ends
in `eq_1`; `def extra : True := True.intro`; a fourth public theorem.
Twin: the real files.

### C6. The dossier and records

- In `proofs/heald/dossier/README.md`, each proved law's row moves to
  status proved and provenance derived, links its declaration in
  `Heald/Theorems/Laws.lean` and its entry in `axioms-report.txt`, and
  lists the axioms that entry names with why each appears. Every other
  row stays proposed. Replace "no theorem is proved and no axioms report
  exists yet" with the current state. The gap between the model and the
  code stays stated.
- `docs/backlog.md`: retire the `proofs/check.sh` entry under
  "Bootstrap exceptions"; note that the shim goes when skills v2.2.0
  lands.
- `docs/dependency-intake.md`, in the Mathlib record: the gate now runs
  on `proofs/heald` with a clean build of heald on every
  `bun run proofs`, keeping Mathlib's build through the shim (C1), and
  how long that takes.

### C7. A law that cannot be proved

If a law cannot be proved as stated, make no change to any approved
definition or proposition. Finish everything else and leave the
proved subset in place: the proved laws in `Laws.lean`, `theorems.txt`,
`Axioms.lean` and the report, the dossier row of the unproved law
marked blocked. The checks that require all three then stay red, and
that is expected. The handoff is then a blocked handoff. It names the
law, what its proof needs, the smallest change of meaning that would
allow it, and each check that fails only because of it. If no law can be
proved, the vendored gate also fails on an empty theorem list; that is
a blocked handoff too. A fixture shows the exactness checks name a
missing law: a copy of `Laws.lean` without `L9_alt_unit_holds`, with
Spec unchanged, fails naming it. The coordinator takes a blocked
handoff to the owner.

### C8. The Lean toolchain in the sandbox

As in T02a (its C10): the implementer's sandbox sees elan's toolchain;
the coordinator runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| The shim cleans heald and keeps every dependency entry. | A shim that passes bare `clean` through; a shim that does nothing; an old or missing `Heald.olean`; a retargeted symlink; a lakefile naming another package. |
| The shim rewrites exactly one invocation and finds the real `lake`. | Bare `clean` in a decoy rewritten; `clean heald`, `clean --help` or `build` altered; a symlinked `proofs/heald` not rewritten; an aliased `proofs/bin` selected as the real `lake`; a missing or self-resolving real `lake` run anyway. |
| The gate runs on `proofs/heald`. | `bun run proofs` printing SKIP for it; the gate call replaced by a plain `lake build`. |
| The report, the theorem list and `Axioms.lean` are exact, within the agreed axioms. | An extra axiom; a missing, extra, duplicated or reordered entry; an unparseable line; a duplicated, reordered or commented `theorems.txt`; a changed `#print axioms` command. |
| Exactly L7, L9 and L13 are proved, as approved, and nothing else is declared. | A law stated as `True` or as its unfolded form; a fourth theorem; a private theorem with a generated-looking name; a proof-valued `def`. |
| The fixtures keep their verdicts. | `Clean` failing; `Sorry` or `Extra` failing for another reason; a T02a build fixture failing for another reason. |
| A missing law is named, and the proved subset stays. | `Laws.lean` without `L9_alt_unit_holds` passing the exactness checks. |

## Task review

Codex reviewed the first version (`mxnbd1g0-mt0h5y`) and asked for
changes. F1: C3 (the wrapper regenerates the report). F2: C4. F3: C5
(exact identity, `generated.txt`). F4: C1 (the isolated fixture tree).
F5: C2 (entry types, symlinks, the stated limit, freshness fixtures).
F6: C3 (the gate's last line, the adapted stand-ins). F7: C7. F8: C6
and the Task section (`Examples`). F9: C5 (root imports, flat probe
identifiers).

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
