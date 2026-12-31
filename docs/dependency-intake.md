# Dependency intake

Reviews follow the dependency-intake skill. Every package is pinned
exactly in `package.json`, and `bun run setup` installs it from the
committed lockfiles. The lint toolchain is the one the vendored
reference config was checked against
(`.claude/skills/effect-v4/lint/README.md`, skills v2.0.0).

## Bun 1.5.0 (runtime and package manager)

- Why: Bun runs vitest, the scripts and the lint toolchain, and installs
  from the committed lockfiles. heald moved from 1.4.5 to 1.5.0 on
  2026-12-19, with the owner's OK. The tarlatan coordinator had already
  upgraded the machine's `bun`, after finding that 1.4.5's FTL JIT
  intermittently miscompiles Effect's `pipeArguments`
  (oven-sh/bun#50400, the owner's report), which shows as random
  `TypeError`s or "Schema validation failed" in Effect code. On 1.5.0
  that report's repro harness had no failures in 240 runs (Tarlatan's
  report). heald had seen no such failure, but it runs Effect under
  Bun.
- Breaking changes in 1.5 that were checked against heald: the changes
  to `bun test` do not apply, since heald runs vitest through Bun;
  `--frozen-lockfile` now refuses a direct dependency locked outside
  its range, and `bun run setup` passed on 1.5.0 with no change to
  either lockfile; `bun build`, `Bun.serve()`, `bun:sqlite` and
  `Bun.write` are not used.
- Stack depth: heald's stack-safety tests were sized on 1.4.5. On
  1.5.0, T04a1's recursive lowering walk, planted again, still fails
  the 100,000-alternative test with `RangeError`.
- Pinning: exact, in CI's `setup-bun` step (`bun-version: 1.5.0`), and
  the machine's `bun` is 1.5.0.

## Node 26.6.0 and actions/setup-node v7.2.0, for tests only

- Why: heald is published for Node, and Bun's engine reuses the stack
  frame of a call in tail position, so a stack overflow that users would
  see under Node passes the tests under Bun (T08e). The owner chose on
  2026-12-18 to run the tests under both.
- Alternatives considered: a lint rule against recursion, which heald has
  as well, but which cannot show what an engine does.
- Footprint: none in the package. Node is needed to run `bun run test`, and
  the action runs only in CI.
- Fit: Vitest runs under Node without changes, and all the files selected
  for it pass.
- Release cycle and maintenance: Node 26.6.0 is dated 2026-08-03 in
  nodejs.org's release index. The action is GitHub's own; v7.2.0 was
  published on 2026-12-02. An upgrade of Node can change its stack depth,
  so rerun `test/node/runtime.test.ts` with it.
- Security and supply chain: the action is pinned by commit,
  `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`, which GitHub's API gives for
  the tag v7.2.0. The action downloads Node from the releases of
  `actions/node-versions`, and heald does not check that download by hash.
- License: MIT for the action, and nothing from Node is copied into heald.
- Pinning: exact, in `.node-version`, which CI's `setup-node` step reads. A
  test compares it with the Node that runs the tests.
- Checked on 2026-12-25 by the coordinator: the tag's commit, release date
  and license through GitHub's API, the action's `action.yml` at that
  commit, and CI's log, which shows Node 26.6.0 installed.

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

## Vendored code (github.com/Ethan826/skills, tag v8.0.0)

- Why: Claude Code launched by tarlatan reads only project and local
  settings, and Codex reads `.agents/skills`, so the house skills reach
  a supervised agent only as copies in the repository. The gates' fixtures
  and runners come from the same commit, so the gates test what the skills
  repository tested.
- What, from commit `9830c545491904a1315b2a96935885cda69f54cf` (tag
  v8.0.0), unmodified:
  - `.claude/skills/`: `agent-baseline`, `decision-core-architecture`,
    `effect-v4`,
    `readable-functional-code`, `proof-dossier`,
    `compose-published-primitives`, `adversarial-procedure-review`,
    `gate-integrity`, `test-first`, `dependency-intake`,
    `exact-and-total`, `humanized-prose-review`, `retrospective` and
    `pyramid-of-proof`. The plan
    named `property-based-testing`, which the skills repository does not
    hold.
  - `tools/lint-check/`: `checks/effect-v4-lint` (runner, module check,
    fixtures, expectations) and, in `bundle/`, a second copy of the lint
    bundle, which the fixtures import by relative path.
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
  and the gates' copies are identical. Moved to v2.2.0 on 2026-12-14:
  four files changed, all in `.claude/skills` (`agent-baseline/SKILL.md`,
  and `proof-dossier`'s `SKILL.md`, `check-axioms.sh` and a new
  `test-clean.sh`); the other three directories are byte-identical. The
  new `check-axioms.sh` makes its work directory under `$TMPDIR` and
  removes only the root's `.lake/build`, so heald's `proofs/bin/mktemp`
  and `proofs/bin/lake` shims were removed. It is also stricter: the
  words sorry or admit in any `.lean` file under the project root
  outside `.lake/` fail it, comments included, as do any symbolic link
  under the root outside `.lake/` and sorryAx in the regenerated report;
  it no longer scans the build log. So each gate fixture is now its own
  project under `proofs/fixtures/` (`gate-clean`, `gate-sorry`,
  `gate-extra`).
  Moved to v2.5.0 on 2026-12-17, for the exception that lets core code
  call `Object.freeze`, which the design's frozen snapshots need. Three
  skills changed: `compose-published-primitives` counts established forms
  as prior art, and `effect-v4` and `decision-core-architecture` define a
  closed vocabulary once, as a `Schema.Enum` in TypeScript. The lint
  fixtures changed to match, with four new files. The one place
  in heald that lists fixed names in a schema, `test/support/parse.ts`,
  uses `Schema.Literals` over named constants, which the new rules still
  allow, so it stays as it is. `tools/prose/` and
  `tools/tsdoc/` are byte-identical.
  Moved to v2.6.0 on 2026-12-18, at the owner's request, so that the
  parse stack's operation can keep the idiomatic name `push`. The lint
  banned every call of a method named `push`; it now judges array
  mutation by the receiver's type, through `functional/immutable-data`,
  with `ignoreClasses: "fieldsOnly"` so that a mutating call inside a
  class is still flagged. A mutable tuple type escapes the rule, which the
  config names as a blind spot. Only `effect-v4` and the lint fixtures
  changed, with two new fixture files; `tools/prose/` and `tools/tsdoc/`
  are byte-identical.
  Moved to v3.0.0 on 2026-12-18, at the owner's request, for its
  TypeScript guidance; v2.7.0 came with it. Three skill documents changed.
  `effect-v4` and `readable-functional-code` treat a bare identity value
  (`""`, `[]`, a sum from `0`) as a magic constant, to be taken by name
  from Effect (`String.empty`, `Arr.empty()`, a `Reducer`'s
  `combineAll`). `agent-baseline` asks, for every defect found, which rule
  or gate should have caught it; its block moved from v3 to v4, and
  AGENTS.md has it reinstalled with `baseline.sh install`. No lint rule or
  fixture changed, and `tools/prose/` and `tools/tsdoc/` are
  byte-identical.
- License: MIT. A copy of the skills repository's `LICENSE` sits in each
  vendored directory, listed in its manifest.
  Moved to v5.1.0 on 2026-12-24 (the owner chose the tag on 2026-12-23).
  The lint config is now a bundle of 26 scripts and a manifest. New at
  error level: recursion in core code, a bare empty string or array, a
  bare fold seed, and string `+` outside tests. heald had ten bare empty
  arrays to fix; T08c had already removed the recursion.
  `tools/recursion/check.sh` runs the bundle's recursion audit in
  `bun run check`, always with an empty list of approvals, and requires
  it to refuse a planted recursion. `tools/prose` and `tools/tsdoc` are
  unchanged. Not adopted yet: v5.1.0's rule that TSDoc gives the reason
  for a rule and cites no internal ruling. heald's TSDoc cited
  the design by section until T08d removed the citations.
  The owner approved v7.0.0 of the skills on 2026-12-28, and the coordinator
  updated heald's vendored copies the same day. In this version:
  - The shared block in AGENTS.md went from v4 to v6. An agent now runs a prose
    review before it shows or commits prose. After finding a defect, the agent
    says which check will stop the defect from recurring. After finding a
    mistake of its own, the agent opens the skill `retrospective` before it
    commits.
  - `humanized-prose-review` and `retrospective` are new in heald. The block
    tells agents to use both. A supervised agent can open only the skills in
    this repository, so the coordinator copied both into it.
  - `gate-integrity` has new rules, and heald breaks some of them. The task that
    compares heald's gates with the rules is in `docs/backlog.md`.
  - The prose linter has two new rules. `serial-comma` requires a comma before
    the last "and" or "or" of a list. `quote-punctuation` requires commas and
    periods inside the closing quotation mark. Neither rule blocks.
  - `humanized-prose-review` includes a modified copy of Humanizer 4.0.0
    (github.com/blader/humanizer, through commit 3e5f816), MIT, Copyright (c)
    2025 Siqi Chen. `NOTICE.md`, in the skill's folder, lists the changes and has
    the license text.
  - With `scripts/detect.py` in `humanized-prose-review`, an agent can send
    text to services on the internet that judge whether an AI wrote it. That
    skill tells the agent to ask the owner for permission first. heald's
    checks do not run that script.
  - The files in `tools/lint-check/` and `tools/tsdoc/` are the same as at v5.1.0.

  The owner approved v8.0.0 on 2026-12-30, and the coordinator updated the
  copies the same day. In this version:
  - `pyramid-of-proof` is new. It says which claims need tests against the real
    outside system, which need an exhaustive search within bounds, and which
    need a proof. `proof-dossier` refers to it, so the coordinator copied it
    into heald.
  - `proof-dossier` says what evidence each label in a dossier needs. The
    coordinator checked the 37 rows of heald's dossier that are labeled
    "derived," and all of them keep the label. The rows for L9 and L13 had no
    example and now have one. The coordinator also proved the examples of the tasks
    T02b, P-a1, P-a2, P-b1, P-b2 and P-i2 in
    `docs/plans/2026-12-30-dossier-witnesses.lean`.
  - Three rules are looser. In v7.0.0, an agent could not close
    a review finding by editing the document alone. Now it can in the cases that
    `proof-dossier` lists. An agent used to need witnesses and negative controls
    for every theorem, and now needs them only for a theorem that states a claim
    in the dossier. A dossier is now only for a claim that needs a proof
    under `pyramid-of-proof`. As the coordinator reads `pyramid-of-proof`,
    fewer claims need a proof under it than under heald's principle. For
    those claims, AGENTS.md tells agents to follow heald's principle.
  - Under the changelog, each project has to check the claims that it relies on and
    that have no dossier. The coordinator found five in heald that lack a proof. The
    owner accepted them on 2026-12-30, and the dossier lists them. For
    an accepted claim, `proof-dossier` still requires the evidence other than the
    proof. The claim about `representatives` had no direct test, so the
    coordinator wrote `test/oracle/quotient.test.ts`.
  - In `retrospective`, the second reader also gets the agent's messages to the
    owner. The agent tells the owner about each failure before it lands the
    work, whatever the reader's verdict is.
  - The files in `tools/lint-check/`, `tools/prose/` and `tools/tsdoc/` are the
    same as at v7.0.0.

## Lean 4.35.0 and elan 4.2.4

- Why: the claims in `docs/lean.md` are proved in Lean 4, and the
  owner wants that work early (2026-12-13).
- What: `leanprover/lean4:v4.35.0`, pinned in each Lake project's
  `lean-toolchain`. It is the version the vendored `check-axioms.sh` was
  checked on. elan installs it; CI installs elan 4.2.4 from its release
  archive, checked by SHA-256.
- Footprint: outside the TypeScript build. `proofs/` is not linted,
  compiled or shipped.
- Mathlib: see the next section.
- License: Apache-2.0.
- Upgrades: move the toolchain only after rerunning `bun run proofs`,
  whose fixtures fail if the axioms gate's inventory step stops working.

## Mathlib v4.35.0, for proofs/heald only

- Why: the design states heald's theorems against Mathlib's
  `ContextFreeGrammar`, its derivation relation and its `language`
  (design section 10, owner ruling 1), so that what a grammar means is
  Mathlib's definition and not one heald wrote for itself.
- Alternatives considered: a hand-written derivation relation, which
  would make the reference semantics heald's own claim (design 4.1).
- What: tag `v4.35.0` of github.com/leanprover-community/mathlib4,
  commit `56a005855ea17e0b0958f73ec801ae140b0a1679`, required by
  `proofs/heald/lakefile.toml`. `proofs/heald/lake-manifest.json` pins
  it and the eight packages it requires, each by commit. The license of
  each was read from the staged copy at
  `proofs/heald/.lake/packages/<name>/LICENSE`:

  | Package | Commit | License (from its `LICENSE`) |
  | --- | --- | --- |
  | `mathlib` | `56a005855ea17e0b0958f73ec801ae140b0a1679` | Apache-2.0 |
  | `plausible` | `dfa4f38190d07c37e315953e08b90fe2d95b3c24` | Apache-2.0 |
  | `LeanSearchClient` | `d6b4c7be5be75ec4917c873ac50c756dc1436372` | Apache-2.0 |
  | `importGraph` | `a41f0e9a4dea23188ea9cc1c41ac9f8bbafe0b93` | Apache-2.0 |
  | `proofwidgets` | `df72b022e558978a1c50264cfc4d7fec86fa8e04` | Apache-2.0 |
  | `aesop` | `4a174c490d8707121c4a9290800489f105d85e07` | Apache-2.0 |
  | `Qq` | `dce0ad79c486cb1fb504af04f953c3466b0c6db8` | Apache-2.0 |
  | `batteries` | `66e469188fe07963e5cf666c7d4433f45b8131c5` | Apache-2.0 |
  | `Cli` | `c24fe6078c630e89b489bffe59b3e20ac30d12c8` | MIT |

- Import scope: heald imports one Mathlib module,
  `Mathlib.Computability.ContextFreeGrammar`, in `Heald/Grammar.lean`,
  as Statement block 1 writes it. It brings `ContextFreeGrammar`,
  `ContextFreeRule`, `Symbol`, `Derives` and `language`, and with them
  `Finset` and `Set`, which the approved definitions use. No syntax
  change adds another import (`proofs/heald/dossier/syntax-changes.md`).
- Footprint: outside the TypeScript build and the package. Nothing heald
  ships depends on it. `.lake/packages` is ignored by git.
- Fit: only `proofs/heald` requires it; the gate fixtures in
  `proofs/fixtures` have no packages.
- Staging, by the coordinator outside the sandbox on 2026-12-13, before
  T02a: `lake update` in `proofs/heald` took 70 seconds and also fetched
  the 9,031 cache files; `lake exe cache get` then reported "No files to
  download". `.lake/packages` holds nine packages, 7.2 GB, with Mathlib
  at `56a0058`. A session never fetches: the sandbox has no network.
- CI: the workflow runs `lake exe cache get` in `proofs/heald` before
  `bun run verify`, so that CI's build uses Mathlib's compiled files.
- The axioms gate (T02b): `bun run proofs` runs the vendored
  `check-axioms.sh` on `proofs/heald` on every run, with a clean build of
  heald. The gate removes only heald's own `.lake/build` (skills v2.2.0;
  T02b first did this through a `lake` shim, removed with that release)
  and so keeps Mathlib's build; a witness checks on every run that the
  152,630 entries
  under `.lake/packages` are unchanged and that `Heald.olean` was
  rebuilt (ruling C2). A passing `bun run proofs` on the T02b tree, run
  alone in the sandbox on 2026-12-14 after the last correction (ruling
  R6), took 140 seconds by the script's own "done in" line. That run
  covers every stage, the real root-only clean, and the rebuild of heald
  on Mathlib's kept build. Before T02b the whole command took 56
  seconds. Two earlier figures measured something else. R4's 91 seconds
  came from a run that stopped at the theorem-list check, before the
  stages after the gate. R7's 148 seconds came from a run that failed
  at the identity check, the last stage before the command and closure
  checks.
- Release cycle and maintenance: the leanprover-community organization
  tags Mathlib for each Lean release. The owner maintains the pin. An
  upgrade is the owner's: move `lean-toolchain` and the `rev` in
  `lakefile.toml` together, restage outside the sandbox, rerun
  `bun run proofs` on the new pin, and record the result here. No
  session upgrades it.
- Security and supply chain: Lake fetches each package by git commit,
  and the compiled files from Mathlib's cache. `proofs/heald` runs no
  package's executable except through Lake's build.
- License: Apache-2.0 for Mathlib and seven of its dependencies, MIT
  for `Cli`. heald takes no code from them; the proof project imports
  them, and nothing from them is copied into the MIT package.
- Pinning: exact, by commit, in `lake-manifest.json`.

## tarlatan v0.3.9 (external release)

- Why: the owner runs supervised agent cycles through tarlatan.
- What: tag `v0.3.9`, run from the owner's release worktree
  `~/Desktop/tarlatan-release/v0.3.9`.
- Footprint: none in this repository.
- Pinning: the owner's wrapper `tl-heald` refuses to run unless the
  release worktree is at that tag's commit with no changes.
- License: MIT.

## commonmark 0.31.2, for tests only

- Why: T02d cross-checks the design's 13 Statement blocks, their count
  and their contents, against a CommonMark parser (owner, 2026-12-14).
  The extractor in `test/support/statements.ts` tracks fences by hand
  and refuses Markdown outside the design's subset; five of T02a's
  reviews each found a new way to hide a block from it. A parser that
  implements the spec is the second line of defense. Neither the
  standard library nor any package in `bun.lock` parses Markdown.
- Alternatives considered: `micromark` 4.0.3 (MIT), which also follows
  CommonMark, has 18 direct dependencies and emits events or HTML; a
  syntax tree needs `mdast-util-from-markdown` and more on top.
  `markdown-it` 15.0.3 (MIT) has six dependencies, turns on extensions
  by default and yields a token stream. `marked` 18.4.1 (MIT) has none,
  but does not aim at strict CommonMark. A parser of our own repeats
  what T02a's reviews kept breaking. `@types/commonmark` 0.27.10 was
  written for an older version and is not a reviewed type; the test
  declares the members it uses in `test/support/commonmark.d.ts`.
- Footprint: four packages, all dev-only: `commonmark` 0.31.2 (16
  files, 673,094 bytes unpacked), `entities` 3.0.1 (BSD-2-Clause),
  `mdurl` 1.0.1 (MIT) and `minimist` 1.2.8 (MIT, used only by
  `commonmark`'s command-line `bin`, which nothing runs). None of the
  three has dependencies of its own. Nothing ships.
- Fit: imported by the T02d cross-check, `test/support/crosscheck.ts`,
  and by its tests in `test/docs/crosscheck.test.ts`. The tests check the
  runtime export names and use the exported `Node` constructor to
  validate node references. It uses `Parser`, `Node`, the node walker and
  five node fields; the renderers go unused. The import says the test reads Markdown as CommonMark does.
- Release cycle and maintenance: the reference implementation of the
  CommonMark spec, by the spec's author John MacFarlane (npm maintainer
  `fiddlosopher`). 0.31.0 was published on 2024-01-28, 0.31.1 on
  2024-07-28 and 0.31.2, the `latest` tag, on 2024-09-19; it implements
  spec 0.31.2, the version `statements.ts` cites. The versions are below
  1.0 and follow the spec. An upgrade can change how a document parses,
  so it is a review: read the spec's changes and rerun the cross-check's
  fixtures.
- Security and supply chain: none of the four packages has a
  `preinstall`, `install` or `postinstall` script. `entities` has a
  `prepare` script, which runs only for an install from git, and Bun runs
  no dependency's lifecycle script unless `trustedDependencies` lists
  it, which `package.json` does not. No downloaded binaries and no
  network access at run time.
- License: the registry lists BSD-2-Clause, and the tarball's `LICENSE`
  is the two-clause BSD text (copyright 2014, John MacFarlane), followed
  by MIT notices for `lib/from-code-point.js` and for benchmark samples
  the tarball does not include. A comment at the top of `lib/index.js`
  says "BSD3"; the `LICENSE` file governs. All compatible with MIT;
  nothing is copied into heald.
- Pinning: exact, `0.31.2` in `devDependencies`, added with
  `bun add -E -d commonmark@0.31.2`. `commonmark` asks for `~3.0.1`,
  `~1.0.1` and `~1.2.8`, and on 2026-12-14 the newest version in each
  range was 3.0.1, 1.0.1 and 1.2.8; `bun.lock` holds them.
- Checked on 2026-12-14, with network, by the coordinator's drafting
  agent:
  - `npm view commonmark@0.31.2` gave the license, the three dependency
    ranges, the scripts (`build`, `lint`, `test`, `prepublish`,
    `pretest`), the `bin`, the `exports` map (`require` to
    `dist/commonmark.js`, `default` to `lib/index.js`), the maintainer
    and the integrity
    `sha512-2fRLTyb9r/2835k5cwcAwOj0DEc44FARnMp5veGsJ+mEAZdi52sNopLu07ZyElQUz058H43whzlERDIaaSw4rg==`;
    `npm view commonmark time` and `dist-tags` gave the dates above and
    `latest` 0.31.2.
  - `npm pack commonmark@0.31.2` into an empty scratch directory: the
    tarball's SHA-512 equals that integrity, and its shasum is
    `9d8d5439c82c9a235154d858a53e1a7965d573a5`. Nothing in it was run. The
    files read were `LICENSE`, `package.json`, `lib/index.js` (exports
    `Node`, `Parser`, `Renderer`, `HtmlRenderer`, `XmlRenderer`),
    `lib/node.js` and `lib/blocks.js`. The copy was deleted afterward.
  - `npm view` of `entities@3.0.1`, `mdurl@1.0.1` and `minimist@1.2.8`
    gave each license, no dependencies and no install scripts; of each
    range, the version above; of `micromark`, `markdown-it`, `marked`
    and `@types/commonmark`, the facts under "Alternatives considered".
