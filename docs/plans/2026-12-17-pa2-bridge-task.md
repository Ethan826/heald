# P-a2: the bridge to Mathlib

## Task

Add the proof module `proofs/heald/Heald/Theorems/Bridge.lean` and
register it with the proofs check. It proves three approved statements
of `proofs/heald/Heald/Spec.lean`, each for a well-formed lowered form:

| Theorem | Proves | What it says |
| --- | --- | --- |
| `G1_bridge_holds` | `G1_bridge` | A node has a derivation tree for some tokens exactly when Mathlib's grammar derives their kinds from it. |
| `G1_language_holds` | `G1_language` | The same at the start node, in terms of Mathlib's `language`. |
| `G4_lift_holds` | `G4_lift` | When every kind in every class of the form is the kind of some token, each string of kinds that a node derives is the kinds of a token string with a tree. |

These are theorems about the Lean definitions. Their link to the
TypeScript is not here: the dossier's last table names the bounded
checks that compare TypeScript with Lean, the differential tests and the
correspondence gate. K10 compares two TypeScript pipelines.

Read AGENTS.md; `Lowered.lean`, `Mathlib.lean`, `Spec.lean` and
`Theorems/Lowering.lean` in `proofs/heald/Heald`; the header of
`proofs/tools/Identity.lean`; `test/support/proofs.ts`; the dossier's
README; task P-a1 (`docs/plans/2026-12-17-pa1-lowering-task.md`), which
added the last module the same way; and the skill `proof-dossier`.

### What the coordinator tried on 2026-12-17

The proofs are written. `docs/plans/2026-12-17-pa2-Bridge.lean` is the
whole module. In a complete copy of the repository with the changes
below, `bun run proofs`, `bun run check` and the tests passed. Lean
reports `propext`, `Classical.choice` and `Quot.sound` for each of the
three theorems, within the agreed set.

How the proofs go:

- A tree gives a derivation, by induction on the tree: each node takes
  one step by its own rule, and Mathlib's `Derives.append_left` and
  `append_right` put the parts side by side.
- A derivation gives a tree. Mathlib has no lemma that splits a
  derivation, so the proof keeps trees for a whole sentential form, a
  private relation `Forest`, back along the derivation one step at a
  time, from the end to the start (`Relation.ReflTransGen.head_induction_on`).
  A step back rebuilds one node's tree from the trees of its rule's
  output. Well-formedness makes the node's shape the one its rule came
  from.
- G1L is G1 at the start node, through `mem_language_iff`.
- G4: each step keeps every kind in the sentential form realized, since
  only the rules of class nodes write kinds. So the kinds can be given
  tokens, and G1 gives the tree.

## Input domain

- The statements are fixed. Change nothing in `Heald/Spec.lean` or in
  any module it imports.
- The worktree has Bun, `node_modules`, the Lean toolchain and every
  Lean dependency already built, and no network. Never touch
  `proofs/heald/.lake/packages`. `bun run proofs` rewrites `proofs/.tmp`
  and the `.lake/build` folders, which is expected.
- There is no `tl-test` here. Test with the three commands under "Done
  when". Never start two runs of `bun run proofs` at once. One took about
  five minutes in the trial.

## Rulings (coordinator, 2026-12-17; all settled)

### C1. The module is the given file

Copy `docs/plans/2026-12-17-pa2-Bridge.lean` to
`proofs/heald/Heald/Theorems/Bridge.lean` byte for byte, and show it with
`cmp` in the handoff. Lean has checked it, and the rows of C3 and the
parse of C4 depend on its exact text. If it fails to build, report Lean's
message and stop. A shorter proof or a different style is not a finding.
A false statement in a comment, or a helper that nothing uses, is one.

### C2. Where the module is registered

The three theorems go in the order G1, G1L, G4, after G2 and before
`Heald.Admissible.sound`, in every list:

| File | Change |
| --- | --- |
| `test/support/proofs.ts` | a third entry in `proofModules`: module `Heald.Theorems.Bridge`, imports `["Heald.Theorems.Lowering"]`, and all 25 declarations in file order: `Forest` as a `private inductive`, `Realizable` as a `private def`, the other 20 helpers as `private theorem`, and the three theorems |
| `proofs/tools/Identity.lean` | a third entry in its own `proofModules`, with the three theorems |
| `proofs/heald/Heald.lean` | `import Heald.Theorems.Bridge` after `Lowering` |
| `proofs/heald/theorems.txt` | three names |
| `proofs/heald/Heald/Axioms.lean` | three `#print axioms` commands |
| `proofs/heald/axioms-report.txt` | three entries, each with `propext`, `Classical.choice` and `Quot.sound` |
| `test/docs/axioms.test.ts` | three names in the written-out list |
| `proofs/check.sh` | 32 theorems in `gate_ok` and in the header comment that quotes it |
| `test/docs/boundary-review.test.ts` | 18 committed parses in place of 17, in the title and the count |

### C3. Constants that Lean generates

Add the 18 rows of the appendix to
`proofs/heald/dossier/generated.txt`, and keep the file sorted by code
point. Seventeen are equation lemmas and case splitters that Lean makes
for the approved `Shape.rules`. One, `Heald.G1_bridge_holds.match_1_1`,
is under a listed theorem of this module, which owner ruling R18(2)
allows. If the check names any other constant, report it and stop.

### C4. Committed parses

In `test/docs/fixtures/boundary/parsed/`:

- `Root.json`: the header's range ends on line 11 in place of 10.
- `Axioms.json`: three new entries after the one on line 7, with the
  ranges `[8,0,8,35]`, `[9,0,9,37]` and `[10,0,10,33]`. Every entry after
  them moves down three lines. Keep the file on one line.
- `Theorems_Bridge.json`: do not write it. The first run of
  `bun run proofs` writes it and fails once, saying that it was missing.
  Review that file, then run the command again. Until the file exists,
  two tests of `boundary-review.test.ts` fail, so the final
  `bun run test` comes after it.

The check compares all three with Lean's own output byte for byte, so a
slip fails there. If a file must be deleted to be written again, list it
in the handoff and stop.

### C5. A fixture whose premise the new rows break

The identity check's fixture `unlinked_shape` lists
`Heald.instDecidableEqNodeId` with the owner `Heald.Shape`, and must fail
because nothing links the two. C3's rows include the equation lemmas of
`Heald.Shape.rules`, listed without an owner under `Heald.Shape`, and they
do refer to `instDecidableEqNodeId`. So the check now accepts that row, as
its rule says it should, and the fixture passes and stops the run. The
coordinator saw this in the trial.

The owner approved on 2026-12-17 moving the fixture to the owner
`Heald.Prod`, a structure in the same layer with a `NodeId` field. None of
the 17 rows under `Heald.Prod` refers to the instance, and the fixture then
fails with its own message, as the trial showed. Rename it `unlinked_prod`
everywhere: its entry in `test/support/identity.ts`, the list
`generated_fixtures` and its expected message in `proofs/check.sh`, and
"(Item, Shape, seval)" in the message that summarizes the fixtures. Change
nothing else in any fixture.

Also retitle the test at about line 1605 of `test/docs/statements.test.ts`,
"fails when Heald.lean imports the two proof modules in the other order".
It exchanges the appended module's import with the last real module's.
Its assertions stay.

### C6. Comments and the dossier

Correct every comment, message and test title that the change makes
false. Where prose counts the theorems that proof modules prove, as "the
six" or "three laws and three lowering theorems", say it without the
count, such as "the theorems the proof modules prove", so the next module
makes nothing false. The totals of 32 theorems in `check.sh` stay as
numbers, since the gate prints them. That covers `proofs/check.sh`,
`proofs/tools/Identity.lean`, `test/support/axioms.ts`,
`test/support/modules.ts` and `test/docs/axioms.test.ts`.

In `proofs/heald/dossier/README.md`:

- The opening section says that P-a2 proved G1, G1L and G4 in
  `Heald/Theorems/Bridge.lean`, and that the report holds the proved
  theorems on lines 1 to 9, the accessors on lines 10 to 18 and the
  controls on lines 19 to 32.
- A paragraph gives the axioms of the three new theorems and where they
  come from, traced by the coordinator with `#print axioms` on 2026-12-17: the
  definitions the statements use, `toCFG` and `Shape.rules`, already
  depend on all three, since a class expands to rules through `Finset`
  and choice decides equality there. So do Mathlib's
  `Derives.append_left` and `mem_language_iff`, and a `cases` on a
  `Valid` hypothesis, as in P-a1.
- "Generated field accessors": the accessors move to report lines 10 to
  18, and the text gives the number of proved rows without tying it to a
  count elsewhere.
- The rows of `G1_bridge`, `G1_language` and `G4_lift` become derived and
  proved, in the form of G2's row, with report lines 7, 8 and 9. Their
  examples stay, and each row gains one:
  - `G1_bridge`: a translation that adds a rule `n → ε` for a class node
    `n` derives the empty string from `n`, which no tree has. It separates
    the direction from derivations to trees, which the existing example of
    a dropped alternative does not.
  - `G1_language`: rules `A = pure 0` then `S = term {s}`, with start `S`.
    A Mathlib grammar whose start is the first node's id gives the language
    of `A`, the empty string alone, in place of `s`, while G1 at each node
    still holds.
  - `G4_lift`: the control `Realized_identity` in `Heald/Examples.lean` is
    a realized form, and `Realized_unit` one that is not, the unit type of
    the existing example. A positive instance: in `Realized_identity`'s
    form, the start `S` derives the kinds `a`, and the token `a` has a
    tree there.
- The file table's rows for `theorems.txt` and `axioms-report.txt` say
  what they hold without a count of proved theorems.

The coordinator reviews the dossier's new prose with the skill
`humanized-prose-review` after the handoff, as in T03a. The implementer
needs only `bun run prose` to pass.

## Not here

- The analysis theorems A1 to A7, and every theorem about `check` and the
  parser.
- L8, or any other law.
- `src/`, the design, AGENTS.md, the vendored files and the lint
  configuration. The coordinator updates AGENTS.md at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| Each theorem proves the approved statement itself. | The identity check compares the type with the named proposition as an expression. |
| No proof has a gap. | Every run makes the axioms report again and fails if it lists `sorryAx`. |
| The approved definitions are unchanged. | The digests in `functions.txt` and the statements test. |
| Every constant that Lean generates and that needs a row is listed. | The identity check, with the rows of C3. It accepts a private helper and what Lean generates under it, which need no row. |
| The module declares the listed declarations and no others at its top level. | The command check, against `test/support/proofs.ts`. |
| The module is the given file. | `cmp` on the two files. |

After the handoff the coordinator makes these faults in a copy, one at a
time, and requires the stated check to fail:

- one proof replaced by `sorry`: the placeholder scan of the sources. The
  existing fixture `lake-sorry` already shows the other guard, a report
  that lists `sorryAx`;
- one theorem stated as its proposition unfolded, which Lean treats as the
  same type: the identity check, which compares expressions;
- one row of C3 removed: the identity check fails on that constant;
- an extra `private theorem` with a new name, in the module alone: the
  command check, while the identity check accepts it. A whole run stops
  first at the parse comparison, so the coordinator runs the command check
  alone, after writing every probe's parse, as in P-a1's trial, and
  requires a finding about a declaration;
- a blank line appended to the module: it still builds, and `cmp` fails;
- each of the three theorems' entries left out of each table in turn: the
  check that reads that table;
- in `toCFG`, the initial symbol taken as the first node's id: the module
  built alone fails in the proof of G1L, and the statements test, which
  compares each approved module with the design's text, fails;
- in `Shape.rules`, the `alt` case giving only the first alternative's
  rule: the module built alone fails in the proofs of both directions of
  G1, and the statements test fails. That fault falsifies only the
  direction from trees to derivations; the failure of the other direction
  shows only that its proof reads the rule.

The coordinator tried the last two on 2026-12-17, with those results.
Neither definition is in `functions.txt`, which lists only executable
ones.

A missing run of these is not a finding against the implementer.

## Task review

Codex reviewed the first version at `a9c0211` (`mxs7lon2-fvz5x4`). It
built the given module and found nothing wrong in the proofs.
- F1: the doc comment of `Realizable` no longer claims more than it
  defines.
- F2: the command check runs alone for the extra helper.
- F3: each dossier row gains an example with distinct names.
- F4: the checks table and the faults are exact, with `cmp`.
- F5: the coordinator runs the prose review of the dossier.
- F6: the task names the checks that compare TypeScript with Lean.
- F7: the test title about the order of imports is added to C6.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in C2, C4, C5 and C6.

## Done when

- `bun run check`, `bun run proofs` and then `bun run test`, exactly as
  written, pass. The last `bun run test` runs after the last
  `bun run proofs`.
- The handoff gives the result of `cmp` on the module and the given file,
  lists every file changed, and reports anything in C2 to C6 that did not
  hold as written.

## Appendix: the rows of C3

```text
Heald.Theorems.Bridge Heald.G1_bridge_holds.match_1_1
Heald.Theorems.Bridge Heald.Shape.rules.eq_1
Heald.Theorems.Bridge Heald.Shape.rules.eq_2
Heald.Theorems.Bridge Heald.Shape.rules.eq_3
Heald.Theorems.Bridge Heald.Shape.rules.eq_4
Heald.Theorems.Bridge Heald.Shape.rules.eq_5
Heald.Theorems.Bridge Heald.Shape.rules.eq_6
Heald.Theorems.Bridge Heald.Shape.rules.eq_7
Heald.Theorems.Bridge Heald.Shape.rules.eq_8
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_1
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_2
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_3
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_4
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_5
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_6
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_7
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.eq_8
Heald.Theorems.Bridge _private.Heald.Theorems.Bridge.0.Heald.Shape.rules.match_1.splitter
```
