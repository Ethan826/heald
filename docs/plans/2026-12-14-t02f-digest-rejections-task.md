# T02f: what the digest tool and its readers refuse

## Task

The digest tool and its readers refuse many kinds of malformed input.
Most of those refusals have no test, so one could be deleted and every
check would stay green. Add a test for each, in the two tables below, and
fix the one refusal that is wrong: a deeply nested parse output crashes
the reader.

Nothing else is in scope. The coordinator listed every refusal from the
code at `545ec65` before writing this task, and ran the Lean ones. They
all work already. T02c's task review (`mxnjsv5j-d6dssk`, finding F8)
asked for these tests, and the owner moved them here on 2026-12-14. The
crash is T02e's last finding (`mxpc5o7f-y77i9g`, F1), moved here by the
owner on 2026-12-15.

Read AGENTS.md; `proofs/tools/Functions.lean` (`refusal`, `encodeExpr`,
`encodeLevel`, `Scope.caseText`, `Scope.walk`, `writeTexts`);
`proofs/tools/FunctionsCases.lean`; `proofs/functions.sh`;
`test/support/functions.ts`; `decoded` and `readParses` in
`test/support/parse.ts`; `test/docs/functions.test.ts`;
`test/docs/boundary-review.test.ts`; and the skills `gate-integrity` and
`test-first`.

## Input domain

- The tree at this task's commit. `proofs/functions.sh` runs the Lean
  probes; `bun run test` runs the readers' unit tests.
- `test/docs/fixtures/functions/invalid-utf8.json` is committed already.
  It is a well-formed text array except for one byte, 0xFF, inside the
  text field. Do not edit it: the sandbox cannot write such a file.
- The sandbox runs only the three check commands, and has no network.
  The pinned Lean toolchain, Mathlib in `proofs/heald/.lake/packages`
  and `node_modules` are installed already, and earlier tranches ran all
  three commands this way. `bun run proofs` writes `proofs/.tmp` and
  rebuilds `proofs/heald/.lake/build`; those writes are expected. Never
  touch `.lake/packages`. One `bun run proofs` takes 7 to 14 minutes.

Out of scope, settled by the owner on 2026-12-15:
- the boundary trusts the pinned Lean's own description of a file, so a
  well-formed description that disagrees with Lean's syntax tree is not
  a case;
- a fixture or check that fails closed on a contrived source is not a
  defect.

## Rulings (coordinator, 2026-12-15; all settled)

### C1. One Lean run for all the Lean refusals

Each Lean start costs time, and the functions stage already makes 22. Add
exactly one probe, `cases_refused`. It holds every row of the Lean table,
catches each result, and writes one JSON array in `writeTexts`' shape: the
row's name, and either `accepted` or the exact message. A row that is
accepted must not stop the others. `functions.ts` reads the array with
`readTexts` and compares each row with its expected text. The expected
rows are a list in `functions.ts`, separate from the probe's own source,
so a row the probe drops fails as a wrong count. Once the rows' names
match, a failure lists every row whose text differs, and the stage
exits nonzero. The comparison is an exported function with a unit test:
two wrong rows in one array are both named. `proofs/functions.sh` prints one line for the probe.

The declarations go in that probe's own source. `FunctionsCases.lean`
gets none of them, since its other probes must stay free of an `axiom`.

### C2. The Lean table

The coordinator ran every row in scratch files on 2026-12-15, with these
results. A row goes through `Scope.caseText` unless it says otherwise. `[C4]` stands for `, which the serialization does not
handle (ruling C4)`. The names are under `Heald.Cases`.

| Row | Expected |
| --- | --- |
| an `axiom` | `Heald.Cases.refusedAxiom is an axiom[C4]` |
| an `opaque` | `Heald.Cases.refusedOpaque is an opaque constant[C4]` |
| a recursive `partial def` | `Heald.Cases.refusedLoop is an opaque constant[C4]` |
| an `unsafe def` | `Heald.Cases.refusedUnsafe is unsafe (a definition)[C4]` |
| a definition with `implemented_by` | `Heald.Cases.refusedImplemented has the attribute implemented_by[C4]` |
| a definition with `extern` | `Heald.Cases.refusedExtern has the attribute extern[C4]` |
| `refusal` on the axiom | `Heald.Cases.refusedAxiom is an axiom` |
| `refusal` on the opaque constant | `Heald.Cases.refusedOpaque is an opaque constant` |
| `refusedReached`, a safe definition whose value is `refusedImplemented` | `Heald.Cases.refusedImplemented has the attribute implemented_by[C4]` |
| the same, with `refusedImplemented` as an entry of the scope | the same message |
| `refusal` on a `quotInfo` value | `Heald.Cases.synthetic is a quotient` |
| `refusal` on a `defnInfo` value with safety `partial` | `Heald.Cases.synthetic is a partial definition` |
| a free variable under a lambda | `an expression holds a free variable (y)[C4]` |
| a metavariable | `an expression holds a metavariable (m)[C4]` |
| a level metavariable inside a `max`, in a constant's levels | `an expression holds a level metavariable (u)[C4]` |
| `Scope.walk` with no fuel and one pending name | `the traversal ran out of fuel (ruling C2)` |
| a plain definition | accepted |
| a definition that reaches a plain definition which is an entry of the scope | accepted |
| a non-recursive `partial def` | accepted: Lean keeps nothing of the spelling, and `forbiddenIn` refuses the token in `proofs/heald` (tested at `test/docs/statements.test.ts:810`) |
| `fun x : Nat => x` | accepted |
| `refusal` on the same `defnInfo` value with safety `safe` | accepted |

The two direct `refusal` rows are needed. `constantFields` gives the same
message for an axiom and an opaque constant, so through `caseText` alone
the branch of `refusal` could be deleted unseen.

Two refusals in `Functions.lean` cannot be reached, because an earlier
check always refuses first: `constantFields`' last case (`refusal` runs
before it) and the visit of a name absent from the environment (`push`
checks existence). Leave both as they are and add no row.

### C3. The readers' table

Unit tests, each asserting the whole message. Those marked "tested" exist
and stay unchanged.

| Layer | `readFile` and `readTexts` | `readRequired` | `readFunctions` | `applyEdits` |
| --- | --- | --- | --- | --- |
| Bytes | `invalid-utf8.json` through `readFile`, with the path in the message; in-memory bytes (tested) | the same reader | the same reader | none |
| Raw text | not JSON; a repeated key (tested); nesting (C4) | empty file; no final newline | no final newline; empty file | empty anchor (tested) |
| Shape | not an array; an item that is `null`; an item that is `[]`; an extra field; a missing field; `name` not a string; `text` not a string; a lone surrogate (tested) | a blank line; a `--` comment; a `#` comment; a `//` comment; a name with a space; a name with an empty component; a name with a non-ASCII letter | a line with no digest; 63 digits; 65 digits; an uppercase digit | none |
| Meaning | too few texts; too many; two names swapped | a repeated line (tested through `readControls`) | order (tested, `orderProblems`) | an anchor that is absent; one that starts twice (tested) |

Twins: both committed required lists through `readRequired`, the
committed `functions.txt` through `readFunctions`, a well-formed array
through `readTexts`, and an anchor that occurs once.

Each test asserts the whole message, because some rows share a guard and
a later rule may still refuse the input with another message.

Change no reader's behavior or message. If a row shows a reader
accepting what the table refuses, stop and report it in a blocked
handoff.

### C4. The nesting limit

`readParses` crashes with a `RangeError` on a parse output holding a value
nested 45,000 deep, because its scan for lone surrogates recurses. At
400,000 levels the repeated-key scan took over a minute before the
coordinator stopped it.

Lean's output nests exactly five levels at most: an array of entries, an
entry, its command array, a command, a range. So `decoded` refuses deeper
nesting right after `parseJson` accepts the text and before any other
scan of it. Text that is not JSON keeps its own message. A single pass over the JSON's
strings and brackets counts the depth, which needs no recursion and
handles a bracket inside a string. The message is `<file>: Lean's parse
nests deeper than 5 levels`, and the usual excerpt follows it. Leave the
surrogate scan and the repeated-key scan as they are: at five levels
neither has the problem.

The coordinator tried this in a scratch copy: 45,000 levels took 8 ms and
3,000,000 took 800 ms, through both consumers.

Tests, through both `compareJson` and `placementFromJson`. Each refusal
asserts the nesting message:
- 45,000 nested arrays in an extra field, and the same with objects;
- a value that brings the depth to exactly six, in an extra field;
- depth six together with a repeated key; with a number written `1.0`;
  and with a lone surrogate. These three show that the limit comes before
  each other scan.

Refused, but for its own reason:
- an extra field whose value brings the depth to exactly five;
- a message of `[[[[[[`, another with an escaped quote before the
  brackets, and another that ends in an escaped backslash. Both consumers
  refuse any message, and the test asserts that diagnostic, which shows
  that brackets inside a string were not counted;
- text that is not JSON and also nests deeper than five.

Accepted by `readParses`: all 16 committed genuine parses. What each
consumer then says of them stays as the existing tests have it.

`readTexts` gets no limit, since it does not recurse into an item's
fields. One test gives it a `text` field holding a value ten levels deep
and asserts the message that the field is not a string. Do not use a
deeper value there: the repeated-key scan's cost grows with the square
of the depth.

## Tests

The implementer writes C4's tests first and reports them failing before
the limit exists. The other tests cover refusals that already work, so
each needs a mutant to show that it can fail. The coordinator runs every
mutant in an isolated copy after the handoff, since the sandbox cannot
make one, and records the results as a ruling. A missing mutant run is
not a finding against the implementer. In the handoff, name the test that
should catch each row below.

| Fact | Counterexample that must not pass |
| --- | --- |
| Each refused kind and attribute is refused by name. | Each of `refusal`'s kinds and conditions dropped in turn. |
| Refusal applies to reached constants. | The check made at the root alone; the check moved below the early return for entries. |
| Each refused expression is refused by name. | Each of the three encoder refusals replaced with a placeholder text. |
| The traversal fails when its fuel runs out. | The unfinished walk returned as a success. |
| Every row is checked, and every wrong row is named. | One row dropped from the probe; two rows' results changed; the comparison's result ignored by the stage. |
| `readFile` decodes the file strictly. | `readFile` back to `readFileSync(path, "utf8")`. |
| Each reader rule gives its own message. | Each rule of C3's table that has a new test, removed in turn. |
| Deep nesting is refused before any other scan. | The limit removed; placed after each of the three other scans in turn; counting brackets inside strings; set to four and to six. |

## Task review

Codex reviewed this task at `e01ee31` (`mxpeuppx-vek9m`) and asked for
changes. What changed:
- F1: the Input domain states what is installed and which writes are
  expected. The coordinator runs every mutant.
- F2: the deep `readTexts` case is ten levels, not 45,000.
- F3: the dossier sentence names what is covered. The repeated line is
  marked as tested.
- F4: the direct `refusal` rows, and the two rows that reach an
  attributed definition. The coordinator ran them against broken copies:
  the direct rows catch the deleted branch, and the reached rows catch
  the root-only check and the moved one.
- F5: the fuel mutant, which the fuel row catches.
- F6: the expected rows live apart from the probe, and two wrong rows are
  both named.
- F7: whole messages, and the 65-digit case.
- F8: the three competing defects, the order against malformed JSON, and
  the escaped strings.
- F9: genuine parses are accepted by `readParses`, and each consumer
  keeps its own verdict.

## Rules

- Never edit the design, `vision.md`, AGENTS.md, any task, the vendored
  files under `.claude/skills/` and `tools/`, anything under
  `proofs/heald` except `dossier/README.md`, or the committed fixture.
- Files that change: `proofs/functions.sh`, `test/support/functions.ts`
  (the one probe and its comparison), `test/support/parse.ts` (C4),
  `proofs/tools/Functions.lean` only if the probe needs a helper there,
  `test/docs/functions.test.ts`, `test/docs/boundary-review.test.ts`, and
  the records below. Every existing fixture and test keeps its verdict.
- No lint-disable comments, type-checker suppressions, casts, non-null
  assertions, skipped or focused tests, allowlist entries or loosened
  tests. If a rule blocks you, report the line and the rule, and stop.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- `proofs/heald/dossier/README.md` says in one sentence that each refusal
  the digest tool's serialization can reach has a negative case, run in
  one probe. The inventory checks keep their own fixtures.
  `docs/backlog.md` records T02f
  as done and not yet landed.
- The handoff shows C4's tests failing before the limit, names the test
  for each mutant, and gives the time `bun run proofs` took and anything
  for AGENTS.md.
