# T03a: grammars, rule sets and the derived combinators

## Task

Write heald's first source code: the grammar as plain data, the owner of
a rule set, the two ways to build a rule set with typed references, rule
lookup, and the combinators derived from the eight primitives. It is the
first third of tranche T03 (design, section 17).

Read AGENTS.md; the design
(`docs/plans/2026-12-13-heald-design.md`), sections 5.1, 5.2, 5.4 and
12, the terminal parts of 5.3, and checks K1, K18 and K20 with planted
defects M73 to M76 in section 15; `proofs/heald/Heald/Grammar.lean`; and
the skills `effect-v4`, `readable-functional-code`, `exact-and-total`,
`decision-core-architecture` and `test-first`.

### What the coordinator tried on 2026-12-16

A complete prototype of the four modules below was written in a scratch
copy. With the lint rules of skills v2.5.0, which let core code call
`Object.freeze`, it passed `tsc`, ESLint and the TSDoc gate with no cast,
suppression or allowlist entry. It also showed:

- A terminal node holds a class, and the lowered form must read that
  class back at its type. The design's `Grammar<T, A>` has no place for
  that type, though its `Checked<T, C, A>` has one. O1 settles it.
- The design's call `Rules.define<R>()(build, start)` does not compile
  when a rule body holds a terminal. TypeScript types the builder's
  argument before it reads the bodies, so it takes `T` and `C` as
  `unknown`. O2 settles it.
- A class with no fields fails the lint, and TypeScript would accept `{}`
  as one. A private `#brand` field fixes both (C2).
- A resolver called while `build` still runs throws a `TypeError` if
  `#rules` has no value yet. Starting the field empty makes it return
  `none` (C3).
- In the literal `{ __proto__: g }`, JavaScript sets the prototype, so
  there is no such rule. A resolver that reads `rules[name]` then returns
  `Object.prototype` as if it were a grammar. Testing for an own key
  first returns `none` (C3).
- Copying the record by spread reads each getter once and keeps an own
  key named `__proto__`, as `{ ["__proto__"]: g }` makes.
- A record lists keys that look like whole numbers first, in number
  order: `{ x, 2, 1 }` gives `1, 2, x` (C3).
- M73 and M74 each failed a test. The prototype's five tests are not
  enough for M75 and M76: with each of its 18 `Object.freeze` calls
  removed in turn, they missed 10. They caught the one in `map` and
  missed every other constructor. So the Tests section requires a test of
  each call.
- In a complete copy, the 1,218 existing tests and the five new ones
  pass together.

## Two changes to the design's public API

### O1. The class type in `Grammar`: decided

The owner approved `Grammar<T, C, A>` on 2026-12-16: tokens, classes,
result. It changes the design's `Grammar<T, A>`, which had no place for
the type of a terminal's class, so the lowered form could not have read a
class back without a cast. The text module can later export a short name
with `T` and `C` filled in.

### O2. How a rule set is given its types: decided

The owner approved `define<T, C, R>(build, start)` on 2026-12-16. It
replaces the design's `define<R>()(build, start)`, which does not compile
once a rule holds a terminal. The text module can export a form with `T`
and `C` filled in, where a user writes only the result types, as the
design's examples do.

## Input domain

- Callers are TypeScript code that passes the compiler. `build` returns
  a record of grammars, or a list of name and grammar pairs.
- The caller may keep the returned record, list or pair and change it.
  That is ordinary use, and the rule set must not change.
- A rule name may be any string: empty, `__proto__`, `toString`, or one
  that looks like a number. In the list form a name may repeat or be
  undefined. Those are kept as given; `check` refuses them in T04.
- A record's symbol keys and inherited keys are not rules.
- Outside the domain: code that patches JavaScript's built-ins, wraps
  heald's objects in a `Proxy` or casts (design 5.2, "Rule snapshots");
  user functions that throw or are not pure (design 5.6); and a call to
  `oneOf` with more arguments than JavaScript allows. A million failed in
  the trial.

- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean
  dependency already built. The sandbox runs only the three check
  commands, and has no network. `bun run proofs` rewrites `proofs/.tmp`
  and `proofs/heald/.lake/build`, which is expected. Never touch
  `proofs/heald/.lake/packages`.

## Scope: every case

| Case | Source |
| --- | --- |
| The eight primitive nodes and their constructors | 5.1, 5.4 |
| Frozen nodes, and a frozen array of alternatives | 5.2, 5.4 |
| Thirteen derived combinators: `fail`, `zip`, `ap`, `as`, `zipLeft`, `zipRight`, `optional`, `many1`, `sepBy1`, `sepBy`, `chainLeft`, `chainRight`, `between` | 5.1, K1 |
| Owners: one for each builder call, held by the set and by every reference it builds, compared by identity | 5.2, K18's first half |
| The record form and the list form, with typed references | 5.2, claim 33 |
| `lookup` takes the first rule of a name | 5.2, 12, `Grammar.lookup` |
| Snapshots: the record, the list's element and the pair's slot | 5.2, K20, claim 37, M73, M74 |
| Frozen nodes, instances, classes and prototypes | 5.2, K20, M75, M76 |
| A reference moved to another rule set keeps its own owner and still resolves in its own set | 5.2, claim 35 |

Not here:

- T03b: `TerminalAlgebra`, `kinds`, `representatives`, their laws and
  K3. A terminal node stores its class and never looks inside it.
- T03c: node ids, the lowered form's types, trees, refusals, diagnostics,
  cursors with M79, `StackOps`, `Checked` and `makeChecked`.
- T04 and T06: the parts of K18 and K20 that need `check` or `parse`.
- T08 and T09: character helpers, the public entry points, and the forms
  that take their data last. Finding F4 in `docs/backlog.md` moves K18
  off `char` and the public API, so the tests here use the Domain
  builders and a structured alphabet.

## Rulings (coordinator, 2026-12-16; all settled)

### C1. Modules

| Module | Holds |
| --- | --- |
| `src/domain/Owner.ts` | `Owner` |
| `src/domain/Grammar.ts` | the node types, `Grammar`, the eight constructors, and `refNode` |
| `src/domain/Derived.ts` | the derived combinators, which the design's module map leaves without a module |
| `src/domain/Rules.ts` | `RecordRules`, `ListRules`, `define`, `fromList` and their types |

`refNode` is exported for `Rules.ts` alone, and its TSDoc says so. The
facade will not re-export it.

### C2. Nodes and owners

- `Map`, `Zip` and `Many` hide their inner types behind `open`, as in
  the design's sketch. A `Term` node holds its class and a function from
  the token to the value, as Lean's `Expr.term` does; `terminal` passes
  the identity. `Many` holds a function on the array in the same way.
- `pure` has the type `Grammar<unknown, never, A>`, so it fits any
  grammar. So does `fail`, with `never` as its value.
- `Owner` has a private constructor that freezes the instance, a private
  `#brand` field, `make`, and `same`, which is the core's only comparison
  by identity. The design says an owner has no fields; the brand is a
  private one that tells the compiler owners from other objects. It
  holds no data, and `same` reads it only so that the lint sees a use.

### C3. Rule sets

- Each constructor calls `build` once and copies what it returns. The
  record is copied by one spread into a fresh frozen object. The list is
  copied pair by pair into fresh frozen pairs in a fresh frozen array.
- `#rules` has an empty value before `build` runs: `Option.none()` in the
  record form, and the empty list in the list form. So a resolver called
  early returns `none`.
- The record form's resolver and `lookup` test for an own key first. The
  resolver therefore returns `none` for a name that is not a rule; the
  design said it always returns a rule.
- Both classes have `owner`, `start`, `lookup`, and `rules`, the list of
  pairs in order, which T04's lowering reads. The record form's order is
  the order in which JavaScript lists string keys, with number-like names
  first. The TSDoc of `define` says so and names `fromList` as the form
  that keeps any order.
- Each class and its prototype is frozen when its module loads, and each
  instance as the constructor's last step.

### C4. Recursion

No code in `src/` recurses in this tranche, and a chain of any length is
one fold. The test reader below recurses, so it takes a bound on
references and stops a repetition that consumed nothing.

### C5. The bootstrap exception ends

In the same change:
- `tools/tsdoc/check.sh` drops its SKIP branch, so a missing `src/`
  fails;
- AGENTS.md drops its paragraph on the exception and the sentence saying
  that `src/` does not exist, and names T03b and T03c as what remains of
  T03;
- the "Bootstrap exceptions" section of `docs/backlog.md` says that none
  is left;
- `docs/diagrams/layers.ts` draws Domain as built, and `bun run diagram`
  rewrites the drawing.

No existing test file has to change. `test/docs/layers.test.ts` already
requires the drawing to follow `src/`, and passed in the trial.

## Tests

Tests go in `test/domain/`. A reader in `test/support/source.ts` lists
every way a grammar matches a prefix of an input, straight from the
nodes: the value and the tokens left. It is written from the meanings in
5.1 and Lean's `SValid` and `seval`, and uses no combinator from
`Derived.ts`. T04's oracle will start from it. The alphabet is tokens
with a kind and a text, with a list of kinds as the class.

Type facts are checked with `expectTypeOf`, which `tsc` judges in
`bun run check`. The lint bans `@ts-expect-error`, so a wrong type is
shown with `.not.toExtend` and with the exact type of a parameter.

| Fact | Counterexample that must not pass |
| --- | --- |
| Each derived combinator means what 5.1 says, on empty, single and longer inputs. | `chainLeft` and `chainRight` exchanged, on `10-3-2`: 5 against 9. A `sepBy` that accepts a trailing separator. An `optional` that cannot match nothing. `zipLeft` keeping the right value. |
| `chainRight` pairs each operator with its own operands. | Operators taken in reverse, on `8/4-2`: the right answer is 4. |
| `many(g)` gives the values in order, and `fail` matches nothing. | Values reversed; `fail` matching the empty input. |
| A reference has its own rule's type, and only rule names are accepted. | `ref` typed as any rule's type; a start that names no rule; `{}` accepted as an `Owner`. |
| Each builder call makes its own owner, and each reference holds it. | One owner shared by all rule sets. |
| A moved reference resolves in the set that built it. | A resolver that reads the set it was placed in. |
| `lookup` gives the first rule of a repeated name, and `none` for an undefined one, `toString` included. | The last one taken; an inherited key found. |
| A kept record, list element or pair cannot change the rules. | M73; M74; a list builder that keeps the outer array. |
| `build` runs once, and each getter is read once. | A second read at `lookup`. |
| A resolver called inside `build`, or for a literal `__proto__` key, gives `none`. | `#rules` left without a value; `rules[name]` read with no own-key test. |
| Every node kind, owner, rule set, class and prototype refuses `Reflect.set`, and a rule set refuses an own `lookup`. | M75, for each of the eight constructors in turn; M76, for each class; every other `Object.freeze` call in `src/` removed, one at a time. |
| A pair that `rules` returns refuses `Reflect.set`. | The list form's pairs left open. |
| The array inside `oneOf` is heald's own and frozen. | The caller's array kept, or left open. |
| The TSDoc gate fails when `src/` is missing. | The SKIP branch kept. |

The coordinator runs every counterexample in an isolated copy after the
handoff and records the results. A missing mutant run is not a finding
against the implementer. In the handoff, name the test that should catch
each, and list every `Object.freeze` call with its test. A call that no
caller can observe, such as the one on the record form's private copy,
stays because the design asks for it; the handoff says which those are.

## Rules

- Files that change: the four modules, the new tests and reader, and the
  files named in C5. Never edit `proofs/`, the vendored files, the lint
  configuration or the design.
- Write each test before the code it covers (`test-first`).
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.
- Every export has TSDoc that names the design section it implements.
  No module passes 250 lines.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass, and no line says SKIP for the TSDoc scan.
- The handoff names what catches each counterexample, gives the number
  of exports the TSDoc gate counted, and lists anything in the design
  that this code departs from.
