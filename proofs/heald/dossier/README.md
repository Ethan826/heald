# heald's proof dossier

This dossier follows the skill `proof-dossier`. It holds the statements
of heald's Lean model, their labels and status, the changes the Lean
text needed, the prior art, and the gap between the model and the
TypeScript that ships. The design is
`docs/plans/2026-12-13-heald-design.md`; its section 10 is the
approval text, and its sections 10.8, 10.9 and 11.7 are the sources of
this file.

## Status

The owner approved the Statement blocks of section 10 on 2026-12-13
(design ruling 14). Task T02a placed them in `proofs/heald` and made
them elaborate against Mathlib `v4.35.0`:

- every definition is in the module C2 of the T02a task gives it, as
  `placement.json` lists;
- every theorem is a named proposition in `Heald/Spec.lean`
  (`def N : Prop := ...`), and `proofs/check.sh` checks with Lean that
  each proposition is the type Lean gives the approved signature (ruling
  C5);
- the syntax-only changes are in `syntax-changes.md`, and
  `test/docs/statements.test.ts` checks the modules against the approved
  text with those changes applied.

Task T02b proved three laws, L7, L9 and L13, in
`Heald/Theorems/Laws.lean`, each as a theorem whose type is its named
proposition itself; `proofs/tools/Identity.lean` checks that in Lean,
compared as an expression. The axioms report, `axioms-report.txt`, is
regenerated from `Heald/Axioms.lean` on every `bun run proofs` and
compared byte for byte. It and `theorems.txt` list twelve theorems in
the same order: the three laws, lines 1 to 3, and then, on lines 4 to
12, the nine field accessors described under "Generated field
accessors" below. Each law depends on `propext`, `Classical.choice` and
`Quot.sound`, the set design 10.8 agrees to:

- `propext` and `Quot.sound` come from proving two sets equal and from
  unfolding `seval`: `Set.ext` and the equation lemmas of `seval`
  (`Heald.seval.eq_5`, `Heald.seval.eq_7`) each depend on exactly those
  two.
- `Classical.choice` comes from case analysis on an `SValid` derivation
  (`cases hv`), which unifies the derivation's expression index. T02b
  traced it with `#print axioms` on that step alone, with no other
  tactic: it depends on `propext`, `Classical.choice` and `Quot.sound`.

Every other theorem is proposed and unproved. No statement needed a
change of meaning, so no row is blocked.

### Generated field accessors

The approved structures `Admissible` (`Heald/Spec.lean`) and
`NamesSound` (`Heald/Mathlib.lean`) are propositions whose fields are
propositions, so Lean generates a theorem for each field. Each one
only reads a field and claims nothing of its own. The statements table
has no row for them, and its three law rows are the only proved ones. The vendored gate
requires every theorem in `Heald` in `theorems.txt`, so ruling R2 of
2026-12-14 lists them there, in `Heald/Axioms.lean` and in the report,
after the laws and in declaration order. `proofs/tools/Identity.lean`
checks in Lean that each is the projection of that field of that
structure, from the structure and projection info Lean records, and
not a theorem written by hand.

| Accessor | Report line | Axioms the report names |
| --- | --- | --- |
| `Heald.Admissible.sound` | 4 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.productive` | 5 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.reachable` | 6 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.noLeftRec` | 7 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.Admissible.ll1` | 8 | `propext`, `Classical.choice`, `Quot.sound` |
| `Heald.NamesSound.names` | 9 | `propext`, `Quot.sound` |
| `Heald.NamesSound.start` | 10 | `propext`, `Quot.sound` |
| `Heald.NamesSound.refs` | 11 | `propext`, `Quot.sound` |
| `Heald.NamesSound.owned` | 12 | `propext`, `Quot.sound` |

An accessor's proof only takes a field from its argument, so these
axioms come from the definitions its type mentions (`#print axioms`
follows the type as well as the proof). All are within the agreed set.

### Generated constants

`generated.txt` lists, by module and full name, every constant Lean
generated for the approved declarations (structure projections,
recursors, `match_` and equation lemmas and the like), written once
from the build, with exactly one row for each module and constant. No
entry may be an approved declaration, at any depth (such as
`Heald.Shape.rules`, under the approved `Heald.Shape`), a law or the
attribute: those are written by hand, and the check rejects them. An
entry whose name does not start with an approved declaration's name
names that declaration as its owner (ruling R6, which supersedes R5).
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
`proofs/tools/Functions.lean` the traversal and the serialization.

## Files

| File | What it holds |
| --- | --- |
| `approved-statements.json` | The approval baseline: each Statement block's index, header, line count and SHA-256 at commit `273371e` |
| `placement.json` | Each approved declaration's block, kind and module |
| `syntax-changes.md` | Every syntax-only change to the approved text, with its reason |
| `generated.txt` | Each constant Lean generated for an approved declaration, by module and full name, with an owner where the name does not show it |
| `../theorems.txt` | The theorems the axioms gate expects: the three proved laws, then the nine generated field accessors |
| `../axioms-report.txt` | The axioms each of those twelve depends on, as `#print axioms` writes it |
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
theorem-specific separating example yet". No example here is new; each
is quoted from 10.8.

| Theorem | Block | Provenance | Nearest published (10.8) | Status | Separating example (10.8) |
| --- | --- | --- | --- | --- | --- |
| `G1_bridge` | 3 | unresolved | none; Mathlib defines `language` only (Mathlib note) | proposed | G1's: a translation that drops alternative 2 of a 3-way choice fails G1 on a string only alternative 2 derives. It separates this theorem. |
| `G1_language` | 3 | unresolved | none; Mathlib defines `language` only (Mathlib note) | proposed | 10.8 folds G1L into G1 and cites G1's example, which is about a node in general and does not target the start node; no theorem-specific separating example yet. |
| `G2_lower` | 3 | unresolved | none | proposed | K10. It separates this theorem. |
| `G3_lower_wf` | 3 | unresolved | none | proposed | Duplicate rule names break it; H1 refuses them. It separates this theorem from the variant without distinct names. |
| `G4_lift` | 3 | unresolved | none | proposed | `T` the unit type, `kind` constant at `a`, a class `{b}`: not realized, and the kind string `b` has no token string (5.3). It separates this theorem from the variant without `Realized`. |
| `G3c_lower_closed` | 11 | unresolved | none | proposed | Two rules named `A`, the second a reference to an undefined `B`: `shape` shows no reference, and the lowering is not closed. It separates this theorem from the variant without distinct names. |
| `A1_nullable` | 11 | unresolved | definition in entry 3, section 2; entry 1 | proposed | K4: one round too few. It separates this theorem. |
| `A2_productive` | 11 | unresolved | none in the notes (provenance rows 2b and 2c) | proposed | The A2 and A2r group's: K4, one round too few, separates this theorem. The group's other evidence, M19, a `reachableTable` mutant that ignores the productions of `ref` nodes (15.3), is reachability evidence for A2r and does not separate this theorem. |
| `A2r_reachable` | 11 | unresolved | none in the notes (provenance rows 2b and 2c) | proposed | The group's: without `Closed`, the start `star f X` with no node `X` makes `X` reachable in Mathlib's sense while the table has no row for it (K4c). It separates this theorem from the variant without `Closed`. M19, a `reachableTable` mutant that ignores the productions of `ref` nodes (15.3), is the group's reachability evidence for this theorem. |
| `A3_first_complete` | 11 | unresolved | entry 3, section 2 | proposed | The A3, A4 and A3n group's: `S -> A b`, `A -> ε \| a`. It separates this theorem from a FIRST that ignores nullable prefixes. |
| `A4_first_sound` | 11 | unresolved | entry 3, section 2 | proposed | The group's: `S -> a D`, `D -> b D`. It separates this theorem from the variant without `AllProductive`. |
| `A3n_first_needs_productive` | 11 | unresolved | entry 3, section 2 | proposed | The group's: `S -> a D`, `D -> b D`, which is this theorem's witness. |
| `A5_follow` | 11 | unresolved | entry 3, section 2 | proposed | `S -> x A b \| y A c`, `A -> a \| ε`; without `Closed`, the start `star f X` with no node `X`, where end of input follows `X` (K4c). It separates this theorem. |
| `A6_leftCycles_none` | 11 | unresolved | entry 10, section 4.3.3 (title only) | proposed | The A6, A6s and A6c group's: `S -> A S x \| y`, `A -> ε`. It separates this theorem from a search that ignores nullable prefixes. |
| `A6s_leftCycles_sound` | 11 | unresolved | entry 10, section 4.3.3 (title only) | proposed | The group's example has a single left cycle and does not separate soundness from a weaker variant; no theorem-specific separating example yet. |
| `A6c_leftCycles_cover` | 11 | unresolved | entry 10, section 4.3.3 (title only) | proposed | The group's example has a single left cycle and does not separate coverage from a weaker variant; no theorem-specific separating example yet. |
| `A7_items` | 11 | unresolved | entry 12 (labels) | proposed | A label over a nullable grammar. It separates this theorem. |
| `H1_check_ok` | 11 | unresolved | entry 3: a table "if such a table exists" | proposed | The H1, H1l and H1c group's: `S -> a R`, `R -> ε \| b` accepted; `S -> a \| a b` refused; a reference built by another rule set refused with R8 (K18). They separate this theorem. |
| `H1l_check_lowered` | 11 | unresolved | entry 3: a table "if such a table exists" | proposed | The group's examples concern acceptance only and say nothing of what `check` keeps; no theorem-specific separating example yet. |
| `H1c_check_closed` | 11 | unresolved | entry 3: a table "if such a table exists" | proposed | The group's examples concern acceptance only and say nothing of closedness; no theorem-specific separating example yet. |
| `H2_refusals_hold` | 11 | unresolved | none | proposed | The H2 group's: `oneOf(pure(1), pure(2))` conflicts on end of input. It does not separate this theorem from a weaker variant; no theorem-specific separating example yet. |
| `H2c_conflicts_complete` | 11 | unresolved | none | proposed | The group's: `oneOf(pure(1), pure(2))` conflicts on end of input. It separates this theorem from a check that ignores end-of-input lookaheads. |
| `H2n_nonproductive_complete` | 11 | unresolved | none | proposed | The group's example is a conflict and has no nonproductive node; no theorem-specific separating example yet. |
| `H2l_leftRecursion_reported` | 11 | unresolved | none | proposed | The group's example is a conflict and has no left cycle; no theorem-specific separating example yet. |
| `H3_factorHint_sound` | 11 | unresolved | none | proposed | The H3 and H3k group's: alternatives beginning with different rules that share a FIRST terminal get no hint. It separates this theorem. |
| `H3k_hint_firstFirst` | 11 | unresolved | none | proposed | The group's: `zipRight(ref(A), pure(1))` against `zipRight(ref(A), pure(2))` with `A = pure(unit)` get no hint (K15). It separates this theorem. |
| `U1_unambiguous` | 12 | unresolved | entry 2 proves well-typed grammars unambiguous in its own type system; entry 10 NOT FOUND for LL(1) | proposed | `S -> a \| a b` is unambiguous and not admissible. It separates this theorem from its converse. |
| `P1_parse_not_stuck` | 12 | unresolved | entry 3 proves termination without fuel for its parser | proposed | The P1, P1f and P1p group's: K12; the grammar `pure(0)` on the empty input needs both steps of its fuel of 2 (M23). It separates this theorem from a smaller fuel bound. |
| `P1f_fuel` | 12 | unresolved | entry 3 proves termination without fuel for its parser | proposed | The group's example concerns the bound and says nothing of extra fuel; no theorem-specific separating example yet. |
| `P1p_prefix_not_stuck` | 12 | unresolved | entry 3 proves termination without fuel for its parser | proposed | The group's example is a full parse and does not exercise prefix mode; no theorem-specific separating example yet. |
| `P2_parse_sound` | 12 | unresolved | entry 3 (sound and complete parsers); entry 5 | proposed | The P2 and P3 group's: a recognizer that always yields the same value fails P2. It separates this theorem. |
| `P3_parse_complete` | 12 | unresolved | entry 3 (sound and complete parsers); entry 5 | proposed | The group's example concerns values and does not exercise completeness; no theorem-specific separating example yet. |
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
| `L7_alt_comm` | 12 | derived: [`L7_alt_comm_holds`](../Heald/Theorems/Laws.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 1: `propext`, `Classical.choice`, `Quot.sound` | entry 8; entry 7 | proved | The group's: L7 separates unordered from ordered choice; in a PEG the two orders can denote different languages (entry 13). It separates this law. |
| `L8_alt_assoc` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L9_alt_unit` | 12 | derived: [`L9_alt_unit_holds`](../Heald/Theorems/Laws.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 2: `propext`, `Classical.choice`, `Quot.sound` | entry 8; entry 7 | proved | As for L1: no theorem-specific separating example yet. |
| `L10_seq_alt_left` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L11_seq_alt_right` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L12_seq_fail` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L13_label` | 12 | derived: [`L13_label_holds`](../Heald/Theorems/Laws.lean), axioms in [`axioms-report.txt`](../axioms-report.txt) line 3: `propext`, `Classical.choice`, `Quot.sound` | entry 8; entry 7 | proved | As for L1: no theorem-specific separating example yet. |
| `L14_star` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L15_map_alt` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |
| `L16_seq_map_right` | 12 | unresolved | entry 8; entry 7 | proposed | As for L1: no theorem-specific separating example yet. |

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
  proved in Coq. heald reads what may come next from what is left to
  parse, and proves that read-out exact (P5), which entry 4 does not
  claim.

The fuel bound, the viability scan and the items table are heald's own.

## The gap between the model and the code

The theorems are about the Lean definitions. Design section 11.7 lists
what no proof covers and the check that covers it:

| Gap | Covered by |
| --- | --- |
| TypeScript Features functions against their Lean counterparts | differential tests on families E and R (bounded evidence); the correspondence gate; the oracle |
| Bounded unfolds where Lean recurses; persistent lists where Lean has `List` | the same checks; step-count tests (K12) |
| Fuel saturation at `Number.MAX_SAFE_INTEGER` in TypeScript | argument: unreachable below nine quadrillion steps |
| The class algebra of each instance against `Finset K` | property tests of the laws in 5.3 per instance (K2, K3) |
| The representatives instance's quotient argument (5.3) | argument, not yet checked; K3 |
| The cursor and its input errors, which Lean does not model | Format tests F1 to F4 |
| `evaluate`'s work list against Lean's `seval` | differential values; value tests on user functions |
| Typed references in the record form (5.2) | the TypeScript compiler; the cross-rule example of 5.2 in the catalog |
| Owners compared by identity in TypeScript and by number in Lean | R8 in both `check`s; the wire numbering (11.3); K18 |
| Sharing of empty trees | equal results (D1); the allocation count of K14b |
| Fuel from the cursor's `bound` in place of the input length | internal, frozen cursors (7.4); theorem P1f; K17; K21 with M80 and M81 |
| Immutability of a checked grammar | the builders' snapshots; K20 with M73 to M79; stated trust assumptions (11.7) |
| User functions are pure and total | assumption (5.6) |
| The Format layer, which Lean does not model | Format tests F1 to F6 |
| The wire readers and writers on both sides | round-trip tests on each side; the oracle and catalog read TypeScript values directly |
| Lean's compiler against Lean's kernel | trusted |
| Mathlib's definitions | trusted as the reference (owner ruling 1) |
| The JavaScript engine | trusted |
