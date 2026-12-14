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
reuses this task's serialization; then T02f, the digest rejections
(`docs/plans/2026-12-14-t02f-digest-rejections-task.md`), which tests the
refusal branches this task writes but does not test. T02c writes no `Heald/Examples.lean`
and does not change `theorems.txt`, `Heald/Axioms.lean` or
`axioms-report.txt`.

Read AGENTS.md; the design's section 10 introduction (its two tables of
executable definitions, `:1965` to `:2003`) and 11.2; T02b's task
(`docs/plans/2026-12-14-t02b-axioms-gate-task.md`); `proofs/check.sh`;
`proofs/tools/Identity.lean`; and the skills `proof-dossier` and
`gate-integrity`.

### What the tree shows (checked at `8f1a276`)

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
- `proofs/check.sh` sets `TMPDIR` to `proofs/.tmp`, deletes it at start
  (`:133`) and again on exit (`:136`). The vendored gate removes and
  rebuilds `proofs/heald/.lake/build` (`check-axioms.sh:87`), and the
  witness of T02b requires that removal (`proofs/check.sh:428`).

### The coordinator's probes (2026-12-14)

Each probe was a scratch file outside the repository, elaborated with
`lake env lean` in the built `proofs/heald`. A fixture copy of a module
was elaborated with `lake env lean --root=<dir> <dir>/Heald/<Module>.lean`,
which makes Lean name the main module `Heald.<Module>`, so private names
match the real build. The probes used the encoding of ruling C3 without
its record framing; framing adds length prefixes and does not change
which texts are equal.

1. The tag and the helper: `Heald.shortestCycle.go` is an unmarked
   definition. The tagged set is the design's 65 names plus
   `Heald.seval._unary`, and nothing else.
2. A first serialization over the boundary of ruling C2, on 8 entries
   of copies of `Heald/Analysis.lean` and `Heald/Grammar.lean`:
   rewriting `seval`'s `.map` case as `(seval G e d).bind (fun v =>
   some (f v))` changed `seval`'s text under ruling C2's boundary. Under a
   boundary that stops at every tagged constant it did not change.
3. What the 66 tagged constants reach inside heald: definitions (533
   visits), theorems (93), inductive types (321), constructors (1052) and
   recursors (43). There are no opaque constants, axioms, quotients,
   unsafe or partial definitions, and no `implemented_by` or `extern`.
   Expression metadata (`mdata`) occurs in 31 reached constants. No
   reached constant's name has macro scopes. All 66 serializations
   together come to 1.8 million characters.
4. A non-recursive `partial def` becomes an ordinary definition. A
   recursive one, and an `opaque`, become opaque constants.
5. All 41 entries declared in `Heald/Analysis.lean`, each copy
   elaborated in 3 to 8 seconds:
   - an unchanged copy reproduced the real build's text for all 41;
   - the `go` change (`acc ++ [path]` to `path :: acc` in its `foldl`)
     changed exactly `shortestCycle`;
   - a doc-comment and whitespace change changed none;
   - reordering `Item`'s constructors changed exactly `check`,
     `Checked.epsilonOf`, `Checked.firstOf`, `Checked.itemsOf`,
     `Checked.nullableOf`, `Expected.union`, `items`, `itemsSeq` and
     `itemsTable`.
6. Controlled terms in a scratch file importing `Heald.Attr`:
   `fun x => x` and `fun y => y` encode equally; wrapping the first in
   `mdata` with a non-empty map encodes equally; `True` and `False`
   encode as `K(as4:True|)` and `K(as5:False|)`. A tagged
   `Heald.caseOwner.extra`, which its tagged owner `Heald.caseOwner` does
   not reach, elaborates, and Lean reports its tag. The same file's
   evidence for the other refused kinds is in T02f's task.
7. An isolated inductive edit: `inductive Heald.CaseT | a | b` and
   `def Heald.caseEntryT : CaseT → Nat := fun _ => 0`. The entry's
   closure is exactly the entry, `CaseT`, `CaseT.a` and `CaseT.b`, with
   no recursor and no `DecidableEq` code. Swapping the two constructors
   changed the `ind` record and both `ctor` records.

## Input domain

- `proofs/heald` as T02b left it, and as T02d leaves it: T02d adds no
  Lean file. Mathlib and its dependencies are staged in
  `proofs/heald/.lake/packages` (7.2 GB, ignored by git). The sandbox has
  no network: never run `lake update`, `lake exe cache get` or anything
  else that fetches, and never delete anything under
  `proofs/heald/.lake/packages`. The gate removes and rebuilds
  `proofs/heald/.lake/build` on every `bun run proofs`, as its witness
  requires; remove that directory no other way.
- Lean 4.35.0 and the pinned Mathlib. No other dependency.
- `functions.txt` and every file of rulings C3 and C6 do not exist yet.

Everything a new check reads outside what it needs fails closed with a
message that names the item. Write every one of these refusals in T02c,
as behavior of the serializer and the readers:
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
  file it copies. A fixture that silently changes nothing would pass for
  the wrong reason.

T02c tests only some of these branches: the two opaque helpers of
ruling C6. The owner's ruling of 2026-12-14 moved the negative fixtures
for the other refused kinds and expressions, and the unit tests of
malformed required lists, JSON and anchors, to T02f
(`docs/plans/2026-12-14-t02f-digest-rejections-task.md`). Their absence
here is by that ruling and is not a finding against T02c. The refusals
themselves are still T02c's to write, and a refusal missing from the
code is a finding.

## Rulings (coordinator, 2026-12-14; all settled)

### C1. The inventory's entries are the design's 65 names

Design 11.2 says every definition "marked `@[heald_exec]`" gets a row,
and section 10's introduction fixes the marked definitions in two tables
(`:1965`). This task reads "marked" as the 65 source declarations of
those tables. A tag that Lean copies onto an auxiliary it generates is
not a mark. `seval._unary` gets no row of its own; its owner's digest
covers it (ruling C2).

`proofs/heald/dossier/functions-required.txt` lists the 65 names,
copied once. It has one fully qualified name per line (`Heald.lower`,
..., `Heald.fuelFor`), in table order, row by row and left to right
within a row. `test/support/functions.ts` reads it and fails closed as
the "Input domain" section says; it then writes the names into the Lean
probe. The inventory check fails unless the following hold, and its
message gives the constant at fault:
- each entry exists, is a definition, has the `heald_exec` tag, and
  has no other entry's name as a proper name prefix;
- every tagged constant that is not an entry has exactly one entry's
  name as a proper prefix and is reached by that entry's traversal
  (ruling C2). It is then covered by that entry's digest. Today this
  admits `Heald.seval._unary` and nothing else. A tagged constant with
  the right prefix that its owner does not reach fails, and the message
  names both the constant and the owner;
- the names of `functions.txt`, line by line, are the names of
  `functions-required.txt` in the same order. This is checked apart from
  the byte comparison of ruling C5.

The stated blind spot: nothing mechanical checks `functions-required.txt`
against the design's tables, so two names swapped in both the list and a
regenerated `functions.txt` pass. Review enforces the list until the
correspondence tranche's `test/correspondence/required.json` (design
11.2) lands. Record in `docs/backlog.md` that its Lean column must equal
this file and that its check then retires this blind spot.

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
`Heald` modules, whose name the expression that mentions it records.
Those constants are pinned elsewhere: Lean core by
`proofs/heald/lean-toolchain`, Mathlib and its dependencies by
`proofs/heald/lake-manifest.json`. "Declared in a module under `Heald`"
means, in the real run, that Lean's module index for the constant names
a module whose root is `Heald`. In a fixture run (ruling C6) it also
includes every constant the probe file declares itself, except those
under the checking tool's own namespace, read through any private
prefix.

Theorem values are included, so a change to a termination proof changes
the digest. That errs on the side of reporting a change. The traversal
is total: it runs on fuel equal to the environment's constant count plus
one, and fails closed if the fuel runs out. No `partial` in the new
files under `proofs/tools/`.

### C3. The serialization, the hash and why both are deterministic

Lean prints the serialized inventory; TypeScript hashes it and renders
`functions.txt`. This divides design 11.2's "printed by a Lean
metaprogram" between the two, because Lean's core library has no
SHA-256 and writing one in Lean would be an invented component.

The Lean tool, `proofs/tools/Functions.lean`, derives each text from
Lean's elaborated kernel declarations, never from source text. It takes
a root, which is either a constant or an expression, and traverses from
it as ruling C2 says (from an expression, through the constants it
mentions).

**Framing.** A text is a sequence of records, and physical lines mean
nothing. A field is its UTF-8 byte length in decimal, `:`, and its
bytes. A record is its byte length in decimal, `:`, and the
concatenation of its fields. A text is the concatenation of its records.
So no byte inside a field, a newline included, can end a field or a
record early, and two different record sequences never give the same
text.

**Records.** The first record is the root: the field `root`, then
either `const` and the encoded name, or `expr` and the encoded
expression. So `True` and `False` give different texts even though
neither reaches a heald constant. Then comes one record for each heald
constant the traversal reached, sorted by the bytes of its encoded name.
A reached entry other than a constant root is the record `ref` and its
encoded name. Every other constant is a record whose fields are its
kind (`def`, `thm`, `ind`, `ctor` or `rec`), its encoded name, each
universe parameter's encoded name, and its encoded type, followed by:
- for a definition or theorem, its encoded value;
- for an inductive type, its parameter and index counts, each name of
  its mutual group, each constructor's name, and its recursive,
  reflexive and nested flags;
- for a constructor, its inductive type, index, parameter count and
  field count;
- for a recursor, its parameter, index, motive and minor counts, its `k`
  flag, and for each rule its constructor, field count and right-hand
  side.

A list inside a record is its length as one field, then one field per
item.

**Encodings,** as the probes used them:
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

**Output and hash.** For the inventory the tool writes a JSON array to
`proofs/.tmp`, one object per entry in the required order, each with
exactly the string fields `name` and `text`. `test/support/functions.ts`
parses it with `JSON.parse` and rejects any other shape, and the
message says which. It
computes SHA-256 of each text's UTF-8 bytes with `createHash` from
`node:crypto` (already declared in `test/support/node.d.ts`) and prints
`functions.txt` to standard output: one line per entry, `<name> <64
lowercase hex digits>`, in the required order. The shell redirects it to
a file, so the support code needs no call that writes files.

The traversal, the serialization and the hash reader take any root, and
the reader takes any array of that shape. T02e reuses all three to digest
the statements of its controls, so none may assume its root is an entry
of `functions-required.txt`.

It is deterministic because the input is the kernel environment that
the toolchain elaborates from the sources: no clock, no random number
and no source position enters a kernel declaration once `mdata` is
dropped. The output order is fixed by sorting, and the generated
auxiliaries are numbered in elaboration order. Probe 5's unchanged copy
reproduced the real text of all 41 entries byte for byte. Every
`bun run proofs` regenerates the file from a clean build and compares
it with the committed one, and that comparison is the standing test.

### C4. Fail closed on what the serialization does not handle

A reached heald constant fails the check, named with its kind, when it
is an axiom, an opaque constant, a quotient, an unsafe or partial
definition, or has the attribute `implemented_by` or `extern`. An
expression holding a free variable, a metavariable or a level
metavariable also fails. Probe 3 found none of these today. A recursive
`partial def` reaches the check as an opaque constant (probe 4). A
non-recursive `partial def` becomes an ordinary definition that the
kernel cannot tell apart, so it is left to the existing source check,
which rejects the token `partial` in every Lean file under
`proofs/heald` (`test/support/lean.ts:302`).

### C5. Where the checks run

The functions stage lives in a new script, `proofs/functions.sh`.
`proofs/check.sh` calls it after the identity stage, on the gate's
build, with its own `TMPDIR`. A new package script,
`bun run proofs:functions`, runs `sh proofs/functions.sh` alone: it runs
`lake build` in `proofs/heald` (which settles and never cleans), fails
unless `proofs/heald/.lake/build/lib/lean/Heald.olean` exists, makes and
later removes its own `proofs/.tmp`, and runs the same stage. It exists
for the mutant runs of ruling C7. It never cleans or deletes a build.

The stage stages its own inputs on every run. It writes the probes and
fixture copies into `TMPDIR` from the committed sources and the anchors
of ruling C6, so the cleanup of `proofs/.tmp` at the start and end of
`proofs/check.sh` (`:133`, `:136`) removes nothing a later step needs.
Every probe is written before any starts, all run in parallel, and the
stage waits for every one and prints every fixture's verdict before it
decides, as the identity stage does.

The stage, in order:
1. **Inventory**, on a probe that imports `Heald`: ruling C1's checks,
   then the texts of the 65 entries.
2. **Regeneration and comparison:** the hashed result goes to
   `$TMPDIR/functions.txt`, never to the committed path. The stage fails
   unless it equals `proofs/heald/functions.txt` byte for byte, and on a
   difference it prints each entry whose digest changed. It fails if the
   committed file's SHA-256 differs before and after the stage.
3. **Fixtures**, as ruling C6 lists them.

The digest fixtures call only the traversal and serialization. They
never run ruling C1's inventory checks, so a mutant that breaks
coverage, such as one that stops at every tagged constant, reaches the
fixture's own assertion. Only the inventory fixtures of ruling C6 run
ruling C1's checks.

### C6. Fixtures

Each fixture asserts its own message, and each has a passing twin.

**Module-copy digest fixtures.** Each copies one module into `TMPDIR`,
changes it at one anchor, and elaborates both the copy and an unchanged
copy under `--root`. Each fixture compares the edited copy's texts with
the unchanged copy's texts from the same run and the same tool, never
with the committed `functions.txt`. The compared set is exactly the
entries declared in the copied module: for `Analysis.lean` the 41 names
of probe 5's list (`check` through `Table.valueAt`), and for
`Grammar.lean` `Heald.Grammar.lookup` and `Heald.seval`. The stage fails
unless that set is present in full. Entries of later modules, such as
`Parser.lean`'s `readOut`, are outside a copy's environment and outside
every claim these fixtures make.
- `twin`: the unchanged `Analysis.lean` copy's 41 digests equal the
  committed lines for those names. This is the only fixture that reads
  `functions.txt`; it shows the copies stand for the real build.
- `comment`: probe 5's doc-comment and whitespace change. No entry
  changes.
- `go_body`: probe 5's change to `go`. Exactly `Heald.shortestCycle`
  changes. `leftCycles`, which calls it and stops at it, does not.
- `item_reorder`: probe 5's reorder of `Item`. Exactly the 9 entries of
  probe 5 change. This edit also changes the `DecidableEq` code derived
  for `Item`, so it does not say which traversal edge caught it; the
  next fixture does.
- `seval_body`: probe 2's rewrite, in a copy of `Grammar.lean`. Exactly
  `Heald.seval` changes.
- `opaque_helper` and `partial_helper`: `Analysis.lean` copies in which
  `Lowered.rounds` calls a new `opaque` helper, or a new recursive
  `partial def` helper. Each fails closed with the opaque message, and the
  message gives the helper's name (probe 4). The twin is the unchanged copy.

**Controlled cases.** `proofs/tools/FunctionsCases.lean` declares small
terms under `Heald.Cases`. The stage appends the tool and elaborates it
in fixture mode. It is outside `proofs/heald`, so the source checks do
not apply to it, and nothing imports it.
- `inductive_order`: the cases file declares `inductive CaseT | a | b`
  and `def caseEntryT : CaseT → Nat := fun _ => 0` (probe 7). A copy
  with the constructors swapped must change `caseEntryT`'s text; the
  unchanged copy is the baseline. The entry reaches the constructors only
  through the edge from the inductive type to its constructors.
- `roots`: the expression roots `True` and `False` give different texts.
- `alpha`: `fun x => x` and `fun y => y`, over `Nat`, give equal texts.
- `metadata`: an expression and the same expression wrapped in `mdata`
  with a non-empty map give equal texts. The source edit of `comment`
  does not show that `mdata` reaches the serializer, so this case does.

**Inventory fixtures**, which run ruling C1's checks:
- On the real build with changed copies of the required list:
  `Heald.eval` added fails as untagged; `Heald.check` removed fails as a
  tagged constant that is neither an entry nor an auxiliary of one;
  `Heald.seval._unary` added fails as an entry under another entry's
  name. The twin is the committed list.
- `unreached_auxiliary`: an `Analysis.lean` copy that adds
  `@[heald_exec] def shortestCycle.extra : Nat := 0`. With the inventory
  restricted to the entries the copy declares, it fails, naming
  `Heald.shortestCycle.extra` and `Heald.shortestCycle`. The twin is the
  unchanged copy under the same restriction.
- `order`: a `functions.txt` copy with two lines swapped fails the order
  check of ruling C1, naming both entries.

**Comparison fixtures**, on the regenerated `$TMPDIR/functions.txt`: an
expected copy with one hex digit changed in `Heald.shortestCycle`'s line
fails, naming `Heald.shortestCycle`; the unchanged expected copy passes.

### C7. Mutants to run and report

Make each mutant as an edit to the tool's own files
(`proofs/tools/Functions.lean` or `test/support/functions.ts`) in the
worktree, never as a file in `proofs/.tmp`. Make it, run
`bun run proofs:functions`, find the named fixture's result among the
results the stage prints, then restore the
file and confirm `git diff` shows nothing for it. A mutant counts as
caught only when its fixture fails by that fixture's own assertion. Other
fixtures may fail too, since a serialization mutant also breaks `twin`,
and the report says which.

At least:
- a digest of the entry's own declaration only: `go_body`;
- a traversal that stops at every tagged constant: `seval_body`;
- a digest of source text: `comment`;
- a serialization that keeps binder names: `alpha`;
- one that keeps `mdata`: `metadata`;
- a root that is not encoded: `roots`;
- a traversal that skips the edge from an inductive type to its
  constructors: `inductive_order`;
- the opaque refusal removed: `opaque_helper` and `partial_helper`;
- each ruling C1 rule removed in turn: its inventory fixture;
- a comparison that always reports equal: the changed-digit fixture
  passes, and the stage fails on that.

### C8. Records

- `proofs/heald/dossier/README.md`: the digest boundary in two
  sentences; `functions.txt`, `functions-required.txt` and
  `proofs/tools/FunctionsCases.lean` in the "Files" table; ruling C1's
  reading of "marked" and its blind spot.
- `docs/lean.md`: a short closing section that points to the dossier
  for the digests.
- `docs/backlog.md`, under "T02b and T02c": F7 answered by T02c, with
  this task's path; the follow-up of ruling C1 about `required.json`.
  Leave the lines about CommonMark and F8 to the coordinator.

### C9. The Lean toolchain in the sandbox

As in T02b (its C8): the implementer's sandbox sees elan's toolchain.
The coordinator runs `bun run proofs` outside the sandbox after each
step and records the result as a ruling.

## Tests

Run every counterexample and report its result.

| Fact | Counterexample that must not pass |
| --- | --- |
| A change confined to `shortestCycle`'s `where go` body changes `shortestCycle`'s digest and no other of the 41. | A digest of the entry's own declaration only. |
| A change in `seval`'s body changes `seval`'s digest. | A traversal that stops at every tagged constant, `seval._unary` included. |
| An edit to an inductive type's constructors reaches an entry that mentions only the type. | A traversal that skips the edge from an inductive type to its constructors. |
| The `Item` reorder changes exactly the 9 entries of probe 5 among the 41. | Any of the other 32 changing; any of the 9 unchanged. |
| Comments, doc comments, whitespace, binder names and `mdata` change no text, and an unchanged copy reproduces every digest of the module. | A digest of source text; a serialization that keeps binder names or `mdata`. |
| Different roots give different texts even with identical closures. | A text without its root record (`True` and `False` equal). |
| No field content can forge a record boundary. | Records separated by newlines. |
| The entries are exactly the 65 names, in order, and every tagged auxiliary is reached by its owner. | `Heald.eval` listed; `Heald.check` unlisted; `Heald.seval._unary` listed; an unreached `shortestCycle.extra`; two lines swapped. |
| A reached opaque constant fails closed. | An `opaque` helper or a recursive `partial def` helper accepted. |
| `functions.txt` is regenerated to a separate path and compared on every run, and the committed file is never written. | One changed hex digit passing; a comparison that always reports equal. |

## Task review

Codex reviewed the first version (`mxnjsv5j-d6dssk`) and asked for
changes. Each finding and what changed:

- F1: "Input domain" protects `.lake/packages` only and lets the gate
  rebuild `.lake/build`. Ruling C5 adds `proofs/functions.sh` and
  `bun run proofs:functions`, and the stage stages its own fixtures.
  Ruling C7 makes mutants edits to the tool's files, never files in
  `proofs/.tmp`.
- F2: ruling C1 reads "marked" as the 65 source declarations; ruling C3
  says Lean prints and TypeScript hashes and renders; ruling C2 names
  `lean-toolchain` and `lake-manifest.json` as the pins.
- F3: ruling C3 adds length-prefixed framing and a root record; fixture
  `roots` (ruling C6).
- F4: ruling C6 compares each edited copy with an unchanged copy from
  the same run; ruling C5 keeps the digest fixtures away from the
  inventory checks; ruling C7 says how a mutant counts as caught.
- F5: ruling C6 pins the 41 and 2 compared names and the exact changed
  sets; `inductive_order` isolates the inductive edge from the derived
  `DecidableEq` code; probes 5 and 7.
- F6: fixtures `alpha` and `metadata` (ruling C6); probe 6.
- F7: ruling C1 adds the order check, the unreached-auxiliary rule and
  the stated blind spot; fixtures `order` and `unreached_auxiliary`.
- F8: T02c keeps every refusal as behavior ("Input domain", ruling
  C4), the `opaque_helper` and `partial_helper` negatives (ruling C6),
  and ruling C4's assignment of the non-recursive `partial def` to the
  source check. The negatives for the other refused kinds and
  expressions, and the unit tests of malformed inputs and anchors, moved
  to T02f (`docs/plans/2026-12-14-t02f-digest-rejections-task.md`) by
  the owner's ruling of 2026-12-14.
- F9: the stage regenerates to `$TMPDIR/functions.txt`, checks that the
  committed file is unchanged (ruling C5), and has the changed-digit
  fixture with its twin and the bypass mutant (rulings C6 and C7).

## Rules

- Never edit the design, `vision.md`, AGENTS.md, this task, T02a's,
  T02b's, T02d's or T02e's task, `docs/dependency-intake.md`,
  `docs/coordinator-checkpoint.md`, the vendored files under
  `.claude/skills/` and `tools/`, the approved modules
  (`Heald/Attr.lean` through `Heald/Spec.lean`),
  `Heald/Theorems/Laws.lean`, `theorems.txt`, `Heald/Axioms.lean`,
  `axioms-report.txt`, `approved-statements.json`, `placement.json`,
  `syntax-changes.md` or `generated.txt`. Create no
  `Heald/Examples.lean`, and put no new Lean file under `proofs/heald`.
  The sandbox denies AGENTS.md; anything it needs, such as its status
  paragraph, goes in the handoff for the coordinator.
- Existing files change only here: `proofs/check.sh` (its header and
  the call to `proofs/functions.sh`) and `package.json` (the one script
  `proofs:functions`). Every existing stage and fixture still
  passes or fails as before.
- No `sorry`, `admit`, `native_decide` or `axiom` in `proofs/heald`.
- Every new check fails closed as the "Input domain" section says. Each
  check that ruling C6 tests has a must-fail fixture that asserts its own
  message, a passing twin, and a mutant you ran (ruling C7). The other
  refusal branches get theirs in T02f.
- No lint-disable comments, type-checker suppressions, casts or
  non-null assertions to silence the compiler, skipped or focused tests,
  new allowlist entries, or loosened tests. No new declaration in
  `test/support/node.d.ts`. If a rule blocks you, stop; report the line
  and the rule.
- Prose you write passes `bun run prose` with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and `bun run proofs` regenerates and compares
  `functions.txt`.
- The records of ruling C8 are updated.
- The handoff lists each mutant run with the verdicts the stage printed;
  how long `bun run proofs` and `bun run proofs:functions` take; the
  file and function names that T02e will reuse (the traversal, the
  serialization, the list reader and the hash reader); anything for
  AGENTS.md; and any file to delete.
