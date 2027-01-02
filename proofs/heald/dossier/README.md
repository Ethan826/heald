# heald's proof dossier

This dossier follows the skill `proof-dossier`. It holds the statements
of heald's Lean model, their labels and status, the changes the Lean
text needed, the prior art, and the gap between the model and the
TypeScript that ships. The design is
`docs/plans/2026-12-13-heald-design.md`; its section 10 is the
approval text, and its sections 10.8, 10.9 and 11.7 are the sources of
this file.

## Status

The owner approved blocks 1 to 13 of section 10 on 2026-12-13
(design ruling 14). On 2026-12-26 the owner approved block 14, the
statement I1, and block 15, the statement I2.
On 2026-12-14 the owner approved the fourteen control theorems of
`Heald/Examples.lean` exactly as written in the
appendix of task T02e (`docs/plans/2026-12-14-t02e-controls-task.md`,
owner ruling R1). On 2026-12-27 the owner approved the fifteenth control,
`Admissible_aR`, in `docs/plans/2026-12-27-control-task.md`. A change to
any control's statement goes back to the owner. Task T02a placed the first
thirteen Statement blocks in
`proofs/heald` and made them elaborate against Mathlib `v4.35.0`:

- every definition is in the module C2 of the T02a task gives it, as
  `placement.json` lists;
- every theorem is a named proposition in `Heald/Spec.lean`
  (`def N : Prop := ...`), and `proofs/check.sh` checks with Lean that
  each proposition is the type Lean gives the approved signature (ruling
  C5);
- the syntax-only changes are in `syntax-changes.md`, and
  `test/docs/statements.test.ts` checks the modules against the approved
  text with those changes applied.

These are the proved theorems, by module, with the task that added each group:

- `Heald/Theorems/Laws.lean`: L7, L9, and L13 (T02b).
- `Heald/Theorems/Lowering.lean`: G3, G3c, and G2 (P-a1).
- `Heald/Theorems/Bridge.lean`: G1, G1L, and G4 (P-a2).
- `Heald/Theorems/Tables.lean`: A1, A2, A2r, A3, A4, and A3n (P-b1); I1 (P-b2);
  A7 and A5 (P-c); I2 (P-i2); A6s, A6c, A6, H1, H1l, H1c, H2, H2c, H2n, H2l,
  H3, and H3k (P-d); U1 (P-e); P2, P1, P1f, P1p, and P3 (P-f).

`proofs/tools/Identity.lean` compares each theorem's type with its named
proposition as a Lean expression.

Every `bun run proofs` regenerates `axioms-report.txt` from
`Heald/Axioms.lean` and compares it byte for byte. The theorems
in the report are in the order of `theorems.txt`. The theorems of the proof
modules are on lines 1 to 37, the generated field accessors on lines 38 to 46,
and the controls on lines 47 to 61.

`axioms-report.txt` does not show that the kernel checked a proof. On
2027-01-01 the whole of `bun run proofs` passed, in CI run 53213451977, with a
false helper theorem planted in `Laws.lean`. The helper's proof turned off the
kernel's check with the option `debug.skipKernelTC`. The gate also passed with
another false helper, which Lean had dropped without an error.

The proofs in this dossier do not have either fault. No proof module sets that
option, and Lean's `leanchecker` checked the compiled modules again in run
53218529988 and accepted them. `leanchecker` does not detect a dropped
theorem, so the coordinator also took the 289 theorems and helpers that
`test/support/proofs.ts` lists and looked up each one in the compiled Lean
modules on 2027-01-01. All of them are there. `docs/backlog.md` has the task
that repairs the gate.

Each of the three laws depends on `propext`, `Classical.choice` and
`Quot.sound`, the set approved in design 10.8.

- `propext` and `Quot.sound` come from proving two sets equal and from
  unfolding `seval`: `Set.ext` and the equation lemmas of `seval`
  (`Heald.seval.eq_5`, `Heald.seval.eq_7`) each depend on exactly those
  two.
- `Classical.choice` comes from case analysis on an `SValid` derivation
  (`cases hv`), which unifies the derivation's expression index. T02b
  traced it with `#print axioms` on that step alone, with no other
  tactic: it depends on `propext`, `Classical.choice` and `Quot.sound`.

Of the three lowering theorems, G3 and G3c depend on `propext` and
`Quot.sound`, and G2 also depends on `Classical.choice`. The
coordinator traced these axioms with `#print axioms` on 2026-12-17.
The equation lemmas and induction principle of `lowerExpr` each
depend on exactly `propext` and `Quot.sound`. As with the laws,
`Classical.choice` enters G2 through case analysis on a derivation.
A single `cases` on a `Valid` or `SValid` hypothesis depends on all three
axioms.

G1, G1L and G4 each depend on `propext`, `Classical.choice` and
`Quot.sound`. The coordinator traced these dependencies with
`#print axioms` on 2026-12-17. The definitions `toCFG` and
`Shape.rules`, which the statements use, already depend on all three.
A class expands into rules through `Finset`, where classical choice
supplies decidable equality. Mathlib's `Derives.append_left` and
`mem_language_iff` also depend on all three. P-a1 also found all three
in a single `cases` on a `Valid` hypothesis.

The first six listed theorems in `Heald/Theorems/Tables.lean` depend on
`propext`, `Classical.choice` and `Quot.sound`. The coordinator traced
these dependencies with `#print axioms` on 2026-12-26. Each statement
uses `DerivesK` or `toCFG`,
and both definitions already depend on all three axioms. The definition
`first` also depends on all three, while `nullable` depends only on
`propext` and `Quot.sound`.

I1, the seventh listed theorem in that module, depends on `propext` and
`Quot.sound` alone. Its statement and proof use list lookup without
derivations or `Finset`. The coordinator traced its dependencies with
`#print axioms` on 2026-12-26.

A7 and A5 each depend on `propext`, `Classical.choice` and
`Quot.sound`. The coordinator traced these dependencies with
`#print axioms` on 2026-12-26. A7 uses `first`, and A5 uses
`FollowSpec`, which rests on `toCFG`. Both `first` and
`FollowSpec` already depend on all three axioms.

I2 depends on no axiom.

Each of the twelve P-d theorems depends on `propext`, `Classical.choice`
and `Quot.sound`. The coordinator traced these dependencies with
`#print axioms` on 2026-12-27. Each statement uses `check`,
`leftCycles`, `conflictsOf` or `factorHint`, and each of these
definitions already depends on all three axioms.

U1 depends on `propext`, `Classical.choice` and `Quot.sound`. The
coordinator traced these dependencies with `#print axioms` on 2026-12-27.
The statement uses `Admissible`, which already depends on all three.

Each of the five P-f theorems depends on `propext`, `Classical.choice`,
and `Quot.sound`. The coordinator traced these dependencies with
`#print axioms` on 2026-12-28. Each statement uses `check`, which already
depends on all three.

Every other statement in the table is proposed and unproved. This dossier
gives no argument for any of them. Their proofs will be added in the tasks P-g
and P-h.

Under `proof-dossier`, the owner approves the statements first and the finished
dossier later. Only the statements are approved so far. The owner will review the
finished dossier in task T11 of the design, and no release may rely on the proofs
before the owner approves the finished dossier.

### Claims accepted without their proof

On 2026-12-30 the owner accepted these five claims by name, although they lack a
proof. The owner's condition is that nobody releases heald until each one is
proved. The condition covers every version, including an early 0.x version.
Code in `src/` relies on all five. The coordinator found four of them in the gap
table below, and the one about `string` in `docs/landings.md`. If neither text
mentions a claim, that claim may be missing here.

| Claim | Evidence so far | What is missing |
| --- | --- | --- |
| `epsilonTable` can stop at the first round that changes nothing, and gives the same table as when it runs every round. | K14 compares the two tables on families E and R. I2 proves the step from an equal table to the last round. | A proof that two entries that pass the comparison in `epsilonTable` are equal trees |
| For `representatives` over an infinite token type, the Lean theorems apply through a finite quotient, because a grammar cannot separate two tokens in one block (design 5.3). | The argument in design 5.3. `test/oracle/quotient.test.ts` compares the language and the result of `check` with those of the finite quotient, on 410 grammars with words of up to three tokens and 2,000 random ones with words of up to two. For 2,091 of the 2,410 grammars, the words include unequal tokens that the grammar does not name. Those tokens are in one block, so the test shows that these grammars do not separate them in the words tried. 988 of the 2,410 grammars name no token. For those, the test shows only that words of the same length get the same answer. The test compares classes as sets. It leaves out the order of a class's tokens, which of several equal tokens the class keeps, and which token a conflict shows. | A proof |
| `string` matches and yields the same with its balanced nesting as with the nesting it had before. | The tests of `string` in `test/format/chars.test.ts` | Proofs of L3 and L5, which are in task P-h |
| Every operation of the class algebra satisfies the laws of design 5.3 in all three instances. The operations include `only`, and `equivalence`, which decides when the rounds of FIRST and FOLLOW stop. | K2, K3 and the tests of each instance | A proof for all classes and tokens |
| The Format layer decodes a string into the right code points and gives each the right position. | F1 to F4 and the tests in `test/format` | A Lean model of the layer, and a proof |

No theorem depends on an escape hatch such as `native_decide`.

### Generated field accessors

The approved structures `Admissible` (`Heald/Spec.lean`) and
`NamesSound` (`Heald/Mathlib.lean`) are propositions whose fields are
propositions, so Lean generates a theorem for each field. Each one
only reads a field and claims nothing of its own. The statements table
has no row for the accessors. The vendored gate
requires every theorem in `Heald` in `theorems.txt`, so ruling R2 of
2026-12-14 lists them there, in `Heald/Axioms.lean` and in the report,
after the theorems the proof modules prove and in declaration order.
`proofs/tools/Identity.lean`
checks in Lean that each is the projection of that field of that
structure, from the structure and projection info Lean records, and
not a theorem written by hand.

| Accessor | Report line | Axioms the report names |
| --- | --- | --- |
| `Heald.Admissible.sound` | 38 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.productive` | 39 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.reachable` | 40 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.noLeftRec` | 41 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.ll1` | 42 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.NamesSound.names` | 43 | `propext`, `Quot.sound` |
| `Heald.NamesSound.start` | 44 | `propext`, `Quot.sound` |
| `Heald.NamesSound.refs` | 45 | `propext`, `Quot.sound` |
| `Heald.NamesSound.owned` | 46 | `propext`, `Quot.sound` |

An accessor's proof only takes a field from its argument, so these
axioms come from the definitions its type mentions (`#print axioms`
follows the type as well as the proof). All are within the agreed set.

### Generated constants

`generated.txt` lists, by module and full name, every constant Lean
generated for the approved declarations and the listed theorems
(structure projections, recursors, `match_` and equation lemmas and the
like), written once from the build, with exactly one row for each module and constant. No
entry may be an approved declaration, at any depth (such as
`Heald.Shape.rules`, under the approved `Heald.Shape`), a listed theorem or the
attribute: those are written by hand, and the check rejects them. An
entry omits the owner when an approved declaration's name is a proper
prefix of the constant's name. The same rule applies to a proper prefix
that matches a listed theorem in the entry's own module (owner ruling
R18(2)). Four entries in `Heald.Theorems.Tables` use that rule, one
under A2r and three under A4. Other entries give the approved
declaration that generated them as their owner (ruling R6, which
supersedes R5).
The identity check requires a reference, in either direction, between
the entry and the type or value of the owner or of a constant that
`generated.txt` lists without an owner under the owner's name as a
proper prefix. Nothing else counts. Reviewers read the list.

### Digests of the executable definitions

`../functions.txt` gives each executable definition the SHA-256 of a
text that Lean derives from the elaborated kernel declarations (task
T02c, `docs/plans/2026-12-14-t02c-digests-task.md`). An entry's digest
covers its own declaration and, transitively, every constant it reaches
that is declared under `Heald` and is not another entry: `where`
helpers such as `shortestCycle.go`, the auxiliaries Lean generates, and
the inductive types, constructors and recursors used. The traversal
stops at another entry, which it records by name, and at anything
outside `Heald`, which `lean-toolchain` and `lake-manifest.json` pin.

The entries are the 65 definitions of the two tables in the design's
section 10 introduction, in table order, as `functions-required.txt`
lists them. Task T02c reads "marked `@[heald_exec]`" in design 11.2 as
those source declarations. A tag that Lean copies onto an auxiliary it
generates, as it does for `Heald.seval._unary`, is not a mark: that
constant gets no row, and its owner's digest covers it. Such a tagged
constant needs an entry's name as a proper prefix of its kernel name, so
a tagged `private def` under an entry's name has no owner and fails. Nothing
mechanical checks `functions-required.txt` against the design's tables,
so the same two names swapped in both it and a regenerated
`functions.txt` would pass. Review guards the list until the
correspondence gate's `test/correspondence/required.json` (design 11.2)
lands; its Lean column must then equal this list.

`bun run proofs` regenerates the file from the clean build and fails on
any byte that differs from the committed one. `proofs/functions.sh`
describes the stage and its fixtures, and
`proofs/tools/Functions.lean` the traversal and the serialization. Each
refusal that the serialization can reach has a negative case, and all of
them run in one probe, `cases_refused` (task T02f); the inventory checks
keep their own fixtures.

### Controls

Design 10.8 asks `Heald/Examples.lean` to show that the theorems are
not vacuous: a concrete grammar meets each hypothesis a theorem assumes,
and each refusal has a negative control. The fifteen controls are public
theorems in `Heald.Examples`. The refusal and value controls use kernel
evaluation by `decide`, `decide +kernel` or `rfl`. The facts about
specifications (`Closed_A2r`, `Closed_A5`, `Realized_identity` and
`Realized_unit`) are short proofs. `Admissible_aR` evaluates `check` by
`decide` and applies H1. None is a claim, so the statements table has no
row for them.

| Control | Design 10.8 bullet | What it shows |
| --- | --- | --- |
| `R1_duplicateRule` | `check` returns each refusal R1 to R8 | Two rules `S`: exactly `[duplicateRule "S"]` |
| `R2_undefinedRule` | the same | `S -> ref X` with no `X`: exactly `[undefinedRule "X" S]` |
| `R3_undefinedStart` | the same | start `T` with one rule `S`: exactly `[undefinedStart "T"]` |
| `R4_nonproductive` | the same | `S -> a \| oneOf()` (M34): exactly `[nonproductive S/1]` |
| `R5_unreachableRule` | the same | rules `S` and `U`, start `S`: exactly `[unreachableRule "U"]` |
| `R6_leftRecursion` | the same; M6 of 15.3 | `S -> A S x \| y`, `A -> ε`: exactly `[leftRecursion [S, S/0, S/0/1, S/0/1/0]]`, which a search that ignores nullable prefixes misses |
| `R7_conflict` | the same; M47 of 15.3 | `oneOf(pure 1, pure 2)`: exactly one follow/follow conflict at `S` between 0 and 1 on `{none}`, with no hint, which a predict set without FOLLOW misses |
| `R8_foreignReference` | the same | a reference owned by another rule set: exactly `[foreignReference "S" S/0]` |
| `Closed_A2r` | the negative control for `Closed` of A2r | the lowered `S = star f X` with no node `X` is well formed and not closed, `reachable X = false`, and yet `ReachableSpec X` holds: without `Closed`, A2r fails |
| `Closed_A5` | the negative control for `Closed` of A5 | the same lowering is productive, `follow X = ∅`, and yet `FollowSpec X none` holds: without `Closed`, A5 fails |
| `P2_values_differ` | P2 is not trivial | `S -> a R`, `R -> ε \| b`: `a` yields 1 and `ab` yields 2 |
| `P5_end_and_terminal` | P5 is not trivial | the same grammar after `a`: the expected set is `{none, some 'b'}`, end of input and a terminal |
| `Realized_identity` | `Realized` can be met | the same grammar with `T = K` and `kind` the identity |
| `Realized_unit` | the negative control for `Realized` (5.3) | `T` the unit type, `kind` constant at `a`, a class `{b}`: not realized |
| `Admissible_aR` | `Admissible` can be met | `check` accepts `S -> a R`, `R -> ε \| b`, so H1 gives `Admissible gAR` |

Each refusal control states its value through a projection that
matches the whole refusal list, so a second refusal, another kind or a
hint makes it false. `Refusal` has no `DecidableEq`, and the approved
definitions do not change.

`proofs/controls.sh`, which `bun run proofs` runs after the functions
stage, pins the controls five ways, each a function of
`proofs/tools/Controls.lean`:

1. by name: the public theorems with declaration ranges in
   `Heald.Examples` are exactly the names of `controls-required.txt`;
2. by reachability: every constant the module declares, in any
   namespace, is a control or is reached from a control's type or value;
3. by axioms: each control depends on nothing outside `propext`,
   `Classical.choice` and `Quot.sound`, which rules out `native_decide`
   and `decide +native`;
4. by the kernel: each control's type and value are checked again under
   a fresh name;
5. by statement: `../controls.txt` gives each control the SHA-256 of
   T02c's serialization of its type, the root record and the closure
   across T02c's boundary, regenerated and compared byte for byte.

Each fixture edits a copy of `Examples.lean` once and fails its own
check. One deletes R6, one renames it, and one adds a sixteenth theorem.
Four change R6's statement: to `True`, to a weaker claim, to the
reversed equality, or through the projection it names. One gives R6
R7's proof. Two add a helper no control reaches, one inside the
namespace and one outside. One proves R6 by native evaluation. Two
permanent fixtures put the defect M6 or M47 into a copy of
`Heald/Analysis.lean`; R6 or R7 then fails by `decide`.

Lean's parser places every edit (coordinator ruling R13). Before the
fixtures are made, the stage parses `Examples.lean` and five copies
whose R6 proof differs: a line comment in column 0 between `by` and
`decide`, a block comment there, `apply Eq.symm` then `decide`, `by` in
column 0 on the line after `:=`, and `by rfl`. Each edit replaces a
range that the parse gives: a whole declaration, its name or its value.
The error that `m6` or `m47` accepts must fall inside R6's or R7's
range. A fixture that changes R6's statement proves its own proposition,
and the `m6`, `m47` and `m_twin` copies prove each theorem with their own
`by decide`, so a `by rfl` proof of R6 still gives an `m6` copy that
fails by `decide`. Each fixture that replaces R6's proof must make the
same copy from every source. The fixtures that keep R6's proof also run
on the `apply Eq.symm` copy, and `m6` also runs on both comment copies
and on the `by rfl` copy.

Every parse reaches the fixtures and checks through one boundary,
`readParses` in `test/support/parse.ts`. Under the owner's scope ruling
R32 of 2026-12-15, the boundary trusts the pinned Lean's own description
of a file: it checks that the description is well formed and fits the
source text, but does not re-derive Lean's syntax tree, so a description
edited by hand into a different, geometrically valid parse is out of its
scope.

The same stage pins each statement against the approved appendix
(coordinator rulings R10 and R16). Lean also parses the appendix, and
copies of it with one edit each. From those spans, the committed file
and each of the five copies must hold the appendix's header and commands
byte for byte, each theorem only up to the `:=` of its proof. A copy whose
proof alone differs, such as one with `by` in column 0, must pin the same.
A copy with R6's statement reversed, weakened or given one more space,
or with another definition or one more command, must not.

What the gate leaves to review:

- The statement digest omits proofs. A helper that only a control's
  proof uses passes the reachability, axioms and kernel checks without
  changing `controls.txt`. It cannot weaken a statement, since the kernel checks
  every proof against its statement, so review of `Examples.lean` covers
  it.
- A change to `Examples.lean` meets two checks in the stage. The first
  compares each control's statement digest with `controls.txt`; a
  regenerated `controls.txt` satisfies it. The second pins the header,
  every definition and each theorem's statement, byte for byte, against
  the approved appendix in `docs/plans/2026-12-27-control-task.md`; regenerating
  `controls.txt` does not satisfy it. So only a proof edit passes both
  checks. A change to any control's statement or to a definition it
  names fails the pin, and goes back to the owner for approval before
  the appendix and `controls.txt` change with it.
- A matching edit to `controls-required.txt` passes the names check,
  but only together with matching edits to `theorems.txt`,
  `Heald/Axioms.lean` and `axioms-report.txt`, since the axioms checks
  read the controls' names from `controls-required.txt`. Review of those
  files catches it, as review of `axioms-report.txt` does.
- The owner's scope ruling of 2026-12-15: the controls and command
  fixtures must never pass a source they should fail. On a source they
  cannot handle they must fail closed with a message that gives the
  cause. A proof edit that only makes them fail closed is acceptable,
  since supporting every legal proof shape is out of scope.

A3n, the negative control for A4, is proved in
`Heald/Theorems/Tables.lean`. The coordinator checked the examples
that P-b1 added to the statements table in Lean on 2026-12-26.

The coordinator checked P-c's examples in Lean on 2026-12-26.
The productivity counterexample and the witness that meets both
theorems' hypotheses are proved outside the approved
controls, in
[`docs/plans/2026-12-26-pc-witnesses.lean`](../../../docs/plans/2026-12-26-pc-witnesses.lean),
whose header says how to check them.

The coordinator also checked in Lean the examples of the tasks below. The proofs
of those examples are in these files:

- T02b, P-a1, P-a2, P-b1, P-b2 and P-i2, checked on 2026-12-30:
  [`docs/plans/2026-12-30-dossier-witnesses.lean`](../../../docs/plans/2026-12-30-dossier-witnesses.lean)
- P-d, checked on 2026-12-27:
  [`docs/plans/2026-12-27-pd-witnesses.lean`](../../../docs/plans/2026-12-27-pd-witnesses.lean)
- P-e, checked on 2026-12-27:
  [`docs/plans/2026-12-27-pe-witnesses.lean`](../../../docs/plans/2026-12-27-pe-witnesses.lean)
- P-f, checked on 2026-12-28:
  [`docs/plans/2026-12-28-pf-witnesses.lean`](../../../docs/plans/2026-12-28-pf-witnesses.lean)

`bun run proofs` compiles the five files linked in this section and reads the
axioms of each example. Lean can discard an error inside a statement and prove
another statement in its place, and the check does not detect that. To see
what Lean proved, copy `proofs/heald/Heald/Theorems/Tables.lean` to a scratch
file, and put the example file in place of its last line. Write
`theorem shown` in place of `example` for the example in question, and add the
line `#print shown` directly after its proof. Then run `lake env lean` on the
scratch file in `proofs/heald`.

Some rows describe a faulty function, such as a `check` that keeps the lowered
rows in another order. Unless one of these files defines that function, what the
row says about it is an argument that Lean has not checked.

In the rows of P1, P1f, P1p, P2, and P3 in the table under "Statements," R
means the grammar `S -> a R`, `R -> ε` or `b`. The value of a sentence of this
grammar is its number of letters.

The controls that wait, and why:

- The controls for the C1 grammar of 8.1, the grammar of 14.2 and the
  reduced JSON grammar await their Lean definitions and then the owner's
  approval of their statements.

## Files

| File | What it holds |
| --- | --- |
| `approved-statements.json` | Each Statement block's index, header, line count and SHA-256. Commit `273371e` covers blocks 1 to 13. The owner approved blocks 14 and 15 later, on 2026-12-26. |
| `placement.json` | Each approved declaration's block, kind and module |
| `syntax-changes.md` | Every syntax-only change to the approved text, with its reason |
| `generated.txt` | Each constant Lean generated for an approved declaration or a listed theorem, by module and full name, with an owner where the name does not show it |
| `../theorems.txt` | The theorems the proof modules prove, the generated field accessors, then the controls |
| `../axioms-report.txt` | The axioms for each listed theorem, as reported by `#print axioms` |
| `../Heald/Examples.lean` | The fifteen kernel controls of design 10.8, with the approved text in the appendix of `docs/plans/2026-12-27-control-task.md` |
| `../Runner/Kernel.lean` | Eight kernel controls on the tables of two hand-written cases, with the approved text in C3 of `docs/plans/2026-12-27-t05b-runner-task.md` |
| `controls-required.txt` | The fifteen controls in appendix order, one fully qualified name per line, each under `Heald.Examples` |
| `../controls.txt` | Each of those fifteen with the SHA-256 of its statement's text, as `bun run proofs` regenerates it |
| `functions-required.txt` | The 65 executable definitions of the design's section 10 tables, one fully qualified name per line, in table order |
| `../functions.txt` | Each of those 65 with the SHA-256 of its text, as `bun run proofs` regenerates it |
| `../../tools/FunctionsCases.lean` | The controlled cases of the digest tool's fixtures, under `Heald.Cases`; nothing imports it |
| `README.md` | This file: the statements table, the prior art and the gap |

## Statements

Provenance labels are the skill's: published, derived, experimentally
checked, unresolved. No heald theorem is published as stated, since
each is about heald's own definitions; "Nearest published" names the
variant a source covers, as 10.8 gives it. Entry numbers refer to
`docs/prior-art.md`; "Mathlib note" is `docs/references/mathlib-cfg.md`.

Where 10.8 gives one separating example for a group of theorems, each
row cites it as the group's and says whether it separates that theorem
from a weaker or stronger variant. Where it does not, the row says "no
theorem-specific separating example yet". P-a1 adds examples with
distinct rule names for G2, G3 and G3c.

| Theorem | Block | Provenance | Nearest published (10.8) | Status | Separating example |
| --- | --- | --- | --- | --- | --- |
| `G1_bridge` | 3 | derived: [`G1_bridge_holds`](../Heald/Theorems/Bridge.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 7: `propext`, `Classical.choice`, `Quot.sound` | none; Mathlib defines `language` only (Mathlib note) | proved | Dropping alternative 2 of a 3-way choice loses a derivation for a string only that alternative accepts, even though the string still has a tree. It separates G1 from the variant requiring only the direction from derivations to trees. Adding a rule `n → ε` for a class node `n` gives a derivation of the empty string from `n`, where no tree accepts the empty string. It separates G1 from the variant requiring only the direction from trees to derivations. |
| `G1_language` | 3 | derived: [`G1_language_holds`](../Heald/Theorems/Bridge.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 8: `propext`, `Classical.choice`, `Quot.sound` | none; Mathlib defines `language` only (Mathlib note) | proved | Section 10.8 folds G1L into G1 and cites the dropped-alternative example for G1. When the choice is at the start, it separates G1L from the variant requiring only that language membership imply a tree at the start. Put `A = pure 0` first and `S = term {s}` second, and set the start to `S`. A translation that uses the first node's id as its start gives the language of `A`, which consists of the empty string alone. The language of `S` contains only `s`, and G1 still holds at each node. It separates G1L from the variant requiring only G1 at each node. |
| `G2_lower` | 3 | derived: [`G2_lower_holds`](../Heald/Theorems/Lowering.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 6: `propext`, `Classical.choice`, `Quot.sound` | none | proved | K10 will compare source and lowered derivations in TypeScript. Take the single rule `S = alt [pure 1, pure 1]`. A lowering that drops the second alternative preserves every string and value. It loses the tree `pick 1 unit`. For the single rule `S = pure 1` a lowering to `pure 2` preserves every tree and changes its value. |
| `G3_lower_wf` | 3 | derived: [`G3_lower_wf_holds`](../Heald/Theorems/Lowering.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 4: `propext`, `Quot.sound` | none | proved | Duplicate rule names break it, and H1 refuses them. Put rule `A` first and rule `S` second. Set the start to `S`. A lowering that starts at the first rule's root can keep every id distinct while giving the wrong start. |
| `G4_lift` | 3 | derived: [`G4_lift_holds`](../Heald/Theorems/Bridge.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 9: `propext`, `Classical.choice`, `Quot.sound` | none | proved | In [`Realized_unit`](../Heald/Examples.lean), the token type is unit, `kind` is constant at `a`, and the class `{b}` is unrealized. The kind string `b` has no token string (5.3). It separates this theorem from the variant without `Realized`. In [`Realized_identity`](../Heald/Examples.lean), the form is realized. The start `S` derives the one-kind string `a`, and the one-token string `a` has a tree there. This positive instance satisfies both G4 and the variant without `Realized`, so it does not separate them. |
| `G3c_lower_closed` | 11 | derived: [`G3c_lower_closed_holds`](../Heald/Theorems/Lowering.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 5: `propext`, `Quot.sound` | none | proved | With two rules named `A`, the second a reference to an undefined `B`, `shape` hides the reference and the lowering fails closure. With distinct names, control R5's grammar is closed. R2's grammar lacks only a referenced rule, and R3's lacks only its start rule. Both fail closure, so dropping either condition breaks the equivalence. |
| `A1_nullable` | 11 | derived: [`A1_nullable_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 10: `propext`, `Classical.choice`, `Quot.sound` | definition in entry 3, section 2; entry 1 | proved | K4: one round too few. It separates this theorem. With the single rule `S = map f (pure 0)`, `S` derives the empty string and a table stopped after one round misses it. This separates A1 from the variant requiring only that every marked node derive the empty string. With `S = ref S` as the only rule, `S` derives no string, and a table initialized to `true` keeps `S` marked. This separates A1 from the variant requiring only that every node deriving the empty string be marked. |
| `A2_productive` | 11 | derived: [`A2_productive_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 11: `propext`, `Classical.choice`, `Quot.sound` | none in the notes (provenance rows 2b and 2c) | proved | The A2 and A2r group's: K4, one round too few, separates this theorem. The group's other evidence, M19, a `reachableTable` mutant that ignores the productions of `ref` nodes (15.3), is reachability evidence for A2r and does not separate this theorem. With the single rule `S = map f (pure 0)`, a table stopped after one round misses that `S` is productive. This separates A2 from the variant requiring only that every marked node be productive. With `S = term {}` as the only rule, `productive` is false at `S`. A test that accepts every class marks `S`, which separates A2 from the variant requiring only that every productive node be marked. |
| `A2r_reachable` | 11 | derived: [`A2r_reachable_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 12: `propext`, `Classical.choice`, `Quot.sound` | none in the notes (provenance rows 2b and 2c) | proved | The group's: without `Closed`, the start `star f X` with no node `X` makes `X` reachable in Mathlib's sense while the table has no row for it (K4c). It separates this theorem from the variant without `Closed`. M19, a `reachableTable` mutant that ignores the productions of `ref` nodes (15.3), is the group's reachability evidence for this theorem. Take rules `S` and `U`, both `pure 0`, with start `S`. The form is closed and `U` is unreachable. A table that marks every node separates A2r from the variant requiring only that every reachable node be marked. |
| `A3_first_complete` | 11 | derived: [`A3_first_complete_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 13: `propext`, `Classical.choice`, `Quot.sound` | entry 3, section 2 | proved | The A3, A4 and A3n group's: `S -> A b`, `A -> ε \| a`. It separates this theorem from a FIRST that ignores nullable prefixes. |
| `A4_first_sound` | 11 | derived: [`A4_first_sound_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 14: `propext`, `Classical.choice`, `Quot.sound` | entry 3, section 2 | proved | The group's: `S -> a D`, `D -> b D`. It separates this theorem from the variant without `AllProductive`. In the lowered `S -> A b`, `A -> ε \| a`, the form is well formed, every node is productive, and `first` at `S` is `{a, b}`. This meets A4's hypotheses. |
| `A3n_first_needs_productive` | 11 | derived: [`A3n_first_needs_productive_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 15: `propext`, `Classical.choice`, `Quot.sound` | entry 3, section 2 | proved | The group's: `S -> a D`, `D -> b D`, which is this theorem's witness. |
| `I1_index` | 14 | derived: [`I1_index_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 16: `propext`, `Quot.sound` | None. The proof uses Lean's `List.find?_filter`. | proved | With two rows for one id, reversing the bucket gives the later row, whereas the table gives the first. A bucket of another hash misses the row. A bucket that keeps one row loses a match when two ids share a hash. The coordinator checked these examples in Lean on 2026-12-26. |
| `A5_follow` | 11 | derived: [`A5_follow_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 18: `propext`, `Classical.choice`, `Quot.sound` | entry 3, section 2 | proved | `S -> x A b \| y A c`, `A -> a \| ε`. Control `Closed_A5` covers closure. In the start `star f X` with no node `X`, end of input follows `X` (K4c). With `S = map f A` and `A` a terminal, end of input follows `A`. A table that never passes on what follows the whole misses it and can still satisfy the direction from the table to derivations. With `S = A b` and `A` the terminal `a`, only `b` follows `A`. A table that always passes on what follows the whole adds end of input and can still satisfy the direction from derivations to the table. Without `AllProductive`, take `S = a D` and `D = b D`. The table puts `b` after `a`, while the start derives no string of kinds. The form `S = A b` with `A` the terminal `a` is well formed, closed, wholly productive and has no left cycle, so it meets the hypotheses of A5 and A7 together. |
| `I2_repeat_stops` | 15 | derived: [`I2_repeat_stops_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 19: none | Mathlib's `Function.iterate_fixed` with `Function.iterate_add_apply` for its own iteration | proved | Starting at 0 with the step `n + 1`, one round gives 1 and two give 2. The second round changes the result, so dropping the fixed-point condition makes the claim false. Starting at 0 with the step `min (n + 1) 1`, one round and three rounds both give 1 and meet both conditions of I2. Zero rounds give 0, so taking `j = 1` and `k = 0` makes the claim false without `j ≤ k`. The coordinator checked these examples in Lean on 2026-12-26. |
| `A6_leftCycles_none` | 11 | derived: [`A6_leftCycles_none_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 22: `propext`, `Classical.choice`, `Quot.sound` | entry 10, section 4.3.3 (title only) | proved | The A6, A6s and A6c group's: `S -> A S x \| y`, `A -> ε`. It separates this theorem from a search that ignores nullable prefixes. |
| `A6s_leftCycles_sound` | 11 | derived: [`A6s_leftCycles_sound_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 20: `propext`, `Classical.choice`, `Quot.sound` | entry 10, section 4.3.3 (title only) | proved | The grammar `S -> A S x \| y` with `A -> ε` gives a cycle. Its reversal has the same nodes and fails to follow the left calls. A check that requires only the right nodes would accept the reversed cycle. |
| `A6c_leftCycles_cover` | 11 | derived: [`A6c_leftCycles_cover_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 21: `propext`, `Classical.choice`, `Quot.sound` | entry 10, section 4.3.3 (title only) | proved | `S -> S x \| T \| y`, `T -> T x \| z` gives two cycles. A search that stops at the first satisfies A6s and A6 but misses the group of `T`. |
| `A7_items` | 11 | derived: [`A7_items_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 17: `propext`, `Classical.choice`, `Quot.sound` | entry 12 (labels) | proved | A label over a nullable grammar. With `S = A b` and `A` matching only the empty input, a scan that stops after `A` gives `S` no item, while syntactic FIRST contains `b`. This separates A7 from the variant requiring only that each item stand for something. A label over `pure 0` shown as an item would stand for nothing, separating A7 from the variant requiring only the union. The well-formed, closed, productive form `S = A b` with `A` the terminal `a` has no left cycle and meets both A7's and A5's hypotheses. The proof leaves the hypothesis about left cycles unused. The owner approved the statement with that hypothesis, and `check` refuses grammars with left cycles. |
| `H1_check_ok` | 11 | derived: [`H1_check_ok_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 23: `propext`, `Classical.choice`, `Quot.sound` | entry 3: a table "if such a table exists" | proved | H1 itself shows that the accepted grammar `S -> a R`, `R -> ε \| b` is admissible. The group's other examples are `S -> a \| a b`, which `check` refuses, and a reference built by another rule set, which `check` refuses with R8 (K18). `S -> a \| b \| b \| a` is inadmissible. |
| `H1l_check_lowered` | 11 | derived: [`H1l_check_lowered_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 24: `propext`, `Classical.choice`, `Quot.sound` | entry 3: a table "if such a table exists" | proved | A `check` that keeps the lowered rows in another order accepts the same grammars and breaks H1l. |
| `H1c_check_closed` | 11 | derived: [`H1c_check_closed_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 25: `propext`, `Classical.choice`, `Quot.sound` | entry 3: a table "if such a table exists" | proved | Take a grammar with start `S` and no rules. Its lowering is not closed. Both later stages return empty lists. A `check` without its first stage would keep it. |
| `H2_refusals_hold` | 11 | derived: [`H2_refusals_hold_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 26: `propext`, `Classical.choice`, `Quot.sound` | none | proved | A `check` that adds a nonproductive refusal for `S` to every refusal list satisfies H2c, H2n and H2l but breaks H2. |
| `H2c_conflicts_complete` | 11 | derived: [`H2c_conflicts_complete_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 27: `propext`, `Classical.choice`, `Quot.sound` | none | proved | The group's `oneOf(pure(1), pure(2))` conflicts on end of input. A check that ignores end of input misses it. `S -> a \| b \| b \| a` gives pairs (0,3) and (1,2). A `check` that stops at the first conflict satisfies H1 and H2 but breaks H2c. `S -> [ab] \| [abc]` gives one pair with `a` and `b` shared. Reporting a single lookahead for that pair also breaks H2c. |
| `H2n_nonproductive_complete` | 11 | derived: [`H2n_nonproductive_complete_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 28: `propext`, `Classical.choice`, `Quot.sound` | none | proved | With `S -> a \| D` and `D` a sequence of two empty choices in `S`, three nodes are nonproductive. The sequence alone is reported. A `check` that looks only at rule roots misses all three because `S` is productive. |
| `H2l_leftRecursion_reported` | 11 | derived: [`H2l_leftRecursion_reported_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 29: `propext`, `Classical.choice`, `Quot.sound` | none | proved | In A6c's grammar a `check` that reports just one of the two cycles satisfies H1 and H2 but breaks H2l. |
| `H3_factorHint_sound` | 11 | derived: [`H3_factorHint_sound_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 30: `propext`, `Classical.choice`, `Quot.sound` | none | proved | The group's example gives no hint for alternatives beginning with different rules that share a FIRST terminal. For `S -> A c \| A d` with `A -> a`, the hint is `A`. With `A -> ε \| a` there is no hint. A rule that requires only a shared symbol would give a hint in both cases. |
| `H3k_hint_firstFirst` | 11 | derived: [`H3k_hint_firstFirst_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 31: `propext`, `Classical.choice`, `Quot.sound` | none | proved | The group's `zipRight(ref(A), pure(1))` against `zipRight(ref(A), pure(2))` with `A = pure(unit)` yields no hint (K15). H3's grammar with `A -> a` gives a first/first conflict with hint `A`, so the theorem's condition is met. A `conflictKind` that gives first/follow for two nonnullable alternatives satisfies H1 to H3 but breaks H3k. |
| `U1_unambiguous` | 12 | derived: [`U1_unambiguous_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 32: `propext`, `Classical.choice`, `Quot.sound` | entry 2 proves well-typed grammars unambiguous in its own type system; entry 10 NOT FOUND for LL(1) | proved | `S -> a \| a b` fails admissibility. For every kind function, each node has at most one tree for each word. This gives a counterexample to the converse of U1. The admissible grammar `S -> a R`, `R -> ε \| b` gives exactly one tree for `ab`. The grammars `S -> a \| a` and `S -> E*`, `E -> ε` both fail admissibility. The first gives two trees for `a`, and the second gives more than one tree for the empty word. These grammars show why U1 requires admissibility. |
| `P1_parse_not_stuck` | 12 | derived: [`P1_parse_not_stuck_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 34: `propext`, `Classical.choice`, `Quot.sound` | entry 3 (termination without fuel, for its own parser) | proved | For the grammar `pure(0)` on the empty input, the fuel is 2 and the parser takes both steps. With a fuel of 1 it is stuck. The planted fault M23 drops the `+ 2` from `fuelFor`, which leaves no fuel here. With a `Checked` value whose FIRST table contains `a` but whose lowering has no node to expand, the parser is stuck at the first step on `a`. `check` never returns that value. P1 is stated only for `Checked` values that `check` returns, and it would be false for this one. |
| `P1f_fuel` | 12 | derived: [`P1f_fuel_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 35: `propext`, `Classical.choice`, `Quot.sound` | entry 3 (termination without fuel, for its own parser) | proved | For R and the input `ab`, the fuel is 50. A run with 1 step is stuck, so P1f would be false without its bound. With any fuel from 50 up, the run gives the same tree and value as `parse`. If the parser gave a different tree when it had more fuel, it would satisfy P1 and not P1f. |
| `P1p_prefix_not_stuck` | 12 | derived: [`P1p_prefix_not_stuck_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 36: `propext`, `Classical.choice`, `Quot.sound` | entry 3 (termination without fuel, for its own parser) | proved | For R, `expectedNext` gives `a` before any token, and `b` and end of input after `a`. For the prefix `b` the answer is an error at position 0. P1's row describes a `Checked` value whose lowering has no nodes. With that value, `expectedNext` is stuck on `ab`. |
| `P2_parse_sound` | 12 | derived: [`P2_parse_sound_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 33: `propext`, `Classical.choice`, `Quot.sound` | entry 3 (sound and complete parsers), entry 5 | proved | For R, the value of `a` is 1 and the value of `ab` is 2. A parser that gives the right trees with one fixed value fails P2. A parser that answers `abb` with the tree of `ab` and that tree's value also fails P2, since the tree does not derive `abb`. |
| `P3_parse_complete` | 12 | derived: [`P3_parse_complete_holds`](../Heald/Theorems/Tables.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 37: `propext`, `Classical.choice`, `Quot.sound` | entry 3 (sound and complete parsers), entry 5 | proved | For R and `ab`, `parse` gives the tree of `ab`. P3 excludes a parser that refuses `ab`, even if it is sound, and one that accepts `ab` with a different tree, even if it recognizes the language. `parse` refuses the empty input and `b` at position 0, and `abb` at position 2. |
| `P4_parse_error` | 12 | unresolved | entry 11's correct-prefix discussion (no section found) | proposed | The P4 and P4k group's: input `xc` in 14.5. It separates this theorem. |
| `P4k_parse_error_kind` | 12 | unresolved | entry 11's correct-prefix discussion (no section found) | proposed | The group's: input `xc` in 14.5. Observation 2 gives diagnostic D1 at position 1, found `c`, with the expected set `{a, b}`: the position is before the end of the input and the set is not end of input alone, so this theorem fixes the kind as neither unexpected end nor trailing input. It exercises this theorem and separates it from a parser that reports `xc` as either. |
| `P5_expected_exact` | 12 | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | The P5 group's: 14.5. It separates this theorem from a FOLLOW-driven expected set. |
| `P5i_expected_items` | 12 | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | The group's examples do not target the items' union; no theorem-specific separating example yet. |
| `P5n_expected_items_nonempty` | 12 | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | The group's: a label over `ε` (8.4). It separates this theorem. |
| `P5t_expected_tokens` | 12 | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | The group's examples are over kinds; no theorem-specific separating example yet. |
| `P5v_expected_viable` | 12 | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | The group's: `S -> a b c` with an oracle bounded at length 2. It separates this theorem from viability judged by bounded members. |
| `P6_expected_error` | 12 | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | The group's: observation 3 of 14.5. After `xc`, an invalid prefix, heald's expected-next answers with the diagnostic of observation 2 in place of a set, the diagnostic the parser gives on `xc`. It exercises this theorem and separates it from an expected-next whose diagnostic differs from the parser's. |
| `L1_map_id` | 12 | unresolved | entry 8 (applicative laws); entry 7 (free applicative laws) | proposed | The L1 to L16 group's: L7 separates unordered from ordered choice. It does not separate this law; no theorem-specific separating example yet. |
| `L2_map_comp` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L3_seq_pure_left` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L4_seq_pure_right` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L5_seq_assoc` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L6_seq_map` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L7_alt_comm` | 12 | derived: [`L7_alt_comm_holds`](../Heald/Theorems/Laws.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 1: `propext`, `Classical.choice`, `Quot.sound` | entry 8; entry 7 | proved | The group's: L7 separates unordered from ordered choice; in a PEG the two orders can denote different languages (entry 13). The choice between `a` and `a b` separates L7 from the same law for ordered choice. The languages of `a \| a b` and `a b \| a` both contain the word `ab`. On the input `ab`, ordered choice reads only `a` with the first form, and `ab` with the second. |
| `L8_alt_assoc` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L9_alt_unit` | 12 | derived: [`L9_alt_unit_holds`](../Heald/Theorems/Laws.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 2: `propext`, `Classical.choice`, `Quot.sound` | entry 8; entry 7 | proved | For the class `a`, both sides contain the word `a`. With `pure 0` in place of the empty choice the law is false, since the choice then matches the empty word and `a` does not. |
| `L10_seq_alt_left` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L11_seq_alt_right` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L12_seq_fail` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L13_label` | 12 | derived: [`L13_label_holds`](../Heald/Theorems/Laws.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 3: `propext`, `Classical.choice`, `Quot.sound` | entry 8; entry 7 | proved | For the class `a`, both sides contain the word `a` with the value 1. If a `map` that adds 1 replaces the label, that word has the value 2, so the law is false for `map`. The label adds a node to the tree, so the law is also false for trees. |
| `L14_star` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L15_map_alt` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L16_seq_map_right` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |

A6s proves that each reported cycle follows left calls. The theorem
makes no claim about shortest length. The TypeScript test K8 checks
shortest length on families E and R.

## Prior art

Design section 10.9 compares heald with the verified LL(1) work in
`docs/prior-art.md`, as deep as the notes go:

- Lasser et al., ITP 2019 (entry 3): a verified LL(1) parser generator
  in Coq. heald takes its plan: prove the analysis sets right, then the
  table-driven parser sound and complete against a derivation
  semantics.
- Krishnaswami and Yallop, PLDI 2019 (entry 2): typed context-free
  expressions, proved unambiguous. heald takes unambiguity as a theorem
  to prove (U1).
- Edelmann et al., PLDI 2020 (entry 4): LL(1) parsing with derivatives,
  proved in Coq. heald computes the expected set from the part of the grammar
  that is still to be matched. The set contains the kinds that may come
  next, and an end-of-input mark if the input may end. P5 states that the set is
  exact, but has no proof yet. The authors of entry 4 do not claim exactness.

Every theorem that heald's proofs use, including those from Mathlib, is checked by
Lean's kernel. heald does not rely on any other published proof.

The fuel bound, the viability scan and the items table are heald's own.

## The gap between the model and the code

The theorems are about the Lean definitions. Design section 11.7 lists
what no proof covers and the check that covers it:

| Gap | Covered by |
| --- | --- |
| TypeScript Features functions against their Lean counterparts | The last stage of `bun run proofs` compares the whole TypeScript analysis with Lean on families E, R, and D, by whole lines. Nothing compares the parsers yet, since heald has no parser in TypeScript. That comparison is part of T06. The correspondence gate of design section 11 does not exist yet. The current bounded checks are K4 to K8, K10, K14, and O4. K6 checks that each follower seen in an oracle derivation of a short member appears in the TypeScript FOLLOW table, and would not find an extra entry there. K8 compares the lookaheads denoted by the items with the TypeScript FIRST table on grammars where its oracle finds no left cycle. |
| `indexTable` against I1's buckets | `test/domain/index-table.test.ts` compares lookup answers with `valueAt`, and K4 to K6 exercise them through the analyses. These checks give bounded evidence about answers. The bucket contents and order are established by reading the grouping loop in `src/domain/Checked.ts`. |
| Bounded unfolds where Lean recurses; persistent lists where Lean has `List` | the same checks. K12, the test that counts steps, is part of T06. |
| Fuel saturation at `Number.MAX_SAFE_INTEGER` in TypeScript | Nothing in `src/` relies on this yet, since heald has no parser there. The argument for T06 is that no run reaches nine quadrillion steps. |
| The class algebra of each instance against `Finset K` | tests of the laws in 5.3 for each instance, in `test/domain/terminal-algebra.test.ts` and `test/format/codePoints.test.ts`; accepted without a proof |
| The representatives instance's quotient argument (5.3) | `test/oracle/quotient.test.ts`; accepted without a proof |
| The cursor and its input errors, which Lean does not model | Format tests F1 to F4; accepted without a proof |
| `evaluate`'s work list against Lean's `seval` | Nothing in `src/` relies on this yet, since heald has no `evaluate`. K11, which compares values with those of the source oracle, is part of T06. |
| Typed references in the record form (5.2) | the TypeScript compiler; the cross-rule example of 5.2 in the catalog |
| Owners compared by identity in TypeScript and by number in Lean | R8 in both `check`s; the wire numbering (11.3); K18 |
| Sharing of empty trees | the last stage of `bun run proofs`, which compares the trees of both tables; the allocation count of K14b |
| Early stop for the empty-tree table | TypeScript's `epsilonTable` has stopped early since T04d2. The plan of T04d2 has an argument that two entries that pass the function's comparison are equal trees. That argument has no proof, and the owner accepted the claim without one. K14 gives bounded evidence: on families E and R it compares the table with the one after all `L + 1` rounds. |
| Fuel from the cursor's `bound` in place of the input length | Nothing in `src/` relies on this yet, since heald has no parser there. Cursors are internal and frozen (7.4). By theorem P1f, the parser gives the same result with more fuel than the input's length calls for. K17, which tests the fuel computed from `bound`, is part of T06. K21, which tests that no caller can supply a cursor, is part of T09, with its planted defects M80 and M81. |
| Immutability of a checked grammar | the builders' snapshots; K20, whose tests name the planted defects M73 to M79 except M75. M75 is a constructor that returns a node that is not frozen, and the test "K20 node freezing" in `test/domain/grammar.test.ts` fails on it; stated trust assumptions (11.7) |
| User functions are pure and total | assumption (5.6) |
| The Format layer, which Lean does not model | Format tests F1 to F4 and the other tests in `test/format`; accepted without a proof. Rendering has no code yet. |
| The wire readers and writers on both sides | Round-trip tests in `test/differential/families.test.ts` cover the TypeScript side. The Lean side has no round-trip test. `proofs/differential.sh` has cases that Lean's reader must refuse, and compares Lean's results with TypeScript's by whole lines. The oracle and catalog read TypeScript values directly. |
| Lean's compiler against Lean's kernel | trusted |
| Mathlib's definitions | trusted as the reference (owner ruling 1) |
| The JavaScript engine | trusted |
