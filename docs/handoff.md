# Handoff: starting heald in a new session

Written 2026-12-13 by fourth-out's coordinator, for the Claude session
that picks heald up. Read `vision.md` (a draft until the owner approves
it), then `docs/prior-art.md`, `docs/use-cases.md` and `docs/lean.md`.
Update, 2026-12-13: the owner approved `vision.md`, and the bootstrap
below is done (`docs/plans/2026-12-13-bootstrap.md`). `AGENTS.md` now
describes the repository; this file stays as the record of how it
started.

## The owner's decisions so far (2026-12-13)

- heald is a general-purpose project of its own; fourth-out will use
  it as a dependency.
- It is an applicative parser on Effect v4 whose grammar can be
  analyzed before input arrives.
- The name was heddle; on 2026-12-13 the owner renamed it heald,
  because `heddle` is taken on npm.
- New projects live in `~/Desktop/projects/<name>`, with their tarlatan
  siblings beside them (see "tarlatan" below).
- All work runs through tarlatan, as it does in fourth-out ("I do want
  tarlatan for everything", said of fourth-out; confirm it holds here).
- Whether to use Lean is open (`docs/lean.md`).

## Order of work

1. The owner approves `vision.md`, after any edits, and answers its
   "Open for the owner" list.
2. Bootstrap the repository (below). Show the owner the plan and its
   cost first; a bootstrap is coordinator work, done directly, since
   tarlatan needs a repository with gates before it can run.
3. Bring heald under tarlatan (below).
4. First tranche: the design, as fourth-out did it. The coordinator
   runs design-brainstorming with the owner in the conversation, writes
   a tarlatan task for the design document, and a session writes the
   document for Codex review and owner approval. fourth-out's task is
   the model:
   `~/Desktop/fourth-out/docs/plans/2026-12-13-event-model-design-task.md`.
   The design must cover the decisions at the end of
   `docs/prior-art.md`, a provenance table (skill
   `compose-published-primitives`), and an adversarial review of the
   analysis (skill `adversarial-procedure-review`).
5. Implementation tranches, each small enough to converge in two
   corrections. A likely split: the grammar type and parse interpreter;
   error positions and expected tokens; the analysis with its bounded
   oracle; the character and string helpers with the second grammar;
   packaging.

## Bootstrap, modeled on fourth-out

fourth-out was bootstrapped on 2026-12-03. Copy its shape and leave
its baseball behind. Look at these files in `~/Desktop/fourth-out`:

| fourth-out file | What heald takes |
| --- | --- |
| `AGENTS.md`, `CLAUDE.md` | The structure, and the agent-baseline block installed by the skill `agent-baseline`. Rewrite the project parts. |
| `package.json` | The scripts (`check`, `test`, `verify`, a CI script) and exact pins. Effect there is 4.1.4; durable-effect is on 4.1.5; the skill `effect-v4` was checked against 4.2.1. Choose the pin through skill `dependency-intake`. |
| `.claude/skills/` with `VENDORED.json` | The vendored skills from github.com/Ethan826/skills, pinned by hash, and `.agents/skills` as a relative link for Codex. Vendor at least `effect-v4`, `readable-functional-code` and `agent-baseline`. |
| `eslint.config.js` | The vendored rules from `effect-v4` with project parameters. A library is not an application, so the layer table differs: propose one (for example: grammar type, interpreters, public API) in the design. |
| `tools/prose/` | The prose gate, vendored and pinned. |
| `test/docs/vendored.test.ts`, `test/lint/` | The checks that vendored copies match their pins and that lint fixtures fail as expected. |
| `.github/workflows/engine.yml` | CI for the core only. Pushing to GitHub needs the owner's OK. |
| `docs/dependency-intake.md`, `docs/backlog.md` | Their format. |

Lean, if the owner wants it, lives in its own directory (for example
`proofs/`) with its own pinned toolchain, outside the TypeScript gates,
and gets its own intake record.

## tarlatan

tarlatan is the owner's supervisor for implement, review and correct
cycles. Load the skill `tl-coordinator` before running it. Its guide is
`docs/coordinating.md` in the release worktree
`~/Desktop/tarlatan-release/v0.3.9`, the release fourth-out runs.

Every change to tarlatan's configuration and every probe needs the
owner's OK. fourth-out's onboarding is the model; its record is in
`~/Desktop/fourth-out/docs/backlog.md`, "tarlatan onboarding", and its
files are:

| fourth-out | heald (proposed) |
| --- | --- |
| `~/.config/tarlatan/fourth-out.json` | `~/.config/tarlatan/heald.json` |
| `~/.config/tarlatan/tl-fourth-out` (wrapper; refuses unless the release worktree is at its pinned commit and clean) | `~/.config/tarlatan/tl-heald` |
| `~/.config/tarlatan/check-fourth-out.sh` (`bun run verify` in the worktree) | `~/.config/tarlatan/check-heald.sh` |
| `~/.config/tarlatan/probe-fourth-out.sh` (one Claude launch in the editing profile) | `~/.config/tarlatan/probe-heald.sh` |
| `~/Desktop/fourth-out-state` (state and Codex home) | `~/Desktop/projects/heald-state` |
| `~/Desktop/fourth-out-wt/work` (supervisor worktree, branch `tarlatan/work`) | `~/Desktop/projects/heald-wt/work` |
| `~/Desktop/fourth-out-checks` (check logs and run outputs) | `~/Desktop/projects/heald-checks` |

The steps, in order: write the configuration (pins `claude` 2.1.331
and `codex` `codex-cli 0.170.0`, the verified Codex pin of v0.3.9, as
fourth-out has), the wrapper, and the check and probe scripts;
`tl-heald worktree create`; copy `node_modules` into the worktree (copy,
never link); the Codex login when the first Codex launch asks for it;
then the probe, which must show `bun run check` and `bun run test`
passing inside the editing profile.

Lessons from fourth-out's onboarding:

- Run the probe before the first session. On fourth-out the first probe
  ran nothing because the agent wrapped the command in a timing shell.
- The sandbox has no network. Anything a session must cite (papers, a
  grammar's specification) goes into the repository as a cited note
  first, as fourth-out did with `docs/references/retrosheet-notes.md`.
- Task rulings are stored by the task file's path in the worktree; read
  them with `tl task status` run from the worktree.
- Every launch needs `--waive`; run launches in the background with
  output to a file, and wait for the completion notice.

## The delegation

fourth-out's standing grants are in its `docs/backlog.md`,
"Delegation". Ask the owner whether the same grants hold for heald,
and record the answer in heald's own backlog before the first session.
