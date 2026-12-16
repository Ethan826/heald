# P-a0: let the proofs check accept new proofs and their helper lemmas

## Task

The proofs check accepts exactly three proved theorems, the laws L7, L9
and L13, all in `Heald/Theorems/Laws.lean`. It refuses every other
theorem, every helper lemma and every other file of proofs. The next
proofs (G1 to G3, G3c and G4) need all three, so this task widens the
check first. It proves nothing new.

Make three changes:
1. one table of proof modules in place of the single laws module (C1);
2. a rule for private helpers (C2, C3);
3. the first helper, in `Laws.lean`, so that the rule runs on real code
   (C4).

Read AGENTS.md; `proofs/tools/Identity.lean`; `test/support/identity.ts`,
`modules.ts`, `axioms.ts`, `commands.ts` and `lean.ts`; steps 5 to 8 of
the header of `proofs/check.sh`, and its `identity_message`; and the
skills `proof-dossier` and `gate-integrity`.

### Why a helper is safe, and what still has to be refused

Lean's kernel checks every helper, and the axioms report covers whatever
a theorem rests on. The identity check compares each theorem's type with
the constant that names its proposition, so no helper can change what a
theorem says. What a helper could still do is hide: pass for an approved
declaration, or for a constant Lean generated. An attribute on it could
also act outside its own file. The rules below refuse those.

### What the coordinator tried on 2026-12-16

In a copy of the tree, on a full build:

- The argument that L7 and L9 both repeat (`have key`) became one
  `private theorem mem_alt`. All three laws still build, and the
  regenerated axioms report equals the committed one byte for byte.
- That helper adds one constant to the build,
  `_private.Heald.Theorems.Laws.0.Heald.mem_alt`. The 25 rows of
  `generated.txt` for `Laws.lean` stay the same.
- Today's identity check refuses the helper: "not approved, the
  attribute, a law or in generated.txt".
- A prototype of C2 accepts a private theorem, a private definition and a
  private inductive relation, with everything Lean generates for them. It
  refuses a private axiom, a private `partial def` (Lean makes it
  opaque), a private theorem named `seval.extra_eq_1`, a public theorem,
  and the public instances that `deriving DecidableEq` makes.
- `bun run test` then fails in two tests only, both reading the
  committed parse `Theorems_Laws.json`, which C4 rewrites.
- A module that uses `lowerExpr` gets public constants such as
  `Heald.lowerExpr.eq_1`. They are under an approved name, so
  `generated.txt` lists them as it does now. This task adds none.
- A fact about `lowerExpr` and `lowerAlts` together was proved with no
  `mutual` group, through the induction principle Lean makes for the two,
  `lowerExpr.mutual_induct`. So helpers need no `mutual`.

## Input domain

- The tree at this task's commit, the pinned Lean 4.35.0 and Mathlib.
- A proof module is a file directly under `proofs/heald/Heald/Theorems`
  that the table names. A file there that the table does not name fails,
  as now. Files elsewhere under `Heald` keep today's rules unchanged.
- A helper is a declaration in a proof module whose head is `private
  theorem`, `private def` or `private inductive`. Anything else is
  refused: `mutual`, `private abbrev`, `private instance`, `private
  noncomputable def`, `open`, `variable`, `section`, `attribute`,
  `set_option` and the rest. A later proof that needs one stops and asks.
- The worktree has the Lean toolchain, Bun, `node_modules` and Mathlib's
  compiled files, with every dependency already built. The sandbox runs
  only the three check commands, and has no network. `bun run proofs`
  writes `proofs/.tmp` and rebuilds the `.lake/build` of `proofs/heald`
  and of the gate's fixture projects. Those writes are expected. Never
  touch `proofs/heald/.lake/packages`.

## Rulings

All are the coordinator's and are settled. On 2026-12-16 the owner
approved the six-session plan that this task opens, and then this task
with its first helper, `mem_alt`. `mem_alt` states nothing new: it is the
`have key` that L7 and L9 each prove today, word for word.

### C1. One table of proof modules on each side

`modules.ts` and `Identity.lean` each hold a list of proof modules in
import order. Each entry has the module, its imports, and its theorems
with the proposition each proves. The two lists stay separate, as the
two lists of laws are now, so that one mistake does not hide in both.
Today each list has one entry, `Heald.Theorems.Laws`.

Everything that names the laws module reads the table: the root module's
imports, the allowed files, the commands plan, `theoremNames` in
`axioms.ts`, the probes of the commands stage, and the identity check.
Each theorem must be in the module its entry names.

The TypeScript table goes in a new file, `test/support/proofs.ts`, which
imports nothing. `modules.ts` already imports `axioms.ts`, so a table in
`modules.ts` would make a cycle.

`HealdIdentity.run` takes the table as an argument whose default is the
real one, as it takes `accessors` now, so a fixture can pass another.

### C2. The identity check accepts a helper by what Lean built

A constant passes as a helper when all of these hold:

- its module is a proof module, and its name is private to that module;
- it is not an axiom, an opaque constant, a quotient or unsafe;
- its name, read through the private prefix, is not equal to or under an
  approved declaration, a listed theorem or the attribute.

Every other rule of the identity check stays. A private constant under an
approved name must still be in `generated.txt`. That alone would let in a
hand-written one that someone also adds to `generated.txt`; C3 closes
that.

### C3. The commands check lists each helper

Each entry of the table in `proofs.ts` lists its file's declarations in
order: a listed theorem with its proposition, or a helper by its head,
such as `private theorem mem_alt`. Lean's parse of the file must give the
namespace, exactly these declarations in this order, and the end, as
`examplesDeclarations` already does for the controls.

The table itself is checked: a helper's name must not be equal to or
under an approved declaration, a listed theorem or the attribute, name
part by name part. Everything written by hand in a proof module is in the
table, so a hand-written `seval.extra_eq_1` fails even with a matching
row in `generated.txt`.

A doc comment may come before a head. Nothing else may, so an attribute
such as `@[simp]` or `@[csimp]` on a helper or a listed theorem fails.

So a helper is seen twice: by its source here, and by its constants in
C2.

### C4. The first helper

In `Laws.lean`, L7 and L9 use one `private theorem mem_alt` in place of
their two copies of `key`. No statement changes. Rewrite
`test/docs/fixtures/boundary/parsed/Theorems_Laws.json` to Lean's parse
of the new file. `theorems.txt`, `Heald/Axioms.lean`,
`axioms-report.txt`, `functions.txt`, `controls.txt`, `generated.txt` and
the other parses do not change.

### C5. What this check does not do

It does not refuse a helper that no theorem uses. Such a helper is dead
code, which review finds, and it cannot weaken a proof. Say so in the
header of `Identity.lean`.

## Tests

Two existing tests change, because they pin the rule this task replaces:

- the identity fixture `private_eq_1` adds `private theorem extra_eq_1`,
  which C2 now accepts as a helper. It becomes `private theorem
  seval.extra_eq_1`, and must still fail. Its purpose, a hand-written
  lemma that looks generated, is unchanged;
- the two boundary-review tests read the rewritten parse;
- in `statements.test.ts`, `lawsCommands` leaves out a `private theorem`,
  and the `open` test pins the old command number. Both take account of
  the helper and keep what they assert;
- `identity.test.ts` pins nine source fixtures. It pins the new list.

The tests that name the single laws module read the table instead, and
keep their assertions. The written-out list of 26 names in
`axioms.test.ts` stays as it is. No other test loosens.

Each counterexample must fail at the check its row names, with that
check's own message. An earlier failure, such as a forbidden word, a
missing import or a stale parse, does not count. So:

- C2's rule is a function of one constant and the table. One new Lean
  probe, `helper_rows`, calls it on constants written out as data, one
  row each, and fails on every row whose answer is wrong, as
  `cases_refused` does. This reaches the kinds and modules that a source
  file cannot.
- The rows on source text are unit tests on synthetic parses, with no
  Lean.

The implementer adds these and names each in the handoff. The coordinator
then breaks each rule in an isolated copy and records the results. A
missing mutant run is not a finding against the implementer.

| Fact | Checked by | Must fail | Must pass |
| --- | --- | --- | --- |
| A helper is an ordinary kernel-checked constant. | `helper_rows` | an axiom, an opaque constant, a quotient, an unsafe definition | a theorem, a definition, an inductive with its constructor and recursor |
| A helper is private to its own proof module. | `helper_rows` | the same constant in `Heald.Spec`; a public name; a private prefix that names another module | the same constant in a proof module |
| A helper cannot have a protected name. | `helper_rows`; the table's check | the name of an approved declaration, of a listed theorem or of the attribute; a name under each | `sevalExtra`, which only shares letters with `seval` |
| A hand-written lemma cannot pass as generated. | the table's check | `private theorem seval.extra_eq_1` in the table, with a row in `generated.txt` | |
| No unlisted public constant is added. | identity fixtures | `theorem extra_law`; a private inductive with `deriving DecidableEq` | one fixture with a private definition, a private inductive and an unused helper |
| Each theorem proves its own proposition in its own module. | identity fixtures | L7 as `True`; L7 unfolded; a table that places L7 in another module | the twin |
| The helper list is exact. | unit test | one more helper; one fewer; two exchanged | the committed file |
| Nothing but a doc comment comes before a head. | unit test | `@[simp]` and `@[csimp]` on a helper and on a listed theorem; the command `attribute [simp] mem_alt`; a `mutual` group | a helper with a doc comment |
| A second proof module works, and is needed when listed. | unit test, with a two-module table and matching sources | the second file missing; a third file; its import missing from `Heald.lean`; the two imports exchanged | the matching sources |

Each real module is checked end to end when it lands. For this task that
is `Laws.lean` with `mem_alt`, on the full `bun run proofs`.

## Task review

Codex reviewed the first version at `695be45` (`mxqlnawl-xxvnff`) and
asked for changes:
- F1: helpers may not use `mutual`, so `Commands.lean` and its reader do
  not change. The coordinator proved a joint fact without one.
- F2: C3 checks the table's names, so a matching row in `generated.txt`
  no longer lets a hand-written lemma in. The row on public constants now
  says "unlisted".
- F3, F4: each row names the check it must reach, and has passing cases.
- F5: the table has its own file, which imports nothing.
- F6: "Tests" lists both other tests that change.
- F7: the second module is a unit test here, and the 26 stays. The
  handoff says what the next task changes to add a real one.
- F8: "Rulings" cites the approval, and the Input domain says what is
  built and writable.

## Rules

- Files that change: `proofs/tools/Identity.lean`, `proofs/check.sh`,
  `proofs/heald/Heald/Theorems/Laws.lean`, `test/support/proofs.ts`
  (new), the five support files named in "Task", their tests, and the one
  committed parse. Never edit another
  file under `proofs/heald`, or a vendored file.
- Remove no probe, fixture or check.
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, with 26 theorems in the report as before.
- The headers of `Identity.lean` and `proofs/check.sh` describe the new
  rules.
- The handoff names what catches each row of the table, and the steps
  that add a proof module with one theorem and one helper, as the next
  session will follow them: both tables, the import, the theorem and
  axioms files, the report, the new parse, and every count that pins 26
  theorems or 16 parses.
