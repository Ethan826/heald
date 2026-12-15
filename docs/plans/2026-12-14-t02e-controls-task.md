# T02e: the kernel controls of design 10.8

## Task

This task runs after T02c, which landed as `dbb1422`. The tranches run
in this order: T02d, the CommonMark cross-check
(`docs/plans/2026-12-14-t02d-commonmark-task.md`); T02c, the digests of
the executable definitions (`docs/plans/2026-12-14-t02c-digests-task.md`);
T02e, this task; then T02f, the digest rejections
(`docs/plans/2026-12-14-t02f-digest-rejections-task.md`). T02e reuses
T02c's files as they are on `main`, cited under "Input domain" below.
Where this task says "T02c's serialization" or "T02c's boundary", it
means those files and the T02c task's sections "The digest boundary" and
"The serialization, the hash and why both are deterministic".

One finding of the second T02 task review is still open. T02e answers
it. Verbatim:

```text
F8 (major): Pin the required kernel controls and prove that deletion or a vacuous replacement is detected. Use the design's separating refusal grammars.
Detail: Exact refusal values distinguish an incorrect refusal from the expected one when the example runs. Deleting the example or replacing it with `example : True := trivial` can still leave a green build. Pin the required controls and include a missing or vacuous control fixture. Use the design's separating R6 and R7 cases to exercise nullable-prefix recursion and conflict on end of input. (Design M6 and M47, around line 4765 of the design.)
```

T02e adds `proofs/heald/Heald/Examples.lean` with the kernel controls of
design 10.8 (`docs/plans/2026-12-13-heald-design.md:3440` to `:3460`)
that need no unproved theorem, and pins them so that deleting a control,
renaming it, replacing it with a vacuous one or weakening it fails
`bun run proofs`. T02b's task moved `Examples` to the tranche after it
(its "Task" section), and the coordinator's split of 2026-12-14 gave it
to T02e.

Read AGENTS.md; the design's 10.8 and the rows M6 (`:4765`) and M47
(`:4779`) of 15.3; T02b's task
(`docs/plans/2026-12-14-t02b-axioms-gate-task.md`); the T02c task and
its files; `proofs/check.sh`; `proofs/tools/Identity.lean`;
`test/support/axioms.ts`, `test/support/modules.ts` and
`test/support/lean.ts`; the vendored gate
`.claude/skills/proof-dossier/check-axioms.sh`; and the skills
`proof-dossier` and `gate-integrity`.

### What the tree shows (checked at `dbb1422`)

- The vendored gate inventories every public theorem with declaration
  ranges in every module under `Heald/` and requires each one in
  `theorems.txt` (`check-axioms.sh:124` to `:157`). It also builds every
  module under `Heald/` by name, whether or not anything imports it. A
  control written as a public theorem in `Heald/Examples.lean` must
  therefore be listed in `theorems.txt`, `Heald/Axioms.lean` and
  `axioms-report.txt`, and the gate's last line counts it.
- Several T02b checks pin "twelve" theorems: `test/support/axioms.ts:58`,
  `test/docs/axioms.test.ts`, `proofs/check.sh:155`, `:404` and `:406`,
  and the Axioms plan in `test/support/modules.ts:670`. Lines that pin
  the module set or the root imports are `test/support/modules.ts:75` and
  `:899`, `proofs/tools/Identity.lean:95`, and
  `test/docs/statements.test.ts:595`. The root-`sorry` assertion at
  `test/docs/statements.test.ts:817` expects line 9 of `Heald.lean`.
- The statement test refuses every string and character literal outside
  `Heald/Attr.lean` (`test/support/modules.ts:994`, ruling R8 of T02a).
  Codex ran it on the appendix under the path `Heald/Examples.lean` and
  got 89 findings. The appendix's literals are the strings `"A"`, `"R"`,
  `"S"`, `"T"`, `"U"` and `"X"` and the characters `'a'`, `'b'`, `'x'`
  and `'y'` (probe 7).
- `Refusal` (`Heald/Mathlib.lean:114`) has no `DecidableEq`, and the
  approved definitions must not change (T02a's statement test), so each
  refusal control states its value through a projection defined in
  `Examples.lean`.

### The coordinator's probes (2026-12-14)

Each probe was a scratch file outside the repository, elaborated with
`lake env lean` in the built `proofs/heald`. A fixture copy of a module
was elaborated with `lake env lean --root=<dir> <dir>/Heald/<Module>.lean`,
which makes Lean name the main module `Heald.<Module>`, so private names
match the real build.

1. M6 and M47: `check` on `S -> A S x | y`, `A -> ε` yields exactly
   `[leftRecursion [S, S/0, S/0/1, S/0/1/0]]`, and on
   `oneOf(pure 1, pure 2)` exactly one follow/follow conflict at `S`
   between alternatives 0 and 1 on `{none}`, with no hint. Both were
   proved by `decide`, each depending on `[propext, Classical.choice,
   Quot.sound]`. The M6 statement with the last node dropped: `decide`
   reports it false.
2. The controls of ruling C1, written as in the appendix, elaborated in
   10 seconds. All 14 theorems depend on `[propext, Classical.choice,
   Quot.sound]`. Every constant the file declares (66) is reached from
   the type or value of one of the 14. `P2_values_differ` and
   `P5_end_and_terminal` need `decide +kernel`: plain `decide` got stuck
   reducing `valueOf gAR ['a']`. Each adds a public auxiliary theorem
   `<name>._proof_1_1`. Those have no declaration ranges, so the gate
   does not count them. The 14 controls have ranges. An earlier draft
   proved the specification facts with `simp`, which declared private
   `splitter` constants that no control reached. The appendix's proofs
   use no `simp`.
3. M6 and M47 as module-copy fixtures: a copy of `Heald/Analysis.lean`
   followed by `namespace Heald.Examples`, the appendix's text from
   `abbrev G` up to `def gR1`, its text from `def gR6` up to `def gR8`,
   and `end Heald.Examples`, elaborated under `--root`. Unchanged, it
   elaborates with no error. With M6 (`leftHeads` returns `[m]` for a
   leading node) the only error is ``Tactic `decide` proved that the
   proposition`` at R6's line; with M47 (`predict` without the FOLLOW
   term) the only error is the same message at R7's line.
4. `theorem t : 2 + 2 = 4 := by decide +native` depends on the axiom
   `t._native.decide.ax_1_1`. In Lean 4.35 native evaluation shows up as
   this generated axiom. `Lean.ofReduceBool` does not appear.
5. Kernel re-check: `Lean.Kernel.Environment.addDeclCore env.toKernelEnv
   0 512 decl none` accepted R6's type with R6's proof and rejected R6's
   type with R7's proof ("declaration type mismatch").
   `Lean.addDecl` returned at once for the mismatched pair and reported
   the kernel error only at the end of the file, because Lean 4.35 checks
   theorems asynchronously. Do not use it for the re-check.
6. R6 with its equality reversed,
   `some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩] =
   cycleOf (check gR6)`, is proved by `decide`. Its type mentions
   exactly the constants R6's type mentions, and the two types differ as
   expressions.
7. The literals of the appendix, counted: `'a'` 7, `'b'` 7, `'x'` 1,
   `'y'` 1, `"A"` 2, `"R"` 2, `"S"` 49, `"T"` 2, `"U"` 2, `"X"` 16. Each
   is one ASCII letter.
8. Lean's parser gives `open Nat` the kind `Lean.Parser.Command.open`.

## Input domain

- `main` at or after `dbb1422`. T02c's files, as they are there:
  - `proofs/tools/Functions.lean`: the traversal and serialization.
    `Scope.make env fixture entries` builds a scope that stops at the
    named entries; `Scope.closure` takes a `Root`, either `.const n` or
    `.expr e`, and returns the root record's fields and the walk;
    `Scope.textOf` assembles the text through the single framing
    function `framed`, root record first. A constant that a root or a
    reached declaration references and that is absent from the
    environment fails closed, naming it. `writeTexts` writes the JSON
    that the TypeScript side reads.
  - `test/support/functions.ts`: `readFile` and `decodeUtf8` (fatal
    UTF-8 decoding), `readRequired` (the required-list reader, failing
    closed), `readTexts` (the JSON reader), `digestOf` and
    `renderFunctions` (SHA-256 and the `<name> <hex>` lines),
    `compareFunctions`, `orderProblems`, and `applyEdits`, whose anchors
    must occur exactly once. Its fixture registries look a name up as
    an own property only.
  - `proofs/functions.sh`, whose `--stage` `proofs/check.sh` calls after
    the identity stage (`proofs/check.sh:457`), and which
    `bun run proofs:functions` runs alone.
  - `proofs/heald/functions.txt` and `functions-required.txt`
    committed; `theorems.txt`, `Heald/Axioms.lean` and
    `axioms-report.txt` at twelve theorems.

  Reuse these by name. Extend them only as ruling C2 allows. If they do
  not offer what this paragraph says, stop and say so in a blocked
  handoff.
- Mathlib and its dependencies are staged in `proofs/heald/.lake/packages`
  (7.2 GB, ignored by git). Never delete anything under
  `proofs/heald/.lake/packages`. The gate removes and rebuilds
  `proofs/heald/.lake/build` on every `bun run proofs`, as its witness
  requires; remove that directory no other way. The sandbox has no
  network: never run `lake update`, `lake exe cache get` or anything
  else that fetches.
- Lean 4.35.0, pinned by `proofs/heald/lean-toolchain`, and the Mathlib
  of `proofs/heald/lake-manifest.json`. No other dependency. Ruling C10
  says where the toolchain is available.
- What exists: every definition the controls need (`check`, `lower`,
  `reachable`, `follow`, `parse`, `expectedNext` and `Expected` in
  `Analysis.lean` and `Parser.lean`; `Lowered.WF`, `Lowered.Closed`,
  `Lowered.Realized` in `Lowered.lean`; `AllProductive`, `ReachableSpec`,
  `FollowSpec`, `toCFG` in `Mathlib.lean`), and `Admissible` in
  `Spec.lean`. What does not exist: any proof of H1, A3n or any other
  theorem beyond the three laws; Lean definitions of the C1 grammar of
  8.1, the grammar of 14.2 or a reduced JSON grammar;
  `Heald/Examples.lean`.

Everything a new check reads outside what it needs fails closed with a
message that names the item. `controls-required.txt` is read with
`readRequired`, and the controls' JSON with `readTexts`. T02f owns the
breadth of negative fixtures for those shared readers and for anchors;
ruling C5 lists the controls-specific negatives that are T02e's.

Outside the domain: a control that cannot be proved without changing an
approved definition. Make no such change; end with a blocked handoff
naming it, as T02b's C7 describes.

## Rulings (coordinator, 2026-12-14; all settled)

### C1. `Heald/Examples.lean` and the fourteen controls

Every control is a public, named `theorem` in `namespace Heald.Examples`,
never an `example`. Its statement is exactly the one in the appendix,
and so are the definitions it names. Evaluation in the kernel uses
`decide`, `decide +kernel` or `rfl`. `decide +kernel` counts as
`decide`, with the kernel doing the reduction; it adds no axiom
(probe 2). Never use `native_decide` or `decide +native`. The facts
about specifications (`Realized`, `Closed`, `AllProductive`,
`ReachableSpec`, `FollowSpec`) are short proofs. The appendix's proofs
worked; you may use them.

The module imports exactly `Heald.Parser`. Lean's parser must read its
commands as `namespace Heald.Examples`, then declarations only, then
`end Heald.Examples`; that rules out `open`, `set_option`, `attribute`,
`#eval` and notation commands. `Heald.lean` imports `Heald.Examples`
after `Heald.Theorems.Laws`, so `Heald/Axioms.lean` can keep its single
`import Heald`.

The fourteen controls, in the order every list below uses:

| Control | Design 10.8 | Grammar | Exact value |
| --- | --- | --- | --- |
| `R1_duplicateRule` | R1 | two rules `S` | `[duplicateRule "S"]` |
| `R2_undefinedRule` | R2 | `S -> ref X`, no `X` | `[undefinedRule "X" S]` |
| `R3_undefinedStart` | R3 | start `T`, one rule `S` | `[undefinedStart "T"]` |
| `R4_nonproductive` | R4 | `S -> a \| oneOf()` (M34) | `[nonproductive S/1]` |
| `R5_unreachableRule` | R5 | `S`, `U`, start `S` | `[unreachableRule "U"]` |
| `R6_leftRecursion` | R6, M6 | `S -> A S x \| y`, `A -> ε` | `[leftRecursion [S, S/0, S/0/1, S/0/1/0]]` |
| `R7_conflict` | R7, M47 | `oneOf(pure 1, pure 2)` | one follow/follow conflict at `S`, 0 and 1, on `{none}`, no hint |
| `R8_foreignReference` | R8 | `S -> oneOf(ref S` owned by 1`, pure 0)` | `[foreignReference "S" S/0]` |
| `Closed_A2r` | `Closed`, A2r | the lowered `S = star f X`, no `X` | well formed; `Closed` fails; `reachable X = false`; `ReachableSpec X` |
| `Closed_A5` | `Closed`, A5 | the same | well formed; `Closed` fails; all productive; `follow X = ∅`; `FollowSpec X none` |
| `P2_values_differ` | P2 | `S -> a R`, `R -> ε \| b` | `a` yields 1, `ab` yields 2 |
| `P5_end_and_terminal` | P5 | the same | after `a`, the set is `{none, some 'b'}` |
| `Realized_identity` | `Realized` | the same, `T = K`, `kind = id` | holds |
| `Realized_unit` | `Realized`, 5.3 | `T` the unit type, `kind` constant `'a'`, class `{'b'}` | does not hold |

Each refusal projection matches the whole refusal list, so a second
refusal, another kind or a hint makes the statement false. M6's row
explains why: with the cycle missed, `check` still refuses the grammar,
with a first/first conflict.

### C2. The controls are pinned

`proofs/heald/dossier/controls-required.txt` lists the fourteen full
names (`Heald.Examples.R1_duplicateRule`, ...) in ruling C1's order,
copied once from this task. It changes only with a design change, which
goes through review. Every name in it must be under `Heald.Examples`.

A new Lean tool, `proofs/tools/Controls.lean`, holds five checks, each
its own function, so that a fixture can run one alone (ruling C5). The
real run runs all five on a probe that imports `Heald`. Each fails with
the exact diagnostic given here, in which `<n>` is a full name:
1. **Names.** The public theorems with declaration ranges in
   `Heald.Examples` (the gate's own test, `check-axioms.sh:137` to
   `:141`) are exactly the required names.
   `controls: <n> is required by dossier/controls-required.txt but is not a public theorem of Heald.Examples`
   and `controls: <n> is a public theorem of Heald.Examples but is not in dossier/controls-required.txt`.
2. **Reachability.** Every constant the module declares, whatever its
   namespace and read through any private prefix, other than the tool's
   own, is a control or is reached from a control's type or value
   through constants the module declares.
   `controls: <n> is declared in Heald.Examples but no control's type or value reaches it`.
3. **Axioms.** Each control's axioms, by `Lean.collectAxioms`, lie
   within `propext`, `Classical.choice` and `Quot.sound`; this covers
   `Lean.ofReduceBool` and the `_native` axioms of probe 4.
   `controls: <n> depends on the axiom <a>, which is not propext, Classical.choice or Quot.sound`.
4. **Kernel.** Each control's type and value, submitted again under a
   fresh name through `Lean.Kernel.Environment.addDeclCore` as in probe
   5, are accepted. The check takes its list of (name, type, value)
   triples as an argument; the real run passes each control's own value.
   `controls: the kernel rejects <n>: <the kernel's message>`.
5. **Statements.** For each control, the text of T02c's serialization
   with the theorem's type as the root `.expr` (its proof stays out), through
   `Scope.textOf` with the scope's entries those of
   `functions-required.txt`. The root record encodes the type itself, so
   two statements that reach the same constants still differ when their
   types differ (probe 6). The rest is the closure across T02c's
   boundary: the grammars and projections the statement names, up to
   the entries of `functions.txt`, where it stops. `writeTexts` writes the JSON;
   `readTexts`, `renderFunctions` and `compareFunctions` read, hash,
   render and compare it as `proofs/heald/controls.txt`, one `<name>
   <hex>` line per control in the required order. A changed line fails
   with a message that contains `the digest of <n> changed`.

Extend T02c's files only where the controls need an entry point they
lack. Keep their behavior on `functions.txt` unchanged; every T02c
fixture keeps its verdict and its message.

What the gate leaves to review:
- The statement digest omits proofs. A helper that only a control's
  proof uses passes reachability, axioms and the kernel without changing
  `controls.txt`. It cannot weaken a statement, since the kernel checks
  every proof against its statement, so review of `Examples.lean` covers
  it.
- An edit to `Examples.lean` together with a regenerated `controls.txt`
  passes the gate. So does a matching edit to `controls-required.txt`,
  but only together with matching edits to `theorems.txt`,
  `Heald/Axioms.lean` and `axioms-report.txt` (ruling C3). Review of
  those files catches it, as review of `axioms-report.txt` does (design
  11.2 says the same of `required.json`).

### C3. The theorem list grows from twelve to twenty-six

`theorems.txt`, `Heald/Axioms.lean` and `axioms-report.txt` list the
twelve theorems of T02b, then the fourteen controls in ruling C1's
order. The gate's last line becomes `OK: own modules rebuilt, no
placeholders, 26 theorems in an unchanged axioms report without
sorryAx`. T02b's exactness checks keep every rule they enforce, now over
twenty-six names. `test/support/axioms.ts` reads the controls' names
from `controls-required.txt` with `readRequired`, so the names have one
source, and a change to the control inventory must change all four
files together.

### C4. Where the checks run

A new script, `proofs/controls.sh --stage`, runs the controls stage, in
the pattern of `proofs/functions.sh`. `proofs/check.sh` calls it right
after `functions.sh --stage`, on the gate's build, with its own
`TMPDIR`, and fails unless the stage exits 0 and its last line is
exactly `proofs: controls OK: 14 controls, by name, reachability,
axioms, kernel and statement digest`. The stage writes every probe and
fixture copy into `TMPDIR` from the committed sources on every run, so
`proofs/check.sh`'s cleanup of `proofs/.tmp` removes nothing a later
step needs. Every probe is written before any starts, all run in
parallel, and the stage prints every fixture's result before it
decides. Its fixture registries look names up as own properties only, as
T02c's do.

### C5. Fixtures

Each fixture asserts its own exact diagnostic from ruling C2 or names
the one it asserts, and each has a passing twin.

**Focused fixtures.** Each is a copy of `Examples.lean` with one edit at
one anchor, staged by the stage and elaborated under `--root` with the
tool and an `#eval` that runs exactly one of ruling C2's checks: the
same function the real run calls. No other check runs, so a stranded
`gR6` or `cycleOf` cannot fail the fixture in place of the check under
test. The statement fixtures compare the copy's digests with those of
an unchanged copy from the same run and the same tool, never with the
committed `controls.txt`, and require that exactly R6's digest changes.

| Fixture | Edit | Check | Diagnostic |
| --- | --- | --- | --- |
| `deleted` | `R6_leftRecursion` removed | Names | `controls: Heald.Examples.R6_leftRecursion is required by dossier/controls-required.txt but is not a public theorem of Heald.Examples` |
| `renamed` | it renamed `R6_leftRecursion_renamed` | Names | that line, and `controls: Heald.Examples.R6_leftRecursion_renamed is a public theorem of Heald.Examples but is not in dossier/controls-required.txt` |
| `extra_theorem` | a fifteenth public theorem `Extra_control : True := trivial` | Names | `controls: Heald.Examples.Extra_control is a public theorem of Heald.Examples but is not in dossier/controls-required.txt` |
| `unreached` | `def unreachedHelper : Nat := 0` | Reachability | `controls: Heald.Examples.unreachedHelper is declared in Heald.Examples but no control's type or value reaches it` |
| `unreached_outside` | `def Heald.strayHelper : Nat := 0`, outside the `Heald.Examples` namespace | Reachability | the same line for `Heald.strayHelper` |
| `native` | R6's proof `by decide +native` | Axioms | contains `controls: Heald.Examples.R6_leftRecursion depends on the axiom` and `_native` |
| `kernel` | none; the check is given R6's type with R7's value | Kernel | starts `controls: the kernel rejects Heald.Examples.R6_leftRecursion:` |
| `vacuous` | R6 replaced by `theorem R6_leftRecursion : True := trivial` | Statements | `the digest of Heald.Examples.R6_leftRecursion changed` |
| `weakened` | R6's statement `cycleOf (check gR6) ≠ none` | Statements | the same |
| `reversed` | R6's equality reversed, as probe 6 | Statements | the same |
| `projection` | `cycleOf`'s body `fun _ => some [...]` with the same list | Statements | the same |

The twin of each is the unchanged copy under the same check, which
passes. The `kernel` fixture changes only the value it submits, through
the same argument the real run uses.

**M6 and M47.** Fixtures `m6` and `m47` are probe 3: a copy of
`Heald/Analysis.lean` with the M6 or M47 edit at its anchor, followed by
the two blocks of `Examples.lean` that probe 3 names, taken from the
committed file by anchors that must each occur exactly once. Each must
fail with ``Tactic `decide` proved that the proposition``, and the
error's line must fall inside R6's theorem for `m6` and inside R7's for
`m47`. The twin, the same copy without an edit, elaborates. These are
permanent fixtures, so no mutant edits an approved module.

**Controls-specific inputs and wiring.** These are T02e's. The breadth
of negatives for `readRequired`, `readTexts` and anchors stays in T02f.
- `controls_namespace`, a unit test in the new
  `test/docs/controls.test.ts`: a copy of `controls-required.txt` with a
  name outside `Heald.Examples` fails with `dossier/controls-required.txt:
  line <k> is <name>, which is not under Heald.Examples`. The twin is
  the committed file.
- `controls_list_wiring`, in the stage: the controls stage given a copy
  of `controls-required.txt` with a repeated line fails with
  `readRequired`'s message for it. This shows the stage reads the list
  through the shared reader; T02f tests the reader's other rules.
- `changed_digit`, in the stage: the stage's comparison, called the way
  the real run calls it, given an expected copy of `controls.txt` with
  one hex digit changed in R6's line, fails with `the digest of
  Heald.Examples.R6_leftRecursion changed`; the unchanged copy passes.
  With `proofs/check.sh`'s requirement of the stage's last line (ruling
  C4), this shows `bun run proofs` runs the comparison and propagates its
  failure.
- `examples_open`, a command fixture in `proofs/check.sh` beside
  `unif_hint` and `notation3`: a copy of `Examples.lean` with `open Nat`
  after `namespace Heald.Examples` fails the command comparator with a
  message that contains `Heald/Examples.lean:` and ``as
  `Lean.Parser.Command.open` `` (probe 8). The twin is the committed file.
- `axioms_swapped`, in `test/docs/axioms.test.ts`: an `Axioms.lean` text
  with the `#print axioms` lines of R6 and R7 swapped fails with
  `Heald/Axioms.lean: line 19 is "#print axioms
  Heald.Examples.R7_conflict"; expected "#print axioms
  Heald.Examples.R6_leftRecursion"` and the matching line 20. The twin
  is the committed file.

### C6. The literal rule for `Examples.lean`, and the statement test

In `test/support/modules.ts`, the literal rule keeps refusing every
literal in every file other than `Heald/Attr.lean` and
`Heald/Examples.lean`, and keeps its rule for `Attr.lean`. In
`Heald/Examples.lean` alone it accepts a double-quoted string of one or
more ASCII letters and nothing else, and a character literal of one
ASCII letter (probe 7). Any other literal there fails, and the message gives its line.
That covers an escape, a raw or interpolated string, a digit and a space. The
forbidden-token scan applies to `Examples.lean` unchanged. If the
lexer of `test/support/lean.ts` must report each literal's text as well
as its line, extend it so; leave every result it gives today unchanged.

Tests in a new file, `test/docs/examples.test.ts`:
- the same `def probe : Char := 'a'` passes under `Heald/Examples.lean`
  and fails under `Heald/Spec.lean` with the existing message, so the
  scoped rule does not reach an approved module;
- `"S"` and `'x'` pass in `Examples.lean` (the twin); `"S\n"`, `"ab1"`,
  `"a b"` and `s!"S"` each fail there, and the message gives the line;
- the appendix under the path `Heald/Examples.lean` has no literal
  finding.

These existing tests must keep their verdicts and messages: in
`test/docs/statements.test.ts`, the literal tests around `:837` to
`:867` (a literal in `Heald/Spec.lean` fails; a primed name passes; a
literal in a module fails through the statement test) and the
forbidden-token tests around `:806` to `:822`.

In `test/docs/statements.test.ts` change exactly two assertions and
nothing else: the import-list assertion at `:595`, which gains
`import Heald.Examples`, and the root-`sorry` assertion at `:817`, whose
expected line moves from 9 to 10 because `Heald.lean` gains a line. Both
keep failing as they do now.

### C7. Controls that wait, and why

- `Admissible` for `S -> a R`, `R -> ε | b`, the C1 grammar of 8.1, the
  grammar of 14.2 and a reduced JSON grammar: each needs H1, which is
  not proved.
- `Realized` for the last three: those grammars have no Lean
  definition. They arrive with their `Admissible` controls.
- A3n as the negative control for A4: A3n is itself an unproved
  proposition of `Spec.lean`, and its proof belongs to the tranche that
  proves it.

List these in the dossier as deferred controls, each with its reason.

### C8. Mutants to run and report

The implementer's sandbox allows only `bun run check`, `bun run test`
and `bun run proofs`: no scratch copy, no `git diff`, no binary write.
So a mutant is an edit to a tool file (`proofs/tools/Controls.lean`,
`proofs/controls.sh`, `test/support/functions.ts` or the new TypeScript
support), run through `bun run proofs` or `bun run test`, then undone by
the reverse edit. Never edit an approved module for a mutant; `m6` and
`m47` are the permanent fixtures that stand for M6 and M47. Confirm
each restore by the same command passing again. A mutant counts as
caught only when its fixture fails by its own assertion; report the
other results the stage printed. `bun run proofs` takes several minutes,
so expect about an hour for the Lean-side mutants.

At least:
- each of the five checks made to report nothing, in turn: its focused
  fixtures;
- a statement text without its root record: `reversed`;
- a statement text without the closure: `projection`;
- the kernel check given each control's own value whatever it is
  passed: `kernel`;
- reachability limited to names under `Heald.Examples`:
  `unreached_outside`;
- the comparison made to report equal: `changed_digit`;
- the call to `proofs/controls.sh` removed from `proofs/check.sh`: the
  missing last line;
- the namespace rule removed: `controls_namespace`;
- the scoped literal rule applied to every module: the `Heald/Spec.lean`
  case of ruling C6.

### C9. Records

- `proofs/heald/dossier/README.md` gets a "Controls" section: each of
  the fourteen with its design bullet and the hypothesis it shows can be
  met or fails; the deferred controls of ruling C7; what ruling C2 leaves
  to review; `Examples.lean`, `controls.txt` and
  `controls-required.txt` in the "Files" table; and the count in
  `theorems.txt` changed to twenty-six. The statements table is
  unchanged, since controls are not claims.
- `docs/lean.md`: extend the closing section T02c added so that it also
  points to the dossier for the controls.
- `docs/backlog.md`, under "T02b and T02c": F8 answered by T02e, with
  this task's path; the deferred controls of ruling C7.

### C10. Where Lean runs

The implementers of T02a, T02b, T02c and T02d ran `bun run proofs` in
this same editing profile, with the pinned toolchain and no network. The
read-only review sandbox has no elan default toolchain, so `lake env
lean` there tried to download one and failed; that is not the
implementer's environment, and it is not a finding against the task. The
coordinator also runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

Run every counterexample and report its result.

| Fact | Counterexample that must not pass |
| --- | --- |
| `controls.txt` is regenerated and compared on every run, and `bun run proofs` fails when the comparison does. | One changed hex digit in R6's line; the comparison made to report equal; the stage's call removed from `proofs/check.sh`. |
| Each control is pinned by name. | `deleted`, `renamed`, `extra_theorem`, each under the names check alone. |
| Each control is pinned by statement, the root term included. | `vacuous`, `weakened`, `reversed`, `projection` under the statements check alone; a text without its root record passing `reversed`. |
| Each control stays within the agreed axioms and passes the kernel. | `native`; `kernel` (R6's type with R7's value). |
| The module declares only the controls and what they reach, in any namespace. | `unreached`; `unreached_outside`. |
| R6 and R7 tell the M6 and M47 defects from the correct analysis. | `m6`; `m47`. |
| The theorem list, `Axioms.lean` and the report hold the twelve, then the fourteen, in order. | A control missing from the report; two controls swapped in `theorems.txt`; `axioms_swapped`. |
| `Examples.lean` holds only declarations between its namespace lines. | `examples_open`. |
| The required list names only controls, and the stage reads it through the shared reader. | `controls_namespace`; `controls_list_wiring`. |
| Literals are allowed in `Examples.lean` only, and only as single-letter forms. | The same character literal in `Heald/Spec.lean`; `"S\n"`, `"ab1"`, `"a b"`, `s!"S"` in `Examples.lean`. |
| T02c's checks are unchanged in effect. | Any T02c fixture changing its verdict or its message; `functions.txt` changing. |

## Task review

Codex reviewed this task (`mxo20m3l-ygtvv1`) and asked for changes.
Each finding and what changed:

- F1: "Input domain" protects `.lake/packages` only and lets the gate
  rebuild `.lake/build`; ruling C10 records that the implementer's
  profile has the pinned toolchain offline and that the review sandbox's
  missing elan default is not that environment. The Input domain cites
  T02c's landed files directly instead of a handoff.
- F2: ruling C2's "What the gate leaves to review" covers proof-only
  helpers and says an inventory change must move all four files
  together; ruling C3 says the same.
- F3: ruling C2 splits the checks into five functions with exact
  diagnostics; ruling C5's focused fixtures run one check each on a
  copy, so stranded declarations cannot stand in for the check under
  test. Reachability covers every declaration of the module
  (`unreached_outside`).
- F4: fixture `reversed` (probe 6); ruling C8's root-record mutant must
  be caught by it.
- F5: ruling C5's controls-specific fixtures: `controls_namespace`,
  `controls_list_wiring`, `changed_digit` through the stage with ruling
  C4's last-line requirement, `examples_open` (probe 8) and
  `axioms_swapped`. It states that T02f keeps the shared readers'
  breadth.
- F6: ruling C6's literal rule, scoped to `Heald/Examples.lean`, with
  its must-fail case in an approved module and the existing tests that
  keep their verdicts (probe 7).
- F7: ruling C6 authorizes exactly the assertions at
  `test/docs/statements.test.ts:595` and `:817`.
- F8: the owner approved the 14 control theorems exactly as written in
  the appendix on 2026-12-14 (task ruling T1). Record that approval in
  `proofs/heald/dossier` beside the approval of the design's Statement
  blocks, with its date. A change to any control's statement goes back
  to the owner: end with a blocked handoff instead of making it.

Also changed: the sandbox allows only the three check commands, so
ruling C8 runs mutants as edits to tool files and makes M6 and M47
permanent fixtures (probe 3) instead of edits to `Analysis.lean`.

## Rules

- Never edit the design, `vision.md`, AGENTS.md, this task or any other
  task, `docs/dependency-intake.md`, `docs/coordinator-checkpoint.md`,
  the vendored files under `.claude/skills/` and `tools/`, the approved
  modules (`Heald/Attr.lean` through `Heald/Spec.lean`),
  `Heald/Theorems/Laws.lean`, `functions.txt`,
  `functions-required.txt`, `approved-statements.json`,
  `placement.json`, `syntax-changes.md` or `generated.txt`. The sandbox
  denies AGENTS.md; anything it needs, such as its status paragraph,
  goes in the handoff for the coordinator.
- Existing tests change only in these places, and each keeps every
  failure it asserts:
  - `test/support/axioms.ts` and `test/docs/axioms.test.ts`: twelve
    becomes twenty-six (ruling C3). Messages that say "twelve" and
    fixture line numbers move with the list; `axioms_swapped` is added.
  - `proofs/check.sh`: the gate's expected last line, the two messages
    that say "twelve", the header, the call to `proofs/controls.sh` with
    its last-line check, and the `examples_open` command fixture.
  - `test/support/modules.ts` and `test/support/commands.ts`: the root
    imports, the expected files, the plans for `Heald/Examples.lean` and
    `Heald/Axioms.lean`, the flat probe identifier `Examples`, and
    ruling C6's literal rule.
  - `test/support/lean.ts`: only as ruling C6 allows.
  - `test/docs/statements.test.ts`: exactly the two assertions of
    ruling C6.
  - `proofs/tools/Identity.lean`: `allModules` gains `Heald.Examples`,
    and its constant rule skips the constants of `Heald.Examples`, which
    ruling C2's reachability check accounts for. Every identity fixture
    keeps its verdict.
  - `proofs/tools/Functions.lean` and `test/support/functions.ts`: only
    as ruling C2 allows.
  T02a's placement, `variable`-line and approved-text rules do not apply
  to `Heald/Examples.lean`. Its forbidden-token scan does.
- No `sorry`, `admit`, `native_decide`, `decide +native` or `axiom` in
  `proofs/heald`.
- Every new check fails closed as the "Input domain" section says, and
  each one ruling C5 names has its fixture, its twin and a mutant you
  ran (ruling C8). The shared readers' other branches are T02f's.
- No lint-disable comments, type-checker suppressions, casts or
  non-null assertions to silence the compiler, skipped or focused tests,
  new allowlist entries, or loosened tests. No new declaration in
  `test/support/node.d.ts`. If a rule blocks you, stop; report the line
  and the rule.
- Prose you write passes `bun run prose` with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass. `bun run proofs` regenerates and compares
  `functions.txt` and `controls.txt`, ends the controls stage with its
  last line, and the gate's last line counts 26 theorems. Or the handoff
  is a blocked handoff (Input domain).
- The records of ruling C9 are updated.
- The handoff lists each mutant run with the results the stage printed;
  how long `bun run proofs` takes; anything for AGENTS.md; and any file
  to delete.

## Appendix: the controls as probed

The required statements and the definitions they name. The proofs are
the ones that elaborated in probe 2.

```lean
import Heald.Parser

namespace Heald.Examples

abbrev G := Grammar Char Char Nat
abbrev CheckResult := Except (List (Refusal Char)) (Checked Char Char Nat)

def gR1 : G := { owner := 0, start := "S", rules := [("S", .pure 0), ("S", .pure 1)] }
def duplicatesOf : CheckResult → Option (List Name)
  | .error rs => rs.mapM fun | .duplicateRule r => some r | _ => none
  | .ok _ => none
theorem R1_duplicateRule : duplicatesOf (check gR1) = some ["S"] := by decide

def gR2 : G := { owner := 0, start := "S", rules := [("S", .ref 0 "X")] }
def undefinedOf : CheckResult → Option (Name × NodeId)
  | .error [.undefinedRule r n] => some (r, n)
  | _ => none
theorem R2_undefinedRule : undefinedOf (check gR2) = some ("X", ⟨"S", []⟩) := by decide

def gR3 : G := { owner := 0, start := "T", rules := [("S", .pure 0)] }
def startOf : CheckResult → Option Name
  | .error [.undefinedStart r] => some r
  | _ => none
theorem R3_undefinedStart : startOf (check gR3) = some "T" := by decide

def gR4 : G := { owner := 0, start := "S", rules := [("S", .alt [.term {'a'} (fun _ => 0), .alt []])] }
def nonproductiveOf : CheckResult → Option NodeId
  | .error [.nonproductive n] => some n
  | _ => none
theorem R4_nonproductive : nonproductiveOf (check gR4) = some ⟨"S", [1]⟩ := by decide

def gR5 : G := { owner := 0, start := "S", rules := [("S", .pure 0), ("U", .pure 1)] }
def unreachableOf : CheckResult → Option Name
  | .error [.unreachableRule r] => some r
  | _ => none
theorem R5_unreachableRule : unreachableOf (check gR5) = some "U" := by decide

def gR6 : G :=
  { owner := 0, start := "S",
    rules := [("S", .alt [.seq (fun _ _ => 0) (.ref 0 "A") (.seq (fun _ _ => 0) (.ref 0 "S") (.term {'x'} (fun _ => 0))),
                          .term {'y'} (fun _ => 0)]),
              ("A", .pure 0)] }
def cycleOf : CheckResult → Option (List NodeId)
  | .error [.leftRecursion c] => some c
  | _ => none
theorem R6_leftRecursion :
    cycleOf (check gR6) = some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩] := by decide

def gR7 : G := { owner := 0, start := "S", rules := [("S", .alt [.pure 1, .pure 2])] }
def followConflictOf : CheckResult → Option (NodeId × Nat × Nat × Finset (Option Char))
  | .error [.conflict n i j .followFollow shared none] => some (n, i, j, shared)
  | _ => none
theorem R7_conflict : followConflictOf (check gR7) = some (⟨"S", []⟩, 0, 1, {none}) := by decide

def gR8 : G := { owner := 0, start := "S", rules := [("S", .alt [.ref 1 "S", .pure 0])] }
def foreignOf : CheckResult → Option (Name × NodeId)
  | .error [.foreignReference r n] => some (r, n)
  | _ => none
theorem R8_foreignReference : foreignOf (check gR8) = some ("S", ⟨"S", [0]⟩) := by decide

def gX : Lowered Char Char Nat := ⟨[(⟨"S", []⟩, .star (fun _ => 0) ⟨"X", []⟩)], ⟨"S", []⟩⟩

theorem Closed_A2r :
    gX.WF ∧ ¬ gX.Closed ∧ reachable gX ⟨"X", []⟩ = false ∧ ReachableSpec gX ⟨"X", []⟩ := by
  refine ⟨by change gX.ids.Nodup; decide, ?_, by decide, ?_⟩
  · rintro ⟨_, h⟩
    exact absurd (h ⟨⟨"S", []⟩, 1, [.nonterminal ⟨"X", []⟩, .nonterminal ⟨"S", []⟩]⟩
      (List.mem_cons_of_mem _ List.mem_cons_self) ⟨"X", []⟩ List.mem_cons_self)
      (by change ¬ (⟨"X", []⟩ : NodeId) ∈ [⟨"S", []⟩]; decide)
  · have r1 : (⟨⟨"S", []⟩, [Symbol.nonterminal ⟨"X", []⟩, Symbol.nonterminal ⟨"S", []⟩]⟩ :
        ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
      apply Finset.mem_union_left; apply Finset.mem_insert_of_mem; apply Finset.mem_singleton_self
    exact ⟨[], [Symbol.nonterminal ⟨"S", []⟩],
      Relation.ReflTransGen.single ⟨_, r1, ContextFreeRule.Rewrites.input_output⟩⟩

theorem Closed_A5 :
    gX.WF ∧ ¬ gX.Closed ∧ AllProductive gX ∧ follow gX ⟨"X", []⟩ = ∅ ∧
      FollowSpec gX ⟨"X", []⟩ none := by
  have r0 : (⟨⟨"S", []⟩, []⟩ : ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
    apply Finset.mem_union_left; apply Finset.mem_insert_self
  have r1 : (⟨⟨"S", []⟩, [Symbol.nonterminal ⟨"X", []⟩, Symbol.nonterminal ⟨"S", []⟩]⟩ :
      ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
    apply Finset.mem_union_left; apply Finset.mem_insert_of_mem; apply Finset.mem_singleton_self
  refine ⟨by change gX.ids.Nodup; decide, ?_, ?_, by decide, ?_⟩
  · rintro ⟨_, h⟩
    exact absurd (h ⟨⟨"S", []⟩, 1, [.nonterminal ⟨"X", []⟩, .nonterminal ⟨"S", []⟩]⟩
      (List.mem_cons_of_mem _ List.mem_cons_self) ⟨"X", []⟩ List.mem_cons_self)
      (by change ¬ (⟨"X", []⟩ : NodeId) ∈ [⟨"S", []⟩]; decide)
  · intro n hn
    change n ∈ [⟨"S", []⟩] at hn
    rcases List.mem_singleton.mp hn with rfl
    exact ⟨[], Relation.ReflTransGen.single ⟨_, r0, ContextFreeRule.Rewrites.input_output⟩⟩
  · refine ⟨[], Relation.ReflTransGen.tail
      (Relation.ReflTransGen.single ⟨_, r1, ContextFreeRule.Rewrites.input_output⟩) ⟨_, r0, ?_⟩⟩
    exact @ContextFreeRule.Rewrites.append_left _ _ _ _ _
      (ContextFreeRule.Rewrites.input_output (r := (⟨⟨"S", []⟩, []⟩ : ContextFreeRule Char NodeId)))
      [Symbol.nonterminal ⟨"X", []⟩]

def gAR : G :=
  { owner := 0, start := "S",
    rules := [("S", .seq (fun _ r => r) (.term {'a'} (fun _ => 0)) (.ref 0 "R")),
              ("R", .alt [.pure 1, .term {'b'} (fun _ => 2)])] }
def valueOf (g : G) (w : List Char) : Option Nat :=
  match check g with
  | .ok c => match parse c id w with
    | .ok _ v => some v
    | _ => none
  | .error _ => none
theorem P2_values_differ : valueOf gAR ['a'] = some 1 ∧ valueOf gAR ['a', 'b'] = some 2 := by
  decide +kernel
def expectedSetOf (g : G) (p : List Char) : Option (Finset (Option Char)) :=
  match check g with
  | .ok c => match expectedNext c id p with
    | .ok E => some E.set
    | _ => none
  | .error _ => none
theorem P5_end_and_terminal : expectedSetOf gAR ['a'] = some {none, some 'b'} := by decide +kernel

theorem Realized_identity : (lower gAR).Realized id := fun _ _ _ _ k _ => ⟨k, rfl⟩

def gUnit : Grammar Unit Char Nat := { owner := 0, start := "S", rules := [("S", .term {'b'} (fun _ => 0))] }
theorem Realized_unit : ¬ (lower gUnit).Realized (fun _ => 'a') := by
  intro h
  obtain ⟨_, ht⟩ := h ⟨"S", []⟩ {'b'} (fun _ => 0) rfl 'b' (by decide)
  change 'a' = 'b' at ht
  exact absurd ht (by decide)

end Heald.Examples
```
