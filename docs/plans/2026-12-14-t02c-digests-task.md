# T02c: the digests of the executable definitions

## Task

T02b turned the axioms gate on for `proofs/heald` and proved L7, L9 and
L13 (commits `9d5704e` to `7d41c52`). One finding of the second T02 task
review that T02c answers is still open. Verbatim:

```text
F7 (major): Define the executable digest boundary and show that a change confined to a marked definition's where helper changes its digest.
Detail: Add a change confined to shortestCycle's `where go` body. A hash of only the marked constant's elaborated value can retain the same reference to `go` while that helper changes. Define the digest boundary and test it.
```

T02c writes the Lean inventory of executable definitions with digests,
`proofs/heald/functions.txt`. This is the first bullet of design 11.2
(`docs/plans/2026-12-13-heald-design.md:3530`). `bun run proofs`
regenerates it from the gate's clean build and fails on any difference
from the committed file, as it already does for `axioms-report.txt`. The
TypeScript half of 11.2 and `table.json` wait for `src/`.

The tranches run in this order: T02d, the CommonMark cross-check
(`docs/plans/2026-12-14-t02d-commonmark-task.md`); then T02c, this task;
then T02e, the kernel controls of design 10.8
(`docs/plans/2026-12-14-t02e-controls-task.md`), which answers F8 and
reuses this task's serialization. T02c writes no `Heald/Examples.lean`
and does not change `theorems.txt`, `Heald/Axioms.lean` or
`axioms-report.txt`.

Read AGENTS.md; the design's section 10 introduction (its two tables of
executable definitions, `:1965` to `:2003`) and 11.2; T02b's task
(`docs/plans/2026-12-14-t02b-axioms-gate-task.md`); `proofs/check.sh`;
`proofs/tools/Identity.lean`; and the skills `proof-dossier` and
`gate-integrity`.

### What the tree shows (checked at `7d41c52`)

- `shortestCycle` (`proofs/heald/Heald/Analysis.lean:202`) delegates to
  a `where go` helper (`:205`). Lean elaborates the helper as the
  separate, unmarked constant `Heald.shortestCycle.go`, and the value of
  `shortestCycle` refers to it only by name. That is F7's failure mode.
- 66 constants have the `heald_exec` tag (`Heald/Attr.lean:8`). The
  design's two tables (`:1971` to `:2000`) name 65. The extra one is
  `Heald.seval._unary`: Lean copies the tag onto the auxiliary it
  generates for `seval`'s well-founded recursion (`Heald/Grammar.lean:73`,
  `termination_by` at `:90`). The value of `seval` is a call to
  `seval._unary`, so a digest that stopped at every tagged constant would
  not see a change in `seval`'s body (probe 2).

### The coordinator's probes (2026-12-14)

Each probe was a scratch file outside the repository, elaborated with
`lake env lean` in the built `proofs/heald`. A fixture copy of a module
was elaborated with `lake env lean --root=<dir> <dir>/Heald/<Module>.lean`,
which makes Lean name the main module `Heald.<Module>`, so private names
match the real build.

1. The tag and the helper: `Heald.shortestCycle.go` is an unmarked
   definition. The tagged set is the design's 65 names plus
   `Heald.seval._unary`, and nothing else.
2. A candidate serialization (ruling C3) over the boundary of ruling C2,
   on copies of `Heald/Analysis.lean` and `Heald/Grammar.lean`:
   - An unchanged copy reproduced the real build's serialization, byte
     for byte, for all 8 entries compared.
   - A change confined to `go`'s body changed `shortestCycle` and no
     other of the 8. The change was `acc ++ [path]` to `path :: acc` in
     its `foldl`.
   - A doc-comment and whitespace change changed none of the 8.
   - Reordering the constructors of the unmarked inductive `Item`
     changed `itemsSeq`, `items` and `check`. It left `shortestCycle`,
     `leftCycles`, `leftReach`, `nullable` and `conflictsOf` unchanged.
   - Rewriting `seval`'s `.map` case as `(seval G e d).bind (fun v =>
     some (f v))` changed `seval`'s serialization under ruling C2's
     boundary. Under a boundary that stops at every tagged constant it
     did not change.
   Each copy elaborated in 3 to 8 seconds.
3. What the 66 tagged constants reach inside heald: definitions (533
   visits), theorems (93), inductive types (321), constructors (1052) and
   recursors (43). There are no opaque constants, axioms, quotients,
   unsafe or partial definitions, and no `implemented_by` or `extern`.
   Expression metadata (`mdata`) occurs in 31 reached constants. No
   reached constant's name has macro scopes. All 66 serializations
   together come to 1.8 million characters.
4. A non-recursive `partial def` becomes an ordinary definition. A
   recursive one, and an `opaque`, become opaque constants.

## Input domain

- `proofs/heald` as T02b left it, and as T02d leaves it: T02d adds no
  Lean file. Mathlib and its dependencies are staged in
  `proofs/heald/.lake/packages` (7.2 GB, ignored by git). The sandbox has
  no network: never run `lake update`, `lake exe cache get` or anything
  else that fetches, and never delete anything under
  `proofs/heald/.lake`.
- Lean 4.35.0 and the pinned Mathlib. No other dependency.
- `functions.txt` and every file of ruling C3 do not exist yet.

Everything a new check reads outside what it needs fails closed with a
message that names the item:
- a line of the required list (ruling C1) that is not one plain Lean
  name (letters, digits, `_`, `.`, `?`, `!`, `'`, as `Identity.lean`'s
  `approvedNames` accepts), a blank or comment line, a repeated line, or
  a missing final newline;
- a reached constant of a kind the serialization does not handle (ruling
  C4), or a free variable, metavariable or level metavariable in an
  expression;
- a file that the Lean tool writes and the TypeScript support reads, if
  it has any other shape than ruling C3 gives;
- a fixture edit whose anchor text does not occur exactly once in the
  module it copies. A fixture that silently changes nothing would pass
  for the wrong reason.

## Rulings (coordinator, 2026-12-14; all settled)

### C1. The inventory's entries are the design's 65 names

`proofs/heald/dossier/functions-required.txt` lists the Lean column of
the design's two tables (`:1971` to `:2000`), copied once. It has one
fully qualified name per line (`Heald.lower`, ..., `Heald.fuelFor`), in
table order, row by row and left to right within a row. These 65 names
are the entries, and the tag alone does not decide membership, because
Lean tags `seval._unary` too. The functions check fails unless the
following hold, and its message names the constant at fault:
- each entry exists, is a definition, has the `heald_exec` tag, and
  has no other entry's name as a proper name prefix;
- every tagged constant that is not an entry has exactly one entry's
  name as a proper prefix and is reached by that entry's traversal
  (ruling C2). It is then covered by that entry's digest. Today this
  admits `Heald.seval._unary` and nothing else.

Design 11.2 puts the same two tables in the correspondence tranche's
`test/correspondence/required.json`. Record in `docs/backlog.md` that its
Lean column must equal this file.

### C2. The digest boundary

An entry's digest covers its own kernel declaration (type and value).
It also covers, transitively, every constant reached from it that is
declared in a module under `Heald` and is not another entry. That
includes `where` helpers such as `shortestCycle.go`, the `match_`,
`_sparseCasesOn`, `brecOn` and `below` constants Lean generates, tagged
auxiliaries such as `seval._unary`, unmarked definitions, and the
inductive types, constructors and recursors used. The traversal follows:
- every constant a reached declaration's type mentions;
- for a definition or theorem, every constant its value mentions;
- for an inductive type, its constructors and the other types of its
  mutual group;
- for a constructor, its inductive type;
- for a recursor, every constant its rules' right-hand sides mention.

It stops at another entry, which is recorded by name only because its
own digest covers it. It also stops at a constant declared outside the
`Heald` modules (Lean core, Mathlib), whose pin is `lake-manifest.json`;
the expression that mentions it records its name. "Declared in a module
under `Heald`" means, in the real run, that Lean's module index for the
constant names a module whose root is `Heald`. In a fixture run (ruling
C5) it also includes every constant the probe file declares itself,
except those under the checking tool's own namespace, read through any
private prefix.

Theorem values are included, so a change to a termination proof changes
the digest. That errs on the side of reporting a change. The traversal
is total: it runs on fuel equal to the environment's constant count plus
one, and fails closed if the fuel runs out. No `partial` in the new
files under `proofs/tools/`.

### C3. The serialization, the hash and why both are deterministic

The Lean tool (`proofs/tools/Functions.lean`) derives each entry's text
from Lean's elaborated kernel declarations, never from source text. The
text lists one line for each constant the traversal reached, sorted by
the bytes of its encoded name. An entry other than the root is written
as `ref <encoded name>`. Every other constant is written by kind:
`def`, `thm`, `ind`, `ctor` or `rec`, its encoded name, its universe
parameters and its type. A definition or theorem adds its value. An
inductive type adds its parameter and index counts, its mutual group,
its constructors, and its recursive, reflexive and nested flags. A
constructor adds its type, index, parameter count and field count. A
recursor adds its counts, its `k` flag and each rule's constructor,
field count and right-hand side.

The encodings, as probe 2 used them:
- A name is its components from the root: a string component is `s`,
  its UTF-8 byte length, `:`, and the text; a number is `n`, the number
  and `;`; the anonymous name is `a`. The encoding is injective.
- A level is `0`, `S(l)`, `M(a,b)`, `I(a,b)` or `P(name)`.
- An expression is `#i;` for a bound variable, `T(level)` for a sort,
  `K(name|levels)` for a constant, `A(f)(a)` for an application,
  `L<bi>(type)(body)` and `F<bi>(type)(body)` for a lambda and a
  forall, `E<nonDep>(type)(value)(body)` for a let, `N<n>;` and
  `Q<bytes>:<text>` for literals, and `J(name)<i>(e)` for a projection.
  The binder info `<bi>` is one of `d`, `i`, `s` and `c`. Binder names
  are left out, so the text identifies a term up to renaming of bound
  variables. `mdata` is written as its inner expression alone, because
  the kernel ignores it (probe 3 found it in 31 reached constants).
  Reducibility hints are left out: they change how fast terms reduce
  and leave what they denote alone.

The tool writes a JSON array to `proofs/.tmp`, one object per entry in
the required order, each with exactly the string fields `name` and
`text`. `test/support/functions.ts` parses it with `JSON.parse` and
rejects any other shape, naming it. It computes SHA-256 of each text's
UTF-8 bytes with `createHash` from `node:crypto` (already declared in
`test/support/node.d.ts`) and writes `functions.txt`: one line per
entry, `<name> <64 lowercase hex digits>`, in the required order. The
hash is computed in TypeScript because Lean's core library has no
SHA-256; writing one in Lean would be an invented component.

The traversal and the serialization take their root as an argument, a
constant or an expression, and the hash reader takes any array of that
shape. T02e reuses both to digest the statements of its controls, so
neither may assume its root is an entry of `functions-required.txt`.

It is deterministic because the input is the kernel environment that
the toolchain elaborates from the sources: no clock, no random number
and no source position enters a kernel declaration once `mdata` is
dropped. The output order is fixed by sorting, and the generated
auxiliaries are numbered in elaboration order. Probe 2's unchanged copy
reproduced the real serialization byte for byte. Every
`bun run proofs` regenerates the file from a clean build and compares
it with the committed one, and that comparison is the standing test.

### C4. Fail closed on what the serialization does not handle

A reached heald constant fails the check, named with its kind, when it
is an axiom, an opaque constant, a quotient, an unsafe or partial
definition, or has the attribute `implemented_by` or `extern`. An
expression holding a free variable, a metavariable or a level
metavariable also fails. Probe 3 found none of these today. A recursive
`partial def` reaches the check as an opaque constant (probe 4).

### C5. The functions stage of `bun run proofs`, its fixtures and mutants

After the identity stage, on the gate's build, `proofs/check.sh` runs
the tool on a probe that imports `Heald`, hashes its output, and fails
unless the result equals the committed `functions.txt` byte for byte. On
a difference it prints each entry whose digest changed. Its fixtures
follow the identity stage's pattern: every probe is written before any
starts, all run in parallel, the stage waits for all of them before it
decides, and each fixture asserts its own message. Each fixture copies
one module, changes it at one anchor, and elaborates the copy under
`--root` as the probes did. It compares only the entries whose module
the fixture environment holds, and it fails if that count is zero.

- `twin`: an unchanged copy of `Analysis.lean`. Every compared entry
  equals `functions.txt`.
- `comment`: probe 2's doc-comment and whitespace change. Every compared
  entry is unchanged.
- `go_body`: probe 2's change to `go`. Exactly `Heald.shortestCycle`
  differs.
- `item_reorder`: probe 2's reorder of `Item`. `Heald.itemsSeq` and
  `Heald.items` differ, and `Heald.nullable` and `Heald.shortestCycle`
  do not. Report the full set that differs.
- `seval_body`: probe 2's rewrite, in a copy of `Grammar.lean`.
  `Heald.seval` differs.
- `opaque_helper` and `partial_helper`: copies of `Analysis.lean` where
  `Lowered.rounds` calls a new `opaque` helper, or a new recursive
  `partial def` helper. Each fails, and the message gives the helper and
  its kind.
- The required list, on the real build with a changed copy of
  `functions-required.txt`: `Heald.eval` added fails as untagged;
  `Heald.check` removed fails as a tagged constant that is neither an
  entry nor an auxiliary of one; `Heald.seval._unary` added fails as an
  entry under another entry's name.

Run each mutant in a copy under `proofs/.tmp`, never committed, and
restore the code after each one. For each fixture, restore the defect it
guards against and see the fixture fail by its own assertion. At least:
a digest of the entry's own declaration only (`go_body` must fail); a
traversal that stops at every tagged constant (`seval_body`); a digest
of source text (`comment`); a traversal that skips inductive types and
constructors (`item_reorder`); the fail-closed kind check removed
(`opaque_helper`); and each required-list rule removed in turn.

### C6. Records

- `proofs/heald/dossier/README.md`: the digest boundary in two
  sentences, and `functions.txt` and `functions-required.txt` in the
  "Files" table.
- `docs/lean.md`: a short closing section that points to the dossier
  for the digests.
- `docs/backlog.md`, under "T02b and T02c": F7 answered by T02c, with
  this task's path; the follow-up of ruling C1 about `required.json`.
  Leave the lines about CommonMark and F8 to the coordinator.

### C7. The Lean toolchain in the sandbox

As in T02b (its C8): the implementer's sandbox sees elan's toolchain.
The coordinator runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

Run every counterexample and report its result.

| Fact | Counterexample that must not pass |
| --- | --- |
| A change confined to `shortestCycle`'s `where go` body changes `shortestCycle`'s digest and no other. | A digest of the entry's own declaration only. |
| A change in `seval`'s body changes `seval`'s digest. | A traversal that stops at every tagged constant, `seval._unary` included. |
| A change to an unmarked helper changes every entry that reaches it, and no entry that does not. | A traversal that skips inductive types and constructors; `nullable` or `shortestCycle` changing under the `Item` reorder. |
| Comments, doc comments and whitespace change no digest, and an unchanged copy reproduces every digest. | A digest of source text; a serialization that keeps binder names or source positions. |
| The entries are exactly the design's 65 names. | `Heald.eval` listed; `Heald.check` unlisted; `Heald.seval._unary` listed. |
| A reached constant the serialization cannot handle fails closed. | An `opaque` helper; a recursive `partial def` helper. |
| `functions.txt` is regenerated and compared on every run. | One changed hex digit in the committed file. |

## Task review

Not yet reviewed.

## Rules

- Never edit the design, `vision.md`, AGENTS.md, this task, T02a's,
  T02b's, T02d's or T02e's task, `docs/dependency-intake.md`,
  `docs/coordinator-checkpoint.md`, the vendored files under
  `.claude/skills/` and `tools/`, the approved modules
  (`Heald/Attr.lean` through `Heald/Spec.lean`),
  `Heald/Theorems/Laws.lean`, `theorems.txt`, `Heald/Axioms.lean`,
  `axioms-report.txt`, `approved-statements.json`, `placement.json`,
  `syntax-changes.md` or `generated.txt`. Create no
  `Heald/Examples.lean`. The sandbox denies AGENTS.md; anything it
  needs, such as its status paragraph, goes in the handoff for the
  coordinator.
- The only existing check that changes is `proofs/check.sh`: its header
  and the new stage. Every existing stage and fixture keeps its verdict.
- No `sorry`, `admit`, `native_decide` or `axiom` in `proofs/heald`.
- Every new check fails closed as the "Input domain" section says. Each
  has a must-fail fixture that asserts its own message, a passing twin,
  and a mutant you ran (ruling C5).
- No lint-disable comments, type-checker suppressions, casts or
  non-null assertions to silence the compiler, skipped or focused tests,
  new allowlist entries, or loosened tests. If a rule blocks you, stop
  and report the line and the rule.
- Prose you write passes `bun run prose` with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and `bun run proofs` regenerates and compares
  `functions.txt`.
- The records of ruling C6 are updated.
- The handoff lists each mutant run with what it showed; the full set
  of entries that `item_reorder` changes; how long `bun run proofs`
  takes; the file and function names that T02e will reuse (the
  traversal, the serialization and the hash reader); anything for
  AGENTS.md; and any file to delete.
