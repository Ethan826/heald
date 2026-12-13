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
  `check-axioms.sh`'s bare `mktemp -d` (proposed for the patch after
  v2.1.0). Skills will send the tag.
- Vendor `exact-and-total` from v2.1.0.

## For the design session

- Choice semantics: unordered with a determinism check, or ordered as
  in PEG (`docs/prior-art.md`).
- One level or a separate lexer.
- The layer table for a library.
- Verify every citation in `docs/prior-art.md` marked "from memory"
  that the design relies on, through a cited note in the repository.
- Where the Lean model sits in the design, given that Lean comes early.
