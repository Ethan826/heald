# P-a1: the first proofs about the lowering

## Task

Add the proof module `proofs/heald/Heald/Theorems/Lowering.lean` and
register it with the proofs check. It proves three approved statements
of `proofs/heald/Heald/Spec.lean`, all for rule sets with distinct names:

| Theorem | Proves | What it says |
| --- | --- | --- |
| `G3_lower_wf_holds` | `G3_lower_wf` | The lowering gives every node its own id, and starts at the start rule's root. |
| `G3c_lower_closed_holds` | `G3c_lower_closed` | The lowering is closed exactly when the start rule and every rule that a reference names are defined. |
| `G2_lower_holds` | `G2_lower` | A rule and its lowered root have the same derivation trees for the same tokens, and each tree has the same value in both. |

These are theorems about the Lean definitions. `lower` in TypeScript
comes with T04, whose check K10 compares the two sides there.

Read AGENTS.md; `Grammar.lean`, `Lowered.lean`, `Spec.lean` and
`Theorems/Laws.lean` in `proofs/heald/Heald`; the header of
`proofs/tools/Identity.lean`; `test/support/proofs.ts`; the dossier's
README; and the skill `proof-dossier`.

### What the coordinator tried on 2026-12-17

The proofs are written. `docs/plans/2026-12-17-pa1-Lowering.lean` is the
whole module, with 17 helpers and the three theorems. In a complete copy
of the repository with the changes below, `bun run proofs` passed, as did
the tests. Lean reports these axioms, all within the agreed set:

- G3 and G3c: `propext` and `Quot.sound`.
- G2: `propext`, `Classical.choice` and `Quot.sound`.

How the proofs go:

- G3: every node id under a path has that path as a prefix, so two
  children of one node never share an id. Two rules never share one
  either, because an id holds its rule's name.
- G3c: every node that a production names is in the same rule's lowering,
  or is the root of a rule that a reference names.
- G2: by induction on the size of the tree, at every node whose
  expression's nodes are all in the lowering. A reference to an undefined
  rule derives nothing on either side.

## Input domain

- The statements are fixed. Change nothing in `Heald/Spec.lean` or in
  any module it imports.
- The worktree has Bun, `node_modules`, the Lean toolchain and every
  Lean dependency already built, and no network. Never touch
  `proofs/heald/.lake/packages`. `bun run proofs` rewrites `proofs/.tmp`
  and the `.lake/build` folders, which is expected.
- There is no `tl-test` here. Test with the three commands under "Done
  when". Never start two runs of `bun run proofs` at once. One took
  about six minutes in the trial.

## Rulings (coordinator, 2026-12-17; all settled)

### C1. The module is the given file

Copy `docs/plans/2026-12-17-pa1-Lowering.lean` to
`proofs/heald/Heald/Theorems/Lowering.lean` byte for byte. Lean has
checked it, and the rows of C3 and the parse of C4 depend on its exact
text. If it fails to build, report Lean's message and stop. A shorter
proof or a different style is not a finding. A false statement in a
comment, or a helper that nothing uses, is one.

### C2. Where the module is registered

The three theorems go in the order G3, G3c, G2, after L13 and before
`Heald.Admissible.sound`, in every list:

| File | Change |
| --- | --- |
| `test/support/proofs.ts` | a second entry in `proofModules`: module `Heald.Theorems.Lowering`, imports `["Heald.Theorems.Laws"]`, and all 20 declarations in file order, the helper `At` as a `private def` and the other 16 as `private theorem` |
| `proofs/tools/Identity.lean` | a second entry in its own `proofModules`, with the three theorems |
| `proofs/heald/Heald.lean` | `import Heald.Theorems.Lowering` after `Laws` |
| `proofs/heald/theorems.txt` | three names |
| `proofs/heald/Heald/Axioms.lean` | three `#print axioms` commands |
| `proofs/heald/axioms-report.txt` | three entries, with the axioms given above |
| `test/docs/axioms.test.ts` | three names in the written-out list |
| `proofs/check.sh` | `gate_ok` says 29 theorems |
| `test/docs/boundary-review.test.ts` | 17 committed parses in place of 16, in the title and the count |

### C3. Constants that Lean generates

Add the 59 rows of the appendix to
`proofs/heald/dossier/generated.txt`, and keep the file sorted by code
point. All of them are equation lemmas, case splitters and induction
principles that Lean makes for approved definitions. If the check names
any other constant, report it and stop.

### C4. Committed parses

In `test/docs/fixtures/boundary/parsed/`:

- `Root.json`: the header's range ends on line 10 in place of 9.
- `Axioms.json`: three new entries after the one on line 4, with the
  ranges `[5,0,5,37]`, `[6,0,6,42]` and `[7,0,7,34]`. Every entry after
  them moves down three lines. Keep the file on one line.
- `Theorems_Lowering.json`: do not write it. The first run of
  `bun run proofs` writes it and fails once, saying that it was missing.
  Run the command again.

The check compares all three with Lean's own output byte for byte, so a
slip fails there. If a file must be deleted to be written again, list it
in the handoff and stop.

### C5. Comments and the dossier

Correct every comment, message and test title that the change makes
false:

- "twenty-six" and "three laws" in `proofs/check.sh`,
  `test/support/axioms.ts`, `test/support/modules.ts` and
  `test/docs/axioms.test.ts`. There are now 29 theorems: six that proof
  modules prove, nine accessors and fourteen controls.
- The sentences in `check.sh` and the header of `Identity.lean` that say
  the table has one module.

In `proofs/heald/dossier/README.md`:

- The opening section says which task proved what, and that the report
  holds the six proved theorems on lines 1 to 6, the accessors on lines 7
  to 15 and the controls on lines 16 to 29. Its sentence on the axioms of
  each law keeps to the laws. One sentence gives the axioms of the three
  new theorems.
- The rows of `G2_lower`, `G3_lower_wf` and `G3c_lower_closed` become
  derived and proved, in the form of L7's row, with report lines 6, 4
  and 5. Their separating examples stay.
- The file table's rows for `theorems.txt` and `axioms-report.txt` are
  corrected.

## Not here

- G1, G1L and G4, which P-a2 proves.
- L8, or any other law.
- `src/`, the design, AGENTS.md, the vendored files and the lint
  configuration. The coordinator updates AGENTS.md at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| Each theorem proves the approved statement itself. | The identity check compares the type with the named proposition as an expression. |
| No proof has a gap. | Every run makes the axioms report again and fails if it lists `sorryAx`. |
| The approved definitions are unchanged. | The digests in `functions.txt` and the statements test. |
| Nothing else is declared. | The identity check, with the rows of C3. |

After the handoff the coordinator makes these faults in a copy, one at a
time, and requires the stated check to fail:

- one proof replaced by `sorry`: the placeholder check;
- one theorem stated as its proposition unfolded: the identity check;
- one row of C3 removed: the identity check fails on that constant;
- the new theorem left out of each table in turn: the check that reads
  that table;
- `lowerExpr` giving a sequence the children `1` and `0` in place of `0`
  and `1`: the digest check, and the build of G2's proof when that module
  is built alone.

A missing run of these is not a finding against the implementer.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in C2, C4 and C5.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff confirms that the module equals the given file, lists every
  file changed, and reports anything in C2 to C5 that did not hold as
  written.

## Appendix: the rows of C3

```text
Heald.Theorems.Lowering Heald.Grammar.lookup.eq_1
Heald.Theorems.Lowering Heald.Lowered.shape.eq_1
Heald.Theorems.Lowering Heald.Shape.prods.eq_1
Heald.Theorems.Lowering Heald.Shape.prods.eq_2
Heald.Theorems.Lowering Heald.Shape.prods.eq_3
Heald.Theorems.Lowering Heald.Shape.prods.eq_4
Heald.Theorems.Lowering Heald.Shape.prods.eq_5
Heald.Theorems.Lowering Heald.Shape.prods.eq_6
Heald.Theorems.Lowering Heald.Shape.prods.eq_7
Heald.Theorems.Lowering Heald.Shape.prods.eq_8
Heald.Theorems.Lowering Heald.eval.eq_1
Heald.Theorems.Lowering Heald.eval.eq_2
Heald.Theorems.Lowering Heald.eval.eq_3
Heald.Theorems.Lowering Heald.eval.eq_4
Heald.Theorems.Lowering Heald.eval.eq_5
Heald.Theorems.Lowering Heald.eval.eq_6
Heald.Theorems.Lowering Heald.lowerAlts.eq_1
Heald.Theorems.Lowering Heald.lowerAlts.eq_2
Heald.Theorems.Lowering Heald.lowerAlts.eq_def
Heald.Theorems.Lowering Heald.lowerAlts.induct
Heald.Theorems.Lowering Heald.lowerExpr.eq_1
Heald.Theorems.Lowering Heald.lowerExpr.eq_2
Heald.Theorems.Lowering Heald.lowerExpr.eq_3
Heald.Theorems.Lowering Heald.lowerExpr.eq_4
Heald.Theorems.Lowering Heald.lowerExpr.eq_5
Heald.Theorems.Lowering Heald.lowerExpr.eq_6
Heald.Theorems.Lowering Heald.lowerExpr.eq_7
Heald.Theorems.Lowering Heald.lowerExpr.eq_8
Heald.Theorems.Lowering Heald.lowerExpr.eq_def
Heald.Theorems.Lowering Heald.lowerExpr.induct
Heald.Theorems.Lowering Heald.lowerExpr.mutual_induct
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_1
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_2
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_3
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_4
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_5
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_6
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_7
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.eq_8
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.Shape.prods.match_3.splitter
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.eq_1
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.eq_2
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.eq_3
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.eq_4
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.eq_5
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.eq_6
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.eval.match_20.splitter
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerAlts.match_1.eq_1
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerAlts.match_1.eq_2
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerAlts.match_1.splitter
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_1
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_2
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_3
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_4
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_5
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_6
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_7
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.eq_8
Heald.Theorems.Lowering _private.Heald.Theorems.Lowering.0.Heald.lowerExpr.match_1.splitter
```
