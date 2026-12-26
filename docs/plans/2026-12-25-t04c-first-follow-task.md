# T04c: FIRST and FOLLOW

## Task

Write FIRST and FOLLOW of a lowered grammar in the Features layer, and
check them against independent oracles on every generated grammar (K5 and
K6).

The functions transcribe `firstSeq`, `firstTable`, `first`, `followOf`,
`followTable` and `follow` in `proofs/heald/Heald/Analysis.lean`. The
statements they are to satisfy are A3, A3n, A4 and A5 in
`proofs/heald/Heald/Spec.lean`. FIRST is syntactic FIRST, on grammars with
nonproductive parts too. FOLLOW includes end of input, and only reachable
productions contribute to it.

Read AGENTS.md, the design's sections 6.3 to 6.5, 10's introduction, 10.4,
10.5, 11.2, 11.5, 11.6, 14.2 and 15, and the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`,
`decision-core-architecture`, `test-first` and `gate-integrity`.

### What has been measured

The coordinator wrote a prototype and ran it on 2026-12-25, on a machine
other work was loading.

- It agreed with the oracles of C5 and C6 on all 2,000 grammars of family R
  and on 1,738 of family E, one in 97.
- The whole FOLLOW calculation, on made-up grammars shaped like a play
  grammar, in milliseconds:

| Nodes | Rounds | every contribution compared with every node | contributions grouped by row (C3) |
| ---: | ---: | ---: | ---: |
| 612 | 35 | 374 | 206 |
| 1,448 | 55 | 2,596 | 866 |
| 3,170 | 75 | 12,562 | 3,381 |

- FIRST took 199 ms at 3,170 nodes. All variants gave the same tables.
- K5 took 0.2 ms a grammar on family E and 1 ms on family R. K6 took 2.3 ms
  on E. On R it took 0.2 seconds, and 2.2 seconds on the slowest grammar.
- M3 and M36, planted in the prototype, failed K5 and K6 on a sample of
  family E. M4 and M5 failed K6.

## Input domain

- Any finite lowered grammar over a lawful `TerminalAlgebra`, including
  empty choices, empty classes, recursion, nullable repetitions, ambiguity,
  and unreachable or nonproductive nodes.
- Every defined node has a row. An absent node has none, and a query for it
  gives the empty class or the empty lookahead set.
- The sequence helpers accept any finite right-hand side, empty or with
  repeated nodes. Their supplied functions are pure and total.
- Forms with a missing target or start, or with repeated ids, have the
  results the Lean definitions give. Refusing them belongs to T04e.
- A3 and A4 assume distinct ids. A4 also assumes that every node is
  productive, and A5 assumes both and a closed form. A3n says only that some
  form has a FIRST larger than its language FIRST.
- Casts, patched built-ins, mutation during analysis and unlawful algebras
  are outside the domain.

## The interfaces this slice uses

All are landed. Test files are under `test/oracle/` unless a path is given.

| Need | Use |
| --- | --- |
| Tables and rounds | `indexTable`, `valueAt`, `Table` (`src/domain/Checked.ts`); `blank`, `rounds`, `iterate` (`src/features/support.ts`) |
| Earlier analyses | `seqNullable`, `nullableTable`, `reachableTable` in their Features modules |
| Lowered grammars | `productions`, `shapeProductions`, `nodeIdEquivalence` (`src/domain/Lowered.ts`), `enumerate` (`src/domain/Natural.ts`), `Lookaheads` (`src/domain/Refusal.ts`) |
| The families | `familyE()`, `familyR(randomSeed)` (`families.ts`), batched with `assignedBatches` (`assigned.ts`) and named with `batchName` and `idOf` (`populations.ts`) |
| A lowered case | `lower(buildGrammar(item.grammar, algebra))` (`build.ts`), with `eAlgebra` or `rAlgebra` (`alphabet.ts`) |
| Spans | `derive(algebra, lowered, input)`, whose `has` and `expansions` take `{ node, start, end }` (`derive.ts`) |
| Continuations | `viability(lowered, algebra, prefix).node({ node, offset })` and `productivity(lowered, algebra).node(id)` (`viable.ts`) |
| Closedness | `shapeGraph(lowered).closed` (`reachability.ts`) |
| Words | `wordsThrough(alphabet, length)` (`inputs.ts`) |
| Hand-written forms | the builders in `span-support.ts`, and `id` in `test/catalog/expected.ts` |

## Rulings (coordinator, 2026-12-25; settled)

### C1. Modules and contracts

| Module | Exports |
| --- | --- |
| `src/features/first.ts` | `firstSeq`, `firstTable`, `first` |
| `src/features/follow.ts` | `followOf`, `followTable`, `follow` |

```ts
declare const firstSeq: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  nullable: (node: NodeId) => boolean,
  first: (node: NodeId) => C,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
) => C

declare const firstTable: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
) => Table<C>

declare const first: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  node: NodeId,
) => C

declare const followOf: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  tests: {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
  },
  inherited: Lookaheads<C>,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
) => Table<Lookaheads<C>>

declare const followTable: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
) => Table<Lookaheads<C>>

declare const follow: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  node: NodeId,
) => Lookaheads<C>
```

Each has a TSDoc `@mirrors` tag naming its Lean counterpart in `Heald`.
Every top-level function in `src/features` is in the correspondence
inventory, exported or not, so a helper with no Lean counterpart is local
to the function that uses it. The facade belongs to T09.

### C2. FIRST

`firstSeq` starts from the empty class. A class symbol contributes itself
and ends the scan, even when the class is empty. A node contributes its
FIRST class, and the scan goes on exactly when the node is nullable. An
empty sequence gives the empty class.

`firstTable` computes nullable once and starts from
`blank(lowered, algebra.empty)`. Each round rebuilds every row in
`lowered.nodes` order: the union of `firstSeq` over the productions that
`shapeProductions` gives for that row's own shape. All reads in a round go
to the previous table, through one `indexTable` made for the round. It runs
under `iterate` with `rounds(lowered)`.

`first` reads the table with `valueAt` and the empty class as fallback.

### C3. FOLLOW

For each node on a right-hand side, in order, `followOf` gives one row: the
FIRST class of the symbols after it, joined with the inherited lookaheads
when those symbols are all nullable. A class symbol gives no row. Repeated
nodes and empty contributions keep their rows.

`Lookaheads<C>` stands for Lean's `Finset (Option K)`. The empty set has the
empty class and `endOfInput: false`. A union joins the classes by the
algebra and the flags by "or".

`followTable` first computes the final nullable, FIRST and reachable
tables, and lists the productions whose left-hand node is reachable. It
starts from an empty table. Each round:

1. reads the previous table through one `indexTable`;
2. collects `followOf` over those productions;
3. groups the contributions by row, as below;
4. rebuilds every row in order from its group, adding end of input to each
   row whose id equals the start's.

Before the first round, one `indexTable` maps each id to the position of
its first row, from `enumerate`. A contribution goes to the group of its
node's position, and a row reads the group of its own id's position. Rows
that share an id therefore receive the same contributions, as in Lean. A
contribution to an absent node goes nowhere. Comparing every contribution
with every row in every round, as the Lean text does, is the slow form
measured above. No other lookup is needed, so this stays within the
owner's decision of 2026-12-25 on `indexTable`.

`follow` reads the table with `valueAt` and the empty set as fallback.

### C4. Order, equality, freezing and cost

- Every union puts the earlier contribution on the left: earlier symbols,
  then earlier productions. Lean's sets have no order. With
  `representatives`, the order decides a class's witness, so it is fixed
  here and tested. In `followOf`, FIRST of the rest comes before the
  inherited class.
- When a round's table equals the previous one, `iterate` returns the
  previous one, whose classes may list their tokens in another order. That
  is right, and the order rule holds within each round.
- Tables are compared row by row, with `nodeIdEquivalence` on ids,
  `algebra.equivalence` on classes and Boolean equality on flags. New
  objects with equal contents count as equal.
- Freeze each new table, pair, contribution list and lookahead record. Keep
  ids and classes by identity, and never freeze a caller's value.
- Classes are used only through the algebra. Every `Natural` comes from
  `zero`, `succ` or `enumerate`.
- Every traversal is over a finite array or under `iterate`'s bound. No call
  chain grows with a grammar or a sequence.

Let `L`, `P` and `S` count rows, productions and right-hand symbols, `D` be
the cost of hashing or comparing an id, and `U` that of a class operation.
A lowered right-hand side has at most two symbols. The table assumes that
few ids share a hash. A read compares every id in its bucket, so with `B`
ids in the largest one, `D` becomes `B·D`.

| Function | Cost |
| --- | --- |
| `firstSeq` | linear in the sequence, with one union for each symbol read |
| `firstTable` | up to `L + 1` rounds of `O((L + P + S)·(D + U))` |
| `followOf` | quadratic in the sequence |
| `followTable` | the three tables, then up to `L + 1` rounds of the same order |
| `first`, `follow` | the table, plus one `valueAt` |

The coordinator times both tables on the prototype's grammars after the
handoff. At 3,170 nodes, on a quiet machine, FIRST must take under 3 seconds
and FOLLOW under 6. The implementer does not have those grammars and reports
no such time.

### C5. K5

For every defined node and every kind of both families, compare the FIRST
table with two answers that do not use it.

- Syntactic FIRST: a search from the node, in test code. It reads each
  production from the left. A class ends that production and gives its
  kinds. A node is another place to search, and the scan passes it only if
  the span oracle says it derives the empty input. Each node is expanded
  once, so the measure is the number of nodes left. The table must equal
  this on every grammar.
- Language FIRST: `viability` on the one-token prefix, from that node. The
  table must contain it on every grammar (A3). When every defined node is
  productive, by the oracle's `productivity`, the two must be equal (A4).
  A4 does not ask for a closed form. No generated open form is wholly
  productive, so the one-row `S = star(X)` below tests that case.

The search is exact. A leading terminal is exposed through a chain of
leading nodes, each preceded only by nodes that derive the empty input.
Cutting a repeated node out of the chain leaves the same end.

### C6. K6

For every word up to length five that the start derives, every node span
in some complete derivation gives a follower: the next token, or end of
input at the word's end. The FOLLOW table must hold each one.

- Begin with the start over the whole word. For each span reached, take
  every result of `expansions`, and visit each child that is a node. Visit
  each node, start and end once. For `L` nodes and a word of length `m`
  there are at most `L·(m + 1)·(m + 2)/2` of them, which is the measure.
- One derivation is not enough, since another alternative or division may
  show another follower. Every span reached is in some finite derivation,
  because each expansion's children have finite derivations.
- Derive only the words of length five, and read each shorter word once, as
  a prefix of the first word that begins with it. A span inside the prefix
  does not depend on what comes after. For every word up to length five on the
  catalog grammars, a test compares this with a derivation of that word
  alone: the same membership, the same spans visited and the same followers.
  It requires exactly 63 distinct words for two kinds and 1,365 for four.
  A member such as `a`, read as a prefix of `aaaaa`, must show end of input
  at its own end.
- Only the inclusion is asserted. A follower that no short word shows proves
  nothing. The other direction is A5, which is not yet proved, under its
  hypotheses. This slice gives no evidence for it beyond the exact
  hand-written tables.
- The design asks for members up to length five. The enumeration has all of
  them, so family R's generated inputs and family E's payload inputs are
  not run here. Payloads cannot change membership.

What the oracles share with the analyses: `derive`, `viability` and the
search read `productions`, which uses the same `shapeProductions` as the
rounds. A fault there could make both sides wrong alike. The hand-written
tables catch it, and take nothing from an oracle. The oracles must not
import any production analysis or `indexTable`.

Each comparison is one function that first checks the table's structure,
then its contents. The structure is one row for each lowered node, in order,
with an equal id. Each is tested with planted tables of its own:

| Comparison | Planted | The failure names |
| --- | --- | --- |
| K5 | a row left out whose class is empty; two rows swapped whose classes are equal | the case, the row's position, both ids |
| K5 | a kind removed; a kind added | the case, the node, the kind |
| K6 | a row left out for which no follower is observed; two rows swapped with equal followers | the case, the row's position, both ids |
| K6 | a follower removed; end of input removed | the case, the word, the node, the kind or end |

### C7. The generated runs

| Check | Grammars | Width | Files | Commands |
| --- | --- | ---: | --- | --- |
| `K5 E` | all 168,510 | 1,000 | `k5.test.ts` | fast and Node |
| `K5 R` | all 2,000 | 200 | `k5.test.ts` | fast and Node |
| `K6 R` | all 2,000 | 5 | `k6-r0` to `k6-r3` | fast |
| `K6 E` on the sample | 10,914 | 500 | the four sample workers | fast |
| `K6 E` | all 168,510 | 500 | `k6-e0` to `k6-e3` | exhaustive, in the part `k10-o1` |

- That is 169, 10, 400, 22 and 338 batches. Widths go in `widths` in
  `populations.ts`. Names follow `batchName`.
- Family E's descriptions come from `assignedBatches`, once for each file,
  before any batch. Generating all of them takes about 0.2 seconds. The
  timed part of an E batch begins before its first grammar is built, and
  covers building, lowering, the analyses, the oracles and the comparison.
- A batch of family R runs its effects inside the timed part, from
  `Iterable.take` and `Iterable.drop` over `familyR(randomSeed)`, and builds
  its expected ids from the seed and the ordinals, both as `k4.test.ts`
  does. `idOf` is for family E alone.
- Each batch asserts its ids in order and its
  number of grammars, and prints its name, its counts as JSON and `<n> ms`.
- K5's counts are the grammars, the rows, the open grammars, the grammars
  with a nonproductive node, the pairs of a node with a kind in its FIRST,
  and the same for language FIRST. K6's are the grammars, the members, and
  the spans visited.
- Closing tests pin the sums as literals: `K5 E totals`, `K5 R totals`, and
  one for each K6 worker file, `K6 E totals 0` to `K6 E totals 3` and
  `K6 R totals 0` to `K6 R totals 3`. Each of the four sample workers has
  one too, `K6 E sample totals 0` to `K6 E sample totals 3`, for 3,000,
  2,914, 2,500 and 2,500 grammars. No count may be zero. K5
  must give K4's counts: for E 960,570 rows with 114 open grammars, for R
  21,883 rows with 431.
- `test/suite-registration.ts` expects every batch and closing test, and
  `isBatch` recognizes them. `test/suite-batches.test.ts` pins the number of
  names in each group and the first and last of each, as literals of its
  own. The Node command then expects 863 + 181 = 1,044.
- Every new test file is listed by its full path in `suite-selection.ts`.
  Three lists there and elsewhere are kept apart on purpose, and each needs
  its own change:
  - the four `k6-r` files are left out under Node, in `nodeExcludedFiles`
    and again in the list inside `partitionErrors`;
  - the four `k6-e` files go in `exhaustiveFiles` and `namedExhaustive`, in
    `partFiles` in `suite-parts.ts`, and in `assignedFiles` in
    `suite-registration.ts`;
  - `k5.test.ts` and the `k6-r` files go in `fastFiles` and `namedFast`.
- Every batch takes at most 6,000 ms in CI and has a 60-second limit. If one
  is over it, the coordinator rules a smaller width. If one grammar alone is
  over it, the coordinator rules a split of its words into ranges, as
  `r-batch-plan.ts` does for K10, with every word still read.

### C8. Test first

Write each test before the code it covers, against typed placeholders, so
that it fails on its assertion. The oracle searches are tested on the
hand-written cases before they judge anything. Tests of behavior that
exists already pass at once, and a fault planted by the coordinator is
their evidence. The handoff says which tests are of which kind.

## Tests

### The twelve-node catalog

The grammar of design 14.2, in its lowered order. `true` in the last column
means that end of input follows.

| Node | FIRST | FOLLOW terminals | FOLLOW end |
| --- | --- | --- | --- |
| `S` | `(`, `x` | `(`, `x`, `)` | true |
| `S/0` | `(` | `(`, `x`, `)` | true |
| `S/0/0` | `(` | `(`, `x`, `)` | false |
| `S/0/1` | `(`, `x`, `)` | `(`, `x`, `)` | true |
| `S/0/1/0` | `(`, `x` | `)` | false |
| `S/0/1/1` | `)` | `(`, `x`, `)` | true |
| `S/1` | `x` | `(`, `x`, `)` | true |
| `L` | `(`, `x` | `)` | false |
| `L/0` | `(`, `x` | `)` | false |
| `L/0/0` | `(`, `x` | `(`, `x`, `)` | false |
| `L/0/1` | `(`, `x` | `)` | false |
| `L/1` | empty | `)` | false |


Compare both whole tables with this one, and query every row through
`first` and `follow` with ids built afresh. The expectations are written by
hand and come from no oracle.

### Facts and counterexamples

| Fact | Counterexample that must not pass |
| --- | --- |
| `firstSeq` on an empty sequence gives the empty class. A terminal class stops the scan, including an empty terminal class before a nonempty one. | Treating an empty class as nullable. |
| `firstSeq` on two nullable nodes with classes `{a}` and `{b}`, followed by class `{c}`, gives exactly `{a,b,c}`. With the first node nonnullable, the result is `{a}`. | Scanning only the first symbol or continuing through every symbol. |
| K5 `firstNullablePrefix`. In `S -> A b`, `A -> ε \| a`, FIRST of `S` is exactly `{a,b}`. | M3, which ignores the symbols after a nullable prefix. |
| K5 `firstAllAlternatives`. In `oneOf(char("a"), char("b"))`, the root table entry is exactly `{a,b}`. | M36, which folds only the first production. |
| K5 `firstRequestedNode`. In `zip(pure(0), char("a"))`, the root's FIRST is `{a}`, its first child's FIRST is empty, and its second child's FIRST is `{a}`. Query each through `first`. | M37, which returns the first child's entry. |
| Both syntactic and language FIRST of `pure(0)` are empty. Neither includes end of input. An empty choice has empty FIRST. | An invented epsilon terminal or a first class retained from another row. |
| In `S -> a D`, `D -> b D`, syntactic FIRST of `S` is `{a}` and of `D` is `{b}`, while language FIRST of both is empty. Verify all lowered nodes with the independent queries. | Replacing syntactic FIRST with language FIRST or requiring the suffix to be productive in the syntactic search. |
| On a sequence of six `a` terminals, the viability query confirms language FIRST `{a}` with an actual continuation, even though no member has length at most five. | Computing language FIRST by enumerating short members. |
| K5 `firstReferenceChain`. Build twelve rules, `N1 -> N2` up to `N11 -> N12`, then `N12 -> a`. Each is a root in its own right. FIRST of every root is `{a}`. `N1` receives its class in round twelve. | M55, which permits only `L - 1` rounds, and premature first-round termination. |
| `followOf` on `A B c` with distinct node ids contributes FIRST of `B c` to `A`, and `{c}` to `B`. The inherited end flag is false in both contributions even when true on input. | Inheriting FOLLOW past a nonnullable suffix. |
| `followOf` on `A A` with `A` nullable, `FIRST(A) = {a}` and inherited `({b}, true)` gives two rows for `A`, in occurrence order, with `({a,b}, true)` and `({b}, true)`. Empty sequences and sequences of class symbols give no rows. | Repeated occurrences dropped. FIRST of a nullable suffix lost. Inherited end of input lost. |
| `followOf` also retains a node occurrence whose resulting contribution is empty. | Omitting empty contributions from the Lean list. |
| K6 `recursiveInheritedFollowers`. Compare all twelve exact FOLLOW rows of 14.2. In particular `L/0/0` receives `)` through inheritance. Input `(x)` witnesses this follower. | M4, which omits inheritance. |
| K6 `followSeedsEnd`. On `oneOf(pure(1), pure(2))`, FOLLOW has the empty terminal class and `endOfInput: true` at the start and both alternatives. | M5, which omits end of input at the start. This directly checks the premise of K9's later follow/follow conflict assertion. |
| K6 `followPreservesEnd`. On `S -> a`, the `follow` accessor returns the empty terminal class and `endOfInput: true`. The member `a` witnesses end of input. | M38, which removes end of input from the result. |
| In `S -> A`, `A -> a`, `U -> A b`, with start `S`, FOLLOW of `A` consists solely of end of input. Every row of unreachable `U` has empty FOLLOW. | Including productions of unreachable nodes, thereby introducing `b` into FOLLOW of `A`. |
| In `S -> A b`, `A -> a`, FOLLOW of `A` contains exactly `b`, with a false end flag. | Adding end of input to every node or propagating it past a terminal. |
| With start `S` listed second, an otherwise unreachable preceding rule receives empty FOLLOW and `S` receives end of input. | Seeding the first row instead of the start id. |
| The hand-written lowered form with the one node `S = star(X)` and no `X` has no row for `X`. Queries for FIRST and FOLLOW at `X` give the empty sets. An absent start also creates no row. | Synthesizing table rows for missing nodes, or applying the A5 equivalence without closedness. |
| Every defined row occurs in the original order in both tables. An independently constructed equal id retrieves the same entry. An absent id or a different path does not retrieve a nonempty entry. | Ids compared by identity or by rule name alone. Rows sorted. |
| FIRST and FOLLOW work with a real `representatives` instance and a code point class fixture, including more than one terminal in a class. | Depending on the family kind representation or enumerating only a witness from each class. |
| With `S = zip(many(a), many(a))` on `aa`, the occurrence oracle finds the first repetition ending at offsets 0, 1 and 2. Its observed followers include `a` and end of input. | Following one successful partition and missing the others. |
| With `S = oneOf(ref("S"), char("a"))` on `a`, the occurrence oracle reaches both alternatives and terminates despite the repeated root span. With `many(pure(0))` on empty input it observes the nullable child and end of input. | Enumerating infinitely many derivation trees, or dropping every cyclic alternative. |
| On `oneOf(zip(char("a"), char("b")), char("a"))` and input `a`, the successful second alternative contributes occurrences. No node under the failed first alternative occurs. | Collecting every locally derivable span without checking its enclosing complete derivation. |
| Returned tables, their row pairs, FOLLOW records and `followOf` contributions are frozen. Reflective writes fail on each new container, while equivalent writable controls accept the writes. The result remains equal after each attempt. | One missing freeze or freezing a caller's class to achieve immutability. |
| `firstSeq` handles a right-hand side of 100,000 nullable nodes followed by one terminal class and returns the union of all their classes. It handles an equally long sequence beginning with a class without reading later node entries. | Recursion growing with sequence length or continuing through a terminal. |
| `firstSeq` on a nullable node, then one that is not nullable, then `{c}` gives the first two classes alone. | only the first node's nullability read |
| `followOf` on a class and then a node gives that node's row. | a scan that stops at the first class |
| `followOf` on a node and then the empty class, with a class and end of input inherited, gives the empty set for that node. | an empty class taken as nullable |
| `followOf` takes 100,000 class symbols and then one node, and gives one row. Under Bun and Node. | a call for each symbol |
| A class of two tokens in FIRST and in FOLLOW holds both. | only its witness kept |
| With `representatives`, the witness of FIRST for `oneOf(b, a)` is `b`, and for `oneOf(a, b)` it is `a`. | alternatives joined with their sides swapped |
| With `representatives`, `firstSeq` on nullable nodes of `{b}` and then `{a}` has the witness `b`. | a sequence joined from its other end |
| With `representatives`, the follower set of `A` in `A B`, with `B` nullable, FIRST of `B` `{b}` and `{a}` inherited, has the witness `b`. | the inherited class put first |
| With `representatives`, a node followed by `b` in one production and by `a` in a later one has the witness `b` in FOLLOW. The other order gives `a`. | contributions joined from the last production |
| With an algebra whose unions always return new objects, both tables stop as soon as the contents are equal. Count the rounds through the algebra. They are fewer than the bound. | classes compared by identity; every round run |
| A form in which one round changes only an end-of-input flag goes on to the next round. | tables compared by their classes alone |
| `D` has two rows, first `a`, then `b`. The start calls `D`, then `c`. Each `D` keeps its own FIRST. Both have `c` in FOLLOW. The start's FIRST is `{a}`. | contributions given to the first row alone; the last row winning a read |
| `S` calls an absent `X` and then `c`. No row's FOLLOW holds `c`. | the contribution lands on the first or the last row |
| With an absent start, every FOLLOW row is empty and no flag is true. | end of input given to the first row |
| `S = oneOf(zip(ref("A"), char("a")), zip(ref("A"), ref("D")))`, `A = char("c")`, `D = zip(char("b"), ref("D"))`: FOLLOW of `A` is exactly `a` and `b`. No member shows `b`. | productions that cannot finish left out |
| The one-row `S = star(X)` with no `X` has FIRST and language FIRST both empty at `S`, and the comparison takes it as wholly productive. | the equality asked only of closed forms |
| After the analysis, a caller's own mutable class and inherited record are still writable and unchanged. | a caller's value frozen |
| Each comparison fails on its own planted tables of C6, with the message the table asks for. | a comparison that skips empty rows, ids or structure |
| K5 and K6 hold on both families, with pinned totals. | a batch left out; only the root's row checked; one derivation followed |
| The new batch and closing-test names are registered. | each group of batches and of closing tests with one name missing, and with one repeated |

Where a `D` row repeats, build the form by hand. Use named fixtures, so that the coordinator can find each catching test.

### Planted defects

| Mutant | Plant in a copy | Required catching test |
| --- | --- | --- |
| M3 | `firstSeq` ignores symbols after a nullable prefix | `firstNullablePrefix` |
| M4 | `followOf` omits the inherited contribution | `recursiveInheritedFollowers` |
| M5 | `followTable` omits the end-of-input seed | `followSeedsEnd` |
| M36 | `firstTable` uses only the first production | `firstAllAlternatives` |
| M37 | `first` reads `n/0` when that node exists | `firstRequestedNode` |
| M38 | `follow` removes the end-of-input flag | `followPreservesEnd` |
| M55 | `rounds` supplies `L - 1` | `firstReferenceChain`, supplementing T04b's direct K19 control |

The coordinator plants these, and every counterexample above, in isolated
copies after the handoff. M37 and M38 change only the single-node queries,
so the generated runs cannot catch them, and the directed tests must.

## Rulings from the task review (coordinator, 2026-12-25)

Task review `my3tlub5-w16wg8` made twelve findings. All are settled above.

- R1 (F1). C7 says what comes before the clock, and how family R's cases and
  ids are made.
- R2 (F2). The handoff gives local evidence. The coordinator times large
  grammars, runs CI and plants the defects.
- R3 (F3). The hypotheses of A3, A3n, A4 and A5 are stated, and K5's equality
  no longer asks for a closed form.
- R4 (F4). The cost table states its assumption about shared hashes.
- R5 (F5). Each comparison has its own planted tables and messages, and
  checks structure apart from contents.
- R6 (F6), R7 (F7), R8 (F8). The table of facts has the sequence, malformed,
  ownership and order cases.
- R9 (F9). Reading short words as prefixes is checked word by word, and a
  branch that cannot finish has an exact FOLLOW case.
- R10 (F10). C7 names every list that needs a change.
- R11 (F11). The sample workers have closing tests of their own.
- R12 (F12). One grammar over the limit is split by words, by a ruling.

## Not here

Left cycles, items, factoring hints, empty derivation trees, conflicts,
`check`, K7's context oracle, the differential runner and the
correspondence gate belong to later slices.

## Rules

- Files that change: the two new Features modules; `docs/source-map.md`,
  with a row for each; new tests and test support in `test/features/` and
  `test/oracle/`; new expectations beside the catalog's; the widths in
  `test/oracle/populations.ts`; the sample workers, to add `K6 E`; and the
  lists and pinned counts in the `test/suite-*` files.
- Never edit any other source module, an existing oracle or generator,
  `proofs/`, vendored files, lint configuration, `package.json`, the
  workflow, the design, AGENTS.md or the layer drawing.
- No comment in `src/` cites the design, a ruling, a task or a path in this
  repository.
- An empty array in `src/` is `Arr.empty()`. No function calls itself.
- The tests that guard CI's list of parts stay in
  `test/suite-gates.test.ts`.
- No casts, suppressions, partial functions, skipped or focused tests,
  allowlist entries, new dependencies or mutation of caller data. If a rule
  blocks the work, report the line and the rule and stop.
- Every export has accurate TSDoc with its edge cases. Lines stay within 80
  columns and modules within 250 lines.
- The worktree has every dependency. There is no network. Run at most one
  proof check at a time, and never edit `proofs/heald/.lake/packages`.
- Other sessions load this machine. Report a time limit passed in a local
  run with the load, and never work around it.

## Done when

- The six functions implement their Lean definitions, with the round bounds
  unchanged.
- K5 and K6 run as C7 says, and their totals are pinned. To read K6's
  totals on family E, run `bun run test:exhaustive:k10-o1` once.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as written,
  pass.
- The handoff gives the failing test-first runs, the test meant to catch each
  counterexample and defect, the totals, the local times, each function's
  decreasing measure, and every departure from Lean not ruled here.
- The coordinator then runs every part in CI, times both tables on large
  grammars, and plants the defects.
