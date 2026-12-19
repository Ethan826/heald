# T04a2: the source interpreter and K10

## Task

Write the independent source interpreter of design 11.6, item 3, and
the lowering comparisons of K10. The interpreter decides membership
directly from source expressions and enumerates derivation trees and
their values when the enumeration is finite.

The existing reader, `test/support/source.ts`, already visits source
nodes, opens their hidden child types and resolves references by name.
It returns values with the remaining input, but its reference budget
does not establish membership for recursive grammars, and it gives up
on nullable repetition (lines 45–61, 94–125). It does not return
derivation trees. Keep its existing callers working.

An oracle that reads only the lowered productions cannot discover
that lowering dropped an alternative, reversed a sequence or selected
the wrong start rule. K10 supplies that independent evidence (design
11.6, lines 3900–3907, and 15.3, lines 4746–4748).

Read AGENTS.md, `docs/backlog.md` (lines 49–80), the design
(`docs/plans/2026-12-13-heald-design.md`), sections 5.1–5.7, 10's
introduction, 10.2–10.3, 11, 12, 15 and 17; the approved Lean in
`proofs/heald/Heald/`; the landed Domain and Format modules; and the
skills `effect-v4`, `readable-functional-code`, `exact-and-total`,
`decision-core-architecture` and `test-first`.

The owner's T04 decisions (`docs/backlog.md`, "T04 split and
decisions") settle the division of work. T04 compares membership and derivation
trees. The comparison against the production evaluator comes in T06.

## Input domain

- Source rule sets built through `define` and `fromList`, over the
  actual terminal algebra instances, including grammars that `check`
  will refuse.
- Finite arrays of actual input tokens. Membership concerns the whole
  input, with sub-spans retained internally to decide it.
- All eight source node forms, including empty choices, repeated
  alternatives, nullable repetition, mutually recursive rules and
  references to missing names.
- Membership and tree enumeration follow Lean's `SValid` even for
  foreign references. They resolve the name in the supplied rule set,
  regardless of the reference's owner.
- Duplicate names have first-match source semantics. K10's general
  source-to-lowered comparison assumes distinct rule names, as G2 does
  (`Spec.lean`, lines 19–25).
- For value evaluation, the actions must accept the values of the
  rules their references name in the supplied rule set. This holds
  for the uniform generated families and the well-typed mixed-result
  catalog grammars. A foreign reference moved between heterogeneous
  rule sets with incompatible result types is outside the value
  domain. Its membership and trees remain meaningful.
- User actions and terminal algebra operations are pure and total
  (design 5.6). Counts fit below `2^53`. Source syntax is finite, with
  recursion through named references.

## What earlier slices landed

The coordinator reconciled this task with the landed code on
2026-12-19. Use these exports; this task changes none of them.

| Slice | Module | Exports this task uses |
| --- | --- | --- |
| T04a1 (`7ff6dc8`) | `src/features/lower.ts` | `lower(source: RuleSet<T, C, A, S>): Lowered<C>` |
| T04a1 | `test/catalog/recursive.ts`, `optional-tail.ts`, `numbers.ts` | each fixture a `Result` of a rule set over `CodePoint` and `CodePointClass`, with member and nonmember lists (`{ text, value }` and text) |
| T04f1 (`3fc696b`) | `test/catalog/factoring.ts`, `sharing.ts` | design 14.1's two drafts and K14b's grammar, with members and nonmembers |
| T04f1 | `test/oracle/derive.ts` | `derive(algebra, lowered, input): SpanTable<T, C>` with `has`, `witness` and `expansions`; `SpanQuery`, `SpanExpansion`, `SpanChild`, `SpanWitness` |
| T04f1 | `test/oracle/search.ts` | `search(algebra, lowered, input): SpanSearch` with `derives` and `withinHeight` (existence only) |
| T04g (`e5a6cbe`) | `test/oracle/families.ts` | `familyE(): Iterable<GeneratedCase<EKind>>`; `familyR(seed): Iterable<Effect.Effect<GeneratedCase<RKind>>>` and `randomSeed`; each case has `id`, `kinds`, `grammar` (a description), `inputs`, `memberInputs` and `prefixes` |
| T04g | `test/oracle/build.ts`, `alphabet.ts`, `inputs.ts` | `buildGrammar(description, algebra)`, `eAlgebra` and `rAlgebra` (each a `Result`), `wordsThrough(alphabet, maximumLength)` |
| Domain | `src/domain/Tree.ts` | `Tree<T>` (`Tok`, `Unit`, `One`, `Two`, `Pick`, `Many`) and its constructors |

No earlier slice enumerates lowered trees: T04f1's `search` decides
existence only, and `derive` gives production evidence. This task builds
the lowered side's tree enumeration itself (C9).

## Rulings (coordinator, 2026-12-18; all settled)

### C1. Modules and contracts

The interpreter belongs in `test/oracle/source.ts` (design 11.6,
line 3900). Its public test interface is as follows.

```ts
interface SourceAddress {
  readonly rule: string
  readonly path: ReadonlyArray<Natural>
}

interface SourceOracle<T> {
  readonly start: SourceAddress
  readonly member: (node: SourceAddress) => boolean
  readonly trees: (
    node: SourceAddress,
  ) => Option.Option<ReadonlyArray<Tree<T>>>
  readonly value: (
    query: SourceValueQuery<T>,
  ) => Option.Option<unknown>
}

interface SourceValueQuery<T> {
  readonly node: SourceAddress
  readonly tree: Tree<T>
}

export const sourceOracle: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  source: RuleSet<T, C, unknown, unknown>,
  input: ReadonlyArray<T>,
) => SourceOracle<T>
```

An address names a source expression occurrence, including a rule root
with an empty path. Its child indices follow design 5.5 and the source
constructor's child order. The oracle computes these addresses directly
from the source.

`member` decides exact membership of the entire supplied input at that
occurrence. `trees` returns `some([])` for a nonmember, `some(trees)`
for a complete finite enumeration, and `none` when the derivations of
that input at that occurrence are infinite in number. `value` evaluates
a source tree at its address as in Lean's `seval`. It returns `none`
when the tree does not fit the expression. A legitimate value of
`undefined` is `some(undefined)`.

A consumer obtains tree-value pairs by evaluating each tree in a
complete enumeration. Every tree produced by this oracle must have a
value in the value domain above. Tests must assert that fact before
reading the value.

Keep the interface in `source.ts`. Put the occurrence traversal, span
calculation and tree operations in separate modules under
`test/oracle/` as needed to meet the 250-line limit. The remaining
module placements in design section 12 are unaffected.

### C2. Read the source independently

`Grammar.ts`, lines 16–75, contains the eight node interfaces.
`Map`, `Zip` and `Many` expose their children and actions through
`open`. `OneOf` exposes its ordered alternatives.

Read `source.rules` and `source.start` directly. Select the first
body with the requested name, following `Grammar.lookup` in
`Grammar.lean`, lines 28–31. Never call `Ref.resolve` in the oracle.

Visit each expression occurrence using an explicit work list. Visit
both occurrences when an identical grammar object is used twice, or
when the same object occupies two alternatives. References are leaves
of this traversal. Their targets are selected by name when interpreting
the expression. Record each first-named rule's root, including roots
unreachable from the start.

Internally an occurrence may have a dense natural-number index. Its
public address is structural: rule name and ordered path. The index
builds the finite span table without using the lowered node list.

Use `TerminalAlgebra.member` (`TerminalAlgebra.ts`, lines 15–17) for
terminal matches. Keep the actual matched token. Never substitute the
class witness.

The source interpreter and all its private helpers have no dependency
on `lower`, `Lowered`, `productions`, `shape`, the lowered oracles,
`check`, or any production analysis. Only the K10 tests import both
interpretations.

### C3. Membership is a finite least fixpoint

Follow design 11.6, item 3, directly using the constructors of
`SValid` (`Grammar.lean`, lines 49–70).

For each source occurrence `e` and each input span `[i, j)`, maintain a
Boolean fact `S(e, i, j)`. Initially every fact is false. Add facts
according to the following rules.

| Expression | Condition for its span to be derivable |
| --- | --- |
| `Term` | `j = i + 1` and the class admits input token `i` |
| `Pure` | `i = j` |
| `Map`, `Label` | The child derives `[i, j)` |
| `Zip` | Some `k`, `i ≤ k ≤ j`, splits the span between the left and right children in that order |
| `OneOf` | Some alternative derives `[i, j)` |
| `Many` | `i = j`, or some `k`, `i ≤ k ≤ j`, has a child derivation of `[i, k)` and a repetition derivation of `[k, j)` |
| `Ref` | The first source rule of the named target derives `[i, j)` |

A missing target contributes no fact. A missing start or occurrence
has no derivation. Include both endpoints of every split, including
the case where the first repetition element consumes nothing.

Actions play no part in computing membership.

If there are `L` source occurrences and `m` input tokens, there are
`F = L · (m + 1) · (m + 2) / 2` possible facts. Every changing
round adds at least one fact. Stop at saturation, with at most `F + 1`
rounds.

Soundness follows by induction on the round in which a fact appears.
Each added fact has derivations for all the premises of one of the
`SValid` constructors. Conversely, induction on a finite `SValid`
derivation shows that its fact eventually appears. Saturation therefore
decides both membership and nonmembership, even when the grammar has
left recursion.

The derivation-height argument of O1 (design 15.2, line 4718) also
applies here with the independently counted source occurrences. A
smallest witness cannot repeat the same occurrence and span on a path.
There are at most `m + 1` distinct nested spans and `L` occurrences
per span. Its height is at most `L · (m + 1)`. Use this argument
when checking the source bound.

### C4. Finite tree enumeration

Use the saturated membership relation to find the successful
applications of the rules in C3 for the requested span. A successful
application has true facts for all its premises. Retain its alternative
index or split position as appropriate.

Regard these applications as dependencies between true span facts.
Begin at the requested occurrence and full span. Follow every
successful application's dependencies, retaining each reached fact once
for this traversal.

This reached dependency graph determines whether complete tree
enumeration is possible.

- If it is acyclic, enumerate its trees from the leaves upward. For
  each successful application, enumerate the Cartesian product of
  the premise trees, including the single empty product for an
  application with no premises.
- If it has a cycle, return `none`. Every fact on this graph has a
  finite witness, since membership was established by the least
  fixpoint. A reached cycle can therefore be traversed arbitrarily
  many times before substituting finite witnesses. Each traversal
  adds such structure as a reference wrapper or another repetition
  element, and so gives distinct derivation trees.
- A cycle elsewhere in the grammar, including one in an unproductive
  alternative, leaves this query's enumeration finite.

The graph need only be inspected for a cycle when a requested span
has a member. A finite graph can be ordered in dependency layers by
repeatedly removing facts whose dependencies have all been removed.
Every successful pass removes at least one reached fact. If facts
remain and none can be removed, the graph has a cycle.

In an acyclic reached graph no derivation path repeats an
occurrence-span pair. The height bound of K13 (design 15.2, line 4694)
is consequently `L · (m + 1)` here as well. This also covers every
grammar without left recursion, including ambiguous grammars that
`check` refuses.

This procedure applies the finite-witness argument of O1 and the
height argument of K13 to the source span relation. Its
successful-dependency cycle criterion is an additional test-oracle
procedure. The task review must check both directions of the
argument before implementation, under `adversarial-procedure-review`.

Build trees with the existing constructors in `Tree.ts`, lines 12–35.

| Source case | Tree |
| --- | --- |
| `Term` | `tok(actualInputToken)` |
| `Pure` | `unit()` |
| `Map`, `Label`, `Ref` | `one(child)` |
| `Zip` | `two(left, right)` |
| `OneOf` | `pick(index, child)` |
| `Many` stop | `many([])` |
| `Many` repeat | `many([first, ...remainingChildren])` |

The repetition suffix is an auxiliary derivation of the same
repetition, so joining it to the first element produces one flat
`Many` tree. This follows `SValid.stop` and `SValid.more`
(`Grammar.lean`, lines 61–66).

Keep every alternative index and every repetition element.
Do not merge distinct trees because they have equal values or match
the same input. The enumeration must also avoid returning the same
tree twice merely because its membership fact survived several
fixpoint rounds. Enumerate each successful rule application once.

### C5. Values

The value calculation is a test-only fold corresponding to `seval`
(`Grammar.lean`, lines 72–90).

- `Tok` applies the terminal's value function to the tree's token.
- `Unit` gives the pure node's value.
- At a map, evaluate the child and apply the stored action.
- At a zip, evaluate both children and call the action with the left
  value followed by the right value.
- At a choice, select the source alternative by the `Pick` index.
- At a repetition, evaluate its children in order, then apply the
  repetition's action to their array.
- At a label or reference, evaluate the enclosed derivation. Select a
  referenced rule by name.
- For a mismatched tree constructor, missing rule, absent alternative
  or absent source occurrence, return `none`.

This fold checks structural fit, as `seval` does. Validity against an
input is established by C3 and C4.

Use an explicit work list to evaluate the tree from its children
upward. Each occurrence of a tree node contributes its own evaluation,
including when two positions share a tree object.

The name lookup erases a heterogeneous rule's value type. The owner
has approved untyped action calls confined to test code
(`docs/backlog.md`, "T04 split and decisions", decision 4). Export the existing `invoke` helper
of `test/support/source.ts`, lines 30–33, with TSDoc explaining that
boundary, and reuse it here. Keep its argument and result types and
its behavior. No cast or new production action-invocation path is
needed.

### C6. Identity, freezing, termination and cost

Make every natural-number index, path component, span position and
bound from `zero` and `succ`, using `enumerate` for array indices
(`Natural.ts`, lines 4–27). Arithmetic descriptions of bounds in this
task specify counts. They are no permission to brand an arithmetic
result as a `Natural`.

Freeze the returned oracle interface, its address and path, and
returned tree arrays. Domain tree constructors freeze the trees and
their child containers. Keep user tokens, classes, actions and pure
values by identity. Do not freeze an Effect singleton or modify
anything the caller supplied. Private work tables may use the
mutation permitted in test modules by the lint configuration.

No traversal or search uses the JavaScript call stack in proportion
to grammar depth, input length or derivation height.

The handoff gives the cost and termination measure of every function,
including private helpers. The expected bounds are:

| Operation | Cost and measure |
| --- | --- |
| Source occurrence traversal | One visit per structural occurrence, plus the cost of recording paths and name lookup. The measure is the number of unvisited structural occurrences, with references excluded from descent. |
| Span fixpoint | At most `F + 1` rounds, each examining `F` facts, their alternatives and at most `m + 1` split positions. With indexed fact lookup, the split work per round is `O(L · (m + 1)^3)`, plus terminal membership costs. |
| Successful dependency traversal | At most `F` facts visited, examining each successful application and its premises. The measure is the number of reached facts still to visit or discover. |
| Dependency ordering | At most `F` changing passes, with each pass removing at least one fact. Report the actual edge-scanning cost of the chosen representation. |
| Tree enumeration | Finite Cartesian products over the ordered dependencies. Its cost depends on the total number and size of the trees and intermediate lists, which can be exponential even for an acyclic grammar. Each product loop consumes a finite list. |
| Value fold | One visit per derivation-node occurrence, plus the costs of source lookup, action calls and repetition-array construction. Each work-list item enters once and finishes once. |

Report additional costs of linear lookups, path copying and immutable
array construction wherever they occur.

### C7. K10 comparisons

Write the two interpretations' expected results independently. The
source side receives the source rule set and the actual input. The
lowered side receives the result of `lower`, its own start id and the
same actual input.

For distinct rule names, compare exact membership of the two start
roots through the span oracle. Include comparisons at other rule
roots, and at corresponding expression occurrences where the fixtures
require them.

On finite source enumerations, compare the set of structural Domain
trees with the lowered tree enumeration of C9, which needs no height
bound; the source side uses the source count for its argument in C4. The comparison must check the whole tree set,
including child order, alternative indices, repetition lists and token
identity. Do not compare enumeration order.

The lowered search is a bounded check. Its completeness on the
correct lowering of an eligible source grammar follows from the same
occurrence-span height argument and G2. Membership is independently
exact for cyclic grammars, including cases where neither tree set can
be enumerated in full.

Compare values from the source interpreter against the hand-written
expectations. `Shape<C>` omits value functions (`Lowered.ts`, lines
32–41). K10's comparison against the real lowered evaluator is
therefore completed in T06, under owner decision 3. No test-only
imitation of that evaluator is needed here.

### C8. Generated coverage and test time

Use the approved families and their input enumerations from T04g, with
the following scope and counts.

- Family E: report the actual grammar count established in T04g.
  T04g measured 168,510 grammars after the approved reduction to three
  constructors per rule (`docs/backlog.md`). Each has 63 kind inputs
  through length five and 21 token inputs through length two,
  including the overlap between those lists. This is 14,154,840
  grammar-input comparisons at the calculated grammar count.
- Family R: 2,000 grammars, each with 200 random token strings through
  length twelve and up to 50 generated members, at most 500,000
  comparisons. Retain the fixed generator seed and case ids.
- Membership is checked on every generated grammar-input pair.
  Record the number of completed tree comparisons, infinite
  enumerations, nonmembers and any cases outside G2's distinct-name
  hypothesis. A `none` enumeration must never count as a completed
  tree comparison.
- The hand-written exhaustive controls below use finite alphabets
  and the specified length bounds. They must also run independently
  of generated-family eligibility.

Reuse the occurrence index across inputs where practical. Compute
each input's source and lowered span relations once, then reuse their
facts for the queries on that input. Defer tree construction until
a tree comparison or value assertion needs it.

The generated comparisons may take longer than 60 seconds. Their
justification is the approved enumeration floor of design 11.5 and
backlog decision 1. Partition generated runs into deterministic test
batches and report the grammar and input denominators across all
batches. Measure a representative batch before the full run and
report the projected and actual runtime. Each individual test must
fit its declared timeout, with 60 seconds as the maximum for an
individual batch unless the coordinator approves a longer one.

No full-family runtime has been measured yet. If the rehearsal shows that complete finite tree
comparisons cannot fit the supervised session, return the measurement
to the coordinator for a coverage ruling before reducing any bound.

### C9. Settled by the coordinator (2026-12-19)

- Lowered trees. Add `test/oracle/lowered-trees.ts`: for a lowered form,
  an input and a node, enumerate every derivation tree of the whole
  input at that node, as Domain trees, from `derive(...).expansions`
  alone. Follow each successful expansion to the facts of its node
  children, which their witnesses' queries name. If the facts reachable
  this way form a cycle, the tree set is infinite: return none, never a
  cut-off list. Convert each production derivation to a Domain tree with
  the node's shape: `Term` gives `Tok` with the actual input token, `Pure`
  gives `Unit`, `Map`, `Label` and `Ref` give `One`, `Seq` gives `Two`,
  `Alt` gives `Pick` with the alternative index, and a `Star`'s chain of
  repeat productions ending in its stop gives one `Many` of the
  children in order. It reads no source expression, so it is
  independent of `source.ts`. It replaces the "bounded lowered tree
  search of T04f1" that C7 assumed; C7's comparison uses it, with no
  height bound.
- Family R in tests. Each R case is an Effect; run it with
  `Effect.runSync` inside the test, at the fixed `randomSeed`.
- Running time. Measure a rehearsal batch first. Keep every membership
  comparison and every finite tree comparison in `bun run test`, in
  deterministic batches of at most 60 seconds each, as C8 says. If the
  projected full run exceeds ten minutes, still implement and run it in
  full, and report the measurements in the handoff for the owner; never
  remove a grammar, input or comparison to save time.
- C4's argument about cycles of successful spans goes to the task
  review, as written.

### C10. Coordinator rulings from the task review (2026-12-19)

Codex reviewed the task at `c258943` (`mxv1sucw-b7riz5`) and asked for
changes. None needed a product decision.

- Large finite tree sets (F1). A finite tree set can be too large for
  one array: `A0 = oneOf(pure(0), pure(1))`, `Ai = zip(ref(Ai-1),
  ref(Ai-1))` up to `A5` has 2^32 trees on empty input. Both
  enumerators (`trees` in `source.ts` and the lowered one of C9) first
  count the trees exactly, as a `bigint`, over the finite graph of
  facts, and list them only when the count is at most 10,000. So each
  answers one of three ways: `Finite` with every tree, `TooMany` with
  the exact count, or `Infinite`. Replace C1's `Option` result for
  `trees` with that three-way type. K10 compares the outcome, and the
  exact counts whenever both sides are `TooMany`. No input is outside
  the domain because of size; A0 to A5 is a test.
- Effects in tests (F2). The lint forbids `Effect.runSync` in tests.
  Run family R's cases with `it.effect` and `Effect.gen`, as
  `test/oracle/families.test.ts` does; C9's sentence on `runSync` is
  withdrawn.
- M1 (F3). The walk inside `lowerExpr` schedules alternatives without
  calling `lowerAlts` (T04a1's C12), so this task's planted defect is
  M1b: the walk drops the last alternative. M1a keeps its
  direct test in `test/catalog/lowering.test.ts`.
- Distinct ids (F4). `derive` unions the productions of rows that share
  an id, while `Lowered.shape` takes the first. Lowered tree
  enumeration assumes distinct node ids; a K10 tree comparison first
  asserts that the lowered form's ids are distinct, and grammars whose
  ids repeat (duplicate rule names) compare membership only.
- Exact keys (F5). Every table in the new modules is keyed exactly, by
  node, then start, then end, as T04f1 made `span-store.ts`; reuse
  `spanStore` where it fits. Add an isolated regression like T04f1's
  `exact-keys.test.ts` for each new table.
- The numbers fixture (F6). Use the landed `numbers()` with the real
  `codePoints` algebra for its exhaustive inputs.
- More source controls (F7). Add: a nullable repetition such as
  `many(pure(0))` on a nonempty input; a productive cycle elsewhere
  that leaves the query finite; a terminal whose matched token is
  `undefined`; `value` refusing a tree that does not fit the
  expression, whatever the input; custom terminal and repetition
  actions, as `test/oracle/build.ts`'s adapters make them; one shared
  tree object evaluated at each occurrence; and a stack test of
  100,000 nested `map` nodes inside `not.toThrow`.
- What K10 compares (F8). On every eligible query, assert that both
  sides agree on the outcome (`Finite`, `TooMany` or `Infinite`), that
  membership agrees with a nonempty outcome, that finite sets are
  equal as sets of structural trees with matching cardinality and no
  duplicates, and that every `Tok` holds the input token itself. Add
  the separating case `S = oneOf(pure(0), pure(1), ref(S))`: a lowering
  that dropped `ref(S)` keeps membership but turns `Infinite` into two
  trees.
- Denominators (F9). Assert the case-id ranges and counts, and report
  them too: 14,154,840 family E entries (168,510 grammars, 84 inputs
  each) and 455,676 family R entries at the fixed seed (2,000
  grammars, `inputs` already holding the 55,676 sampled members). Each
  sampled member must be accepted on both sides. Each batch asserts its
  own case-id range, and the batches together cover every case.
- The catalog (F10). Run K10 on the six landed catalog entries
  (`recursive`, `optionalTail`, `numbers`, the two factoring drafts and
  `sharing`) on every member and nonmember they list.

## Tests

Put the oracle's own tests in `test/oracle/source.test.ts` and K10 in
`test/oracle/k10.test.ts`. The larger groups may be split into focused
test modules within that directory.

The oracle's own tests use hand-written expectations from `SValid`
and `seval`, without calling `lower` or either lowered oracle.

Write `a`, `b` and `c` for terminal grammars of those kinds, and
`t₁`, `t₂` for two distinct actual tokens of kind `a`, with different
payloads.

| Fact | Counterexample that must not pass |
| --- | --- |
| `pure(0)` derives only empty input with `unit()` and value `0`; `pure(undefined)` yields `some(undefined)`; `oneOf()` has no derivation, including on empty input. | A falsy value treated as absence; an empty choice treated as an empty match. |
| A terminal admits exactly one token of its class. It rejects empty input, wrong kinds and trailing input. A tree and mapped value obtained from `t₂` contain the very `t₂` object, even when the class witness is `t₁`. Test both `kinds` and `representatives`. | Prefix membership substituted for whole-input membership; token identity replaced by representative identity. |
| For `label(map(a, f), "L")` the exact tree is `one(one(tok(t₂)))`; the action sees `t₂` and the resulting value is the hand-written expected one. A reference to this expression adds a third `One`. | Unary wrappers omitted; a map receiving the tree itself or applying its action during membership. |
| `zipWith(a, b, f)` on `ab` yields `two(tok(a), tok(b))` and the expected asymmetric value. Test both `zip(pure(0), a)` and `zip(a, pure(0))` on `a`. | Children reversed; either endpoint omitted from the split enumeration. |
| `oneOf(pure(1), pure(1), pure(2))` on empty input has exactly three trees, with indices 0, 1 and 2, and values 1, 1 and 2. Reuse the very same pure grammar object in the first two alternatives. | Value deduplication; alternative deduplication by expression identity; one result per successful fixpoint round. |
| `zip(many(a), many(a))` on `[t₁, t₂]` has exactly three trees and the three corresponding pairs of lists, for split positions 0, 1 and 2. | A greedy split or a first-success search losing other derivations. |
| `many(a)` yields `many([])` on empty input, `many([tok(t₁), tok(t₂)])` on `[t₁, t₂]`, with the values in that order, and no tree on `ab`. `label(many(a), "L")` derives five repetitions. | Repetition reversed, shortened, nested as a binary tree, or cut off by a bound of six derivation levels in the labeled example. |
| `many(pure(0))` has exact positive empty membership and `none` for complete tree enumeration. It has negative membership and `some([])` on `a`. | Refusing every input when enumeration cannot finish; returning one empty derivation as the entire tree set. |
| `S = oneOf(ref("S"), pure(1))` derives empty input and has infinitely many trees. `S = ref("S")` has negative empty membership and a complete empty enumeration. | Treating every cycle as productive; interpreting search exhaustion as nonmembership. |
| `S = oneOf(zip(ref("S"), a), b)` derives `b`, `ba` and `baa`, with one tree each, and rejects `ab` and empty input. | A reference visit guard that refuses all left-recursive derivations, including those consuming input. |
| With `S = oneOf(pure(1), ref("D"))`, `D = ref("D")`, the empty input has exactly `pick(0, unit())` at `S`. Query `D` independently and obtain no tree. | Giving up on a query because an unsuccessful alternative contains a cycle. |
| On mutually recursive rules with an empty base case, membership propagates through the whole chain. Removing the base case gives negative membership. | A single fixpoint round; seeding a cyclic fact as true. |
| A missing start and a missing reference have no derivations. `many(ref("X"))` with absent `X` nevertheless has its stop derivation on empty input. Duplicate rules select the first matching body. | Missing names treated as pure nodes; the last duplicate selected; rejecting every expression containing a missing reference. |
| Move a reference from a set whose `x` is `pure(1)` into one whose `x` is `pure(2)`. Membership is true for empty input, the tree is `one(unit())`, and the value is `2`. | Calling the reference's captured resolver; treating foreign ownership as a membership refusal. |
| Query a nested occurrence at its explicit rule and path, including an unreachable rule's root. Reuse a source object under two different child paths. | An occurrence index keyed only by source object identity or limited to nodes reachable from the start. |
| Value evaluation returns none for a wrong tree constructor, a wrong choice index or a missing target. Every tree in the positive fixtures evaluates to some value. | A mismatched tree silently accepted or a valid `undefined` value reported as an error. |
| Membership and tree enumeration make zero action calls on a grammar with instrumented map and zip actions. Evaluation calls each action once per applicable derivation occurrence. | Computing values during the Boolean fixpoint or evaluating an action twice for one occurrence. |
| Returned containers and trees are frozen, and retain the actual input tokens and pure payload objects without freezing those objects. | A caller-owned value frozen or a returned tree list left writable. |

The following tests exercise K10 and its assigned planted defects.

| Fact | Counterexample that must not pass |
| --- | --- |
| **M1**, `K10 preserves the third alternative`: enumerate every input through length two over `{a, b, c}` (13 inputs) for `oneOf(a, b, c)`. Pin the source and lowered membership of each entire input. On `c` both are true and the sole tree is `pick(2, tok(c))`. | `lowerAlts` drops the last alternative of every choice of at least three alternatives. |
| **M29**, `K10 uses the named heterogeneous start`: use `define` with `num: number` first and `list: ReadonlyArray<number>` second, start `"list"`. Build `num` from digit terminals with `many1` and a number action, and `list` with `between` and `sepBy`, as in design 5.2, lines 665–688. Both interpretations accept `[1]`, `[]` and `[1,23]`, and reject bare `1`, `[1,]` and `[`. At `num`'s root, bare `1` is accepted. Assert source values `[1]`, `[]` and `[1, 23]`, and compare complete trees, including the reference wrappers. | `lower` always sets the start to the first rule's root. A homogeneous substitute for the mixed-result fixture would miss its value-typing requirement. |
| **M30**, `K10 preserves sequence child order`: enumerate every input through length two over `{a, b}` (7 inputs) for `zip(a, b)`. Both interpretations accept only `ab`. Its exact tree is `two(tok(a), tok(b))` and its source value is the ordered token pair. | `lowerExpr` gives the sequence children paths `[1]` and `[0]` while lowering the original left child at `[0]`. |
| The ambiguous choice, nullable endpoint splits and repetition partitions from the oracle controls have exactly equal source and lowered tree sets. | A lowering that preserves the language but loses the identity of one valid derivation. |
| The complete generated membership comparisons of C8 agree, including missing references, foreign references and cyclic grammars according to their source semantics. | An agreement test limited to grammars that later pass `check`, or one that treats an incomplete source enumeration as a negative membership answer. |
| The finite generated tree comparisons of C8 agree, including inputs with non-sample payloads. Every enumerated source tree has a value. | Equal membership but a missing tree, a wrong alternative index or the wrong actual terminal token. |

The `numbers` exhaustive control remains small. Enumerate all 341
inputs through length four over the four kinds `"["`, `"]"`, `","`
and `"1"`, in addition to the named multidigit cases. Construct its
classes from the shared structured alphabet or a real `kinds`
instance over its extended alphabet.

The oracle controls and the hand-written exhaustive K10 cases should
each finish within 60 seconds. Their bounds are fixed here, before
implementation runs on them.

For type facts, use `expectTypeOf` to assert the tree token type, the
exact natural-number path type and the distinction between a Boolean
membership result and an optional tree enumeration.

## Rules

- Files that change are `test/oracle/source.ts`, its new private
  helper modules under `test/oracle/`, its new tests, and the export
  and TSDoc of `invoke` in `test/support/source.ts`. New catalog
  fixtures may be added under `test/catalog/` if the required
  fixtures were absent from T04a1.
- Never edit `proofs/`, the approved design, AGENTS.md, vendored
  files, lint configuration, the existing production modules or
  earlier oracle and generator implementations.
- Use the earlier reader's existing tests as regression guards for
  the `invoke` export. Keep the reader's prefix contract and
  existing reference-budget behavior.
- Write tests first. After any missing-module failure, introduce
  typed placeholders and demonstrate failing behavioral assertions
  before writing the implementation. Give the failing runs in the
  handoff. The coordinator plants the lowering mutants in an
  isolated copy after handoff.
- No casts, suppressions, skipped tests or allowlist entries. If a
  rule blocks implementation, report the line and rule and stop.
- Every export has TSDoc describing its contract, its edge cases
  and the source semantics it implements. Lines stay within 80
  columns and modules within 250 lines.
- The worktree has the pinned dependencies and Lean toolchain.
  Run the three required commands exactly as written. Never start
  two `bun run proofs` runs at once.
- Production value evaluation, the parser and its value comparison
  belong to T06. The correspondence gate and planted-defect
  coverage gate belong to T07.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The source oracle decides exact membership on recursive grammars
  and distinguishes complete finite tree enumerations from
  infinite ones.
- K10 compares source and lowered membership and trees, with the
  generated denominators and measured runtimes reported.
- The handoff identifies the exact catching tests for M1, M29 and
  M30 and for every other counterexample in the test tables.
- The handoff includes failing test-first runs, each function's cost
  and termination measure, and every departure from the design.
  It names the successful-span cycle criterion, the test-only
  untyped action boundary, and the production evaluator comparison
  left to T06.