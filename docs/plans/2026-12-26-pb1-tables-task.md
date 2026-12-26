# P-b1: the nullable, productive, reachable and FIRST tables

## Task

Add the proof module `proofs/heald/Heald/Theorems/Tables.lean` and
register it with the proofs check. It proves six approved statements of
`proofs/heald/Heald/Spec.lean`:

| Theorem | Proves | What it says |
| --- | --- | --- |
| `A1_nullable_holds` | `A1_nullable` | In a well-formed form, `nullable` holds at a node exactly when the node derives the empty string. |
| `A2_productive_holds` | `A2_productive` | In a well-formed form, `productive` holds at a node exactly when the node derives some string. |
| `A2r_reachable_holds` | `A2r_reachable` | In a well-formed, closed form, `reachable` holds at a node exactly when the start derives a sentential form that contains it. |
| `A3_first_complete_holds` | `A3_first_complete` | In a well-formed form, `first` holds every kind that can begin a string the node derives. |
| `A4_first_sound_holds` | `A4_first_sound` | In a well-formed form whose nodes are all productive, `first` holds no other kind. |
| `A3n_first_needs_productive_holds` | `A3n_first_needs_productive` | A well-formed form exists in which `first` holds a kind that begins no string of the node. |

These are theorems about the Lean definitions. Today K4 and K5 compare the
TypeScript tables with oracles written in TypeScript, on bounded families.
The checks that compare TypeScript with Lean, which the dossier's last
table names, are planned and not built.

Read AGENTS.md; `Lowered.lean`, `Mathlib.lean`, `Analysis.lean`,
`Spec.lean` and `Theorems/Bridge.lean` in `proofs/heald/Heald`; the
header of `proofs/tools/Identity.lean`; `test/support/proofs.ts`; the
dossier's README; task P-a2 (`docs/plans/2026-12-17-pa2-bridge-task.md`),
which added the last module the same way; and the skill `proof-dossier`.

### What the coordinator tried on 2026-12-26

The proofs are written. `docs/plans/2026-12-26-pb1-Tables.lean` is the
whole module. In a copy of the repository with the changes of C2 to C5,
`bun run proofs`, `bun run check` and the tests under `test/docs` passed.
Lean reports `propext`, `Classical.choice` and `Quot.sound` for each of
the six theorems, within the agreed set. The dossier's text (C6) was not
part of the trial.

How the proofs go:

- `Grows` describes one round of any of the four tables, one fact at a
  time: a round keeps a fact when more nodes have it, and decides it from
  that fact alone. So the sets of nodes that have it grow, and equal sets
  give equal next sets. Such a chain stops within as many rounds as there
  are nodes, and the finished table no longer changes (`fixed`).
- Each row is therefore rebuilt from the finished table (`row_eq`), which
  gives one direction of each theorem. The table also holds no more than
  any reading that the rows preserve (`least`), which gives the other.
- Derivations are read as `Word`, by productions. The proved G1, on the
  same form with each kind as its own token, connects `Word` to
  Mathlib's derivations.
- A3n's witness is `S -> a D`, `D -> b D`, where neither node derives a
  string. The proof evaluates `first` there and uses none of the lemmas
  about rounds. A proof module may hold no string literal, so its nodes share an
  empty name, written `String.ofList []`, and their paths tell them apart.

## Input domain

- The statements are fixed. Change nothing in `Heald/Spec.lean` or in
  any module it imports.
- The worktree has Bun, `node_modules`, the Lean toolchain and every
  Lean dependency already built, and no network. Before the launch the
  coordinator sets `ELAN_HOME` to the owner's `~/.elan` and confirms that
  the pinned toolchain answers in the worktree. If Lean does not start,
  report its message and stop. Never touch
  `proofs/heald/.lake/packages`. `bun run proofs` rewrites `proofs/.tmp`
  and the `.lake/build` folders, which is expected.
- Test with the three commands under "Done when". Never start two runs of
  `bun run proofs` at once. One can take half an hour or more while other
  work loads this machine, so give it time and do not start another.

## Rulings (coordinator, 2026-12-26; all settled)

### C1. The module is the given file

Copy `docs/plans/2026-12-26-pb1-Tables.lean` to
`proofs/heald/Heald/Theorems/Tables.lean` byte for byte, and show it with
`cmp` in the handoff. Lean has checked it, and the rows of C3 and the
parse of C4 depend on its exact text. If it fails to build, report Lean's
message and stop. A shorter proof or a different style is not a finding.
A false statement in a comment, or a helper that nothing uses, is one.

### C2. Where the module is registered

The six theorems go in the module's order, A1, A2, A2r, A3, A4, A3n, after
G4 and before `Heald.Admissible.sound`, in every list:

| File | Change |
| --- | --- |
| `test/support/proofs.ts` | a fourth entry in `proofModules`: module `Heald.Theorems.Tables`, imports `["Heald.Theorems.Bridge"]`, and all 60 declarations in file order: the six theorems and 54 helpers, each helper with its own head (`private theorem`, `private def` or `private inductive`) |
| `proofs/tools/Identity.lean` | a fourth entry in its own `proofModules`, with the six theorems |
| `proofs/heald/Heald.lean` | `import Heald.Theorems.Tables` after `Bridge` |
| `proofs/heald/theorems.txt` | six names |
| `proofs/heald/Heald/Axioms.lean` | six `#print axioms` commands |
| `proofs/heald/axioms-report.txt` | six entries, each with `propext`, `Classical.choice` and `Quot.sound` |
| `test/docs/axioms.test.ts` | six names in the written-out list |
| `proofs/check.sh` | 38 theorems in place of 32, in `gate_ok` and in the header comment that quotes it |
| `test/docs/boundary-review.test.ts` | 19 committed parses in place of 18, in the title and the count |

### C3. Constants that Lean generates

Add the 38 rows of the appendix to
`proofs/heald/dossier/generated.txt`, and keep the file sorted by code
point. Thirty-four are equation lemmas, case matchers and case splitters
that Lean makes for approved definitions. The other four are under a
listed theorem of this module, which owner ruling R18(2) allows:
`Heald.A2r_reachable_holds._simp_1_2` and, under
`Heald.A4_first_sound_holds`, `_simp_1_9`, `match_1_1` and `match_1_3`.
If the check names any other constant, report it and stop.

### C4. Committed parses

In `test/docs/fixtures/boundary/parsed/`:

- `Root.json`: the header's range ends on line 12 in place of 11.
- `Axioms.json`: six new entries after the one on line 10, for lines 11 to
  16, with the ranges `[11,0,11,37]`, `[12,0,12,39]`, `[13,0,13,39]`,
  `[14,0,14,43]`, `[15,0,15,40]` and `[16,0,16,52]`. Every entry after
  them moves down six lines. Keep the file on one line.
- `Theorems_Tables.json`: do not write it. The first run of
  `bun run proofs` writes it and fails once, saying that it was missing.
  Review that file, then run the command again. Until the file exists,
  two tests of `boundary-review.test.ts` fail, so the final
  `bun run test` comes after it.

The check compares all three with Lean's own output byte for byte, so a
slip fails there. If a file must be deleted to be written again, list it
in the handoff and stop.

### C5. Fixtures of the identity check

None changes. In the trial, with the 38 new rows in place, each fixture
that must fail still failed with its own message, `unlinked_prod` among
them, and each that must pass still passed. If one behaves otherwise,
report it and stop.

### C6. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section says that P-b1 proved A1, A2, A2r, A3, A4 and A3n in
  `Heald/Theorems/Tables.lean`. The report holds the theorems of the proof
  modules on lines 1 to 15, the accessors on lines 16 to 24 and the
  controls on lines 25 to 38.
- A paragraph says that the six new theorems each depend on `propext`,
  `Classical.choice` and `Quot.sound`, as the coordinator traced with
  `#print axioms` on 2026-12-26. Every one of the statements is written
  with `DerivesK` or `toCFG`, and those definitions already depend on all
  three. So does the definition `first`, while `nullable` depends on
  `propext` and `Quot.sound` alone.
- "Generated field accessors": the accessors move to report lines 16 to
  24. Where the text counts the rows marked proved, drop the count.
- "Generated constants": an entry may also stand under a listed theorem of
  its own module, without naming an owner (owner ruling R18(2)). Four of
  the rows of C3 do. Say so where the section says which entries name an
  owner.
- "The controls that wait": A3n is now proved, and is the negative control
  for A4. Take it off the list and say so in the section.
- The six rows become derived and proved, in the form of G2's row, with
  report lines 10 to 15. Their examples stay, and these rows gain one. The
  coordinator checked each example in Lean on 2026-12-26.
  - `A1_nullable`: for the single rule `S = map f (pure 0)`, `S` derives
    the empty string, and a table stopped after one round misses it. It
    separates A1 from the variant requiring only that each node the table
    marks be nullable. For the single rule `S = ref S`, no string is
    derived, and a table that starts at `true` keeps `S` marked. It
    separates A1 from the variant requiring only that each nullable node be
    marked.
  - `A2_productive`: the same rule with the same single round misses that
    `S` is productive, which separates A2 from the variant requiring only
    that each marked node be productive. For `S = term {}`, whose class is
    empty, `productive` is false. A test that let every class pass would
    mark it, which separates A2 from the variant requiring only that each
    productive node be marked.
  - `A2r_reachable`: with rules `S` and `U`, both `pure 0`, and start `S`,
    the form is closed and `U` is not reachable. A table that marks every
    node separates A2r from the variant requiring only that each reachable
    node be marked.
  - `A4_first_sound`: its hypotheses can be met. The lowered `S -> A b`,
    `A -> ε | a` is well formed, every node is productive, and `first` at
    `S` is `{a, b}`.

The coordinator reviews the dossier's new prose with the skill
`humanized-prose-review` after the handoff. The implementer needs only
`bun run prose` to pass.

Correct any other comment, message or test title that the change makes
false. The coordinator's search found none beyond the counts in C2.

## Not here

- A5, A6, A7 and every theorem about `check` and the parser.
- The `indexTable` statement, which is the next task, P-b2.
- `src/`, the design, AGENTS.md, `docs/backlog.md`, the vendored files and
  the lint configuration. The coordinator updates the records at the
  landing.

## Checks

| Fact | What shows it |
| --- | --- |
| Each theorem proves the approved statement itself. | The identity check compares the type with the named proposition as an expression. |
| No proof has a gap. | The gate's source scan refuses `sorry` and `admit` in every source, an unused private helper's among them. The report made again on every run fails if it lists `sorryAx`, which covers what the listed theorems rest on. |
| The theorems rest on the agreed axioms alone. | The report must equal `axioms-report.txt` byte for byte, and `check.sh` and `axioms.test.ts` refuse any axiom outside `propext`, `Classical.choice` and `Quot.sound`. |
| The committed parses are Lean's own. | The parse stage of `check.sh` compares each with this run's, byte for byte. |
| The approved definitions are unchanged. | The digests in `functions.txt` and the statements test. |
| Every constant that Lean generates and that needs a row is listed. | The identity check, with the rows of C3. It accepts a private helper and what Lean generates under it, which need no row. |
| The module declares the listed declarations and no others at its top level. | The command check, against `test/support/proofs.ts`. |
| The module is the given file. | `cmp` on the two files. |

After the handoff the coordinator makes these faults in a copy, one at a
time, and requires the stated check to fail:

- one proof replaced by `sorry`: the placeholder scan of the sources. The
  existing fixture `lake-sorry` already shows the other guard, a report
  that lists `sorryAx`;
- one theorem stated as its proposition unfolded: the identity check;
- one row of C3 removed: the identity check, naming that constant;
- an extra `private theorem` with a new name, in the module alone: the
  command check, run alone after every probe's parse is written;
- a blank line appended to the module: `cmp`;
- each of the six theorems' entries left out of each table in turn: the
  check that reads that table;
- in `Analysis.lean`, one at a time, with the module built alone. The
  statements test must fail on each as well.

The coordinator tried the last group on 2026-12-26. A proof that stops
building shows only that it read the old definition, so the table also
names one statement that each fault makes false, with the grammar that
shows it, checked in Lean. The fault may leave the others true: A4 still
holds when `firstSeq` stops early, and A3n survives the lost rounds.

| Fault | Proofs that fail | Made false |
| --- | --- | --- |
| `Lowered.rounds` is `L - 1` in place of `L + 1` | `table_eq`, which every theorem but A3n uses | A1, on `S = map f (pure 0)` |
| `nullableTable` starts at `true` | `nullable_eq`, `nullable_of_prod`, `nullable_iff` | A1, on `S = ref S` |
| `seqProductive` accepts an empty class | `seqProductive_iff` | A2, on `S = term {}` |
| `reachableTable` leaves out the start | `reachable_eq`, `reachable_row`, `A2r_reachable_holds` | A2r, at any start |
| `firstSeq` stops at a nullable node | `firstSeq_mono`, `A3_first_complete_holds`, `A4_first_sound_holds` | A3, on `S -> A b`, `A -> ε \| a` |

A missing run of these is not a finding against the implementer.

## Task review

Codex reviewed the first version at `8c0a8c0` (`my4t1p3r-79046z`). It
checked the module and its axioms in Lean and found nothing wrong in the
proofs.
- F1: the coordinator confirms Lean before the launch.
- F2: the task tells today's oracle checks from the planned comparison with
  Lean.
- F3: C6 updates the dossier's account of generated constants.
- F4: the summary of the proofs is exact, and the table of faults says what
  each makes false.
- F5: the checks table names the source scan, the agreed axioms and the
  committed parses.
- F6: A1 gains an example for the other direction.
- F7: C5 tells the fixtures that must fail from those that must pass.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in C2, C4 and C5.

## Done when

- `bun run check`, `bun run proofs` and then `bun run test`, exactly as
  written, pass. The last `bun run test` runs after the last
  `bun run proofs`.
- The handoff gives the result of `cmp` on the module and the given file,
  lists every file changed, and reports anything in C2 to C6 that did not
  hold as written.

## Appendix: the rows of C3

```text
Heald.Theorems.Tables Heald.A2r_reachable_holds._simp_1_2
Heald.Theorems.Tables Heald.A4_first_sound_holds._simp_1_9
Heald.Theorems.Tables Heald.A4_first_sound_holds.match_1_1
Heald.Theorems.Tables Heald.A4_first_sound_holds.match_1_3
Heald.Theorems.Tables Heald.Lowered.WF.eq_1
Heald.Theorems.Tables Heald.Lowered.blank.eq_1
Heald.Theorems.Tables Heald.Lowered.ids.eq_1
Heald.Theorems.Tables Heald.Lowered.prods.eq_1
Heald.Theorems.Tables Heald.Sym.node?.eq_1
Heald.Theorems.Tables Heald.Sym.node?.eq_2
Heald.Theorems.Tables Heald.firstSeq.eq_1
Heald.Theorems.Tables Heald.firstSeq.eq_2
Heald.Theorems.Tables Heald.firstSeq.eq_3
Heald.Theorems.Tables Heald.firstSeq.eq_def
Heald.Theorems.Tables Heald.seqNullable.eq_1
Heald.Theorems.Tables Heald.seqNullable.eq_2
Heald.Theorems.Tables Heald.seqNullable.eq_3
Heald.Theorems.Tables Heald.seqNullable.eq_def
Heald.Theorems.Tables Heald.seqProductive.eq_1
Heald.Theorems.Tables Heald.seqProductive.eq_2
Heald.Theorems.Tables Heald.seqProductive.eq_3
Heald.Theorems.Tables Heald.seqProductive.eq_def
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_1
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_2
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_3
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_4
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_5
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_6
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_7
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.eq_8
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Shape.prods.match_3.splitter
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Sym.node?.match_1.eq_1
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Sym.node?.match_1.eq_2
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.Sym.node?.match_1.splitter
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.seqNullable.match_1.eq_1
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.seqNullable.match_1.eq_2
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.seqNullable.match_1.eq_3
Heald.Theorems.Tables _private.Heald.Theorems.Tables.0.Heald.seqNullable.match_1.splitter
```
