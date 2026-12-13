# Bootstrap plan

Written 2026-12-13 by the coordinator, for the owner's approval. The
coordinator does this work directly, because tarlatan needs a
repository with gates before it can run. Nothing here designs heald;
the design is the first tranche after this one.

It follows fourth-out's bootstrap (`~/Desktop/fourth-out`, commit
`567cad1`) and departs from it where `vision.md`'s principle, "always do
the most rigorous thing", asks for more. Each departure is marked
**Stricter**.

## Pins

Every version is exact. The lint toolchain is the one the vendored
rules were checked against (`effect-v4/lint/README.md` at skills
v2.0.0). Each package gets an intake record in
`docs/dependency-intake.md` (skill `dependency-intake`).

| What | Pin | Source of the pin |
| --- | --- | --- |
| Skills | `Ethan826/skills` tag v2.0.0, commit `15640e2` | Latest release, 2026-12-13 |
| effect, @effect/vitest | 4.2.1 | npm latest; what `effect-v4` was checked against. **Stricter** than fourth-out's 4.1.4 |
| TypeScript | 6.0.3 | The lint README; typescript-eslint 8.74.0 rejects 7.x |
| eslint, @eslint/js | 10.16.0, 10.0.1 | The lint README |
| typescript-eslint | 8.74.0 | The lint README |
| eslint-plugin-functional | 10.0.1 | The lint README |
| vitest | 5.1.2 | npm latest, inside @effect/vitest 4.2.1's peer range (>=5.0.0 <6.0.0) |
| bun | 1.4.5 locally; CI pinned to the same | Installed version |
| Lean | `leanprover/lean4:v4.35.0` in `proofs/lean-toolchain` | The version `check-axioms.sh` was checked on |
| Mathlib | none yet | The design decides, after checking whether Mathlib defines context-free grammars (`docs/lean.md`) |

## Files

| Path | What | Model |
| --- | --- | --- |
| `package.json` | Name `heald-parser`, version `0.0.0`, `"private": true` until the packaging tranche, so nothing publishes by accident. Scripts `check`, `test`, `proofs`, `verify` | fourth-out |
| `bun.lock` | Committed | fourth-out |
| `LICENSE` | MIT, copyright Ethan Kent | fourth-out |
| `tsconfig.json` | fourth-out's strict options, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` included | fourth-out |
| `AGENTS.md`, `CLAUDE.md` | Project instructions with the agent-baseline block; `CLAUDE.md` imports `AGENTS.md` | fourth-out, rewritten |
| `.claude/skills/` + `VENDORED.json`, `.agents/skills` link | Vendored at v2.0.0, pinned by hash: `agent-baseline`, `effect-v4`, `readable-functional-code`, `proof-dossier`, `compose-published-primitives`, `adversarial-procedure-review`, `property-based-testing`, `gate-integrity`. `exact-and-total` joins when skills v2.1.0 is tagged | fourth-out |
| `eslint.config.js` | The vendored rules with heald's parameters. The layer table is provisional (one layer, `core`) and the design replaces it | fourth-out |
| `lint-fixtures/`, `test/lint/fixtures.test.ts` | Must-fail and clean fixtures, each required to report what `expected.json` lists. Brought up to the eslint 10 rule set | fourth-out |
| TSDoc gate | `readable-functional-code/tsdoc/tsdoc-gate.ts`, wired into `check` | Skills v2.0.0 |
| `tools/prose/` | The prose gate, vendored from `humanized-prose-review/scripts` at v2.0.0, with its must-fail and clean fixtures | fourth-out |
| `test/docs/vendored.test.ts` | Every vendored file matches its pinned hash | fourth-out |
| `proofs/` | A Lake project on the pinned toolchain with no heald statements yet. `check-axioms.sh` vendored from `proof-dossier`, wired into `bun run proofs` from the first commit, with fixtures proving it bites: a theorem using `sorry` and one using an extra axiom must each fail, a clean one must pass. **Stricter**: waxwing does not gate its axioms report (Ethan826/waxwing#3) | `proof-dossier` |
| `.github/workflows/ci.yml` | Runs all of `bun run verify`, the Lean gate included, with actions pinned by commit. **Stricter**: fourth-out's CI runs the core only | fourth-out |
| `docs/dependency-intake.md` | One record per package and for the Lean toolchain | fourth-out |
| `docs/backlog.md` | A "Delegation" section with fourth-out's grants, which the owner confirmed hold here | fourth-out |

`bun run verify` must pass before the bootstrap commit. With no source
yet, every gate needs a non-empty input, so each runs on its own
fixtures. A gate that passes on nothing fails (skill `gate-integrity`).

## tarlatan onboarding

After the bootstrap commit, as `docs/handoff.md` lists, on release
v0.3.9 with `claude` 2.1.331 and `codex-cli 0.170.0`:

1. Write `~/.config/tarlatan/heald.json`, the wrapper `tl-heald`, and
   `check-heald.sh` (runs `bun run verify`, the Lean gate included).
2. Write `probe-heald.sh`.
3. `tl-heald worktree create` at `~/Desktop/projects/heald-wt/work`,
   with state in `heald-state` and logs in `heald-checks`, all under
   `~/Desktop/projects`. Copy `node_modules` into the worktree (copy,
   never link). The Lean toolchain comes from elan's shared store, which
   the sandbox must be able to read; the probe confirms that.
4. Run the probe: `bun run check`, `bun run test` and `bun run proofs`
   must pass inside the editing profile.

The folder is still `heddle`. Paths in the tarlatan configuration point
at the current folder and are rebound when the owner renames it, as
fourth-out's last move was.

## What approval covers, and what still needs an OK

Approving this plan covers: creating the files above, installing the
pins, downloading the Lean toolchain through elan, steps 1 to 4 of the
onboarding including one probe launch, and the bootstrap commit on
`main`.

Still asked separately: the push to GitHub, each later change to
tarlatan's configuration, and anything this plan does not list.

## Cost

- Coordinator time: one session, mostly install, wiring and gate
  fixtures. No subagents.
- One probe launch: a single Claude run in the editing profile.
- Network: npm installs, the Lean toolchain (a few hundred MB), and
  GitHub Actions minutes per push.
- Not included: the design tranche, which is next and is costed in its
  own task.

## As built (2026-12-13)

The owner approved this plan on 2026-12-13. Where the bootstrap
departed from it:

- `property-based-testing` is not in the skills repository at v2.0.0,
  so it is not vendored. `test-first` and `dependency-intake` were added,
  since implementation sessions need both, and
  `decision-core-architecture`, the owner's architecture, which the plan
  left out by mistake.
- CI runs on Ubuntu, where `sh` is dash, so `bun run baseline` calls the
  bash-only `baseline.sh` with `bash`.
- On macOS, `mktemp -d` with no template ignores TMPDIR, and the vendored
  `check-axioms.sh` uses that form, so the tarlatan sandbox refused its
  writes. `proofs/bin/mktemp` redirects that one form into `proofs/.tmp`,
  and `proofs/check.sh` fails if the redirect does not hold. The skills
  repository has proposed the fix for its next patch; the shim goes when
  that release is vendored.
- The TSDoc gate needs TypeScript 7.0.2 and the lint toolchain needs
  6.0.3, so the gate runs from `tools/tsdoc/` with its own vendored
  lockfile. `bun run setup` installs both.
- The lint-rule fixtures and their runner are vendored from the skills
  repository's `checks/effect-v4-lint` into `tools/lint-check/`, unchanged,
  in place of fourth-out's adapted copies.
- The Lean gate's fixtures live in `proofs/fixtures/`, one Lake project
  with three libraries; only the clean one is a default target.
- CI installs elan 4.2.4 from its release archive, checked by SHA-256,
  because elan's install script always fetches the latest release.
- The owner's artwork, The First Pass, heads the README through a
  `<picture>` element, so GitHub shows the dark copy in dark mode.
  `test/docs/artwork.test.ts` keeps the dark copy equal to the master
  apart from its theme attribute.
