# P-a0b: refuse a hand-written declaration listed as generated

## Task

`proofs/heald/dossier/generated.txt` lists the constants that Lean made
by itself. A declaration written by hand inside a listed theorem passes
the proofs check if someone also adds a row for it there. The owner set
this finding aside when P-a0 landed (`mxqwb2vw-bwtoim`, F1), to be fixed
before any new proof module lands. `docs/backlog.md` records it. It
cannot make a false theorem pass.

Make the identity check refuse such a row. Change nothing else but one
message (C2).

Read AGENTS.md; `proofs/tools/Identity.lean`, above all `problems` and
`ownerlessPrefix?`; `test/support/identity.ts`, its fixtures and
`fixtureGenerated`; `identity_stage` and `identity_message` in
`proofs/check.sh`; and `test/docs/identity.test.ts`.

### What the coordinator tried on 2026-12-16

- Lean's `declRangeExt` records where a declaration's source is. It has an
  entry for `where aux : Nat := 0` inside a theorem.
- In a build with two proof modules, 27 rows of `generated.txt` were in
  those modules, and none had an entry. Elsewhere 124 rows do, such as
  constructors and structure fields, so the rule is for proof modules
  only.
- With the rule of C1 in place, the real check still passed. A copy of
  `Laws.lean` with L8 added, whose `simp` makes
  `Heald.L8_alt_assoc_holds._simp_1_1` and `_simp_1_2`, passed with rows
  for the two. With a nested `aux` and a row for it, through `where` and
  through `let rec`, it failed on `aux` alone.
- In a theorem with a `where` clause, Lean introduces the implicit
  variables by itself. That copy's proof begins `intro G kind a b c`; the
  `let rec` copy keeps `intro T K V _ G kind a b c`.

## Input domain

- The tree at this task's commit, the pinned Lean 4.35.0 and Mathlib. The
  worktree has every dependency built, and the sandbox runs only the
  three check commands, with no network.
- The rows of `generated.txt` whose module is in the table of proof
  modules. Rows of other modules keep today's rules.

## Rulings (coordinator, 2026-12-16; settled)

### C1. The rule

A row whose module is a proof module fails when `declRangeExt` has an
entry for that very constant. Use `declRangeExt.find?`, and not
`findDeclarationRanges?`, which also answers for some generated names
from their parent. The message names the module and the constant, and says
that it is written by hand. This test comes before the other tests of a
row, so the message is the one printed.

### C2. The message without a space

In the message for a row that has a proper prefix and also an owner, put
the missing space after the comma, and add a fixture that prints it.

## Tests

| Fact | Must fail | Must pass |
| --- | --- | --- |
| A hand-written declaration cannot be listed as generated. | L8 in a copy of `Laws.lean` with `where aux`, and again with `let rec aux`, each with rows for `aux` and for Lean's two lemmas. Only `aux` is reported. | the same copy with no `aux` |
| The rule covers proof modules only. | | the real tree, whose other modules have rows with an entry |
| The message reads correctly. | a row under an approved name that also has an owner | |

Each fixture uses the table and `generated.txt` overrides that
`identity.ts` already has. L8's proof in the passing copy is:

```lean
theorem L8_alt_assoc_holds : L8_alt_assoc := by
  intro T K V _ G kind a b c
  ext ⟨w, v⟩
  simp [mem_alt, or_assoc]
```

L8 stays in fixtures. It is not added to `proofs/heald`.

## Rules

- Files that change: `proofs/tools/Identity.lean`, `proofs/check.sh`,
  `test/support/identity.ts`, `test/docs/identity.test.ts`, and the
  backlog's entry on this finding. Nothing under `proofs/heald` changes.
- Remove no probe, fixture or check, and loosen no message.
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, with 26 theorems as before.
- The header of `Identity.lean` describes the rule.
- The handoff names what catches each row of the table.
