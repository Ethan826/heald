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

The owner approved `define<T, C, R>()(build, start)` on 2026-12-17, in
place of the one-call form approved the day before. The first call gives
the three types, `T` for tokens, `C` for classes and `R` for results. The
second infers which rule is the start, so a parser's result has the start rule's own type. In one call
TypeScript cannot infer the start beside explicit types, and the result
was the union of every rule's type. The design's `define<R>()(build,
start)` does not compile once a rule holds a terminal. The text module can
fill in `T` and `C`, so that a user writes only the result types.

## Input domain

- Callers are TypeScript code that passes the compiler. `build` returns
  a record of grammars, or a list of name and grammar pairs.
- The caller may keep the returned record, list or pair and change it.
  That is ordinary use, and the rule set must not change.
- A rule name is a string, and may be any string: empty, `__proto__`,
  `toString`, or one that looks like a number. In the list form a name may
  repeat, and a reference or the start may name no rule. Those are kept as
  given, and `check` refuses them in T04.
- The rules of a record are its own enumerable string keys. Symbol keys
  and inherited keys are not rules.
- The compiler accepts two records that differ from their type: one whose
  field is inherited, and a wider one seen through a narrower type. The
  builder refuses neither. An inherited field is missing from the copy, so
  a reference to it, or a start that names it, gives `none`, which `check`
  reports as an undefined rule or start. An extra own field is copied as
  one more rule. Its grammar has a type the compiler never compared, and a
  caller who does that is outside the domain.
- Values given to `pure`, classes, and functions are the user's, and are
  taken to be pure and unchanging (design 5.2, "Rule snapshots", and 5.6).
- Outside the domain: code that patches JavaScript's built-ins, wraps
  heald's objects in a `Proxy` or casts (design 5.2, "Rule snapshots");
  user functions that throw or are not pure (design 5.6); and a call to
  `oneOf` with more arguments than JavaScript allows. A million failed in
  the trial.

- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean
  dependency already built, and no network. Run the three check commands
  and `bun run diagram`. `bun run proofs` rewrites `proofs/.tmp` and the
  `.lake/build` of `proofs/heald` and of the gate's fixture projects,
  which is expected. Never touch `proofs/heald/.lake/packages`.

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
- T04 and T06: the parts of K18 and K20 that need `check` or `parse`. The
  two moved-reference grammars of K18, one a bare reference and one a
  reference under `map`, are exported from a test support file, so that
  T04 runs `check` on the same two.
- T08 and T09: character helpers, the public entry points, and the forms
  that take their data last. Finding F4 in `docs/backlog.md` moves K18
  off `char` and the public API, so the tests here use the Domain
  builders and a structured alphabet. T09 runs K18 again through the
  public entry points.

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

- `Rules.ts` exports these, and T04 relies on them:

  ```ts
  type Rule<T, C, A> = readonly [string, Grammar<T, C, A>]
  type RuleRecord<T, C, R> = { readonly [K in keyof R]: Grammar<T, C, R[K]> }
  interface RecordRefs<T, C, R> {
    readonly ref: <K extends keyof R & string>(name: K) => Grammar<T, C, R[K]>
  }
  interface RuleSet<T, C, A, S extends A> {
    readonly owner: Owner
    readonly start: string
    readonly root: () => Option.Option<Grammar<T, C, S>>
    readonly lookup: (name: string) => Option.Option<Grammar<T, C, A>>
    readonly rules: ReadonlyArray<Rule<T, C, A>>
  }
  class RecordRules<T, C, R, K extends keyof R & string>
    implements RuleSet<T, C, R[keyof R], R[K]>
  class ListRules<T, C, V> implements RuleSet<T, C, V, V>
  const define: <T, C, R>() => <K extends keyof R & string>(
    build: (rules: RecordRefs<T, C, R>) => RuleRecord<T, C, R>,
    start: K,
  ) => RecordRules<T, C, R, K>
  const fromList: <T, C, V>(
    build: (ref: (name: string) => Grammar<T, C, V>) => ReadonlyArray<Rule<T, C, V>>,
    start: string,
  ) => ListRules<T, C, V>
  ```

- `A` covers every rule's result, and `S` is the start rule's. T04's
  `check` takes a `RuleSet<T, C, A, S>` and keeps `S`. `root` gives the
  start rule at its own type, or `none` when no rule has that name. The
  design's module map lists `lookup` as a function of the module; here it
  is the method, and there is no second one.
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
  the order in which JavaScript lists string keys: array-index keys first,
  in number order, then the rest as written. `"01"` and `"4294967295"` are
  not array-index keys. The TSDoc of `define` says so and names `fromList` as the form
  that keeps any order.
- Each class and its prototype is frozen when its module loads, and each
  instance as the constructor's last step.

### C4. Recursion

No code in `src/` recurses in this tranche, and a chain of any length is
one fold. The test reader recurses, within the bounds that "Tests" gives.

### C5. The bootstrap exception ends

In the same change:
- `tools/tsdoc/check.sh` drops its SKIP branch, and prints `tsdoc: FAIL:
  src/ does not exist` and exits nonzero when it is missing;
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

Tests go in `test/domain/`. The alphabet is tokens with a kind and a text,
with a list of kinds as the class.

A reader in `test/support/source.ts` gives the ways a grammar matches a
prefix of an input: the value and the tokens left. It follows 5.1 and
Lean's `SValid` and `seval`, and uses nothing from `Derived.ts`. It looks
a reference up by name in the rule set it is given, as Lean does, and
never calls a node's `resolve`, so it shares no fault with the resolvers;
those have their own tests. It is a test aid for small grammars and not
T04's oracle, which the design specifies apart. Its domain is grammars
whose references stay within a bound it is given, and whose repeated part
always consumes a token. Outside that domain it returns `none`, so that
giving up never looks like finding no match.

Type facts are checked with `expectTypeOf`, which `tsc` judges in
`bun run check`. The lint bans `@ts-expect-error`, so a wrong type is
shown with `.not.toExtend` and with the exact type of a parameter.

Matches are compared whole, the value with the tokens left, because a
match of a prefix may rightly leave a separator behind.

| Fact | Counterexample that must not pass |
| --- | --- |
| A terminal yields the very token that it read, and consumes one. | The class's first kind yielded in place of the token. |
| `oneOf` keeps every alternative, in order, repeats included. | Repeats dropped; the order changed. |
| `many` gives the values in order, and `fail` matches nothing, beside a grammar that matches. | Values reversed; `fail` matching the empty input. |
| Each derived combinator has the matches that 5.1 gives, on empty, single and longer inputs, and the nodes of its definition there. | One fault for each of the thirteen, among them: `zipRight` that skips its left part; `zipLeft` that keeps the right value; `optional` that cannot match nothing; `many1` or `sepBy1` that matches nothing; `sepBy` that consumes a trailing separator. |
| Chains group as named, and pair each operator with its operands. | `chainLeft` and `chainRight` exchanged, on `10-3-2`: 5 against 9. Operators in reverse, on `8/4-2`: the right answer is 4. |
| A record reference has its own rule's type, and its resolver gives that rule at that type, shown on two rules of different types. | `ref` typed as any rule's type. |
| The compiler refuses a rule body of the wrong type, a `ref` or a start that names no rule, and `{}` as an `Owner`. The list form takes any string. | Each of the four accepted. |
| `root` has the start rule's own type. | The union of every rule's type. |
| Each call of a builder makes its own owner, compared within each form and across the two, and every reference holds the owner of its set. | One owner for all; one for each form; a reference given another owner. |
| A moved reference keeps its owner, and resolves in the set that built it, whose rule differs from the one of that name where it was placed. | A resolver that reads the set it was placed in. |
| `lookup`, `root` and a reference's `resolve` each give the first rule of a repeated name, and `none` for an absent name beside other rules. | The last one; any rule whatever the name. |
| `rules` gives every rule, repeats included, in order; a record's order is C3's, shown with `x`, `2`, `1`, `"01"` and `"4294967295"`. | Repeats dropped; every number-like name sorted. |
| Own keys named `""`, `toString` and a computed `["__proto__"]` are rules. A symbol key, an inherited key and a literal `__proto__:` are not. | `rules[name]` read with no own-key test. |
| Changing a kept record, list, element or pair changes none of `lookup`, `root`, `resolve` and `rules`. | M73; M74; a list builder that keeps the outer array. |
| `build` runs once. Each getter of the record is read once, counted after every way of reading the rules. | `build` called twice; a getter read again at `lookup`. |
| A reference resolved inside `build` gives `none`, and the same reference resolves once the set is built. | `#rules` left without a value; `none` remembered. |
| Nodes, owners, instances, classes, prototypes, the array inside `oneOf`, and a list set's `rules` and its pairs are frozen. | M75 for each of the eight constructors; M76 for each class; every other `Object.freeze` call in `src/` removed, one at a time. |
| Changing what a record set's `rules` returns does not change the set. | The set's own pairs handed out. |

A test of freezing tries a write or an addition that would succeed on the
same object unfrozen, and then shows that the object behaves as before.
Assigning to the getter `rules` fails even on an unfrozen instance, so it
shows nothing. For an instance, define an own `lookup`. M76 removes
several protections at once, so each also has a test of its own. Changing
an array after spreading it into `oneOf` is a check of behavior and not of
freezing, since the call already makes a new array.

The coordinator moves `src/` away in an isolated copy, with everything
else in place, runs `sh tools/tsdoc/check.sh`, and requires the message of
C5.

The coordinator runs every counterexample in an isolated copy after the
handoff and records the results. A missing mutant run is not a finding
against the implementer. In the handoff, name the test that should catch
each, and list every `Object.freeze` call with its test. A call that no
caller can observe, such as the one on the record form's private copy,
stays because the design asks for it; the handoff says which those are.

## Task review

Codex reviewed the first version at `f22149c` (`mxrn2g5s-xq95gq`) and
asked for changes:
- F1: the Input domain lists `bun run diagram` and every build that the
  proofs write.
- F2: the coordinator reviews the documentation changes with
  `humanized-prose-review` after the handoff. The implementer runs
  `bun run prose`, inside `bun run check`.
- F3: "Tests" gives the reader's domain. It looks names up by itself and
  says when it gives up.
- F4: the Input domain says what a record's rules are, and what happens
  to a record that differs from its type.
- F5: C3 gives the whole contract of `Rules.ts`. Writing it showed the
  fault in the first form of O2.
- F6: the K18 grammars are shared with T04, and T09 repeats the check.
- F7 to F10: the table is rewritten, with a fault for each fact.
- F11: the coordinator runs the missing-directory case.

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
