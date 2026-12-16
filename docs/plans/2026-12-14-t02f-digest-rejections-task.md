# T02f: the rejection fixtures of the digest tool

## Task

This task runs after T02e lands. The tranches run in this order: T02d,
the CommonMark cross-check
(`docs/plans/2026-12-14-t02d-commonmark-task.md`); T02c, the digests of
the executable definitions (`docs/plans/2026-12-14-t02c-digests-task.md`);
T02e, the kernel controls (`docs/plans/2026-12-14-t02e-controls-task.md`);
then T02f, this task.

Codex's task review of T02c (`mxnjsv5j-d6dssk`) raised this finding.
Verbatim, without its source links:

```text
F8. Add the missing rejection fixtures. Both helper negatives exercise `opaqueInfo`. They cannot distinguish the remaining unsupported declarations, attributes, or malformed expression cases. The plan also lacks named negatives for malformed required-list input, malformed JSON, and missing or repeated edit anchors. Add checker-level fixtures and passing twins for these branches. For recursive `partial def`, expect the opaque diagnostic. A nonrecursive `partial def` that Lean lowers to an ordinary definition belongs to the existing source check, since the kernel representation does not preserve that spelling.
```

The owner's ruling of 2026-12-14 split the answer to that finding. T02c
writes every refusal as behavior and tests the opaque refusal with two
helpers, `opaque_helper` and `partial_helper`. T02f adds the negative
fixtures, each with a passing twin, for every other refusal branch:
the other refused kinds and attributes, the refused expressions, and the
malformed inputs and edit anchors. A refusal that already works stays
as it is. If a fixture shows a refusal missing or wrong, this task fixes
it.

Read AGENTS.md; the T02c task, rulings C3 (the serialization), C4 (what
it refuses), C5 (where the checks run), C6 (its fixtures) and C7 (its
mutants); the T02e task's "Input domain" section, which reuses T02c's
list reader for `controls-required.txt`; `proofs/functions.sh`;
`proofs/tools/Functions.lean` and `FunctionsCases.lean`;
`test/support/functions.ts`; `test/support/lean.ts:302`; and the skill
`gate-integrity`.

### The coordinator's probes (2026-12-14)

Each probe was a scratch file outside the repository, elaborated with
`lake env lean` in the built `proofs/heald`.

1. In a file importing `Heald.Attr`, under `namespace Heald`, Lean
   reports: `caseAx` (an `axiom`) as an axiom; `caseOpaque` (an
   `opaque`) as opaque; `caseUnsafe` (an `unsafe def`) as a definition
   with safety unsafe; `caseImpl`, a definition with
   `@[implemented_by caseImplTarget]`, with `implemented_by (some
   Heald.caseImplTarget)`; `caseExtern`, a definition with
   `@[extern "heald_case"]`, with `extern true`; and `casePartial`, a
   recursive `partial def`, as opaque, with neither the partial flag
   nor `implemented_by`.
2. A non-recursive `partial def ph (n : Nat) : Nat := n` becomes an
   ordinary safe definition. The kernel keeps nothing of the spelling.
3. Values built directly: a `ConstantInfo.quotInfo` and a
   `ConstantInfo.defnInfo` with safety `partial` construct, and they
   classify as a quotient and a partial definition (`isPartial` true). A
   safe `defnInfo` classifies as a definition.
4. The probe encoder rendered a free variable as `!FVAR` and a level
   metavariable inside a sort as `T(!MVAR)`. Those were the probe's
   placeholders; T02c's tool refuses them instead.

## Input domain

- The tree as T02c and T02e leave it, to the extent their tasks fix it:
  `proofs/functions.sh`, which `proofs/check.sh` calls and
  `bun run proofs:functions` runs alone; `proofs/tools/Functions.lean`,
  whose traversal and serialization take a constant or an expression as
  root and refuse what T02c's ruling C4 lists;
  `proofs/tools/FunctionsCases.lean` with T02c's controlled cases;
  `test/support/functions.ts` with the required-list reader, the JSON
  reader, the hash reader and the fixture generator with its anchors;
  `functions.txt`, `functions-required.txt`, `controls.txt` and
  `controls-required.txt` committed, the last read by the same list
  reader. Check the T02c and T02e handoffs for the names they report. If
  these files do not offer what this paragraph says, stop and say so in
  a blocked handoff.
- Mathlib and its dependencies are staged in
  `proofs/heald/.lake/packages` (7.2 GB, ignored by git). The sandbox has
  no network: never run `lake update`, `lake exe cache get` or anything
  else that fetches, and never delete anything under
  `proofs/heald/.lake/packages`. The gate removes and rebuilds
  `proofs/heald/.lake/build`, as its witness requires; remove that
  directory no other way.
- Lean 4.35.0 and the pinned Mathlib. No other dependency.

Outside the domain: a refusal that cannot be shown without changing an
approved definition, `functions.txt` or `controls.txt`. Make no such
change; end with a blocked handoff naming it.

## Rulings (coordinator, 2026-12-14; all settled)

### C1. The refused kinds and attributes

The cases file gains one negative per refused kind or attribute, under
`Heald.Cases`, each serialized as a constant root. Each fails closed,
and its message names the constant and the kind or attribute:
- an `axiom`;
- an `opaque`;
- a recursive `partial def`, which must give the opaque message (probe
  1);
- an `unsafe def`;
- a safe definition with `implemented_by`;
- a safe definition with `extern`;
- a quotient and a definition whose safety is `partial`, built as
  `ConstantInfo` values (probe 3), since no declaration in a heald
  module produces them, and passed to the same kind check the traversal
  uses.

The twin is a safe definition with neither attribute, which passes. One
more case shows that refusal applies to reached constants as well as
roots: a safe definition that mentions the `axiom` fails, and the message
gives the axiom.

The non-recursive `partial def` is not a kernel case (probe 2). Its
guard is the existing source check, which rejects the token `partial` in
every Lean file under `proofs/heald` (`test/support/lean.ts:302`). Add a
unit test that `forbiddenIn` reports `partial` in a non-recursive
`partial def`, and add the case to the cases file as one the serializer
accepts, with a comment that says why.

### C2. The refused expressions

The cases file gains expression roots, built as `Expr` values: a free
variable, a metavariable, and a sort over a level metavariable. Each
fails closed, naming what it found. The twin is a closed expression, such
as `fun x : Nat => x`, which passes.

### C3. Malformed inputs and anchors

Unit tests in `test/docs/functions.test.ts` (vitest, `bun run test`)
call the readers of `test/support/functions.ts`. Each negative asserts
its own message, which names the item:
- the required-list reader, on a blank line, a comment line, a repeated
  line, a line that is not a plain Lean name, a missing final newline,
  and an empty file. The twins are the committed `functions-required.txt`
  and `controls-required.txt`;
- the JSON reader, on text that is not JSON, a value that is not an
  array, an object with an extra field, one missing a field, a field
  that is not a string, and names out of the required order. The twin is
  a well-formed array for the committed list;
- the fixture generator, on an anchor that does not occur and one that
  occurs twice. The twin is each anchor of T02c's fixtures applied to its
  committed source.

Export a reader that is not yet exported if a test needs it, with a
TSDoc comment. Change no reader's behavior except to add a missing
refusal, and report each such change.

Added by the coordinator when T02c landed (T02c's ruling R14): T02c
tests strict UTF-8 decoding only on bytes in memory, because its sandbox
could not write a binary file. So a `readFile` that bypassed
`decodeUtf8` would pass every test. Before T02f's session the
coordinator commits a binary fixture,
`test/docs/fixtures/functions/invalid-utf8.json`, whose text field holds
the byte 0xFF. A test reads it through `readFile` and expects the
refusal that names its path. The mutant is `readFile` returning to
`readFileSync(path, "utf8")`.

Added by the coordinator when T02e landed (gate review
`mxpc5o7f-y77i9g`, moved here by the owner): the scan for lone
surrogates in `test/support/parse.ts` recurses, so a JSON value nested
45,000 deep overflows the stack. The reader then throws, where it should
refuse the file with its name and a bounded excerpt. Walk the decoded
value iteratively. The test sends that value through both consumers,
`compareJson` and `placementFromJson`, with a shallow value as the twin.
The mutant is the recursive scan.

### C4. Mutants to run and report

As T02c's ruling C7 says: make each mutant as an edit to the tool's own
files in the worktree, never as a file in `proofs/.tmp`; run
`bun run proofs:functions` for the Lean cases and `bun run test` for the
unit tests; restore the file and confirm `git diff` shows nothing for
it. A mutant counts as caught only when its own fixture fails by its own
assertion. At least:
- each refused kind and attribute accepted in turn: its case in ruling
  C1;
- refusal checked at the root only: the reached-axiom case;
- each refused expression accepted in turn: its case in ruling C2;
- each reader rule removed in turn: its unit test;
- the anchor count check removed: both anchor tests.

### C5. Records

- `proofs/heald/dossier/README.md`: one sentence that the digest tool's
  refusals each have a negative fixture.
- `docs/backlog.md`, under "T02b and T02c": review `mxnjsv5j-d6dssk`'s
  F8 answered by T02c and T02f together, with both tasks' paths.

### C6. The Lean toolchain in the sandbox

As in T02b (its C8): the implementer's sandbox sees elan's toolchain.
The coordinator runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

Run every counterexample and report its result.

| Fact | Counterexample that must not pass |
| --- | --- |
| Each refused kind and attribute fails closed, naming it. | Each of the eight accepted in turn. |
| A recursive `partial def` gives the opaque message. | A message for another kind, or acceptance. |
| Refusal applies to every reached constant. | A check at the root only (a safe definition over an axiom passes). |
| A non-recursive `partial def` is caught by the source check. | `forbiddenIn` without `partial` in its token list. |
| Each refused expression fails closed, naming it. | A free variable, metavariable or level metavariable accepted. |
| The required-list reader refuses each malformed list and accepts both committed lists. | Each rule of the reader removed in turn. |
| The JSON reader refuses each malformed shape and accepts a well-formed array. | Each rule of the reader removed in turn. |
| The fixture generator refuses an anchor that is absent or repeated. | The anchor count check removed. |

## Task review

Not yet reviewed.

## Rules

- Never edit the design, `vision.md`, AGENTS.md, this task or any other
  task, `docs/dependency-intake.md`, `docs/coordinator-checkpoint.md`,
  the vendored files under `.claude/skills/` and `tools/`, anything
  under `proofs/heald` (no Lean file there changes), `functions.txt`,
  `functions-required.txt`, `controls.txt` or `controls-required.txt`.
  The sandbox denies AGENTS.md; anything it needs goes in the handoff for
  the coordinator.
- Files that change: `proofs/tools/FunctionsCases.lean`,
  `proofs/functions.sh` (the new cases in its fixture list),
  `test/docs/functions.test.ts` (new), and `proofs/tools/Functions.lean`
  and `test/support/functions.ts` only as ruling C3 allows. Every
  existing stage, fixture and test of T02c and T02e still passes or
  fails as before.
- No lint-disable comments, type-checker suppressions, casts or
  non-null assertions to silence the compiler, skipped or focused tests,
  new allowlist entries, or loosened tests. No new declaration in
  `test/support/node.d.ts`. If a rule blocks you, stop; report the line
  and the rule.
- Prose you write passes `bun run prose` with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and the stage prints a passing result for every new
  case and twin.
- The records of ruling C5 are updated.
- The handoff lists each mutant run with what it showed; any refusal
  added or fixed; anything for AGENTS.md; and any file to delete.
