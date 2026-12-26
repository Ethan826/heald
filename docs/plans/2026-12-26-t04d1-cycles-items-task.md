# T04d1: left cycles and items

## Task

Write the left-recursion search and the expectation items of a lowered
grammar in the Features layer. Check the cycles against an independent
oracle on every generated grammar (K8), and the items against FIRST.

The functions transcribe the definitions of Statement blocks 8 and 9 up to
`items`, in `proofs/heald/Heald/Analysis.lean`: `leftHeads`,
`leftCallsOf`, `leftReach`, `shortestCycle`, `leftCycles`, `itemsSeq`,
`itemsTable` and `items`. The statements they are to satisfy are A6, A6s,
A6c and A7 in `Spec.lean`, which are not yet proved.

Read AGENTS.md; the design's sections 6.5, 6.7, 7.7, 8.4, 10's
introduction, 10.5, 11.2, 11.5, 11.6, 14.2 and 15;
`src/features/first.ts`, `follow.ts` and `reachable.ts`; task T04c
(`docs/plans/2026-12-25-t04c-first-follow-task.md`), whose code and checks
this follows; and the skills `effect-v4`, `readable-functional-code`,
`exact-and-total`, `decision-core-architecture`, `test-first` and
`gate-integrity`.

### What has been measured

The coordinator wrote the Lean text line by line in TypeScript, and a
faster form as C2 to C5 describe. On 2026-12-26 both ran on all of families E
and R. They gave the same sets, cycles and items, and the comparisons of
C6 and C7 found no mismatch.

| Grammar | Nodes | Rounds | Left cycles, ms | Items, ms |
| --- | ---: | ---: | ---: | ---: |
| shaped like a play grammar, 60 rules | 3,170 | 10 | 108 | 349 |
| 60 rules in one left cycle | 717 | 124 | 176 | 529 |
| 50 rules, each starting with the next through `many` | 295 | 148 | 450 | 28 |
| a literal of 200 letters | 401 | 201 | 519 | 1,341 |

The last two show the cost of a deep left chain, which grows as the cube of
its depth. For literals the queued task on `string` removes the chain
(`docs/backlog.md`). This task keeps the approved rounds.

## Input domain

- Any finite lowered grammar over a lawful `TerminalAlgebra`: with left
  recursion, nonproductive or unreachable nodes, empty choices, empty
  classes and undefined targets.
- Forms with repeated ids, or an absent start, have the results the Lean
  definitions give. Refusing them belongs to T04e.
- A node id is its rule and path. An id may have other fields, as the
  `NodeId` type allows, and they never matter: `nodeIdEquivalence` decides.
- The sequence helpers accept any finite right-hand side. Their supplied
  functions are pure and total.
- A6, A6s and A6c assume distinct ids. A7 also assumes that no node
  left-calls itself through any chain.
- Casts, patched built-ins, mutation during analysis and unlawful algebras
  are outside the domain.

## Rulings (coordinator, 2026-12-26; settled)

### C1. Modules and contracts

`src/features/leftCycles.ts`:

```ts
declare const leftHeads: <C>(
  nullable: (node: NodeId) => boolean,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
) => ReadonlyArray<NodeId>

declare const leftCallsOf: <C>(
  lowered: Lowered<C>,
  nullable: (node: NodeId) => boolean,
  node: NodeId,
) => ReadonlyArray<NodeId>

declare const leftReach: <C>(
  lowered: Lowered<C>,
) => Table<ReadonlyArray<NodeId>>

declare const shortestCycle: <C>(
  lowered: Lowered<C>,
  nullable: (node: NodeId) => boolean,
  node: NodeId,
) => Option.Option<ReadonlyArray<NodeId>>

declare const leftCycles: <C>(
  lowered: Lowered<C>,
) => ReadonlyArray<ReadonlyArray<NodeId>>
```

`src/features/items.ts`:

```ts
declare const itemsSeq: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  nullable: (node: NodeId) => boolean,
  itemsOf: (node: NodeId) => ReadonlyArray<Item<C>>,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
) => ReadonlyArray<Item<C>>

declare const itemsTable: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
) => Table<ReadonlyArray<Item<C>>>

declare const items: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  node: NodeId,
) => ReadonlyArray<Item<C>>
```

A list with no two equal ids stands for Lean's `Finset NodeId`, in the order
C3 gives. Never put node ids in an Effect `HashSet` or use them as keys of a
`HashMap`: Effect compares every field of an id, and heald only its rule and
path. Each of these eight functions has a TSDoc `@mirrors` tag naming its
counterpart in `Heald`. A helper with no Lean
counterpart is local to the function that uses it. `Item` equality is the
one in `unionExpected` (`src/domain/Diagnostic.ts`), which is local there.
Move it to an exported `itemEquivalence` in that file and use it in both
places, with no change in behavior. It has ordinary TSDoc and no `@mirrors`
tag. The coordinator adds it to the exclusions that T07 brings to the owner.

### C2. Direct left calls

`leftHeads` reads a right-hand side from the left. A node gives its id, and
the scan goes on exactly when that node is nullable. A class ends the scan,
an empty class too. Repeats stay.

`leftCallsOf` joins the left heads of every production whose node equals the
id asked for, in the order of `productions(lowered)`, and keeps the first of
equal ids. When two rows share an id, it reads the productions of both. An
absent id has no calls.

### C3. Reach

`leftReach` starts with an empty set in each row. In each round a row's new
set holds each direct call and everything in that call's previous set. All
reads in a round go to the previous table through one `indexTable`. It runs
under `iterate` with `rounds(lowered)`, and stops when each row's set equals
the one before by membership.

Inside the function a set holds positions and not ids. Join the row ids and
the ids they call, undefined targets included, into one list. An id's
position is that of the first equal id in it, read through one `indexTable`.
A round's sets are `HashSet`s of those `Natural`s. The result lists each
set's ids by rising position, as the list first holds them.

Compute the direct calls once, before the rounds. Group the productions by
the position of the first row with their id, as `followTable` groups its
contributions, so that rows sharing an id share their calls. An undefined
target can be in a set, and adds nothing further.

### C4. Shortest cycles and leaders

`shortestCycle` searches breadth first from `[node]`, over at most
`rounds(lowered)` layers. Each layer extends every path by each direct call
of its newest node, in order. The first extension that returns to the start
ends the search, and is tested before nodes already seen are dropped. Of
several paths to a new node the first is kept. The result starts at the
start, follows the calls forward and does not repeat the start at its end.
A node that calls itself gives `[node]`. An empty frontier may end the
search early.

`leftCycles` keeps the ids that are in their own set, in the order of
`ids(lowered)`. Such an id is a leader unless some cyclic id whose first
position is smaller reaches it and is reached by it. The result is the
shortest cycle of each leader. Whether an id is in a set is read through an
`indexTable` on that set. A cyclic id with two rows is therefore
reported twice, as in Lean.

`leftCycles` may compute the direct calls once and share them with its
searches through a local function. `shortestCycle`, called alone, gives
the same answer.

### C5. Items

`itemsSeq` reads from the left. A nonempty class gives one `Class` item and
an empty one none, and either ends the scan. A node gives its own items, and
the scan goes on exactly when it is nullable. Equal items are kept once, at
their first place. Classes that overlap stay apart.

`itemsTable` computes nullable and FIRST once and starts from empty lists.
In each round a `Label` row has exactly its label with its own id when FIRST
at that id is nonempty, and nothing otherwise. Any other row joins
`itemsSeq` over the productions of its own shape, in order, and keeps the
first of equal items. It runs under `iterate` with `rounds(lowered)`.

Two tables are equal when their lists are equal in order. In a grammar with
a left cycle the order of a list can change in every round, so the bound
decides the result. That is what the Lean definition gives, and `check`
refuses such a grammar before anyone reads its items. No row holds
`EndOfInput`.

### C6. K8

The design asks that each edge of a reported cycle be confirmed by the
oracle. That alone is weak: of the six faults assigned here it caught only
M41 in the coordinator's trial. So K8 also asks for every group.

For each grammar, build the oracle's own graph in test code. Read each
production from the left; a node is called, and the scan passes it only if
`derive` on the empty input says it derives the empty input. Then:

- every edge of every reported cycle, the closing one too, is in that graph;
- no two rows of the lowered form have equal ids;
- a breadth-first search from each node of the graph gives the nodes that
  return to themselves, the group of each, and the length of the shortest
  way back. The reported cycles must have, in order, the first node of each
  group and that length.

The graph uses `productions` and `derive` and nothing from `src/features`
but `lower`. The hand-written results cover a fault in `productions`, which
both sides read.

### C7. A7 on the generated grammars

First the table's structure, on every grammar: one row for each lowered node,
in order, with an equal id, as K5 checks it. Then, on each grammar with no
cycle in the oracle's graph, for each row: what the
items stand for, joined, equals the row's FIRST class; each item stands for
something; no two are equal; and none is `EndOfInput`. A `Class` stands for
itself and a `Label` for FIRST at its node.

A label and its contents stand for the same kinds, so this cannot see a
label opened by mistake. The comparison therefore also requires that a
`Label` row has only its own label, or nothing.

### C8. The generated runs

Both comparisons run on all 168,510 grammars of family E and all 2,000 of
family R, in one new file `test/oracle/k8.test.ts`, under the fast and the
Node commands, laid out as `k5.test.ts` is: `K8 E` with width 1,000 and
`K8 R` with width 200, 179 batches, with the closing tests `K8 E totals` and
`K8 R totals`. The Node command then expects 1,044 + 181 = 1,225 names.
Register the file, the widths, the batches, the closing tests and the step
limits everywhere `k5.test.ts` and `K5` are, each list separately. The
limits in `test/oracle/limits.ts` come from the measured maxima, rounded as
the others are.

`derive` already counts its own steps, so the new test code counts its work
too, with `countStep`: one for each symbol read in building the graph, one
for each edge its searches follow, and one for each item compared. The work
of the functions under test is not counted, as in K4 and K5. The time limit
of the CI job covers it.

The totals to pin, from the coordinator's trial. Report a difference; do not
adjust to it.

| Family | Grammars | With a cycle | Cycles | Edges | Longest | Rows for A7 | Labels in them |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E | 168,510 | 97,700 | 116,690 | 241,024 | 6 | 400,668 | 35,436 |
| R | 2,000 | 1,123 | 1,845 | 3,267 | 14 | 6,870 | 784 |

"Labels in them" counts the label items in all those rows, inherited ones
included.

### C9. Freezing and cost

Freeze each new array, pair, item and `Some`. Keep ids and classes by
identity, and never freeze a caller's value or Effect's shared `None`. No
call chain grows with a grammar or a sequence.

Give the cost of each function in the handoff, with the measure that
decreases. With `L` rows, `leftReach` takes up to `L + 1` rounds. Let `G` be
the number of direct calls over all rows, and `D` the number of distinct ids
among the rows and the undefined targets they call, which can exceed `L`. A
round then unites `G` sets of up to `D` positions.

After the handoff the coordinator times the
code on the grammars above. On a quiet machine at 3,170 nodes, the cycles
must take under 1 second and the items under 2.

### C10. Test first

Write each test before the code it covers, against typed placeholders, so
that it fails on its assertion, and give those failing runs in the handoff.
Two kinds of test pass from the start, and the handoff names them: the
signatures, once the placeholders have the right types, and behavior that
exists, such as the item equality that `test/domain/diagnostic.test.ts`
already covers. The coordinator's planted faults are the evidence for those.

In Codex's sandbox `bun run test` fails exactly the five tests of
`test/ci-workflow.test.ts`, with `ReferenceError: Bun is not defined`, and
never reaches the Node phase (`docs/backlog.md`). Do not work around them or
mark the work incomplete for them. List them as not verified. So that command
shows nothing about Bun there. CI runs every test under Bun and under Node on
the exact files, and the coordinator reads both results, the 100,000-symbol
tests and the times of C9 before the review. The coordinator also sets
`ELAN_HOME` and confirms before the launch that Lean answers.

## Tests

`S/0/1` is the node of rule `S` at path `[0, 1]`. Expected values are written
by hand, before the code runs on them.

### Left cycles

| Fact | Counterexample that must not pass |
| --- | --- |
| K8 `hiddenLeftRecursion`: control R6's grammar of `Examples.lean`, `S -> A S x \| y`, `A -> ε`, gives exactly `[[S, S/0, S/0/1, S/0/1/0]]`. | M6; M40; M41; M42 |
| K8 `secondAlternative`: with the alternatives swapped, exactly `[[S, S/1, S/1/1, S/1/1/0]]`. | M39 |
| `leftHeads` on `[A, B, C]` with only `A` nullable is `[A, B]`. With all nullable it is all three. `[A, class, C]` gives `[A]`, for an empty class too. `[A, A]` gives both. | a scan that stops too early, passes a class or drops repeats |
| `leftCallsOf` on `Alt` with children `B, A, B`, the two `B` ids built apart, is `[B, A]`. An absent id gives `[]`. | equality by identity; sorted ids |
| `leftReach` in `hiddenLeftRecursion`: the set of `S` is `S`, `S/0`, `S/1`, `S/0/0`, `S/0/1`, `S/0/1/0` and `A`. For `A -> B`, `B -> C`, `C` pure, the sets are `{B, C}`, `{C}` and `{}`, in row order. | a node put in its own set at the start; one round |
| `shortestCycle` from `S/0/1` in the same grammar is `[S/0/1, S/0/1/0, S, S/0]`, and none from `A`. | a search always from the start |
| Rows `Z, A, B, C, D, Y, W`, where `Z` calls `C, B, A`; `C` calls `D`; `A`, `B` and `D` call `Z`; `Y` and `W` call each other; the start is `W`. The cycles are `[[Z, B], [Y, W]]`. | the longer way through `C`; ties by row order; an unreachable group left out; M42; M63 |
| Rows `P, Q, R, T`. `P` calls `Q`. `Q` calls `P`, then `R`. `R` calls `T`. `T` calls `R`. The cycles are `[[P, Q], [R, T]]`. | reaching one way taken as one group |
| Rows `Z, A, B, D`, where `Z` calls `B, A`, both call `D`, and `D` calls `Z`: `[[Z, B, D]]`. | the last path to a node kept |
| `many(pure(0))` and `many(optional(a))` each give the root alone, once. `many(a)` gives none. | a self-call missed; every repetition refused |
| The grammar of 14.2, `S -> a S \| ε`, and `S -> A S \| y` with `A -> a`, give none. | right recursion, or recursion after a node that is not nullable, taken as left |
| Repeated ids. Two rows `A`, where the first calls `A` and the second is pure: `[[A], [A]]`. Three rows where the first `A` is pure, the second `A` calls `B`, and `B` calls `A`: `[[A, B], [A, B]]`. With the pure row last, the same. | only the first row's calls read; the second row's report dropped; a leader decided by the row and not by its id's first position |
| `A` calls `B` and `B` calls `A`, where the call to `B` and `B`'s own row have an extra field: `[[A, B]]`. Each id in the results is the first equal one read. | ids compared by all their fields |
| `S = ref X` with no `X`: the set of `S` is `{X}` and there is no cycle. An empty form gives an empty table and no cycle. | undefined targets dropped or followed |

### Items

| Fact | Counterexample that must not pass |
| --- | --- |
| `label(a, "L")` has the label alone at the root and `{a}` at `S/0`. | a label opened |
| `label(pure(0), "tail")`, a label over an empty choice, and an empty class each have no items. | an item that stands for nothing |
| `S -> A b`, `A -> ε \| a` has `[{a}, {b}]` at `S`. With `A -> a` it has `[{a}]`. | a scan that stops after a nullable node, or passes one that is not |
| A nullable labeled node and then `b` gives the label, then `{b}`. A label over `pure` and then `b` gives `[{b}]`. | a label that ends the scan; an empty label shown |
| `itemsSeq` on a nullable `A` with `[{a}]`, an empty class, then `{b}`, is `[{a}]`. A node with no items that is not nullable ends the scan. | an empty item list taken as nullable |
| `oneOf(b, a, b)` gives `[{b}, {a}]`. The classes `{a, b}` and `{b}` stay two items. | sorted or merged classes |
| With `representatives`, two equal classes listed in opposite orders give one item. It has the first class itself. | classes compared by identity; the last kept |
| `oneOf(label(a, "L"), label(b, "L"))` gives two labels, in order. `itemsSeq` over two nullable nodes whose lists hold label items built apart, with equal text and equal ids built apart, gives one. | labels compared by text alone; records or ids by identity |
| Five rows and an absent start: `A` is a terminal `a`; a second `A` is a label over `P`; `P` is pure; `R` refers to `A`; `U` refers to an absent `X`. The items are `[{a}]`, the label at `A`, none, `[{a}]`, none. | the label's FIRST read from its own row; the last row winning a read; a row made for `X` |
| All twelve rows of 14.2 in order. `S`, `L`, `L/0`, `L/0/0`, `L/0/1` and `S/0/1/0` have `[{(}, {x}]`, `S/0/1` has `[{(}, {x}, {)}]`, `L/1` has none, and the others have their one class. | a round too few; a nullable reference not passed |
| Rows `A = Alt(B, X)`, `B = Alt(A, Y)`, terminals `X` and `Y` for `a` and `b`, and `U` pure. After the bound of six rounds, `A` has `[{a}, {b}]` and `B` has `[{b}, {a}]`. | tables compared by membership; a loop until nothing changes |
| `items` at the root of `label(a, "L")`, by an id built afresh, gives the label. | M43's first child's items |
| `items` at an absent id gives `[]`. | another row's items |

### Both

| Fact | Counterexample that must not pass |
| --- | --- |
| The comparison of C6 fails on each planted result, alone and placed after a correct cycle: one invented edge in the middle; true edges but a false closing one; a cycle reversed with its leader still first; a missing group; a longer cycle of true edges from the right leader; a true cycle from a node that is not the leader. Its message gives the case and the node. | a comparison that looks at the first cycle or row alone |
| The comparison of C7 fails on each of these, placed after correct rows: an item missing, an extra item, a repeated one, an opened label, an `EndOfInput`; an empty row left out, an extra row, two rows with equal items swapped. Its message gives the case and the row. | the first row alone read; empty rows skipped |
| Every new array, pair, item and `Some` is frozen. A caller's records stay writable. | one freeze missing; a caller's value frozen |
| `leftHeads` takes 100,000 nullable nodes followed by a class, and so does `itemsSeq`, under Bun and under Node. | a call for each symbol |
| The eight signatures, with `expectTypeOf`. | a mutable result |

## Not here

- The refusal lists of `check` (T04e), factoring hints and empty trees
  (T04d2), the parser's fuel (T06), and M9, M43 and M44 as differential
  faults (T05). Their directed tests are above.
- Any change to `proofs/`, the design, AGENTS.md, vendored files or lint
  configuration. No other change to `src/` than C1 names, and rows in
  `docs/source-map.md`.

## Task review

Codex reviewed the first version at `9f4b2f2` (`my4zzld7-wmhwru`).
- F1: no Effect set or map compares node ids. Sets hold positions, and the
  result is a list. The coordinator ran that form on both whole families.
- F2: CI and the coordinator give the evidence for both runtimes and Lean.
- F3: `itemEquivalence` has no `@mirrors` tag and goes to T07's exclusions.
- F4: the cost names calls and distinct ids.
- F5: M63 is caught by the grammar with two groups, and each fault is planted
  on the path that runs.
- F6: the planted results are exact, and C7 checks the rows.
- F7: items have a form with repeated ids, and labels built apart.
- F8: C10 says which tests cannot fail first.
- F9: C8 says which work is counted.

## Rules

- No cast, non-null assertion, suppression, skipped test or allowlist entry.
  If a rule blocks you, report the line and the rule, and stop.
- No existing test is loosened. The counts that C8 moves are the only
  existing expectations to change.

## Done when

- `bun run check` and `bun run proofs` pass, and `bun run test` passes but for
  the five tests C10 names.
- The handoff gives the test for each counterexample, and the one for each
  of the faults M6, M39, M40, M41, M42 and M63.
- Each of those faults must be planted where the running code does the work.
  `leftCycles` may group calls without calling `leftCallsOf`, and then M39
  needs a test on each path. The handoff gives the line for each fault.
- It also gives the measured step maxima, the costs, and every departure from
  this task.
