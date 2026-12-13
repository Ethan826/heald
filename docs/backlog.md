# Backlog

Open decisions and follow-ups until the owner authorizes filing issues.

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
  the v2.1.0 tag, not from the worktree. Skills will say when the tag
  is pushed.
- fourth-out's tarlatan grants hold here. Copy them into a "Delegation"
  section before the first session.
- Moving the existing projects under `~/Desktop/projects`: later.

## For the owner

Nothing open.

## For the design session

- Choice semantics: unordered with a determinism check, or ordered as
  in PEG (`docs/prior-art.md`).
- One level or a separate lexer.
- The layer table for a library.
- Verify every citation in `docs/prior-art.md` marked "from memory"
  that the design relies on, through a cited note in the repository.
- Where the Lean model sits in the design, given that Lean comes early.
