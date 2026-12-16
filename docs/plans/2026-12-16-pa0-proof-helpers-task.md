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

## Input domain

- The tree at this task's commit, the pinned Lean 4.35.0 and Mathlib.
- A proof module is a file directly under `proofs/heald/Heald/Theorems`
  that the table names. A file there that the table does not name fails,
  as now. Files elsewhere under `Heald` keep today's rules unchanged.
- A helper is a declaration in a proof module whose head is `private
  theorem`, `private def` or `private inductive`, or a `mutual` group of
  `private theorem`s. Anything else is refused: `private abbrev`,
  `private instance`, `private noncomputable def`, `open`, `variable`,
  `section`, `attribute`, `set_option` and the rest. A later proof that
  needs one stops and asks.
- The sandbox runs only the three check commands, and has no network.
  Never touch `proofs/heald/.lake/packages`.

## Rulings

All are the coordinator's, under the plan the owner approved on
2026-12-16, and are settled.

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

### C2. The identity check accepts a helper by what Lean built

A constant passes as a helper when all of these hold:

- its module is a proof module, and its name is private to that module;
- it is not an axiom, an opaque constant, a quotient or unsafe;
- its name, read through the private prefix, is not equal to or under an
  approved declaration, a listed theorem or the attribute.

Every other rule of the identity check stays. A private constant under an
approved name must still be in `generated.txt`, so a helper cannot pass
for a generated lemma.

### C3. The commands check lists each helper

Each entry of the table in `modules.ts` lists its file's declarations in
order: a listed theorem with its proposition, or a helper by its head,
such as `private theorem mem_alt`. A `mutual` group is listed as its
members' heads. Lean's parse of the file must give the namespace, exactly
these declarations in this order, and the end, as `examplesDeclarations`
already does for the controls.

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
- the two boundary-review tests read the rewritten parse.

The tests that name the single laws module read the table instead, and
keep their assertions. No other test loosens.

The coordinator runs these in an isolated copy after the handoff. The
implementer adds a fixture or a unit test for each row and names it in
the handoff. Each new identity fixture is one more Lean probe, so use a
unit test where the row does not need Lean.

| Fact | Counterexample that must not pass |
| --- | --- |
| A helper cannot pass for a generated lemma. | `private theorem seval.extra_eq_1`; one named under a listed theorem. |
| A helper is a kernel-checked declaration. | A private axiom; a private `partial def`. |
| Helpers live only in proof modules. | The same helper in `Heald/Spec.lean`. |
| Nothing public is added. | `theorem extra_law`; a private inductive with `deriving DecidableEq`. |
| Each theorem proves its own proposition in its own module. | L7 stated as `True`; a theorem listed under another proof module. |
| The helper list is exact. | A helper not listed; a listed helper removed; two in another order. |
| No attribute acts from a proof module. | `@[simp]` on a helper; `@[csimp]` on a helper; `attribute [simp] mem_alt`. |
| A second proof module works, and is needed when listed. | A table of two modules passes on a matching copy; it fails with the second file missing, and with a third file present. |
| A `mutual` group is read member by member. | A group with one member that is not `private`. |

The passing twin of the first six rows is the real `Laws.lean` with
`mem_alt`.

## Rules

- Files that change: `proofs/tools/Identity.lean`, `proofs/check.sh`,
  `proofs/heald/Heald/Theorems/Laws.lean`, the five support files named
  in "Task", their tests, and the one committed parse. Never edit another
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
  session will follow them.
