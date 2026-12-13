# heald

An applicative parser library for TypeScript on Effect v4. A grammar is
a value that can be analyzed before any input arrives, so heald can
say where a parse failed and what may come next, which is what an
editor needs to check a line as it is typed.

Published to npm as `heald-parser`. Nothing is built yet. Start with `docs/handoff.md`.

| File | Holds |
| --- | --- |
| `vision.md` | What to build and why (a draft until the owner approves it) |
| `docs/handoff.md` | How a new session bootstraps heald and brings it under tarlatan |
| `docs/prior-art.md` | Libraries and papers, with how each was checked |
| `docs/use-cases.md` | fourth-out's Retrosheet grammars, and the general uses |
| `docs/lean.md` | Where a Lean proof would add something, and a proposal |
| `docs/backlog.md` | Open decisions and follow-ups |
