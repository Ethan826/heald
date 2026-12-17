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

- In the built project that the real check imports, `declRangeExt.find?`
  has an entry for `Heald.L7_alt_comm_holds` and `Heald.Expr.term`, and
  none for `Heald.seval.eq_1`.

## Input domain

- The tree at this task's commit, the pinned Lean 4.35.0 and Mathlib. The
  worktree has every dependency built, and the sandbox runs only the
  three check commands, with no network. `bun run proofs` rewrites
  `proofs/.tmp` and `proofs/heald/.lake/build`, which is expected. Never
  touch `proofs/heald/.lake/packages`.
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
| A hand-written declaration cannot be listed as generated. | L8 in a copy of `Laws.lean` with `where aux`, and again with `let rec aux`, each with rows for `aux` and for Lean's two lemmas | the same copy with no `aux`, with the rows for Lean's two lemmas |
| The rule works on built files, and comes before the older tests of a row. | in real mode, a copy of `generated.txt` with a row for `Heald.L7_alt_comm_holds` in `Heald.Theorems.Laws`; it prints the new message in place of the older one about a listed theorem | the real tree |
| The rule covers proof modules only. | | the real tree, whose row `Heald.Grammar Heald.Expr.term` has an entry |
| The message of C2 reads correctly. | a copy of `generated.txt` where one valid row under an approved name is replaced by the same row with an owner | |

Each new failing fixture must print its whole message, the comma and the
space of C2 included, and exactly one identity finding. Today the stage
accepts a matching part of a message beside other findings. For these
fixtures it must not.

The coordinator breaks each rule in an isolated copy after the handoff:
the rule dropped, the rule applied to every module, the rule placed after
the older tests, `findDeclarationRanges?` used in its place, and the space
left out. A missing mutant run is not a finding against the implementer.

`identity.test.ts` pins the number of fixtures, and `proofs/check.sh`
lists them again. Keep both exact.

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
- The header of `Identity.lean` describes the rule. Two of its sentences
  are out of date and change: that a hand-written `seval.extra_eq_1` with
  a row passes the identity check, and that the command check alone keeps
  hand-written declarations from under a listed theorem. The command
  check covers the top level of a file only.
- The handoff names what catches each row of the table.

## Task review

Codex reviewed the first version at `7cdf048` (`mxqzm913-xh80cw`) and
asked for changes:
- F1: a fixture on the built project, which also shows the order.
- F2: each new failing fixture prints its whole message and one finding.
- F3: the table names the row outside the proof modules.
- F4: "Done when" names the two sentences to correct.
- F5: "Tests" names the counts and lists to keep exact.
