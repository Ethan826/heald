# Backlog

Open decisions and follow-ups until the owner authorizes filing issues.

## Delegation

All work on this repository runs as tarlatan sessions, with the session
agent as coordinator. The owner confirmed on 2026-12-13 that fourth-out's
grants hold here.

Standing grants: without asking, `session open` once the owner approves
a task, a waived `implement`, the check, and waived review and correct
rounds until a review has no findings; `rounds grant 1` for minor
findings only, at most twice per session. Ask first: any product
decision, `session close --finished`, each commit and push, any release
switch, any edit to tarlatan's configuration, and any live run outside
the loop such as a probe.

## Bootstrap exceptions

Each prints SKIP when it applies. The tranche that creates the directory
removes the exception in the same commit.

- `tools/tsdoc/check.sh` skips the scan of `src/` while `src/` does not
  exist.
- `proofs/check.sh` skips `proofs/heald` while that project does not
  exist.

## Decided (owner, 2026-12-13)

- `vision.md` approved.
- License: MIT.
- Publish to npm: yes, as `heald-parser`. `heddle` is taken, and npm
  refused `heald` as too similar to `read`. A `0.0.0` placeholder
  reserves the name.
- The second grammar is JSON.
- The project folder will be renamed from `heddle` to `heald` by the
  owner, later. Paths in these docs already say `heald`.
- Lean: in scope and early. The design tranche plans for it, so the
  proposal in `docs/lean.md` to ship 1.0 without proofs is superseded.
  The Skills session answered on 2026-12-13. No in-flight skill covers
  Lean, so `proof-dossier` governs that work. Its rules: statements
  first, each labeled and approved before any proof; no `sorry` or
  `admit`; an axioms report gated from the start (waxwing lacks that
  gate: Ethan826/waxwing#3); and the gap between the model and the
  code stated. The in-flight skill `exact-and-total` (due in skills
  v2.1.0) covers the TypeScript core: termination measures for every
  loop and recursion, and exhaustive, total matching. Vendor it from
  the v2.1.0 tag once it exists; the draft in the worktree may still
  change. Skills will say when the tag
  is pushed.
- fourth-out's tarlatan grants hold here. Copy them into a "Delegation"
  section before the first session.
- Moving the existing projects under `~/Desktop/projects`: later.

## For the owner

Nothing open.

## Waiting on the skills repository

- Drop `proofs/bin/mktemp` once a skills release fixes
  `check-axioms.sh`'s bare `mktemp -d` (due in skills v2.2.0). Skills
  will send the tag.

## Moved from T01 to the implementation tranches

The owner's scope ruling of 2026-12-13 moved these gate-review findings
(review `mxmkjvxc-q74i8f`) out of T01. They were overruled in session
`mxmg5mrw-bgodtd` with that note, and each goes verbatim into the task
of the tranche that meets it. The findings, verbatim:

```text
mxmkjvxc-q74i8f:F1 (major): Section 6.8 gives a false reason for withholding a factoring hint. Let A → a | ε and S → A b | A c. The original alternatives conflict on a, but the factored S → A (b | c) passes: A predicts a to consume and b or c to skip, and the suffix alternatives are disjoint. Keep the conservative hint rule if desired, but make the message say the hint procedure does not cover nullable leads. Add this case beside K15's example where factoring really does leave a conflict.

mxmkjvxc-q74i8f:F2 (major): The M20 fixture in section 15.3 cannot catch the stated scan defect. On empty input the initial S is nullable, so step scans an empty stack tail and completes S using its precomputed empty tree. It never visits R or the repetition. The Retrosheet check that does exercise the defect arrives in T10, after M20 is due in T06. Use a K11 fixture such as S = zip(ref(A), pure(1)), A = zip(token(a), pure(0)), on input a. After the match, the EOF scan must pass the second pending pure node.

mxmkjvxc-q74i8f:F4 (major): Section 17 schedules K18's owner and check cases in T03 and T04, but sections 5.2 and 15.2 specify a public-API fixture using char, which arrives in Format in T08, and the public facade arrives in T09. M29 also depends on the character-based numbers fixture in T04. Specify early fixtures using the Domain builders and a structured terminal alphabet, then schedule public-entry-point coverage once the facade exists.

mxmkjvxc-q74i8f:F5 (minor): Sections 7.7, 16.3, and claims row 22 say nullable repetition reports both R6 and R7. The Statement definition of check returns at stage 2 with R6, before conflictsOf runs. Leave the staged behavior intact and distinguish the reported left-recursion refusal from the prediction overlap that would exist if stage 3 were reached.

mxmkjvxc-q74i8f:F6 (minor): Section 6.6 promises that a conflict message counts the other shared lookaheads. The generic algebra in section 5.3 supplies a witness and emptiness, but has no cardinality operation. With representatives over structured tokens, a single equality class can contain infinitely many actual tokens. Specify a generic message that shows the witness and can indicate further shared lookaheads without promising an exact count.
```

## For the design session

- Choice semantics: unordered with a determinism check, or ordered as
  in PEG (`docs/prior-art.md`).
- One level or a separate lexer.
- Verify every citation in `docs/prior-art.md` marked "from memory"
  that the design relies on, through a cited note in the repository.
- Where the Lean model sits in the design, given that Lean comes early.
