# Backlog

Open decisions and follow-ups until the owner authorizes filing issues.

## For the owner

1. Approve `vision.md`, with any edits.
2. License (fourth-out is MIT).
3. Publish to npm or not, and under which name (`heddle` is taken;
   `heddles` was free on 2026-12-13, or a scoped name).
4. Whether Lean is in scope, and when (`docs/lean.md` proposes 1.0
   without proofs, then a proof tranche).
5. The second grammar: JSON or a small configuration language
   (`docs/use-cases.md`).
6. Whether fourth-out's tarlatan grants hold here (`docs/handoff.md`,
   "The delegation").
7. Whether to move the existing projects (fourth-out, durable-effect and
   their siblings) under `~/Desktop/projects`. Moving fourth-out needs
   `git worktree repair` and a tarlatan target rebind, as its last move
   did (its `docs/backlog.md`, "tarlatan onboarding").

## For the design session

- Choice semantics: unordered with a determinism check, or ordered as
  in PEG (`docs/prior-art.md`).
- One level or a separate lexer.
- The layer table for a library.
- Verify every citation in `docs/prior-art.md` marked "from memory"
  that the design relies on, through a cited note in the repository.
