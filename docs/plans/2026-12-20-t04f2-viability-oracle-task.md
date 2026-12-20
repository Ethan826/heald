# T04f2: the productivity and viability oracle

## Task

Write the independent productivity and prefix-viability oracle in
`test/oracle/viable.ts`, with its tests O2 and O3. It builds on the span
oracle verified in T04f1 and supplies independent evidence for K4, K5,
K7 and E1 in later slices.

For every positive productivity answer, retain a shortest terminal
string that the node derives. For every positive viability answer,
construct an actual continuation of the given prefix. Neither answer
depends on a maximum length for the continuation.

The design specifies the recurrence and its termination bound in
section 11.6, item 2 (lines 3857–3899). O2 and O3 are specified on
lines 4719–4720. The owner's T04 split also requires shortest
productive witnesses and an independent check of productivity by
bounded tree existence.

The owner approved the T04 split on 2026-12-18
(`docs/backlog.md`, "T04 split and decisions"). Decision 2 places the exact context
oracle for K7 in T04f3, before T04e.

Read AGENTS.md, the design
(`docs/plans/2026-12-13-heald-design.md`), sections 6.2, 6.5, 8.1,
10's introduction, 11.5, 11.6, 12, 15 and 17, the relevant Lean
definitions named below, and the code and tests landed by T04a1,
T04g, T04f1 and T04a2. Load the skills `effect-v4`,
`readable-functional-code`, `exact-and-total` and `test-first`.

### What has been established

No implementation or timed rehearsal of this slice exists yet.
T04g measured family E's size, and T04f1 and T04a2 measured their
own oracles' running times.

The existing Domain code supplies the production representation
(`src/domain/Lowered.ts`, lines 43–60), production enumeration
(lines 89–128), structural node equality (lines 20–24), and a terminal
algebra with membership and a witness operation
(`src/domain/TerminalAlgebra.ts`, lines 15–36).

## Input domain

- A finite lowered grammar with distinct node ids, as in
  `Heald/Lowered.lean`, lines 30–34. Include unreachable nodes,
  empty choices, empty terminal classes, unproductive cycles,
  productive cycles, ambiguous grammars and nullable repetitions.
- A grammar may name an undefined node. That node has no productions
  and derives no terminal string. A defined alternative that avoids
  it can still derive a member. The lowered start may also be absent.
- Ownership belongs to source validity. This oracle interprets the
  lowered productions, whose reference production retains the target
  but has no ownership condition (`Heald/Lowered.lean`, lines 137–148).
  The source interpreter and `check` supply the ownership evidence.
- Duplicate node ids are outside the oracle's well-formed input domain.
  Generated cases with duplicate rule names remain available for the
  refusal tests. The test harness identifies and counts such cases
  explicitly before invoking the oracle.
- Tokens have type `T`, classes have type `C`, and the supplied
  `TerminalAlgebra<T, C>` meets the laws tested by K3. A class's witness
  is an actual token belonging to it. Grammar value functions and
  token payloads have no bearing on whether a derivation exists.
- The prefix is any finite, dense readonly array of tokens, including
  the empty array. Queries may name any node and any `Natural` offset
  into that prefix. An absent node or an offset past its end gives
  `Option.none()`.
- Every count, position and index is constructed through `Natural.ts`.
  Inputs requiring integers outside the exact range of `Natural` or
  arrays beyond the host's representable size are outside the domain.
  Witness construction has no additional length cutoff.

## What earlier slices landed

The coordinator reconciled this task with the landed code on
2026-12-20. Use these exports; this task changes none of them.

| Slice | Module | Exports this task uses |
| --- | --- | --- |
| T04a1 (`7ff6dc8`) | `src/features/lower.ts` | `lower(source: RuleSet<T, C, A, S>): Lowered<C>` |
| T04g (`e5a6cbe`) | `test/oracle/families.ts` | `familyE(): Iterable<GeneratedCase<EKind>>`; each case has `id`, `kinds`, `grammar` (a description), `inputs` and `prefixes` (the 31 kind strings through length four) |
| T04g | `test/oracle/build.ts`, `alphabet.ts`, `inputs.ts` | `buildGrammar(description, algebra)`; `eAlgebra`, a `Result` whose success value is the algebra; `wordsThrough(alphabet, maximumLength)` for any length |
| T04f1 (`3fc696b`) | `test/oracle/derive.ts` | `derive(algebra, lowered, input): SpanTable<T, C>`; its `has(query)` decides any node and span, empty spans included, and answers false for an absent node, a reversed span or an end past the input |
| T04f1 | `test/oracle/span-store.ts` | `spanStore`, exact (node, start, end) tables |
| T04a2 (`5847a24`) | `test/oracle/source.ts` | not used here |

Where this task's text says `derive(grammar, algebra, input)` or
`derives`, read `derive(algebra, lowered, input)` and `has`.

## Rulings (coordinator, 2026-12-18; all settled)

### C1. Module placement and contract

The design names the span and source oracle modules in 11.6. The
module map in section 12 (lines 3950–3984) reserves
`src/features/productive.ts` for the production analysis. The
productivity calculation in this task belongs to `test/oracle/`.

`test/oracle/viable.ts` exports:

```ts
interface Productivity<T, C> {
  readonly node: (node: NodeId) =>
    Option.Option<ReadonlyArray<T>>
  readonly sequence: (symbols: ReadonlyArray<ProductionSymbol<C>>) =>
    Option.Option<ReadonlyArray<T>>
}

interface PrefixQuery {
  readonly node: NodeId
  readonly offset: Natural
}

interface SequencePrefixQuery<C> {
  readonly symbols: ReadonlyArray<ProductionSymbol<C>>
  readonly offset: Natural
}

interface Viability<T, C> {
  readonly node: (query: PrefixQuery) =>
    Option.Option<ReadonlyArray<T>>
  readonly sequence: (query: SequencePrefixQuery<C>) =>
    Option.Option<ReadonlyArray<T>>
}
```

The two construction functions are:

```ts
productivity<T, C>(
  grammar: Lowered<C>,
  algebra: TerminalAlgebra<T, C>,
): Productivity<T, C>

viability<T, C>(
  grammar: Lowered<C>,
  algebra: TerminalAlgebra<T, C>,
  prefix: ReadonlyArray<T>,
): Viability<T, C>
```

`productivity` computes one witness table for the grammar.
`viability` computes one span table and one prefix table for the
given prefix. Helpers may go in adjacent oracle modules to keep
each module within 250 lines.

For productivity, `Some(w)` means that the queried node or sequence
derives `w` and that no shorter string is derivable. For viability
at offset `i`, `Some(z)` means that the queried node or sequence
derives `prefix.slice(i)` followed by `z`. In particular,
`Some([])` is a positive result with an empty continuation.
`None` means no such finite derivation exists.

Both objects support repeated queries at arbitrary nodes. The
sequence queries are needed for the individual production checks
in K7. A test of the start rule passes `grammar.start` and `zero`.

Freeze the oracle's returned records and its owned witness arrays.
Take a snapshot of the prefix array. Keep tokens, classes and the
algebra by identity. Leave Effect's shared `Option.none()` as it is.

### C2. The reference semantics

The oracle reads `productions` from `src/domain/Lowered.ts`.
Use its production and symbol types directly.

The corresponding Lean specifications are:

| Oracle operation | Reference |
| --- | --- |
| Node productivity | `ProductiveSpec`, `Heald/Mathlib.lean`, lines 29–37 |
| Sequence productivity | `SeqDerives`, `Heald/Mathlib.lean`, lines 56–62 |
| Node prefix viability | Design 11.6, lines 3869–3874 |
| Sequence prefix viability | Design 11.6, lines 3875–3881 |
| Viability at the first terminal | `FirstSpec`, `Heald/Mathlib.lean`, lines 39–41 |

`Analysis.lean`, lines 108–121, defines the production Boolean
analysis that K4 will check against this oracle. Do not import or
transcribe its executable table helpers into the test oracle. The
oracle's own witness recurrence follows the derivation semantics
and design 11.6.

`Pre` and `SeqPre` have no executable Lean counterpart in section
10's inventory. They acquire no `@mirrors` annotation. The approved
Lean statements and definitions stay as they are.

### C3. Independent productivity and shortest witnesses

Let `L` be the number of defined nodes. The initial table contains
`None` at every node.

For a class, obtain a one-token witness through the algebra's
`witness` operation, or `None` for an empty class. For a node, read
its entry from the previous round's table. For a right-hand side,
concatenate the witnesses in symbol order when every symbol has
one. The empty sequence has the witness `[]`.

A round considers every production of every node. Keep the
shortest successful candidate, including the witness already in the
table from the preceding round. For equal lengths, retain the
existing witness. When the first witnesses for a node tie, take the
first candidate in production order. A later round may replace a
witness with a shorter one.

Run the `L + 1` bounded rounds of design 6.5. Early termination is
permitted when no entry appears and no witness length improves.
Finding a productive witness at every node is insufficient grounds
to stop.

The bound also suffices for shortest length. Among all derivations
of a shortest terminal string from a node, choose one with the
fewest tree nodes. If a node id repeats on a path, replacing the
upper subtree by the lower subtree yields a string from the same
node. Its length cannot increase. A decrease contradicts shortest
length, and equality contradicts the choice of fewest tree nodes.
Thus there is a shortest witness with at most `L` nonterminal
levels. Round `k` considers witnesses with at most `k` such levels.

The maximum witness length can grow exponentially with the
grammar size. Account for the actual allocation and concatenation
cost. Do not cap witness length at the largest enumerated input.

### C4. Prefix viability

Let `p` be the snapshot of the prefix and `m` its length. Compute
the span oracle on exactly `p`.

Use design 11.6's definitions:

- `Span(x, i, j)` holds when the symbol derives `p[i..j)`.
  For a node, query the span oracle. For a class, require exactly
  one token and test its membership.
- `Prod(x)` and `AllProd(β)` read the oracle's own productive
  witnesses from C3.
- At `i = m`, `Pre(x, m)` is `Prod(x)`.
- At `i < m`, `Pre(c, i)` for a class holds exactly when `i` is
  the last position and the class admits that token. Its
  continuation is empty.
- At `i < m`, `Pre(n, i)` for a node holds when any production
  of that node has a positive `SeqPre(β, i)`.

`SeqPre` has the following cases:

| Case | Continuation |
| --- | --- |
| At end of prefix | Concatenation of the productive witnesses of the remaining symbols, if all have witnesses. |
| Empty sequence before end of prefix | None. |
| `Span(x, i, j)` for some `i ≤ j < m` and `SeqPre(β, j)` | The continuation returned for `β` at `j`. |
| `Pre(x, i)` and `AllProd(β)` | The continuation returned for `x`, followed by the productive witnesses of `β`. |

The last two cases are alternatives. Try all eligible split
positions until one succeeds. Include `j = i`, since a symbol may
derive the empty string. The second alternative includes the case
where the first symbol consumes the prefix exactly.

Compute sequence entries from right to left, with a row over all
prefix offsets for each remaining suffix of the sequence. A row
reads the already computed row for the shorter suffix. Every node
query within a round reads the previous round's node entries.

Keep the continuation from the first successful candidate in the
fixed production and split order. Once a prefix entry has a
witness, keep it. O3 requires a real continuation, which need not
be the shortest possible continuation.

The public sequence query uses the completed prefix table and the
same sequence recurrence.

### C5. The prefix bound and exactness

There are `L · m` initially undecided pairs of a defined node and
a position strictly before the end of the prefix. The end-position
entries are already settled by productivity.

The node rounds are monotone. Every round which changes the
relation adds at least one previously absent pair. After a round
with no additions, the relation is closed under the recurrence.
The design's bound of `L · m + 1` rounds includes that final round.

A positive entry is sound by induction on the round in which it
was added. The span premises supply exactly the consumed parts of
the prefix. Productive witnesses supply the unconstrained suffixes.
All concatenations preserve symbol order.

For completeness, consider a finite tree deriving a string that
begins with `p[i..m)`. In every nonempty sequence of symbols, the
first symbol either derives a substring ending before the last
prefix token has been consumed, or derives a string covering the
remaining prefix. The first case is the span transition and the
second is the productive-suffix transition. The empty-prefix
boundary follows from C3. Induction on the finite tree supplies all
the premises of a finite prefix derivation. The least fixpoint
contains each such derivation.

A negative answer from the completed table therefore covers
continuations of any finite length. Enumeration supplies evidence
for this argument, as design 11.6, lines 3883–3891, specifies.

### C6. Termination, natural numbers and cost

All rounds have explicit finite bounds. Construct `Natural`
indices and counts through `zero`, `succ` and `enumerate`, as in
`src/domain/Natural.ts`, lines 3–27. In particular, building a
table of prefix positions includes the position after the last
token. An empty prefix still has that position.

Use bounded iteration or an explicit work list throughout. No
JavaScript recursion may have depth dependent on the grammar,
input, sequence length or witness length.

The measures are:

- Productivity rounds: remaining rounds out of `L + 1`.
- Prefix rounds: remaining rounds out of `L · m + 1`.
- Sequence rows: remaining symbols in the sequence.
- Split searches: remaining eligible positions.
- Production scans: remaining productions.
- Witness assembly: remaining pieces and their finite lengths.

Let `P` be the number of productions, `B` the total number of
right-hand-side symbols, and `W` the largest materialized witness
length. With constant-time node and span lookups, a productivity
round takes `O(P + B + L)` operations before witness copying, and
a prefix round takes `O((P + B + L) · (m + 1)^2)` operations before
witness copying.

The handoff supplies the actual costs, including structural node
lookup, span lookup, algebra operations, witness copies and storage.
If lookups are linear searches, include the linear factor. Include
the cost of the independent span fixpoint as well. Do not claim a
polynomial bound for the size of an unrestricted witness.

### C7. Independent checks of the oracle

O2 is the separating example in design 11.6, lines 3893–3899.
For `S -> a b c`, enumeration of all strings through length two
finds no member. Nevertheless, the exact viable next-terminal set
after `a` is `{b}`, witnessed by continuing `ab` with `c`.

O3 has two directions:

1. For every positive start-node query in the bounded exhaustive
   run, append the returned continuation to the supplied prefix.
   The span oracle must accept the entire resulting string.
2. Enumerate strings through length `m + 3`. Every member the span
   oracle finds must make the viability query positive at every
   prefix of that member, including the empty and complete prefixes.

Keep a table of queries already made for a grammar so the second
check can reuse them within the run. Check newly encountered
positive prefixes through the first direction as well.

Validate the productive witnesses independently by span membership.
For shortestness, use hand-written cases with exact shortest
lengths and bounded enumeration of shorter strings over their
finite alphabets.

Also compare productivity existence against a bounded top-down
tree-existence search on the generated O3 corpus. The search stops
successfully at an empty production or an admitted terminal leaf
and explores production choices up to `L` nonterminal levels.
Memoization by node and remaining height is permitted. Use an
explicit work list for the search.

The completeness bound for that independent search is design 6.5,
lines 1109–1112. Its remaining height decreases on each
nonterminal expansion. It must neither read the productive
witness table nor use its result to prune a search.

### C8. Scope of the context query

The viability sequence query establishes the first disjunct of
terminal prediction in `PredictSpec`
(`Heald/Mathlib.lean`, lines 64–68).

The second disjunct requires an independent grammatical context,
as defined by `FollowSpec` (lines 47–54). The owner approved a
separate specification, adversarial procedure review and
implementation of that query in T04f3
(`docs/backlog.md`, "T04 split and decisions", decision 2).

The production analyses, expected-next comparison E1 and the
context oracle retain their respective later slices.

## Tests

Add tests under `test/oracle/`. Separate the productivity tests,
the viability unit tests and the exhaustive O3 run.

| Fact | Counterexample that must not pass |
| --- | --- |
| A terminal class containing `b` has a one-token productive witness belonging to that class. An empty class and an empty choice are unproductive. | Every terminal or choice treated as productive, regardless of its contents. |
| A pure node and the empty sequence produce `Some([])`. | An empty witness treated as absence. |
| `S -> a D`, `D -> b D` has neither a productive start nor a viable prefix `a`. | Productivity inferred from a terminal at the beginning of a production. |
| `S -> S` is unproductive. `S -> S \| a` is productive with shortest witness `a`, and the only nonempty viable prefix is `a`. Test both alternative orders. | Cycles assumed productive, first-alternative-only search, or rejection of all cyclic grammars. |
| `S -> S a \| ε` has shortest witness `[]`, and prefixes of one, two and three `a` tokens are viable. `b` is not viable. | Left recursion rejected by the oracle or recursive derivations cut off before reaching the prefix. |
| `many(pure(0))` has an empty productive witness and an empty continuation for the empty prefix. A nonempty prefix has no continuation. | Infinite enumeration of empty derivations, or arbitrary prefixes admitted by repetition. |
| For `S -> ab \| A`, `A -> B`, `B -> ε`, the shortest witness is empty. The fixture has a productive, nonempty witness available before the empty witness propagates to the start. | Stop after the first successful production, or after the first round in which `S` is productive. |
| With `A -> a`, `B -> A A`, `C -> B B`, `D -> C C`, the shortest witness of `D` is eight `a` tokens. It passes span membership and extends the prefix `aaaaa` with `aaa`. | Shortest productive witness or continuation cut off at length five. |
| For `S -> A b`, `A -> ε \| a`, the prefix `b` has the empty continuation, and `a` has continuation `b`. | Split positions must increase strictly, or a nullable first symbol always consumes the prefix. |
| For `S -> A c`, `A -> a \| ab`, the prefix `ab` extends to `abc`. The prefix `abc` has an empty continuation, and `acb` has none. | Only the shortest derivation of a productive symbol considered when matching a prefix, or only the first successful span split tried. |
| For `S -> A D \| b`, `A -> a`, `D -> D`, the prefixes `ε` and `b` are viable, and `a` is not. | `Pre(A, 0)` alone suffices without testing the productive suffix. |
| For `S -> a R`, `R -> ε \| b`, the two possible next lookaheads after `a` are end of input and `b`. The prefix `ab` is complete, and `bb` is invalid. | End of input inferred from viability, or the empty continuation treated as a missing witness. |
| O2: enumerate all 13 strings through length two over `{a, b, c}` for `S -> abc`; all are nonmembers. Of `aa`, `ab`, `ac`, exactly `ab` is viable, with continuation `c`. | Viability decided by enumerating members through the input-length bound. |
| For `S -> x A b \| y A c`, `A -> a \| ε`, after `x` exactly `a` and `b` are viable next terminals. | Global FOLLOW used to offer `c` after `x`. |
| `S -> Missing` has no productive witness. `S -> Missing \| ε` has the empty witness. Querying the absent node itself gives none. | An absent node defaults to nullable or productive, or one missing target invalidates an otherwise productive alternative. |
| Two separately constructed equal node ids give identical answers. An unreachable defined node still has its own productivity and viability answers. | Node ids compared by object identity, or computation restricted to nodes reachable from the start. |
| A sequence query over `[A, b]` gives the same continuation as a node with that production. Query at a middle offset, at the end, and past the end. Verify positive sequence witnesses using independently enumerated consecutive spans. | Every query implicitly starts at zero, or a sequence query uses only its first symbol. |
| A prefix token with a payload different from the algebra's sample is matched by membership. The prefix remains exactly the supplied token sequence when the continuation is appended. | Input matched by sample identity, or the oracle replaces the consumed tokens with canonical samples. |
| Repeated queries give the same frozen witness arrays. Mutating the original prefix array after constructing the oracle leaves answers unchanged. | Aliased prefix storage, or a returned witness that changes later query results. |
| Every generated productivity answer agrees with independently bounded tree existence, and every productive witness is accepted at its node by the span oracle. | A positive result fabricated from a class witness without deriving it through the intervening productions, or a negative result caused by stopping before the height bound. |
| O3 checks every returned positive start witness and every prefix of every enumerated member. It includes a known productive grammar whose shortest member lies beyond the enumeration bound. | An implementation correct only within the enumeration bound, or one whose claimed positive answer cannot be extended to a member. |

No planted defect of design 15.3 is assigned to this slice. The counterexamples in this
table establish the reliability of the oracle itself. In particular,
a defect in production `productive`, `first` or `follow` must have
no effect on its expected answers.

### Size and runtime

The individual examples use small finite grammars. The eight-token
witness case checks the bound beyond family E's ordinary inputs
without needing a large enumeration.

For O3, use the grammar population and maximum prefix length
settled by the coordinator in the question below. Report the
number of grammars, enumerated strings, distinct prefix queries,
positive witnesses checked and independent productivity queries.

For all of family E (C9), with prefix length four:

- 168,510 grammars, each with 31 prefixes: 5,223,810 initial prefix
  queries.
- 255 strings through length seven per grammar: 42,970,050
  membership queries before witness checks.
- 960,570 defined lowered rows across the family, each with a
  productivity comparison.
- A complete member has at most eight prefixes. Reuse results within
  a grammar, including span results already computed for identical
  inputs.

Expect the unit tests to finish within 60 seconds. The O3 batches
follow C9 and C10. The finite grammar and input counts establish the
coverage floor. A timeout does not establish a negative answer or
permit an incomplete run.

### C9. Settled by the coordinator (2026-12-20)

- O3's population. Design 15.2's row O3 names no family. Run O3 on all
  of family E (168,510 grammars, as T04g measured), with `m = 4`: every
  grammar's 31 prefixes through length four for the first direction,
  and every kind string through length seven (255 strings) for the
  second. Add the task's separating grammars, among them one whose
  shortest member lies beyond the enumeration bound. Each grammar is
  built once with `buildGrammar` and `eAlgebra`'s success value and
  lowered once.
- Exact keys. Every table this task adds is keyed exactly by node and
  offset, or node, start and end, as T04f1's `span-store.ts` is; no key
  is computed by arithmetic that can pass 2^53.
- Running time. Measure a rehearsal batch first. Keep the full O3 run
  in `bun run test`, in deterministic batches of at most 60 seconds
  each, each asserting its own case-id range and counts. If the
  projected full run exceeds ten minutes, still implement and run it in
  full, and report the measurements in the handoff for the owner; never
  remove a grammar, prefix or string to save time.

### C10. Coordinator rulings from the task review (2026-12-20)

Codex reviewed the task at `da904a4` (`mxwflxco-kcwsad`) and asked for
changes. None needed a product decision.

- Denominators (F1). O3 covers all of family E (C9): 168,510 grammars,
  5,223,810 initial prefix queries, 42,970,050 membership queries and
  960,570 productivity comparisons. Each batch asserts its own
  case-id range and counts, and a test asserts that the batches tile
  the family exactly once with these totals.
- Fixtures (F2). Build family E's cases with `buildGrammar` and
  `eAlgebra`'s success value. The separating fixtures may be lowered
  forms or rule sets built by hand, each with its own lawful algebra.
- Witnesses (F3). For productivity, a candidate is tried in production
  order, then in ascending split order; the first shortest witness
  found is kept, and an equal-length later candidate never replaces
  it. For viability, the first witness in that same order is kept and
  never replaced. The sequence query recomputes from the completed
  table in the same order. Where several continuations are valid, a
  test checks that one exists and that the span oracle accepts the
  prefix followed by it, unless the fixture has exactly one.
- Tokens (F4). Token membership and equality are decided by the
  supplied algebra alone; payloads matter only as far as the algebra
  lets them.
- Sizes (F5). Every candidate, assembled witness and span count must be
  representable; running out of memory or time is never read as a
  negative answer, and a test never treats a timeout as one.
- Tie policy and late improvement (F6). Add a test where two candidates
  of equal length exist and the first in order is kept; a test where a
  viability witness found early is kept when a later one exists; a
  fixture where every node is already productive and a shorter witness
  arrives only in a later round; and a continuation longer than seven
  tokens.
- Edge cases (F7). Add: an `undefined` token admitted by the algebra;
  an empty lowered form; an absent start; two nodes of one rule that
  differ only in path; node queries at a nonzero offset and past the
  prefix; a failing sequence query; each returned record frozen; and
  caller-owned tokens and classes kept by identity and left writable.
- Bounds (F8). Add a regression that needs the full `L · m + 1` prefix
  rounds, a stack test of a 100,000-symbol sequence query inside
  `not.toThrow`, and an isolated test that the exact tables keep the
  cells T04f1's `exact-keys.test.ts` would merge apart.
- The harness (F9). Show the O3 comparison failing on a wrong positive
  witness and on a false negative prefix answer, fed in deliberately;
  run productivity at full height for every defined node; and assert
  zero excluded or duplicated cases.

## Rules

- Add `test/oracle/viable.ts`, its tests and any adjacent oracle
  helpers required by the rulings.
- Never edit `proofs/`, vendored files, lint configuration, the
  approved design, AGENTS.md or existing production modules.
  Retain the earlier slices' tests and their bounds.
- Follow the established Effect v4 APIs. Use total lookups and
  exhaustive matches on `ProductionSymbol`.
- Write every test before the implementation it covers. If a new
  module's missing exports cause the first failure, establish
  compilable signatures and demonstrate a failing behavioral
  assertion before implementing the behavior.
- No casts, suppressions, non-null assertions, skipped tests or
  allowlist additions. If a rule blocks the work, report its line
  and the rule.
- Every export has TSDoc stating its meaning, edge cases and
  reference. Lines stay within 80 columns and modules within
  250 lines.
- Keep test-oracle dependencies within the test code and the
  lowered representation. Test expectations must be independent
  of production analysis and parser decisions.
- The correspondence gate and its mutant coverage test come in
  T07, as design section 17 specifies (line 5062).
- The worktree has its dependencies and Lean toolchain already
  installed. Run the prescribed commands without network access.

## Done when

- O2 and both directions of O3 pass over their settled populations
  and bounds. The independent productivity check passes.
- Every positive witness checked by the tests is accepted by the
  span oracle. Shortest-witness tests distinguish shortest length
  from earliest discovery.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff records the failing test-first runs, the test that
  catches every listed counterexample, and the measured population
  and runtime of O3.
- The handoff gives each function's cost and each loop's decreasing
  measure. It distinguishes the mathematical argument for arbitrary
  continuations from the bounded enumeration that checks it.
- The handoff lists every departure from the design and confirms
  that the exact context query remains assigned to T04f3.