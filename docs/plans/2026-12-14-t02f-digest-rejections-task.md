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
- `proofs/heald/.lake/packages` is never touched.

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
`readTexts` and compares each row with its expected text. A failure
lists every row that differs. `proofs/functions.sh` prints one line for the probe.

The declarations go in that probe's own source. `FunctionsCases.lean`
gets none of them, since its other probes must stay free of an `axiom`.

### C2. The Lean table

The coordinator ran every row in one scratch file on 2026-12-15, with
these results. `[C4]` stands for `, which the serialization does not
handle (ruling C4)`. The names are under `Heald.Cases`.

| Row | Expected |
| --- | --- |
| an `axiom` | `Heald.Cases.refusedAxiom is an axiom[C4]` |
| an `opaque` | `Heald.Cases.refusedOpaque is an opaque constant[C4]` |
| a recursive `partial def` | `Heald.Cases.refusedLoop is an opaque constant[C4]` |
| an `unsafe def` | `Heald.Cases.refusedUnsafe is unsafe (a definition)[C4]` |
| a definition with `implemented_by` | `Heald.Cases.refusedImplemented has the attribute implemented_by[C4]` |
| a definition with `extern` | `Heald.Cases.refusedExtern has the attribute extern[C4]` |
| a safe definition whose value is the axiom | `Heald.Cases.refusedAxiom is an axiom[C4]` |
| `refusal` on a `quotInfo` value | `Heald.Cases.synthetic is a quotient` |
| `refusal` on a `defnInfo` value with safety `partial` | `Heald.Cases.synthetic is a partial definition` |
| a free variable under a lambda | `an expression holds a free variable (y)[C4]` |
| a metavariable | `an expression holds a metavariable (m)[C4]` |
| a level metavariable inside a `max`, in a constant's levels | `an expression holds a level metavariable (u)[C4]` |
| `Scope.walk` with no fuel and one pending name | `the traversal ran out of fuel (ruling C2)` |
| a plain definition | accepted |
| a non-recursive `partial def` | accepted: Lean keeps nothing of the spelling, and `forbiddenIn` refuses the token in `proofs/heald` (tested at `test/docs/statements.test.ts:810`) |
| `fun x : Nat => x` | accepted |
| `refusal` on the same `defnInfo` value with safety `safe` | accepted |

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
| Shape | not an array; an item that is `null`; an item that is `[]`; an extra field; a missing field; `name` not a string; `text` not a string; a lone surrogate (tested) | a blank line; a `--` comment; a `#` comment; a `//` comment; a name with a space; a name with an empty component; a name with a non-ASCII letter | a line with no digest; 63 digits; an uppercase digit | none |
| Meaning | too few texts; too many; two names swapped | a repeated line | order (tested, `orderProblems`) | an anchor that is absent; one that starts twice (tested) |

Twins: both committed required lists through `readRequired`, the
committed `functions.txt` through `readFunctions`, a well-formed array
through `readTexts`, and an anchor that occurs once.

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
nesting before any other scan of the text. A single pass over the JSON's
strings and brackets counts the depth, which needs no recursion and
handles a bracket inside a string. The message is `<file>: Lean's parse
nests deeper than 5 levels`, and the usual excerpt follows it. Leave the
surrogate scan and the repeated-key scan as they are: at five levels
neither has the problem.

The coordinator tried this in a scratch copy: 45,000 levels took 8 ms and
3,000,000 took 800 ms, through both consumers.

Tests, through both `compareJson` and `placementFromJson`:
- refused: 45,000 nested arrays in an extra field; the same with
  objects; and one value of depth six in an extra field, where the
  message must be the nesting one;
- still refused for its own reason: an extra field holding a value that
  brings the depth to exactly five;
- accepted: every committed genuine parse; and a string that holds six
  opening brackets, which must not be refused for nesting.

`readTexts` gets no limit: it does not recurse into an item's fields.
One test shows that a text array holding a 45,000-deep value is refused
for its shape and does not throw.

## Tests

Run each mutant as an edit to the tool's own file, through `bun run
proofs` for the Lean rows and `bun run test` for the rest. Undo it and
report which test caught it. Group Lean mutants that affect different
rows in one run.

| Fact | Counterexample that must not pass |
| --- | --- |
| Each refused kind and attribute is refused by name. | Each branch of `refusal` removed in turn. |
| Refusal applies to reached constants. | The check made at the root alone. |
| Each refused expression is refused by name. | Each of the three encoder refusals replaced with a placeholder text. |
| The probe reports every row. | One row dropped from the probe's list. |
| `readFile` decodes the file strictly. | `readFile` back to `readFileSync(path, "utf8")`. |
| Each reader rule refuses. | Each rule of C3's table that has a new test, removed in turn. |
| Deep nesting is refused before any other scan. | The limit removed; the limit placed after the surrogate scan; the limit counting brackets inside strings. |

## Task review

Not yet reviewed.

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
  of the digest tool has a negative case. `docs/backlog.md` records T02f
  as done and not yet landed.
- The handoff lists each mutant with the test that caught it, the time
  `bun run proofs` took, and anything for AGENTS.md.
