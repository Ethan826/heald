# Dependency intake

Reviews follow the dependency-intake skill. Every package is pinned
exactly in `package.json`, and `bun run setup` installs it from the
committed lockfiles. The lint toolchain is the one the vendored
reference config was checked against
(`.claude/skills/effect-v4/lint/README.md`, skills v2.0.0).

## effect 4.2.1

- Why: heald is a parser library on Effect v4 (`vision.md`). Its data
  types, `Result` and Schema are the library's vocabulary, and a second
  functional-programming library beside Effect is an anti-goal.
- Alternatives considered: fp-ts, which its author has moved to Effect;
  plain TypeScript, which would need its own result and collection
  types.
- Footprint: no runtime dependencies. heald's one runtime dependency.
- Fit: the core imports `effect` and nothing else.
- Release cycle and maintenance: Effect-TS organization. Minor releases
  add and rename APIs, so every upgrade is a review (skill `effect-v4`
  lists the v3 names that no longer exist). 4.2.1 is the latest release
  (2026-12-06) and the version `effect-v4` was checked against.
- Security and supply chain: no install scripts, no downloaded binaries.
- License: MIT.
- Pinning: exact. As a library heald will later need a peer range for
  its users; the packaging tranche decides it. `@effect/vitest` moves
  with it.

## @effect/vitest 4.2.1 and vitest 5.1.2

- Why: Effect-aware tests (`it.effect`, shared layers) and their runner.
- Alternatives considered: `bun test`, which `@effect/vitest` does not
  support; `node:test`, which has no Effect helpers.
- Footprint: dev-only. vitest brings vite with rolldown and
  lightningcss, which ship platform-specific native binaries as optional
  packages.
- Fit: test files only.
- Release cycle and maintenance: `@effect/vitest` is versioned with
  `effect` and accepts vitest `>=5.0.0 <6.0.0`; 5.1.2 is the latest in
  that range.
- Security and supply chain: native bundler binaries from the npm
  registry.
- License: MIT.
- Pinning: exact.

## typescript 6.0.3

- Why: the compiler and the type-aware lint rules.
- Alternatives considered: TypeScript 7, which typescript-eslint 8.74.0
  rejects.
- Footprint: dev-only, no dependencies.
- License: Apache-2.0.
- Pinning: exact, held below 6.1 until typescript-eslint supports newer.

## eslint 10.16.0, @eslint/js 10.0.1, typescript-eslint 8.74.0, eslint-plugin-functional 10.0.1

- Why: the house rules (`.claude/skills/effect-v4/lint/eslint.rules.js`)
  are written for exactly these versions.
- Alternatives considered: Biome or oxlint, neither of which runs the
  type-aware rules or eslint-plugin-functional.
- Footprint: dev-only.
- Fit: the whole lint surface. `tools/lint-check/` proves each rule
  group still reports.
- Release cycle and maintenance: moved only together with the skills
  repository's `checks/effect-v4-lint`, which pins the same set.
- License: MIT.
- Pinning: exact, as one family.

## typescript 7.0.2, in tools/tsdoc only

- Why: the vendored TSDoc gate reads the syntax tree through
  `typescript/unstable/*`, which only TypeScript 7 provides.
- Fit: installed in `tools/tsdoc/node_modules` from
  `tools/tsdoc/bun.lock`, both vendored from the skills repository's
  `checks/readable-functional-code-tsdoc`. The rest of the project never
  resolves it.
- License: Apache-2.0.
- Pinning: exact; `tools/tsdoc/check.sh` fails if the installed version
  differs from the pin.

## Vendored code (github.com/Ethan826/skills, tag v2.1.0)

- Why: Claude Code launched by tarlatan reads only project and local
  settings, and Codex reads `.agents/skills`, so the house skills reach
  a supervised agent only as copies in the repository. The gates' fixtures
  and runners come from the same commit, so the gates test what the skills
  repository tested.
- What, from commit `20813d257d969b6f97e7cea7b6f8becd84017cb7` (tag
  v2.1.0), unmodified:
  - `.claude/skills/`: `agent-baseline`, `decision-core-architecture`,
    `effect-v4`,
    `readable-functional-code`, `proof-dossier`,
    `compose-published-primitives`, `adversarial-procedure-review`,
    `gate-integrity`, `test-first`, `dependency-intake` and
    `exact-and-total`. The plan
    named `property-based-testing`, which the skills repository does not
    hold.
  - `tools/lint-check/`: `checks/effect-v4-lint` (runner, module check,
    fixtures, expectations) and a second copy of `eslint.rules.js` beside
    the fixtures, which import it by relative path.
  - `tools/prose/`: `tell_lint.py` and `tell_rules.json`.
  - `tools/tsdoc/`: `checks/readable-functional-code-tsdoc` (cases,
    fixtures, `package.json`, `bun.lock`) and `tsdoc-gate.ts`.
- Pinning: each directory has a `VENDORED.json` listing the SHA-256 of
  every copied file and the project's own files kept beside them;
  `test/docs/vendored.test.ts` fails on any difference.
- Refresh: `git archive` the new tag, rewrite the manifests, rerun
  `bun run verify`, and record the tag here. History: vendored at
  v2.0.0 on 2026-12-13, then moved to v2.1.0 the same day to add
  `exact-and-total`; between the two tags only skill documents changed,
  and the gates' copies are identical.
- License: MIT. A copy of the skills repository's `LICENSE` sits in each
  vendored directory, listed in its manifest.

## Lean 4.35.0 and elan 4.2.4

- Why: the claims in `docs/lean.md` are proved in Lean 4, and the
  owner wants that work early (2026-12-13).
- What: `leanprover/lean4:v4.35.0`, pinned in each Lake project's
  `lean-toolchain`. It is the version the vendored `check-axioms.sh` was
  checked on. elan installs it; CI installs elan 4.2.4 from its release
  archive, checked by SHA-256.
- Footprint: outside the TypeScript build. `proofs/` is not linted,
  compiled or shipped.
- Mathlib: none yet. The design decides, after checking whether Mathlib
  defines context-free grammars.
- License: Apache-2.0.
- Upgrades: move the toolchain only after rerunning `bun run proofs`,
  whose fixtures fail if the axioms gate's inventory step stops working.

## tarlatan v0.3.9 (external release)

- Why: the owner runs supervised agent cycles through tarlatan.
- What: tag `v0.3.9`, run from the owner's release worktree
  `~/Desktop/tarlatan-release/v0.3.9`.
- Footprint: none in this repository.
- Pinning: the owner's wrapper `tl-heald` refuses to run unless the
  release worktree is at that tag's commit with no changes.
- License: MIT.
