# T04f1: the span oracle and bounded derivation search

## Task

Write two independent language interpreters over the lowered grammar:
the span fixpoint of design 11.6, item 1, and the bounded top-down
derivation search of O1 (design 15.2). Establish the correctness of the
span oracle before the remaining T04 slices use it to check the
production analysis.

The span oracle decides membership for every defined node and every
substring of a given input, including empty substrings. It also retains
derivation evidence for K6's later checks of actual followers and
T04f2's checks of continuation witnesses.

Compare both interpreters on the O1 subset of family E and on the
hand-written catalog. In particular, neither interpreter requires the
grammar to be admissible or free of left recursion.

The owner approved this slice in `docs/backlog.md`, "T04 split and
decisions", which assigns O1 and the span oracle to this task.

Read AGENTS.md and the following:

- The design (`docs/plans/2026-12-13-heald-design.md`), sections 5.5
  through 5.8, 10's introduction, 10.3, 11.5 through 11.7, 12, 15.2,
  15.3 and 17.
- `proofs/heald/Heald/Lowered.lean`, lines 7–97 and 128–155;
  `Mathlib.lean`, lines 8–62; `Spec.lean`, lines 7–38; `Grammar.lean`,
  lines 43–70; and the examples of refused grammars in `Examples.lean`,
  lines 25–85.
- `src/domain/Lowered.ts`, `Natural.ts`, `TerminalAlgebra.ts` and
  `Rules.ts`, and the lowering and test families landed by T04a1
  and T04g.
- The skills `effect-v4`, `readable-functional-code`,
  `exact-and-total`, `decision-core-architecture` and `test-first`.

The planning record reports that neither oracle has been prototyped
or timed (lines 28–30 and 489–495). Establish the running cost before
the exhaustive run.

## Input domain

- A finite `Lowered<C>` from `lower`, or a hand-written lowered form
  used to test the oracle independently of lowering.
- All eight lowered shapes, including empty alternatives, empty
  terminal classes, nullable repetitions, recursive references,
  unreachable nodes and nonproductive cycles.
- Undefined reference targets and undefined starts are permitted.
  Foreign references retain the language semantics of their lowered
  target names.
- Duplicate node ids are permitted for language queries over the
  translated context-free grammar. C2 settles their meaning.
- A lawful `TerminalAlgebra<T, C>` and any finite dense array of its
  tokens, including an empty array. Token payloads and identities are
  preserved.
- Queries may name any node id and any pair of `Natural` positions.
  An absent node, reversed span or endpoint past the input's end
  has no derivation.
- Counts and bounds must be representable exactly as JavaScript safe
  integers. Patched built-ins, casts, sparse input arrays and changes
  to the grammar, tokens or algebra during a query are outside the
  domain.

The lengths in design 11.5 bound the generated tests. They do not
restrict which finite inputs the span oracle can decide.

## What earlier slices landed

The coordinator reconciled this task with the landed code on
2026-12-19. Use these exports; this task changes none of them.

| Slice | Module | Exports this task uses |
| --- | --- | --- |
| T04a1 (`7ff6dc8`) | `src/features/lower.ts` | `lower(source: RuleSet<T, C, A, S>): Lowered<C>` |
| T04a1 | `src/domain/Lowered.ts` | `NodeId`, `nodeId`, `nodeIdEquivalence`, `Production`, `productions` |
| T04a1 | `test/catalog/recursive.ts`, `optional-tail.ts`, `numbers.ts` | `recursive()`, `optionalTail()`, `numbers()`, each a `Result` of a rule set over `CodePoint` and `CodePointClass`, with `recursiveMembers`, `recursiveNonmembers`, `tailMembers`, `tailNonmembers`, `numbersMembers` and `numbersNonmembers` (members as `{ text, value }`, nonmembers as text) |
| T04g (`e5a6cbe`) | `test/oracle/families.ts` | `familyE(): Iterable<GeneratedCase<EKind>>`; each case has `id`, `kinds`, `grammar` (a `GrammarDescription<EKind>`), `inputs` (84 entries: the 63 kind strings through length five with payload zero, then the 21 token strings through length two over both payloads) and `prefixes` |
| T04g | `test/oracle/build.ts` | `buildGrammar(description, algebra): GeneratedRules<K>` |
| T04g | `test/oracle/alphabet.ts` | `eAlgebra: AlphabetResult<EKind>`, a `Result` of a `KindAlgebra<Token<EKind>, EKind>` |
| T04g | `test/oracle/description.ts` | `Token<K>` (`kind`, and `payload` as a `Natural`), `EKind`, `Input<K>` |
| Format | `src/format/codePoints.ts`, `codePoint.ts` | the algebra `codePoints`, and `codePointsOf(text)` to turn a catalog text into code points |

The catalog algebra is `codePoints`; family E's is the success value of
`eAlgebra`, asserted in the test. The catalog does not yet hold design
14.1's grammars or K14b's twenty-level grammar. This task adds them as
new modules under `test/catalog/` (C8), and edits no landed catalog
module.

## Rulings (coordinator, 2026-12-18; all settled)

### C1. Modules and contracts

| Module | Exports | Specification |
| --- | --- | --- |
| `test/oracle/derive.ts` | `derive`, span query and evidence types | Design 11.6, item 1 |
| `test/oracle/search.ts` | `search`, `SpanSearch` | O1, design 15.2 |

Both modules implement test-side decision procedures. They have no
`@[heald_exec]` counterparts and need no `@mirrors` annotations. The
module placement agrees with design 11.6 and leaves every production
module in its section 12 home.

Use these contracts:

```ts
interface Span {
  readonly start: Natural
  readonly end: Natural
}

interface SpanQuery extends Span {
  readonly node: NodeId
}

type SpanChild<T, C> =
  | {
      readonly _tag: "Token"
      readonly span: Span
      readonly token: T
    }
  | {
      readonly _tag: "Node"
      readonly witness: SpanWitness<T, C>
    }

interface SpanExpansion<T, C> {
  readonly query: SpanQuery
  readonly production: Production<C>
  readonly children: ReadonlyArray<SpanChild<T, C>>
}

interface SpanWitness<T, C> extends SpanExpansion<T, C> {
  readonly round: Natural
}

interface SpanTable<T, C> {
  readonly has: (query: SpanQuery) => boolean
  readonly witness: (
    query: SpanQuery,
  ) => Option.Option<SpanWitness<T, C>>
  readonly expansions: (
    query: SpanQuery,
  ) => ReadonlyArray<SpanExpansion<T, C>>
}

declare const derive: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  input: ReadonlyArray<T>,
) => SpanTable<T, C>

interface SpanSearch {
  readonly derives: (query: SpanQuery) => boolean
  readonly withinHeight: (
    query: SpanQuery,
    height: Natural,
  ) => boolean
}

declare const search: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  input: ReadonlyArray<T>,
) => SpanSearch
```

`has` and `derives` decide the same proposition. `witness` supplies
one finite derivation when that proposition holds. `expansions`
supplies every successful immediate production and span division.
`withinHeight` decides existence subject to the given height bound
and permits direct tests of the bound's meaning.

### C2. Language semantics and independence

The span oracle reads `productions(lowered)` from
`src/domain/Lowered.ts`, lines 118–128. The production representation
and its alternative indices follow lines 52–60 and 89–115 of that file
and `Lowered.lean`, lines 128–148.

The semantics is `DerivesK` in `Mathlib.lean`, lines 29–31, restricted
to the kinds of actual input tokens. Terminal membership is decided
by `algebra.member(terminalClass, token)`, as required by the
terminal case of `Valid` in `Lowered.lean`, lines 75–77. A class's
representative or witness must never replace the actual input token.

Use `nodeIdEquivalence` (`src/domain/Lowered.ts`, lines 20–24).
References follow their target ids; ownership is a refusal condition
in `check`, separate from language membership. This follows
`Lowered.lean`, lines 96–97, and `Mathlib.lean`, line 20.

On repeated ids, take the union of all productions belonging to the
id. This is the translated grammar's semantics: `toCFG` folds the
union of the rules of every lowered row (`Mathlib.lean`, lines
22–27). Consequently, a language result on a duplicate-id grammar
does not establish the source derivation bridge, whose statement
requires `WF` (`Spec.lean`, lines 7–17).

The top-down search reads `lowered.nodes` and matches the eight shapes
directly. Its cases follow `Shape.rules` in `Mathlib.lean`, lines
10–20. It must consider every row with a matching id, including
duplicates.

The search shares the Domain types, natural indices, structural node
equality and terminal algebra with the span oracle. It has its own
shape dispatch, split enumeration and memoization. It never reads the
span table or calls `productions` or `shapeProductions`. This gives O1
a second implementation of production interpretation as well as a
different search procedure.

Neither oracle calls any production analysis, parser or evaluator, nor
the existing bounded source reader in `test/support/source.ts`.
The source interpreter of design 11.6, item 3, belongs to T04a2.

### C3. The span fixpoint

Let `L` be the number of distinct defined node ids, `m` the input's
length and `P` the number of productions. There are

`S = (m + 1)(m + 2)/2`

possible spans and `B = L · S` possible node/span facts.

Start with no facts. On each round, consider every production and
every span `[i, j)`, using facts from the previous round.

- An empty right-hand side derives exactly the spans with `i = j`.
- A class symbol derives a span exactly when `j = i + 1`, the token
  exists at `i`, and the algebra admits it.
- A node symbol derives a span exactly when the previous round holds
  the corresponding fact.
- A right-hand side of two symbols derives `[i, j)` when some split
  `k`, with `i ≤ k ≤ j`, lets the first symbol derive `[i, k)` and
  the second derive `[k, j)`.

The existing lowered productions have at most two symbols. Both
endpoint splits are required. In particular, the repeat production
has the child first and the repetition node second.

Keep every established fact and add each newly established fact
once. Stop when a round adds nothing. Each productive round strictly
decreases `B - numberOfFacts`; there can be at most `B + 1` rounds
including the final unchanged round. The finite domain provides the
termination bound. There is no derivation-height cutoff in this
oracle.

Soundness follows by induction on the round that first establishes a
fact. Each addition corresponds to one production whose children
already have finite derivations. Completeness follows by induction
on the height of a finite production derivation. Thus the fixed
point includes exactly the facts of design 11.6, item 1.

The direct implementation makes at most `O(B · P · S · (m + 1))`
production and split checks, with a factor for membership tests and
node lookup as appropriate. It stores at most `B` facts. Index
productions and structural ids once per lowered grammar within the
oracle invocation. Use total lookups throughout.

### C4. Derivation evidence

When a fact first becomes true, retain its production, its span and
the successful division of the input into child spans. Its node
children refer to the witnesses in the previous round. Number the
first round from `succ(zero)`.

The witness structure therefore has strictly decreasing round
numbers along every node-child edge. Keep child witnesses by
identity; sharing is important for the catalog's twenty-level
empty-derivation grammar (K14b). Constructing a witness must never
expand that shared structure into a full tree.

For `expansions`, examine the completed table and return every
successful immediate expansion of the queried fact, in production
order and ascending split order. Use a finite retained witness for
each node child. Distinct alternative indices remain distinct, even
when both alternatives derive the same input. Repeated occurrences
of a child remain repeated.

A chosen witness alone is insufficient for K6. For example, if two
alternatives both derive `a`, with an occurrence of another node in
only the second alternative, the first witness may omit that
occurrence. `expansions` lets a later test walk all possible
occurrence triples starting from a member at the start node. Visiting
each reachable triple once is enough to collect its possible
followers, even when the grammar has infinitely many derivation
trees.

Every expansion obtained this way can be extended to a finite
derivation by substituting the retained witnesses for its children.
Conversely, every actual derivation uses immediate expansions whose
children are in the completed table. This supplies the evidence
required by the T04 planning, which K6 relies on.

Enumerating all successful immediate expansions of one fact costs
at most `O(P · (m + 1))` checks. Compute them when requested, using
the completed table. There is no need to retain an additional
eager list of every expansion.

This task supplies production and span evidence. Conversion into
source-level trees and evaluation of their values follow in later
slices.

### C5. The independent top-down search

For `search(...).derives(query)`, use exactly the O1 height limit

`H = L · (m + 1)`,

where `L` here is the number of lowered rows, including repeated ids,
and `m` is the length of the supplied input.

Count height in lowered node occurrences along a derivation path.
A terminal, pure node or repetition stop occupies one level. A
height of zero permits no node expansion.

At positive height, try every applicable shape:

- `Term` matches exactly one admitted token.
- `Pure` matches exactly the empty span.
- `Map`, `Label` and `Ref` descend into their respective child or
  target over the same span.
- `Alt` tries every child over the same span.
- `Seq` tries every division into two consecutive spans.
- `Star` tries the empty stop and every division into a child span
  followed by a span of the repetition itself.

Every child query has one less unit of height available. For a
binary expansion, both children receive that reduced height. The
bound is on path height, rather than the total number of expansions
made by both branches.

Use an explicit work stack for the search, including its
backtracking and resumptions. Memoize completed answers by the
structural node id, both endpoints and remaining height, within
the current grammar and input. Both successful and unsuccessful
completed subproblems may be memoized. A failure at one height
cannot stand for failure at a greater height.

Every branch decreases its remaining height at descent. Each frame
has finitely many shapes and splits to try. The explicit stack
processes a finite search tree, with each frame either advancing
through its remaining choices or returning. Memoization can only
reduce this work.

For a height bound `H`, there are at most `(H + 1) · B` distinct
subproblems. With indexed shapes and completed memo entries, the
worst-case work is `O((H + 1) · P · S · (m + 1))` shape and split
checks, plus lookup and membership costs. Report the space cost
of the actual work stack and memo representation.

The height limit is conclusive for existence, including on
left-recursive grammars. The argument in O1 (design, line 4718)
uses a derivation of the desired span with the fewest node
occurrences. If a path repeats the same node/span pair, replacing
the upper subtree with the lower one yields a smaller derivation
of the same span. There are at most `m + 1` distinct nested spans
along such a path, and at most `L` different nodes for each span.

For `label(many(a))` on `aaaaa`, `L = 3` and `H = 18`. Its
derivation needs seven levels: the label, five repeat expansions
and the stop. A limit of six must fail and a limit of seven must
succeed.

### C6. Natural numbers, indexing and freezing

Use `Natural`, `zero`, `succ` and `enumerate` from
`src/domain/Natural.ts`, lines 3–27, for positions, alternative
indices, rounds and search heights. Construct further natural
values by counting from `zero` with `succ`.

Build the finite position range `0` through `m`, inclusive, once
per input. Use a bounded iteration over this range when enumerating
spans and splits. A height countdown can use an ordinary numeric
measure internally; a value returned or passed as a `Natural`
must have been constructed by the approved constructors.

Use total array and map lookups. A token may itself be
`undefined`, so the existence of an array element cannot be
decided by the value of the token.

Local mutable work lists and indexes are permitted in test code.
They remain private to the invocation. Returned table and search
interfaces, evidence records, their own node ids, spans, arrays
and newly allocated `Some` containers are frozen. Effect's shared
`Option.none()` stays untouched. Keep tokens and terminal classes
by identity and leave them as writable as they were when supplied.

Independent queries against the same oracle give the same answers.
A private memo may make a repeated call cheaper.

### C7. O1's exhaustive test and its cost

Use family E with at most three constructors per rule and the
inputs of family E whose length is at most three, as specified by
O1 and design 11.5.

The input groups are:

- The 15 kind strings through length three with payload zero.
- All 21 token strings through length two over both payloads.

Keep both groups. Their overlap is permitted.

The T04 planning calculated 410 expressions
through size three and 168,510 grammars with one or two rules.
T04g supplies the actual count and verifies it independently.
O1 includes foreign references, undefined targets, recursive
grammars and grammars with empty alternatives.

For each generated grammar, lower it once, and for each input
construct both oracles once. Compare them on every defined node
and every span, including the empty spans at each position.
Compare the start query separately if its node is absent.

Under the calculated family count, this is 6,066,360
grammar/input pairs. The calculated sum of lowered row counts over
the family is 960,570. The sum of span counts over the 36 inputs
is 220, giving 211,325,400 node/span comparisons. Reconcile
these figures with the landed generator before the first run.

Use counted loops with a diagnostic on disagreement containing the
stable grammar id, input, node, endpoints and both answers. A
successful run asserts its full grammar, input and query counts.
Avoid the allocation cost of a separate Vitest assertion object
for every successful comparison.

The full O1 run may exceed 60 seconds because it covers the
approved exhaustive grammar family. This justifies a longer test
run. Measure a rehearsal of the first 100 grammars with the full
36 inputs and all node/span queries, then report its duration and
the projected full cost to the coordinator before launching the
full run. Divide the full test into deterministic batches with
explicit timeouts based on the measured cost.

Keep the full comparison in `bun run test`. The rehearsal cannot
satisfy O1. No expression forms, grammar cases, input cases or
spans may be removed to meet a runtime target. Family R remains
available for the later analysis checks; O1 specifies family E.

The catalog comparison covers every membership input of every
catalog grammar landed by T04a1. Report the exact grammar, input
and query counts for this run as well. The catalog and direct unit
tests should take less than 60 seconds independently of the
exhaustive family.

### C8. Settled by the coordinator (2026-12-19)

- Family E's O1 inputs. From each case's `inputs`, keep the entries of
  length at most three, in their order: 15 kind strings and 21 token
  strings, 36 entries, with the overlap kept. Build each case's rule set
  once with `buildGrammar(case.grammar, eAlgebra's success value)`,
  then `lower` it once.
- Counts. T04g measured 168,510 grammars (`docs/backlog.md`), so there
  are 6,066,360 grammar and input pairs. The lowered row total (960,570)
  and the node and span total (211,325,400) are the planning record's
  calculation: the test counts both on the real family, asserts them,
  and the handoff reports them. If a count differs, report it; do not
  adjust the family.
- Running time. Measure a rehearsal on the first 100 grammars with all
  36 inputs and every node and span. Keep the full O1 comparison in
  `bun run test`, split into deterministic batches, each with an
  explicit timeout of at least three times its measured time. If the
  projected full run exceeds ten minutes, still implement and run it in
  full, and report the measurements in the handoff for the owner; never
  remove a grammar, input, node or span to save time.
- New catalog fixtures. Add `test/catalog/factoring.ts` with design
  14.1's conflicting grammar and its factored form, and
  `test/catalog/sharing.ts` with K14b's grammar (`A0 = pure(0)`,
  `Ai = zip(ref(Ai-1), ref(Ai-1))` up to `A20`), each with members and
  nonmembers written by hand from the design. Later slices reuse them.
- Catalog inputs. Turn each catalog text into code points with
  `codePointsOf`, asserting success, and query the start rule's root.

### C9. Coordinator rulings from the task review (2026-12-19)

Codex reviewed the task at `d705da1` (`mxusmosk-47wo6k`) and asked for
changes. None needed a product decision.

- Sources (F1). The planning record sits outside the worktree; every
  fact this task takes from it is stated here. The owner's approval of
  the split is in `docs/backlog.md`, "T04 split and decisions".
- Test runs (F2). Every run uses `bun run test` exactly as
  written, and so does every failing run; no file arguments and no configuration
  change. Write the full O1 comparison last, after the direct tests and
  the rehearsal pass, so earlier runs stay short. The rehearsal is a
  test that stays in the suite and prints its measured time.
- Stable inputs (F3). `derive` and `search` each copy the input array
  and index the lowered grammar when called; later queries read only
  those copies. Changing a token object, a terminal class, the algebra
  or the lowered form while a returned interface is in use is outside
  the domain, as a cast is.
- Cost (F4). The cost accounts include empty-choice rows. A query on an
  absent node, a reversed span or an endpoint past the input is
  answered without a memo entry, so each memo entry is for a defined
  node, a span and a height, at most one for each.
- Duplicate rows (F5). When rows share a node id and an alternative
  index but differ in right-hand side, `expansions` returns every
  successful one, in production order. A test has two such rows.
- Factoring fixture (F6). Put design 14.1's two drafts in
  `test/catalog/factoring.ts`, as written there, with `kEvent` as
  design 14.3 defines it, and the members `K`, `K+WP`, `K+SB2` and `S8`
  that design 14.1 names (lines 4118 to 4121), each checked in both
  oracles.
- Evidence (F7). Tests assert the exact first-establishment round of
  chosen facts, a successful immediate expansion that leads back to its
  own fact through a cycle, the order of expansions (production, then
  split), repeated occurrences kept, and exactly 61 distinct node
  witnesses reachable from `A20`'s empty-input root in the sharing
  fixture.
- Search heights (F8). Add a repetition whose child needs more height
  than the repetition's own continuation, so reversed repeat symbols
  fail; query heights in both orders (smaller then larger, larger then
  smaller); and add queries that differ in only one memo key component
  each (node, start, end, height).
- Stack depth (F9). Bun's stack held a non-tail recursive countdown of
  10,000 frames and failed at 100,000 (task review). The stack test
  runs a height-100,000 query on a self-reference with no base, over
  an empty input, inside `expect(...).not.toThrow()`, with an explicit
  timeout. The coordinator plants a recursive search to confirm it
  fails.
- Consistency and ownership (F10). On every catalog grammar, `has`,
  `witness`, `expansions` and `derives` agree for each query. Add an
  empty lowered grammar and two ids that differ only in a path step.
  Freezing tests start from caller-owned inputs that are writable,
  including a terminal class and a node id, and check that they stay
  writable.
- Batches (F11). Each O1 batch asserts its exact range of case ids and
  its own counts, so a skipped case cannot be hidden by a duplicate. One
  test feeds the comparison a deliberately wrong answer and checks that
  it fails with the diagnostic of C7.
- Rehearsal (F12). The rehearsal runs the first 100 one-rule grammars
  and 100 two-rule grammars taken at a fixed stride across the two-rule
  part of family E, which reaches binary and recursive cases, all with
  the 36 inputs; the projection for the full run and the batch
  timeouts come from both samples.

## Tests

Put the tests under `test/oracle/`. Write the direct semantic
expectations independently of both interpreters, before writing
either implementation.

In addition to comparing both interpreters with each other, apply
the hand-written expectations to each separately.

| Fact | Counterexample that must not pass |
| --- | --- |
| A terminal admitting `a` derives exactly the one-token `a` spans in input `aba`, namely `[0, 1)` and `[2, 3)`. It derives no empty span and no two-token span. An empty class derives nothing. | Prefix acceptance in place of exact span membership; checking only the token at the beginning of the input; an empty class treated as epsilon. |
| A pure node derives exactly `[0, 0)`, `[1, 1)` and `[2, 2)` in input `ab`. An empty choice derives none of those. Repeat the checks on empty input. | Only the initial empty span considered; empty choice treated as pure; the final empty span omitted. |
| `seq(ε, a)` and `seq(a, ε)` both derive `a`, with divisions at opposite endpoints. `seq(a, b)` derives `ab` and rejects `ba`, `a`, `b` and `aba`. | Strictly interior divisions; reversed children; a sequence that checks only one child or consumes a proper prefix. |
| A choice among `a`, `b` and `c` derives each one-token member. It rejects `d`, and it rejects empty input. The witness for `c` records alternative index two. A map and label wrapped around the choice preserve its language. | Only the first two choices considered; incorrect alternative identity; unary wrappers treated as epsilon. |
| `many(a)` derives `""`, `a`, `aa` and `aaa`, and rejects `ab`. Its witness for `aa` uses two repeat productions followed by stop, with children covering the consecutive token spans. `many(ε)` derives the empty span and rejects `a`. | A repetition limited to one item; reversed repeat symbols; missing stop; a search that diverges on nullable repetitions. |
| A reference chain `S -> A`, `A -> B`, `B -> a` derives `a` at all three roots and rejects empty input. A foreign reference to a defined `A` has that same lowered language. An undefined reference has no derivation. | One-round fixpoint; treating ownership as membership; absent targets treated as epsilon. |
| `S -> S a \| b` derives `b`, `ba` and `baa`. It rejects `a`, and it rejects empty input. A self-reference with no base derives nothing. Two mutually recursive rules with a pure base derive empty input; without the base neither does. | All left recursion rejected; an unsupported cyclic fact accepted; the fixpoint stopped before propagation is complete. |
| Query an unreachable pure node and a separately built structurally equal id. Also query an absent id, a reversed span and an endpoint beyond the input. The first two queries succeed and the others fail. An undefined start does not prevent querying defined nodes. | Only reachable nodes indexed; ids compared by object identity; absent nodes or invalid spans accepted. |
| A lowered form containing two rows at the same id, one admitting `a` and one admitting `b`, derives both one-token inputs. | First-row-only lookup presented as CFG membership. |
| Two distinct `a` tokens with different payloads both match the same class. Their respective witnesses hold the exact input objects. Repeat with a lawful algebra that admits an `undefined` token. | Membership tested against payload or token identity; substituted class representative; `undefined` confused with absence. |
| Two alternatives deriving `a`, one through a reference to `A` and one directly, give two expansions. Both are available regardless of which witness was first retained. `seq(many(a), many(a))` on `aa` gives all three divisions. | A first-witness-only oracle that loses other occurrences or successful divisions. |
| Every retained node witness has children from strictly earlier rounds, even for a grammar with a nullable recursive cycle. On K14b's twenty-level grammar, empty-input witnesses share child objects and have at most 61 distinct node-witness objects reachable from the top root. | Cyclic evidence; recursive tree copying that expands shared empty derivations exponentially. |
| `label(many(a))` on `aaaaa` succeeds in both oracles. The explicit height-six query fails and the height-seven query succeeds. Height zero fails even for pure; height one succeeds for pure on an empty span. Query first at the smaller height, then at the larger. | An off-by-one bound, a bound of `L`, a total-expansion budget, or a memo key missing height. |
| Run an explicit height-10,000 query on a self-reference without a base, over an empty input. The result is false and the search completes using its work stack. | JavaScript recursion with depth proportional to the search bound. |
| The result interfaces, witnesses, expansion child arrays and owned evidence records are frozen. Input arrays and token objects are left untouched. | Mutable returned evidence or a caller's token frozen as a side effect. |
| All applicable hand-written catalog membership expectations hold in both oracles, including the factored and conflicting grammars of 14.1 and the twelve-node grammar of 14.2. | Two agreeing implementations that both decide the wrong language. |
| O1 compares both answers over C7's full denominator of grammars, inputs and spans. The test asserts the actual counts. | Checking only the start, only positive examples, only accepted grammars, or a truncated family. |

For witness tests, check that each immediate expansion belongs to the
hand-written grammar's production, that its child spans concatenate
to its own span, and that terminal leaves hold the tokens expected at
those positions. Walk shared witnesses by identity in the sharing
test. Check the height and expansion expectations independently of
the returned evidence's round numbers.

No planted defects from design 15.3 are assigned to T04f1. The
counterexamples above establish the oracle's own correctness and
must each have a named catching test in the handoff. The coordinator
can plant them in isolated copies without changing the approved
correspondence inventory.

## Rules

- Files that change: `test/oracle/derive.ts`, `test/oracle/search.ts`,
  their new tests and focused new helpers under `test/oracle/` when
  needed to meet the module length limit, and the two new catalog
  modules of C8 with their tests.
- Never edit `proofs/`, vendored files, lint or test configuration,
  dependencies, the design, AGENTS.md, existing Domain or Format
  modules, the lowering, or the landed generator and catalog modules.
  Report any necessary correction to an earlier slice to the
  coordinator.
- Use the approved procedures of design 11.6 and O1. A proposed
  change to either procedure returns to the coordinator.
- Write each test before implementing the behavior it covers.
  For new modules, introduce typed placeholders after writing the
  tests so the first failing assertions can run. A missing-module
  error alone is insufficient. Record the failing runs in the
  handoff.
- No casts, suppressions, partial functions, skipped tests, focused
  tests or allowlist entries. If a rule blocks the work, report
  the line and rule.
- Use exhaustive shape dispatch and an explicit work list wherever
  recursion depth could grow with the grammar or input.
- Every export has TSDoc describing its contract and the relevant
  design section. Lines stay within 80 columns, and no module
  exceeds 250 lines.
- The worktree already has Bun, its dependencies and the Lean
  toolchain. There is no network. `bun run proofs` may rewrite its
  temporary and build directories. Never edit the approved Lean
  files or start two proof runs at once.

## Not here

The source interpreter and K10 (T04a2); productivity, viability and
continuation construction (T04f2); production analyses (T04b through
T04e); the exact conflict-context oracle (T04f3); the wire encoding
and Lean runner (T05); parser evaluation (T06); the correspondence
gate and its coverage test (T07).

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- O1 has run over the entire approved small grammar and input family
  and the landed hand catalog. Its report gives actual denominators
  and elapsed times.
- The span table decides all queries in its domain, with finite
  witnesses for positive answers and every successful immediate
  expansion available for later checks.
- The handoff gives the failing test-first runs, names the test
  catching each counterexample, and accounts for each function's
  cost and each loop's termination measure.
- The handoff lists any departures from the design, any discrepancy
  found in an earlier slice, and the scope of the evidence. O1
  checks agreement over a bounded grammar and input family, while
  the exactness argument for span membership applies to each finite
  input independently of those test bounds.