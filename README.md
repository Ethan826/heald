# heald

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/artwork/the-first-pass-dark.svg">
  <img src="docs/artwork/the-first-pass.svg" width="100%" alt="The First Pass: warp threads rise through the eyes of their heddles on a handloom, leaving an opening for a wooden shuttle with a red thread.">
</picture>

An applicative parser library for TypeScript on Effect v4. A grammar is
a value that can be analyzed before any input arrives, so heald can
say where a parse failed and what may come next, which is what an
editor needs to check a line as it is typed.

Published to npm as `heald-parser`. The repository has the grammar
types, the text layer and the analysis of grammars. It has no parser and
no public API yet. Start with `AGENTS.md`, then `docs/handoff.md`.

| File | Holds |
| --- | --- |
| `AGENTS.md` | How to work here: commands, gates, rules for every agent |
| `vision.md` | What to build and why, approved by the owner |
| `docs/handoff.md` | How a new session bootstraps heald and brings it under tarlatan |
| `docs/prior-art.md` | Libraries and papers, with how each was checked |
| `docs/use-cases.md` | fourth-out's Retrosheet grammars, and the general uses |
| `docs/lean.md` | Where a Lean proof would add something, and a proposal |
| `docs/backlog.md` | Open decisions and follow-ups |
| `docs/dependency-intake.md` | Every dependency and vendored copy, with its review |
| `docs/plans/` | Approved plans |
| [`docs/artwork/`](docs/artwork/) | The First Pass and instructions for exporting it |

## Architecture

![Concentric rings: Domain at the center, then Features and Format, then the facade, with an arrow pointing inward](docs/diagrams/layers.svg)

heald follows the decision-core architecture: a pure, total core under
a facade that holds no logic. Imports point inward. Domain imports
nothing, Features imports only Domain, and Format imports Domain and the
result types of Features. Dashed rings hold no code yet. The drawing is
generated from `docs/diagrams/layers.ts`, so run `bun run diagram` after
editing it; a test fails if it disagrees with the lint layer table.
