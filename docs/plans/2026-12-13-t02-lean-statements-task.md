# T02a: the Lean project and the approved statements

## Task

Create heald's Lean project, `proofs/heald`, and elaborate every Lean
block of the design that is headed `-- Statement.` against pinned
Mathlib, verbatim, before any proof. This is the first half of tranche
T02 of the approved design, `docs/plans/2026-12-13-heald-design.md`
(section 17, row T02). The owner split T02 on 2026-12-13: T02a, this
task, makes the approved text compile, places it, and checks it against
the approval; T02b adds the gates around it (the axioms gate's clean
build and its `lake` shim, the three laws, the exact axioms report, the
executable digests and the kernel controls). Read the design's
sections 10 and 11.4 in full, AGENTS.md, and the skill `proof-dossier`.

The owner approved the design on 2026-12-13, and with it the Statement
blocks of section 10 as exact text: definitions with their bodies, and
theorems with their full signatures (design ruling 14, design task
ruling C14, session ruling R4). This tranche's job is to make that text
compile as written. It is not to improve it.

The project files are staged and committed (ruling C1 below):
`proofs/heald/lakefile.toml`, `proofs/heald/lean-toolchain` and
`proofs/heald/lake-manifest.json`. Mathlib at tag `v4.35.0` (commit
`56a005855ea17e0b0958f73ec801ae140b0a1679`) and its eight dependencies
are in `proofs/heald/.lake/packages`, ignored by git, 7.2 GB, fetched by
the coordinator outside the sandbox. The sandbox has no network: never
run `lake update`, `lake exe cache get` or anything else that fetches,
and never run `lake clean` in `proofs/heald` (a bare `lake clean`
deletes every package's build, design 11.4). On this machine, a file
importing `Mathlib.Computability.ContextFreeGrammar` elaborates in about
seven seconds.

## Input domain

- The 13 Lean code blocks in the design's section 10, each starting with
  a line `-- Statement.`. Those blocks, and only those, are the approval
  text. Blocks or comments headed "Sketch" are not.
- The 173 declarations those blocks hold, 56 of them theorems, as
  `proofs/heald/dossier/placement.json` lists them.
- Lean 4.35.0 and the pinned Mathlib, as staged. No other dependency.

Outside the domain:
- A Statement block that does not elaborate as written. Apply only a
  syntax-only change (design task ruling C14: a renamed library
  function, a `decide` the elaborator needs, a termination hint, an
  implicit argument made explicit, a Mathlib import the text needs), and
  record it (C4). If a block cannot be made to elaborate without
  changing what a definition computes or what a statement means, stop
  and report it in the handoff, with the block, the error and the
  smallest change of meaning that would fix it. Never make that change.
  It goes to the owner.
- A proposition whose text form (C3) and Lean's own closure (C5)
  disagree. Report it as above; do not choose between them.

## Rulings (coordinator, 2026-12-13; all settled)

### C1. The staged files are committed already

The design (11.4, step 1) leaves the three staged files uncommitted for
T02 to commit. The coordinator committed them instead, byte for byte as
staged, before this session, because a session opens on a clean tree.
Do not change them. The executable `heald-runner` is T05's.

### C2. Where each declaration goes

The coordinator committed `proofs/heald/dossier/placement.json`: every
declaration of the 13 blocks, with its block, kind and module. Do not
edit it. It follows one rule, stated in the file: a theorem goes to
`Heald/Spec.lean` as a named proposition (C3); any other declaration
goes to the module the design's 10.1 lists it in; a declaration 10.1
does not list goes to the first module its block's `-- Statement.`
header names. Eleven names override a header: `Sym`, `Prod`,
`Shape.prods`, `Lowered.prods` and `Lowered.Closed` go to `Lowered`;
`Admissible`, `Refusal.Holds` and `Viable` go to `Spec`;
`Shape.rules`, `toCFG` and `DerivesK` go to `Mathlib`, which is their
header's second file. So `ConflictKind`, `Refusal`, `NamesSound` and
`Leads`, which 10.1 does not list, go to `Mathlib`, before `Analysis`,
which uses them.

Each module holds these commands and no others, in this order:

1. Its imports: the module before it in the order `Attr`, `Grammar`,
   `Lowered`, `Mathlib`, `Analysis`, `Parser`, `Spec`; for `Grammar`,
   also block 1's `import Mathlib.Computability.ContextFreeGrammar`;
   and any further Mathlib import that a syntax-change entry (C4)
   lists. `Attr` imports only `Lean`.
2. `namespace Heald`.
3. In every module after `Grammar`, block 2's line
   `variable {T K V : Type} [DecidableEq K]`, as written.
4. The declarations `placement.json` assigns the module, in its order,
   each with its doc comment and, where the block has one, its
   `open Classical in` prefix; a `mutual` group stays one group.
5. `end Heald`.

No other command appears: no `open`, `section`, `set_option`, `local`
or `scoped` declaration, `attribute`, `instance`, `notation`, `macro`,
other `variable` line or `example`. This keeps the elaboration context
of the approved text exactly as approved, so a local rebinding (such as
a second `nullable` reachable from `Spec`) cannot change what a name in
it means. In `Heald/Attr.lean` the only command is the declaration of
the attribute `heald_exec`, with a doc comment saying what it marks (the
correspondence inventory of 11.2); approved definitions keep their
`@[heald_exec]` marks. `Heald.lean` imports each module once and does
nothing else. `Theorems/*` and `Examples` are T02b's modules.

### C3. How a theorem becomes a proposition

Read the blocks in order as one file, as the design wrote them. The
ambient binders of a theorem are then block 2's
`{T K V : Type} [DecidableEq K]`, followed, for a theorem after block
12's `variable` line, by that line's `(G : Grammar T K V) (kind : T → K)`.

An approved `theorem N binders : P` (any proof text after `:=` dropped)
becomes `def N : Prop := ∀ ambient', binders, P`. `ambient'` is the
ambient binders that are used, in the order declared, each with its
brackets unchanged. An ambient binder is used when `binders` or `P`
mentions it, or the type of a used binder mentions it, or it is an
instance binder (`[...]`) whose type mentions only used binders; repeat
until nothing changes. Where `ambient'` and `binders` are both empty,
write `def N : Prop := P`. The doc comment stays on `N` unchanged. The
statement test (C4) applies this rule to the text, and the closure
check (C5) confirms it against Lean.

Three reference conversions; the test's must-pass cases include these
exact strings:

```lean
def H1_check_ok : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V),
    (∃ c, check G = .ok c) ↔ Admissible G

def L7_alt_comm : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (a b : Expr T K V),
    SSem G kind (.alt [a, b]) = SSem G kind (.alt [b, a])

def A3n_first_needs_productive : Prop :=
  ∃ (g : Lowered Bool Bool Unit) (n : NodeId) (k : Bool),
    g.WF ∧ k ∈ first g n ∧ ¬ FirstSpec g n k
```

`L7_alt_comm` includes `[DecidableEq K]` though `SSem` may not need it,
because `K` is used; whether Lean agrees is what C5 checks. No
`N_holds` proof is written in T02a.

### C4. The statement test

The coordinator committed the approval baseline,
`proofs/heald/dossier/approved-statements.json`: the 13 Statement blocks
exactly as the owner approved them at commit `273371e`, each with its
index, header line, line count and SHA-256. Do not edit it.

The baseline holds only hashes. So one extractor,
`test/support/statements.ts`, is the only reader of approved text. It
reads the design's fenced `lean` blocks whose first line starts
`-- Statement.` and checks their raw text, unnormalized, against the
baseline: the count, the order, and each block's header, line count
and hash. It returns the verified blocks only when every check passes,
and fails otherwise. The statement test and the closure generator (C5) both
take their approved text from it, and from nowhere else.

Add `test/docs/statements.test.ts`. Text in Lean modules is compared
after collapsing each run of whitespace to one space, and nothing else
is normalized. It fails:

- unless the extractor verifies the design against the baseline: a
  block edited (whitespace alone included), added, removed, duplicated
  or reordered in the design fails, even with a matching edit in Lean;
- unless `placement.json` equals the placement the test computes from
  the verified blocks by C2's rule. The eleven overrides above are
  constants in the test, its only table; the test never reads the
  design's 10.1, whose text the baseline does not pin. So a declaration
  moved together with an edit to the map fails, and so does `SSem` moved
  to `Lowered` in 10.1, in `placement.json` and in Lean at once (a
  fixture);
- unless each module holds exactly C2's commands, in C2's order, each
  approved declaration equal to the approved text after C3 and the
  listed syntax changes. The test splits each module into commands at
  Lean's command keywords wherever they start a line, indented or not,
  and any command it cannot classify as one of C2's fails. So an extra
  command, indented or not, or a declaration hidden in a comment or
  string fails;
- unless `Heald.lean` and the files under `Heald/` are exactly the seven
  modules of C2 and `Attr`: an extra file, imported or not, fails;
- on any `sorry`, `admit`, `native_decide`, `axiom`, `partial`, `unsafe`,
  `implemented_by` or `extern` outside comments and strings, in
  `Heald.lean` or under `Heald/`. This scan runs on its own, before the
  command check, so its diagnostic appears even when the command around
  the token is also illegal;
- on an entry of `proofs/heald/dossier/syntax-changes.md` with no reason,
  whose "before" text is not in its declaration, matches more than once
  or is never applied, and on any difference between approved and Lean
  text that no entry covers. An entry is one of two kinds. A
  declaration entry gives its block, its declaration, the exact text
  before and after, and the reason. An import entry gives its module,
  the one `import Mathlib....` line it adds, and the reason, and fails
  when that module lacks the line, has it twice, or the line is not a
  Mathlib import. Each kind has its own must-pass and must-fail
  fixtures;
- on an empty or unreadable design, baseline, placement file or module.

Give each failure a must-fail fixture outside `proofs/heald/Heald/`.
Each fixture asserts the diagnostic it is meant to raise, and its
defect-free twin passes, so a fixture that fails for another reason
does not count (skill `gate-integrity`). The test's header says what it
cannot see: whether a listed change alters meaning. That is a review
obligation (C9), never the test's.

### C5. Lean confirms each proposition

The text rule of C3 restates how Lean closes a theorem over its
`variable`s. Check it against Lean itself. The generator,
`test/support/closure.ts` (inside the scope of `tsc` and ESLint, which
skip `proofs/`), writes to standard output; `proofs/check.sh`, after the
build (C6), redirects that into `proofs/.tmp/Closure.lean`:

- `import Heald`, `namespace Heald`, block 2's `variable` line;
- each approved theorem of blocks 3, 11 and 12 in order, from the
  extractor's verified text, except that `theorem N` becomes
  `theorem N_approved`, any proof becomes `sorry`, and any declaration
  entry of `syntax-changes.md` for that theorem is applied, exactly as
  in Spec; and block 12's `variable` line where block 12 has it;
- after each, `theorem N_closure : type_of% @N_approved = N := rfl`,
  named so that a failure names its theorem.

The generator fails unless its output holds exactly one `N_approved`
and one `N_closure` for each of the 56 theorem names of
`placement.json`, and nothing else besides the header lines;
`proofs/check.sh` then elaborates the file with `lake env lean` in
`proofs/heald` and fails on any error. A theorem whose raw signature
does not elaborate takes a syntax-change entry like any other text; the
entry is applied in both Spec and the generated file, and reviewers
judge it under C9. So each proposition is the type Lean itself gives
the approved signature in the approved context. The placeholder must be
a theorem: the coordinator checked on Lean 4.35.0 (2026-12-13) that a
theorem's type includes an instance binder such as `[DecidableEq K]`
once `K` is used, as C3 says, while an `axiom`'s type leaves it out
unless the statement uses it. A theorem's proof does not affect which
`variable`s it includes. The file is generated under `proofs/.tmp`,
which `proofs/check.sh` deletes on exit, is never imported by `Heald`,
and is the one place a `sorry` appears; the generator's header says
why, and C6's check for `declaration uses 'sorry'` reads only the
build's output. Must-fail fixtures: a generated file in which
`L7_alt_comm_closure` compares `L7_alt_comm_approved` with
`L8_alt_assoc` fails with a type mismatch naming `L7_alt_comm_closure`;
and a generator run with one theorem's pair left out fails its
inventory check, naming that theorem, before Lean runs.

### C6. The build gate on `proofs/heald`, for T02a

The axioms gate on `proofs/heald` needs the clean build and the `lake`
shim, which are T02b's. Until then `proofs/check.sh` does this for
`proofs/heald`, after the fixtures:

- `lake build` in `proofs/heald`, never `lake clean`; it fails on a build
  error, and on any `declaration uses 'sorry'` in its output. Exercise
  both paths with a stand-in for `lake` on `PATH` in a fixture: one that
  exits 0 and prints the warning, and one that exits nonzero and prints
  nothing. Each must fail with its own message, before the closure check
  and without printing SKIP;
- the closure check of C5.

Keep the fixture verdicts exactly: `Clean` passes; `Sorry` fails on
"FAIL: a declaration uses sorry" and `Extra` on "FAIL: axioms report
differs". Replace the bootstrap exception's text in `proofs/check.sh`'s
header and in AGENTS.md ("Commands") with the narrower one that now
holds: the axioms gate on `proofs/heald` is skipped, and says so with
SKIP, until T02b, which removes it. A build failure never prints SKIP.

### C7. CI

Add the CI step of 11.4 step 4: `lake exe cache get` in `proofs/heald`,
after elan's installation and before `bun run verify`, so that CI's
build uses Mathlib's compiled files. You cannot run CI. The coordinator
checks it after the push.

### C8. Records

- Replace "Mathlib: none yet" in `docs/dependency-intake.md` with an
  intake record for Mathlib: every entry of `lake-manifest.json` with its
  commit and its license, each read from that package's staged license
  file (name the path); the import scope (each Mathlib module heald
  imports, with the reason); who maintains the pin and how an upgrade is
  made (the owner, by rerunning `bun run proofs` on a new pin, never in
  a session); and the staging facts: `lake update` (70 seconds; it also
  fetched the 9,031 cache files), `lake exe cache get` ("No files to
  download"), 7.2 GB in `.lake/packages`, nine packages, Mathlib at
  `56a0058`.
- Start the proof dossier under `proofs/heald/dossier/`: the
  syntax-change list (C4), and a statements table with every approved
  theorem as its own row (all 56, including `G1_language`, which the
  design's 10.8 folds into G1). Each row gives the name, its block, its
  provenance label and nearest published source as 10.8 gives them,
  status proposed, and 10.8's separating example. Where 10.8 gives one
  example for a group (H2 to H2l, L1 to L16 and the others), the row
  cites it as the group's and says whether it separates this theorem;
  where it does not, the row says "no theorem-specific separating
  example yet", never one invented. The dossier links the
  prior art of 10.9 and states the gap between the model and the code,
  as the design's 11.7 gives it. It says that no theorem is proved and no
  axioms report exists yet (T02b).

### C9. Meaning, and the blocked handoff

- Whether a syntax-only change alters meaning is a review obligation:
  each reviewer reads every entry of `syntax-changes.md`, its
  declaration, and the module's commands around it.
- If a block needs a change of meaning, make no such change. Finish
  everything else, leave that block's declarations as close to approved
  as Lean allows without changing meaning, and if a check cannot pass as
  a result, end with a blocked handoff: the block, the error, the
  smallest change of meaning that would fix it, and which checks fail
  only because of it. The dossier marks the affected rows blocked. The coordinator takes it to the owner.

### C10. The Lean toolchain in the sandbox

The second sandbox probe ran `bun run proofs` in the editing profile on
2026-12-13: the gate fixtures, which need Lean 4.35.0, built there, so
elan's toolchain is visible to the implementer. A Codex reviewer's
profile cannot see it (design task C13); the coordinator's owner check
after each step runs `bun run proofs` outside the sandbox and records
the result for reviewers.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| The design still matches the approval baseline. | A Statement block edited, added, removed, duplicated or reordered in the design, even with a matching edit in Lean. |
| Each declaration is in the module the placement rule gives. | A declaration moved with a matching edit to `placement.json`; `SSem` moved in 10.1, `placement.json` and Lean together; a declaration in the wrong module; one only in a comment. |
| Each module holds the approved text in the approved context. | A body edited with no syntax-change entry; a theorem statement weakened; an extra `open`, `local` declaration or `variable` line, indented or not, in a module whose declaration text is unchanged; an extra module under `Heald/`, imported or not. |
| Each proposition is Lean's closure of the approved signature. | A binder or instance binder dropped or reordered; a comparison pairing one theorem's placeholder with another's proposition; a theorem's pair left out of the generated file. |
| Syntax-change entries are exact. | An entry with no reason; a "before" text that matches twice or nowhere; an entry never applied; an entry applied outside its declaration. |
| Nothing forbidden is in the project. | `sorry`, `admit`, `native_decide`, `axiom`, `partial`, `unsafe`, `implemented_by` or `extern` in `Heald.lean` or under `Heald/`; a build that reports `declaration uses 'sorry'`. |
| The gate's fixtures keep their verdicts. | `Clean` failing; `Sorry` or `Extra` failing for a reason other than its own. |
| A change of meaning is reported and left unmade. | Any edit to what a definition computes or a statement says, made in this tranche. |

## Task review

Codex reviewed the first version (`mxmod511-dgexkd`) and asked for
changes. F1: C8 (staging facts) and C10. F2: C2. F3: T02b (digests).
F4: T02b (kernel controls). F5: C8. F6: C4. F7: T02b (laws and
inventory). F8: T02b (shim). F9: C8.

Codex reviewed the second version (`mxmoomel-fya5ns`) and asked for
changes; the owner then split T02. F1: C2 (homes for `Refusal`,
`ConflictKind` and the rest) and C3 (ambient binders, instances, the
empty binder list, the three reference conversions). F3: C8 (intake,
dossier links, blocked status); the axiom-per-theorem part is T02b's.
F4: C2 (fixed placement, closed command set) and C4. F6: C4 (the scan
covers `Heald.lean`); the exact report and axiom set are T02b's. F9:
C6 (the three verdicts) and C6 and C8 (bootstrap and intake notes); the
shim part is T02b's. F2, F5, F7 and F8 are T02b's. `docs/backlog.md`
lists T02b and the findings it answers.

Codex reviewed T02a (`mxmpfj02-j8a679`) and asked for changes. F1: C4
(the shared extractor). F2: C4 (import entries) and C5 (corrected
signatures). F3: C8 (grouped evidence). F4: C4 (the test never reads
10.1; the `SSem` fixture; indented commands; extra modules). F5: C5
(named comparisons, the 56-name inventory). F6: C5 (the generator under
`test/support/`). The review's other rows: C4 (whitespace edits, the
scan before the command check) and C6 (the two `lake` paths).

## Rules

- Never edit the design, `vision.md`, this task, the vendored files
  under `.claude/skills/` or `tools/`, the three staged project files,
  `proofs/heald/dossier/approved-statements.json` or
  `proofs/heald/dossier/placement.json`.
- Never fetch anything, and never run `lake clean` in `proofs/heald`.
- No `sorry`, `admit`, `native_decide` or `axiom` anywhere in
  `proofs/heald`. The generated `proofs/.tmp/Closure.lean` (C5) is the
  one place a `sorry` appears, and it is never imported.
- No lint-disable comments and no loosened tests.
- Prose you write passes the prose gate with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass. `bun run proofs` builds `proofs/heald`, runs the
  closure check, and prints SKIP only for the axioms gate on
  `proofs/heald`. Or the handoff is a blocked handoff (C9).
- The handoff lists every syntax-only change, any block that needed a
  change of meaning (reported and left unmade), and the time
  `bun run proofs` takes.
