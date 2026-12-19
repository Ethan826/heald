# T04g: generated grammar families

## Task

Build the generators for families E and R, their structured token
alphabets, named value functions and input enumeration. The generators
will supply the same grammar cases to the independent oracles of T04
and the differential tests of T05, T06 and T07.

Design 11.5 (lines 3800–3839) fixes both families and their bounds.
Decision 1 in `docs/backlog.md` (lines 60–64) moves their generation
from T05 to this task. Decision 4 (lines 74–77) requires a uniform,
typed representation of generated grammars.

Read AGENTS.md, design sections 5.2–5.6, 10's introduction, 11.3–11.6,
12, 15 and 17, and the skills `effect-v4`, `readable-functional-code`,
`exact-and-total`, `decision-core-architecture` and `test-first`.

The relevant Lean definitions are in `proofs/heald/Heald/Grammar.lean`
(lines 12–31 and 49–90). The generated expressions represent the eight
constructors of `Expr`, and their rule descriptions represent the
ordered rules of `Grammar`. The generators themselves have no
executable Lean counterpart. Design 13, row 18 (line 4020), records
their provenance.

### What the planning pass established

The planning record `T04/phase1-answer.md`, lines 153–179, calculates
11,905,950 grammars at the original family E bound and 168,510 at the
reduced bound. These are calculated counts. This task must establish
the actual counts by enumeration.

Two details of the landed Domain code affect the generators.

- `terminal` yields its input token, and `many` yields an array
  (`src/domain/Grammar.ts`, lines 77–116). Design 11.3 requires a
  token value and named list actions on those very nodes. Adding
  `map` nodes would change constructor counts, node paths and
  derivation trees.
- `test/support/source.ts`, lines 5–15, defines an earlier token
  alphabet whose classes are arrays of strings. Generated cases must
  use the actual `kinds` algebra and its opaque `KindClass<K>`
  (`src/domain/TerminalAlgebra.ts`, lines 38–94).

No implementation trial was conducted in the drafting pass.

## Input domain

- Family E uses kinds `a`, `b`, payloads 0 and 1, one or two rules,
  and the expression constructors and bounds of design 11.5.
- Family R uses kinds `a`, `b`, `c`, `d`, one to three rules, at
  most ten constructors per rule body and all named functions of
  design 11.3.
- Every expression description is a finite tree. Reference
  descriptions name rules and owners. They may describe recursive
  grammars, missing rules and foreign references.
- Empty classes, empty choices, repeated alternatives, duplicate rule
  names, undefined starts and starts other than the first rule are
  representable.
- The input enumerator takes an ordered finite alphabet of distinct
  values and a natural length bound. It includes the empty input,
  including when the alphabet is empty.
- The random member sampler takes a grammar description and searches
  within its fixed derivation-depth bound. An unsuccessful attempt
  yields `Option.none()`.
- The callers of these helpers are tests. Parsing external
  descriptions, validating arbitrary JavaScript objects and accepting
  serialized cases belong to T05.

Every admitted terminal kind has a sample token. This supplies the
`Realized` hypothesis of `Lowered.lean`, lines 69–72.

## Assumes from earlier slices

T04a1 landed on 2026-12-18 (`7ff6dc8`): `src/features/lower.ts` and
the hand-written catalog in `test/catalog/` (`recursive.ts`,
`optional-tail.ts`, `numbers.ts` and their tests). The generated
families need no catalog or Features export. Their construction and
validation must be independent of `lower`, which this task does not
import. The catalog already covers duplicate rules, missing
references, a start that is not the first rule and a wide choice; this
task adds typed description fixtures for the same edge cases (G9) to
exercise the generated-grammar builder, and leaves the catalog as it
is.

## Rulings (coordinator, 2026-12-18)

### G1. Modules and contracts

The following contracts are for test code. The coordinator reconciles
them with the subsequent oracle tasks before starting implementation.

| Module under `test/oracle/` | Responsibility |
| --- | --- |
| `description.ts` | Typed grammar, expression and named-function descriptions |
| `alphabet.ts` | Structured tokens and the actual terminal algebras for E and R |
| `values.ts` | Named values and their total actions |
| `build.ts` | Build Domain grammars from descriptions |
| `inputs.ts` | Enumeration of inputs and prefixes |
| `exhaustive.ts` | Family E expression and grammar enumeration |
| `random.ts` | Family R grammar and random input generation |
| `members.ts` | Bounded random member sampling |
| `families.ts` | The shared case contract and entry points |

Place tests beside these helpers in focused `*.test.ts` modules.
Split private implementation helpers further if required by the
250-line limit.

Design 11.6 assigns `test/oracle/` to independent test support. The
module map in section 12 governs production modules and requires no
production change in this task.

### G2. Descriptions, tokens and values

Use the following types, with TSDoc on every export. `Natural` is the
landed type from `src/domain/Natural.ts`.

```ts
type EKind = "a" | "b"
type RKind = EKind | "c" | "d"
type ReferenceOwner = 0 | 1

interface Token<K extends RKind> {
  readonly kind: K
  readonly payload: Natural
}

type Input<K extends RKind> = ReadonlyArray<Token<K>>

type Value<K extends RKind> =
  | { readonly _tag: "Null" }
  | { readonly _tag: "Nat"; readonly value: Natural }
  | { readonly _tag: "Token"; readonly token: Token<K> }
  | { readonly _tag: "Pair";
      readonly left: Value<K>; readonly right: Value<K> }
  | { readonly _tag: "Tag";
      readonly name: string; readonly value: Value<K> }
  | { readonly _tag: "List";
      readonly values: ReadonlyArray<Value<K>> }

type Unary<K extends RKind> =
  | { readonly _tag: "Id" }
  | { readonly _tag: "Tag"; readonly name: string }
  | { readonly _tag: "Fst" }
  | { readonly _tag: "Snd" }
  | { readonly _tag: "Const"; readonly value: Value<K> }

type Binary = "pair" | "left" | "right"
type ListAction = "list" | "count"

type Expr<K extends RKind> =
  | { readonly _tag: "Term"; readonly kinds: ReadonlyArray<K> }
  | { readonly _tag: "Pure"; readonly value: Value<K> }
  | { readonly _tag: "Map";
      readonly action: Unary<K>; readonly source: Expr<K> }
  | { readonly _tag: "Seq"; readonly action: Binary;
      readonly left: Expr<K>; readonly right: Expr<K> }
  | { readonly _tag: "Alt";
      readonly alternatives: ReadonlyArray<Expr<K>> }
  | { readonly _tag: "Star";
      readonly action: ListAction; readonly source: Expr<K> }
  | { readonly _tag: "Label";
      readonly name: string; readonly source: Expr<K> }
  | { readonly _tag: "Ref";
      readonly owner: ReferenceOwner; readonly name: string }

interface GrammarDescription<K extends RKind> {
  readonly owner: 0
  readonly rules: ReadonlyArray<readonly [string, Expr<K>]>
  readonly start: string
}
```

The distinct tags distinguish pairs, lists and tagged values even
when their contents are equal. The representation corresponds
directly to the value vocabulary of design 11.3, lines 3585–3599.
T05 translates it to that section's JSON format.

Export the following from `values.ts`.

```ts
declare const tokenValue: <K extends RKind>(
  token: Token<K>,
) => Value<K>

declare const unaryAction: <K extends RKind>(
  name: Unary<K>,
) => (value: Value<K>) => Value<K>

declare const binaryAction: <K extends RKind>(
  name: Binary,
) => (left: Value<K>, right: Value<K>) => Value<K>

declare const listAction: <K extends RKind>(
  name: ListAction,
) => (values: ReadonlyArray<Value<K>>) => Value<K>
```

Implement every row of design 11.3, lines 3631–3645. In particular,
`fst` and `snd` on any value other than a pair yield `Null`. A
constant action returns its given value. A token value holds the
very input token. A list value keeps its elements in order, including
repeats. `count` counts from `zero` by `succ`.

Create natural payloads, counts and indices solely by `zero` and
`succ`, or `enumerate` from `Natural.ts` (lines 8–26). Ordinary
arithmetic on test corpus sizes and loop counters does not construct
a `Natural`.

Freeze generated descriptions, tokens, values and their owned array
and pair containers. Copy caller-owned lists before freezing their
copies. Preserve input token identity and leave Effect's shared
`None` alone.

### G3. Actual alphabets and Domain construction

`alphabet.ts` exports the ordered kind lists, denoted `eKinds` and
`rKinds`, and the validated algebra results:

```ts
declare const eKinds: ReadonlyArray<EKind>
declare const rKinds: ReadonlyArray<RKind>

type AlphabetResult<K extends RKind> = Result.Result<
  KindAlgebra<Token<K>, K>,
  Arr.NonEmptyReadonlyArray<KindsProblem<K>>
>

declare const eAlgebra: AlphabetResult<EKind>
declare const rAlgebra: AlphabetResult<RKind>
```

Build them with `kinds`, passing complete sample records whose
tokens have payload zero. Test their success explicitly and expose
any failure through the `Result`. The kind alone determines class
membership. Use `satisfyKind` to build the class of a terminal
description, including the empty class.

`build.ts` exports:

```ts
type GeneratedGrammar<K extends RKind> =
  Grammar<Token<K>, KindClass<K>, Value<K>>

type GeneratedRules<K extends RKind> =
  ListRules<Token<K>, KindClass<K>, Value<K>>

declare const buildGrammar: <K extends RKind>(
  description: GrammarDescription<K>,
  algebra: KindAlgebra<Token<K>, K>,
) => GeneratedRules<K>
```

Every rule body has result type `Value<K>`. Construct ordinary nodes
with `pure`, `map`, `zipWith`, `oneOf`, `label` and the builders in
`Rules.ts`. Preserve every node and child position, every rule name,
the rule list order and the explicit start name.

For `Term` and `Star`, use typed test adapters over `terminal` and
`many`. A terminal adapter returns a frozen `TermNode` retaining the
builder's class and using `tokenValue` as its action. A repetition
adapter returns a frozen `ManyNode` whose `open` composes the builder's
list action with the selected named list action, through the generic
`open` visitor. Both adapters preserve the constructor and its child
structure. Their types are in `Grammar.ts`, lines 16–21 and 53–60.

The adapters require no invocation of an action at an unknown type.
Design 5.6 and `Grammar.lean`, lines 73–90, govern their correspondence
to the source expressions. Record the adapters in the handoff.

Use `fromList` (`Rules.ts`, lines 118–127) to build the rule set.
Owner-zero references are made by its `ref` callback. For owner-one
references, build a separate list rule set containing reference
nodes for the target names and reuse those nodes. All references
marked 1 within a generated grammar must have the same foreign owner
object. It must differ from the containing rule set's owner.

This follows design 11.3, lines 3647–3656. Never make a reference by
manufacturing an `Owner` or calling `refNode` directly. Never follow
a reference while building its source node.

The builder walks expressions with an explicit work list. A finite
description contributes one item per constructor, and each item
has finitely many children. A traversal that visits and builds each
node once takes linear work in the number of constructors, apart
from class construction and foreign-reference lookup.

### G4. Shared cases and stable IDs

`families.ts` exports:

```ts
interface GeneratedCase<K extends RKind> {
  readonly id: string
  readonly kinds: ReadonlyArray<K>
  readonly grammar: GrammarDescription<K>
  readonly inputs: ReadonlyArray<Input<K>>
  readonly memberInputs: ReadonlyArray<Input<K>>
  readonly prefixes: ReadonlyArray<Input<K>>
}

declare const familyE: () => Iterable<GeneratedCase<EKind>>

declare const randomSeed: string

declare const familyR: (
  seed: string,
) => Iterable<Effect.Effect<GeneratedCase<RKind>>>
```

`inputs` includes every input assigned to that case. `memberInputs`
identifies the suffix supplied by the member sampler in R and is
empty in E.

Use rule names `"0"`, `"1"` and `"2"`. E case IDs identify the rule
count and the ordered expression indices. R case IDs identify the
seed and the case index. Encode the seed with an unambiguous
length-prefixed component in the ID. IDs must survive reconstruction
of the Domain grammar, which allocates fresh owners.

Enumerate E lazily and construct each R case on demand. Share the
frozen input and prefix enumerations within a family where possible.
Store no production analysis result in a generated case.

Consumers build each case with its matching algebra and
`buildGrammar`. This same description and input record will reach
the T05 writer.

### G5. Family E and the size decision (settled)

`exhaustive.ts` exports:

```ts
type EBound = 3 | 4

declare const expressionsE: (
  maximum: EBound,
) => ReadonlyArray<Expr<EKind>>

declare const descriptionsE: (
  maximum: EBound,
) => Iterable<GrammarDescription<EKind>>
```

Enumerate expressions by exact constructor count, starting at one.
Within each count use a fixed, documented order of constructors and
child combinations. The ten leaves are:

- Three terminal classes, `{a}`, `{b}`, `{a,b}`.
- Two pure values, 0 and 1.
- Four references, the two target names crossed with both owners.
- The empty choice.

There are four unary forms (`map` with tag `m`, one-alternative
choice, `star` with `list`, and label `L`) and two binary forms
(`seq` with `pair`, and two-alternative choice).

For each exact size, form the unary expressions from the preceding
size and form both binary expressions from every ordered pair of
positive child sizes summing to the parent size minus one. Include
both orders and pairs with identical children.

Writing `e(n)` for the number of expressions of exact size `n`,
the independent count is

```text
e(1) = 10
e(n) = 4 e(n-1) + 2 sum(e(i) e(j)), i+j=n-1, i,j >= 1
```

| Exact size | Exact expression count | Cumulative count |
| --- | ---: | ---: |
| 1 | 10 | 10 |
| 2 | 40 | 50 |
| 3 | 360 | 410 |
| 4 | 3,040 | 3,450 |

For `N` expressions, enumerate every single-rule description and
every ordered pair of rule bodies, yielding `N + N²` grammars.
Both rule counts use the full reference vocabulary, including
references to `"1"` in single-rule grammars. All starts are `"0"`.

Count actual yielded descriptions from the four-constructor
enumeration before the first semantic run. The required count is
11,905,950. The coordinator records the observed count and the
change to size three under the owner's approved rule in
`docs/backlog.md`, lines 60–64. The resulting family must enumerate
exactly 168,510 grammars. `familyE()` uses that reduced family.

The enumeration is complete by induction on constructor count.
Every expression is a leaf, a unary form over an expression of
size one less, or a binary form over one of the indicated positive
partitions. Distinct constructor forms and distinct ordered child
pairs produce distinct descriptions. The grammar iteration then
covers the full one-rule and two-rule products.

The loop measures are the remaining constructor sizes, partitions,
child combinations and ordered grammar pairs. Expression generation
costs `O(M)` allocations for `M` expressions with shared subtrees.
Grammar enumeration takes `O(M²)` yields and retains only the
expression pool and current description.

### G6. Input and prefix enumeration

`inputs.ts` exports:

```ts
declare const wordsThrough: <T>(
  alphabet: ReadonlyArray<T>,
  maximumLength: Natural,
) => ReadonlyArray<ReadonlyArray<T>>
```

Begin with the empty word. At each successive length, append each
alphabet element in order to each word of the preceding length.
Retain all lengths through the bound, inclusively. For an empty
alphabet, the sole word is the empty one.

The remaining lengths and the finite words and symbols of each
round provide the loop measures. For alphabet size `k` and length
bound `d`, the output has `sum(k^i, i=0..d)` words, and copying
their entries costs `O(sum(i k^i, i=0..d))`.

Family E must contain these lists, in this order:

| Enumeration | Count |
| --- | ---: |
| All kind strings through length 5, payload zero | 63 |
| All token strings through length 2, both payloads | 21 |
| All kind prefixes through length 4, payload zero | 31 |

Concatenate the two input lists. There are 84 input entries and 77
distinct token strings because seven entries occur in both lists.
Keep the two enumerations' coverage intact.

Family R uses all four-kind prefixes through length four with
payload zero, giving 341 prefixes per case. This supplies E1's
bound in design 15.2, line 4705. Share that prefix list.

### G7. Random family R

Use the already installed Effect `Random` service, with `withSeed`
and `nextIntBetween`. The pinned API implements inclusive
integer bounds (`node_modules/effect/src/Random.ts`, lines 166–209
and 280–354). Run Effect-returning tests through `@effect/vitest`.

Fix `randomSeed` to `"heald-T04g"`. Derive each case's seed from the
run seed and its index using the same unambiguous component
convention as G4. Case generation uses a fresh seeded random
sequence, so requesting cases in different orders cannot affect
their contents.

Generate exactly 2,000 cases. Each has one to three rules. Choose
a constructor budget of one to ten for each body. Choose only
constructors feasible at that budget:

- A leaf consumes one constructor.
- Unary constructors consume one and assign the remaining budget
  to their source.
- A sequence partitions the remainder between its two children,
  both with positive budgets.
- A choice selects an arity and partitions its remaining budget
  into that many positive child budgets. The empty choice consumes
  one constructor.

Every feasible alternative and partition has a chance of selection.
Classes are subsets of the four ordered kinds, including the empty
subset. Choose reference targets from the three rule names,
including absent names. Choose the owner separately for each
reference: draw an integer from 1 through 20, with one designated
result selecting owner 1 and the remaining nineteen selecting
owner 0. The number of foreign references observed in a run
remains a random count.

Use the full named-action vocabulary of G2. Give pure and
constant actions a palette containing null, naturals 0 and 1, a
token value with nonzero payload, a pair, a tag, an empty list and
a nonempty list. These are generator choices within design 11.3's
value vocabulary. Use label `L` and tag `m`. Choose the start from
the rule names present.

For each grammar, draw 200 random token strings of lengths zero
through twelve. Each position draws a kind and one of the two
payloads. Append the sampled members of G8.

Generation must have bounded work. No attempt to create a grammar
may resample until it passes `check`. In the expression generator,
each child receives a strictly smaller budget, and the maximum
depth is ten. Generation takes work proportional to the chosen
budgets, plus the generated inputs and member-sampling work.

### G8. Random member sampling

`members.ts` exports:

```ts
declare const sampleMember: <K extends RKind>(
  description: GrammarDescription<K>,
) => Effect.Effect<Option.Option<Input<K>>>
```

Make up to 50 sampling attempts per R grammar, retaining each
successful input. Each attempt begins at the named start rule with
a depth allowance of twelve. Sample a derivation directly from
the description using `SValid` in `Grammar.lean`, lines 49–70.

- A terminal samples one of its admitted kinds and one of the two
  payloads.
- A pure expression yields the empty input.
- Map and label visit their source.
- Sequence visits both children and concatenates their inputs.
- Choice samples one existing alternative.
- Repetition samples either the stop production or the more
  production. The latter samples its source and another repetition.
- A reference follows the first rule of the given name.

An empty class, empty choice, missing rule or exhausted depth
gives `none`. Propagate a failed child to the whole attempt.
The empty successful input is `some` of an empty list.

The reference rule in `SValid` looks up the name independently of
ownership. Sampling therefore leaves the original owner marker
intact, even if the reference would be refused by `check`.

Count each expanded expression, including each repetition
production, as one level on its path. Every descent decreases the
remaining depth. The branching factor of an attempted derivation
is at most two, so an attempt visits at most `2^12 - 1` expression
occurrences. The repetition's stop case uses one level.

The resulting input is a member because each successful operation
corresponds to a `SValid` constructor. This is a sampling procedure
with a fixed bound. Failed attempts have no implication about
language membership. A sampled member may have a length greater
than twelve.

The span oracle of T04f1 will provide independent membership
confirmation. This task tests the sampler on hand-written examples
with known languages and forced depth failures.

### G9. Exceptional descriptions

Preserve typed description fixtures for the following cases, outside
the counted generated families:

- `S = terminal(empty)`.
- Two rules both named `"S"`, returning 0 and 1.
- Start `"T"` with only a rule `"S"`.
- A choice with three distinct terminal alternatives.
- A two-rule grammar starting at the second rule.
- `S = star(ref("X"))` with no rule `"X"`.
- A foreign reference to a name also defined in the containing
  rule set.

These exercise the builder and provide descriptions that T05 can
encode. They supplement the catalog evidence required by design
15.2 and 15.3 (lines 4689–4690, 4746–4748 and 4756), and
`Examples.lean`, lines 25–41 and 76–80.

### G10. Test bounds and timing

The four-constructor E count pass enumerates descriptions alone and
keeps no grammar-product array. The reduced bound pass also checks
the IDs, that they are unique, and the grammar structure. A builder test visits
all 410 reduced-bound expressions as single-rule bodies, followed
by the exceptional descriptions and two-rule reference fixtures.

The R tests visit all 2,000 generated cases, checking 400,000
random input entries and at most 100,000 additional member entries.
Check seed reproduction one case at a time to keep memory
proportional to the largest individual case.

Each generator test must finish within 60 seconds. Report elapsed
times for the count, coverage, build and reproduction tests.
If a bound cannot be met, present the measured bottleneck to the
coordinator before changing the test runtime or coverage.

The later semantic runs use the reduced E family, whose 84 inputs
account for 14,154,840 grammar/input entries. Those runs have their
own tranches and runtime decisions.

### G12. Coordinator rulings from the task review (2026-12-19)

Codex reviewed the task at `b9aa996` (`mxukoq6g-xqv8td`) and asked for
changes. None needed a product decision.

- Wide choices (F1). `oneOf` takes its alternatives as rest arguments,
  and a call with a million arguments overflows Bun's stack, so the
  builder builds every choice with a typed test adapter: a frozen
  `OneOfNode` (`_tag: "OneOf"`, a frozen copy of the alternatives
  array), the same structural interface `oneOf` returns, with no cast.
  Add two builder tests, each with an explicit 30,000 ms timeout: a
  choice of 1,000,000 pure alternatives and a chain of 100,000 nested
  `map` nodes. Each wraps the build in `expect(...).not.toThrow()` and
  then checks the node count and the last node.
- Budgets and draws (F2). An R body's budget is its exact constructor
  count: draw it uniformly from 1 to 10, and generate an expression
  with exactly that many constructors. Each random input draws its
  length uniformly from 0 to 12, then each position's kind and payload
  independently and uniformly.
- Exceptional descriptions (F3). `test/oracle/exceptional.ts` exports
  `exceptionalDescriptions: ReadonlyArray<{ readonly name: string;
  readonly description: GrammarDescription<EKind> }>`. It is frozen and
  holds the seven cases of G9 in that order.
- Builder actions (F4). Through the typed `open` visitors, over
  hand-written `Pure` children with distinguishable values, assert the
  exact value each built `Map` and `Zip` node's action gives, for every
  unary and binary named action, each `Pure` node's value, and both
  repetition actions.
- Random support (F5). Replace Effect's `Random` service with a
  controlled one in tests to force boundary choices: every constructor
  feasible at each budget from 1 to 10, every choice arity, every
  positive split of a sequence's or a choice's budget, all sixteen class
  subsets, every palette value, an absent reference target, each start
  rule, and the owner selector's foreign ticket reaching a real
  reference. Assert all 341 R prefixes as ordered words with payload
  zero.
- Sampling policy (F6). Exactly 50 attempts per R grammar. Each
  successful attempt appends its input, including the empty input and
  repeats; `memberInputs` equals the suffix of `inputs` after the 200
  random entries. Add sampler cases, forced through the controlled
  `Random`: a repetition stopped at once, run once and run several
  times; both alternatives of a choice; both payloads; `map` and
  `label` passed through; a foreign reference whose name is defined
  locally (followed by name, as `SValid` does); duplicate rule names
  with different languages (the first wins); a start other than the
  first rule, and an undefined start (none); and a 16-token member
  within twelve levels (rule `"0"` a sequence of four references to
  `"1"`, `"1"` a sequence of four references to `"2"`, `"2"` the
  terminal `a`).
- Replay and IDs (F7). Run several R case effects in a different
  order, and one effect twice; contents are equal each time. R IDs are
  unique; each holds its seed and index components, and seeds that
  contain the delimiter, are empty, or end in digits give distinct IDs.
  Each E ID gives its rule count and ordered expression indices. An
  early-stopping consumer of `familyE()` takes its first case without
  the rest being built.
- Caller ownership (F8). Pass a mutable list to the `list` action and
  keep an alias: the alias stays writable, later edits leave the
  returned value unchanged, and its elements keep identity and order.
  A token keeps its identity, and a caller-built description's own
  containers stay writable after `buildGrammar`. Freezing covers what
  the generators create and the containers they own; values a caller
  supplies inside a token or value fall under design 5.6's purity
  assumption.
- Failing first (F9). Each runtime test fails first on an assertion
  against a callable placeholder; a missing module does not count. Each type
  fact fails first under `bun run check` with the export present and a
  deliberately wrong type. Extend the exact type checks to
  `GeneratedCase`, `familyE`, `familyR`, `wordsThrough`,
  `sampleMember` and `exceptionalDescriptions`.

## Tests

Write the tests before their implementations. Expectations for the
generator's structure and actions come from the descriptions and
the definitions cited above. They use no production analysis,
lowering or oracle result.

| Fact to assert | Counterexample that a weaker test would miss |
| --- | --- |
| E has exactly 10, 40, 360 and 3,040 expressions at exact sizes 1 through 4. Independently count constructors by walking each tree. Canonical structural keys for the expressions are unique. | A budget that counts tree depth, drops a unary form, or counts a duplicated expression twice. |
| The E leaves are exactly the three classes, two pure values, four target/owner pairs and empty choice. All four unary forms and both binary forms occur, with the exact child-size partitions and ordered products. | References restricted to existing rule names, owner 1 omitted, or binary expressions generated only in one orientation. |
| Actual enumeration at bound four gives 11,905,950 descriptions. At bound three, the single-rule and two-rule counts are respectively 410 and 168,100. The reduced production family uses precisely these 168,510 grammars. | Reporting a formula without traversing the actual grammar generator, or applying an uncertified smaller bound. |
| Every reduced E grammar has the required names and start. Its ordered body tuple occurs exactly once. All IDs are distinct, and repeated enumeration gives the same ordered IDs and descriptions. | Two rule bodies treated as an unordered pair; diagonal pairs repeated; random IDs. |
| Every actual E constructor and R constructor is covered. E contains all four reference target/owner combinations in single-rule descriptions. R contains both owners and all three reference names. | A generator whose reference branch is never selected or whose generated references are always owned. |
| The E algebras admit exactly their described kinds. Tokens `(a,0)` and `(a,1)` both belong to `{a}`, and `(b,0)` does not. The terminal action on `(a,1)` returns a token value holding that exact object. | Payload used as part of terminal equality, or the action returning a representative sample. |
| Every named action, whether unary, binary or on a list, gives its exact value on hand-written inputs. Exercise `fst` and `snd` on every value form, nested pairs, different constants, empty lists, repeated elements and lists with distinct element order. | A two-element list read as a pair; `undefined` as the fallback; lists reversed; distinct values counted. |
| A walk of the Domain grammar built from each reduced-bound expression agrees with its description in constructor count, order, labels, class membership and reference names. Term and Star actions are tested through their typed interfaces. | Building a term or star by inserting an additional Map node, or dropping an alternative. |
| A `Star` with each named list action has a directly opened source and yields respectively the tagged list and natural count. An empty repetition value gives the empty list or zero. | Using `many`'s raw array result in both cases, or implementing `count` as an outer Map. |
| With two rules, an own reference resolves to the exact target body and has the containing owner. A foreign reference has another owner even when the target name exists locally. Two foreign references share their foreign owner. Another grammar build allocates fresh owners. | Rebinding foreign and missing references to whichever local rule happens to exist. |
| Each G9 description builds with its actual structure. Inspect the duplicate list entries, absent start result, missing reference resolver, three alternatives, empty class and second start. | Malformed grammars rejected during generation; rules deduplicated; empty classes replaced; the first rule silently taken as start. |
| Each E input list and the prefix list has its prescribed per-length counts, unique entries within the enumeration, and every ordered word at each length. Check the exact length-two words over both payloads, including `(a,0)(a,1)` and its reverse. | Producing 21 entries with duplicate words and missing payload combinations. |
| `wordsThrough` returns just the empty word at bound zero or with an empty alphabet. At bound two over a singleton, it returns one word at each of the three lengths. | An enumeration that always invents a length-one word or omits epsilon. |
| R yields exactly 2,000 cases, with each rule count from one through three represented and every body containing between one and ten constructors. Observe bodies of size ten. All named functions, both payloads and all four kinds occur. | Generating only small leaves, never using `fst` or `snd`, or using a single payload. |
| The owner selector has exactly one foreign-producing ticket among its twenty possible tickets. Test all twenty tickets independently of the random distribution. Report the actual foreign and total reference counts in R. | Selecting a foreign owner on two tickets, or on no ticket. |
| Every R case has exactly 200 uniform random-input entries before the sampled suffix, each of length at most twelve, and at most 50 sampled entries. Its 341 prefixes have per-length counts 1, 4, 16, 64 and 256. | Fewer random cases when derivations fail; unique random inputs counted instead of draws; the two-kind E prefixes reused. |
| Two complete R runs at the fixed seed give identical descriptions, IDs, input entries and sampled members in order. Reconstructing an individual case gives the same contents. A different seed changes generated contents apart from IDs. | Seeding only the grammar generator or consulting ambient randomness while sampling members. |
| A sampled terminal yields an admitted token. Pure yields the empty input. A sequence of `a` and `b` yields `ab`; an alternative between them yields one of the two one-token words. A star over `a` yields only strings of `a`. | A sampler that concatenates backwards, chooses a class's absent kind or ignores repeated productions. |
| Empty choice, empty terminal class, missing target, a reference-only self-cycle and a reference chain requiring more than twelve levels produce failed attempts. A chain whose terminal fits the twelve-level boundary succeeds. Test a sequence whose selected child fails. | Treating depth exhaustion or an absent rule as an empty successful derivation. |
| Generated descriptions and their retained containers are frozen, as are the adapted Term and Star nodes. Fresh mutable controls accept writes that the frozen objects refuse. | Freezing only the top-level case object or mutating a source description while building its grammar. |
| The value/action contracts and builder's grammar value type match G2 and G3 exactly, checked with `expectTypeOf`. | A uniform grammar whose result becomes `unknown`, or a token payload widened from `Natural` to `number`. |

No planted defect of design 15.3 is assigned to T04g. The
exceptional descriptions and coverage tests provide inputs for
later catching checks. The handoff identifies the generator test
that detects each counterexample above.

## Rules

- Add only the named modules and their tests under `test/oracle/`.
  Additional focused private helpers there may be introduced for
  the module-length limit.
- Never edit `proofs/`, vendored files, the lint configuration,
  the design or AGENTS.md. Leave the Domain and Format modules, the
  earlier test reader and the catalog as they are.
- The coordinator records the E count and bound decision before
  the first semantic run. The implementer supplies the measured
  evidence for that record.
- Leave the JSON-line format, owner numbering on the wire, Lean
  runner and differential comparison to T05. The independent span
  oracle begins in T04f1; the correspondence gate and its coverage
  test begin in T07.
- Write every test first and include its failing run in the
  handoff. Type facts must first fail compilation under
  `bun run check`.
- No casts, suppressions, skipped tests, focused tests, untyped
  action calls or allowlist entries.
- Every export has TSDoc that names its design section and its
  relevant edge cases. Lines stay within 80 columns, and modules within
  250 lines.
- Every iteration has a decreasing measure. Recursive random
  generation and sampling have the fixed maximum depths in G7
  and G8. All traversal over supplied descriptions or enumerated
  inputs is stack-safe.
- Add no dependencies. The installed toolchain and dependencies
  are available in the worktree. Never start two `bun run proofs`
  runs at once.

### G11. Settled by the coordinator (2026-12-19)

- The two typed test adapters of G3 are confirmed. The landed node
  types (`src/domain/Grammar.ts`, lines 17–21 and 54–60) are plain
  structural interfaces, so a frozen `TermNode` whose action is
  `tokenValue` and a frozen `ManyNode` whose `open` applies the named
  list action type-check without a cast. They keep the expression's
  constructor and child structure, add no `Map` node, and change no
  production code.
- Design 11.5 leaves R's distribution, its pure-value palette, its
  start choice and its case-seed convention open. G4, G7 and G8 fix
  them as test-fixture choices within design 11.3's vocabulary. They
  are not product decisions; the task review may question them.
- The four-constructor count of G5 runs once as a counting test. The
  coordinator records the observed count and the drop to size three in
  the backlog from the handoff, as design 11.5 and the owner's decision
  1 require, before any later slice runs a semantic comparison on
  family E.

## Done when

- The coordinator has the observed four-constructor and
  three-constructor E counts and has recorded the approved size
  reduction before any generated semantic comparison.
- The complete generated families, typed actions, Domain builder,
  exceptional descriptions and input enumerations are available
  through the contracts above.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff gives the failing test-first runs, every catching
  test, the fixed seed, actual corpus and coverage counts, elapsed
  times, each function's cost and the measure ending each loop.
- The handoff records every departure from the design, including
  the tagged in-memory value representation, the Term and Star
  test adapters and the owner’s approved move of generation from
  T05 to T04.