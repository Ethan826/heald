# T04b: nullable, productive and reachable

## Task

Write the three Boolean analyses of a lowered grammar and the four shared
Features helpers they need, and check them against independent oracles on
every generated grammar (K4, and this slice's part of K19).

The functions transcribe `proofs/heald/Heald/Analysis.lean` (`blank`,
`rounds`, `iterate`, `Sym.node?`, and `seqNullable` to `reachable`). The
statements they are to satisfy are A1, A2 and A2r in
`proofs/heald/Heald/Spec.lean`. One thing departs from Lean, by the
owner's decision of 2026-12-25: tables are read through an indexed lookup
that is tested equal to `valueAt` (C6).

Domain already has `Natural`, `zero`, `succ` and `enumerate`
(`src/domain/Natural.ts`); node ids, `nodeIdEquivalence`, lowered nodes,
`shapeProductions` and `productions` (`src/domain/Lowered.ts`); `Table`
and `valueAt` (`src/domain/Checked.ts`); and `isEmpty`
(`src/domain/TerminalAlgebra.ts`).

Read AGENTS.md, the design's sections 5.5, 6.1, 6.2, 6.5, 10's
introduction, 10.5, 11.2 and 14.2, and the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`,
`decision-core-architecture`, `test-first` and `gate-integrity`.

### What has been measured

The coordinator wrote a prototype and ran it on 2026-12-25.

- It agreed with the oracles of C8 on every node of 23,064 grammars: one
  in eight of family E, and all of family R.
- On made-up grammars shaped like a play grammar, in milliseconds. Other
  work loaded the machine, most of all for the last column:

| Nodes | `reachable` with `valueAt` throughout | reached nodes collected once a round | and C6's lookup |
| ---: | ---: | ---: | ---: |
| 90 | 222 | 6 | 4 |
| 243 | 5,660 | 43 | 29 |
| 612 | not run | 438 | 162 |
| 3,170 | not run | 22,853 | 1,647 |

- Two earlier lookups copied ids to use as keys, and each differed from
  `valueAt` on an id the types allow: one with an extra field, and one
  whose path has an iterator of its own. C6's lookup copies nothing and
  leaves the decision to `valueAt`, so it gave the right answer on both.
- One literal of 400 letters takes many seconds in `reachable` with any
  lookup, because the rounds grow with its length. That is the approved
  method's cost. The backlog records it, and this task does not change it.

## Input domain

- Any finite lowered grammar over a lawful `TerminalAlgebra`, including
  grammars containing empty choices, empty classes, recursive references,
  repetitions, ambiguous choices and nonproductive or unreachable
  nodes.
- Every defined node has a table row, including nodes in unreachable
  rules and nonproductive alternatives. An absent node has no row and
  its Boolean query returns `false`.
- An empty lowered node list is valid input to these internal functions.
  All three tables are empty, and `rounds` returns one.
- The sequence helpers accept any finite readonly list of production
  symbols, including an empty list. Their supplied predicates and
  terminal algebra operations are pure and total.
- `iterate` accepts any valid `Natural` bound, including zero, a pure
  total step, an equivalence and an initial value. The step need not
  converge within the bound.
- The semantic comparisons for A1 and A2 require distinct lowered node
  ids (`WF`). A2r also requires a defined start and every
  nonterminal named in a production to be defined (`Closed`).
- Lowered forms with a missing target or start, or with repeated ids,
  still have the results prescribed by the executable Lean definitions.
  Stage 1 of `check`, delivered in T04e, owns their refusal. Reference
  ownership also belongs to that stage.
- The trust boundary is stated in design section 6. Casts, patched
  built-ins, mutation during analysis and unlawful terminal algebras
  fall outside it.

## The interfaces this slice uses

All are landed, under `test/oracle/` unless a path is given.

| Need | Use |
| --- | --- |
| Family E | `familyE()` (`families.ts`), batched with `assignedBatches` (`assigned.ts`) and named with `batchName` and `idOf` (`populations.ts`) |
| Family R | `familyR(randomSeed)`: effects, each seeded by its own index |
| A lowered case | `lower(buildGrammar(item.grammar, algebra))` (`build.ts`), with `eAlgebra` or `rAlgebra` (`alphabet.ts`) |
| Expected nullable | `derive(algebra, lowered, []).has({ node, start: zero, end: zero })` (`derive.ts`) |
| Expected productive | `productivity(lowered, algebra).node(id)` is some (`viable.ts`) |
| Hand-written forms | `grammar`, `row`, `term`, `seq`, `alt`, `star`, `ref`, `mapShape`, `labelShape`, `pureShape` (`span-support.ts`) and `id` (`test/catalog/expected.ts`) |
| Catalog grammars | `recursive` (design 14.2), `optionalTail` (`S -> a R`, `R -> ε \| b`), `numbers`, `factoring`, `sharing` (`test/catalog/`) |

## Rulings (coordinator, 2026-12-25; settled)

### C1. Modules and contracts

The homes are those of the design's section 10.

| Module | Exports |
| --- | --- |
| `src/domain/Checked.ts` | `indexTable`, added |
| `src/features/support.ts` | `blank`, `rounds`, `iterate`, `nodeOf` |
| `src/features/nullable.ts` | `seqNullable`, `nullableTable`, `nullable` |
| `src/features/productive.ts` | `seqProductive`, `productiveTable`, `productive` |
| `src/features/reachable.ts` | `reachableTable`, `reachable` |

The shared helpers are internal to the package. They are module exports
so other Features modules and K19 can use them. The same applies to
the sequence and table functions.

```ts
declare const indexTable: <V>(
  fallback: V, table: Table<V>,
) => (node: NodeId) => V

declare const blank: <C, V>(
  lowered: Lowered<C>, value: V,
) => Table<V>

declare const rounds: <C>(lowered: Lowered<C>) => Natural

declare const iterate: <V>(
  step: (value: V) => V,
  equivalence: Equivalence.Equivalence<V>,
  bound: Natural,
  initial: V,
) => V

declare const nodeOf: <C>(
  symbol: ProductionSymbol<C>,
) => Option.Option<NodeId>

declare const seqNullable: <C>(
  nullableNode: (node: NodeId) => boolean,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
) => boolean

declare const nullableTable: <C>(
  lowered: Lowered<C>,
) => Table<boolean>

declare const nullable: <C>(
  lowered: Lowered<C>, node: NodeId,
) => boolean

declare const seqProductive: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  productiveNode: (node: NodeId) => boolean,
  rhs: ReadonlyArray<ProductionSymbol<C>>,
) => boolean

declare const productiveTable: <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
) => Table<boolean>

declare const productive: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  node: NodeId,
) => boolean

declare const reachableTable: <C>(
  lowered: Lowered<C>,
) => Table<boolean>

declare const reachable: <C>(
  lowered: Lowered<C>, node: NodeId,
) => boolean
```

`Equivalence` and `Option` come from Effect. The Domain types retain
their existing definitions.

Each function has a TSDoc `@mirrors` tag naming its full Lean counterpart.
The four helpers mirror `Heald.Lowered.blank`, `Heald.Lowered.rounds`,
`Heald.iterate` and `Heald.Sym.node?` respectively. The eight analysis
functions mirror the functions of the same names in `Heald`.

`indexTable` has no `@mirrors` tag. Its TSDoc says that it answers as
`valueAt` does and is tested equal to it.

Every top-level function in `src/features` is in the correspondence
inventory, exported or not, so a helper with no Lean counterpart is local
to the function that uses it.

### C2. Shared helpers

- `blank` returns one pair per entry of `lowered.nodes`, in that order,
  retaining repeated ids and the supplied value. An empty node list
  gives an empty table.
- `rounds` returns the natural number `L + 1`, where `L` is the number
  of lowered node records. Count by folding from `zero` with `succ`,
  then apply `succ` once more.
- `nodeOf` returns `Some` of the node of a `Node` symbol and `None` for
  every `Class` symbol, including one with an empty class.
- `iterate` applies `step` at most `bound` times. A zero bound returns
  `initial` without calling `step` or `equivalence`. In a round with
  current value `a`, compute `b = step(a)` once. If `equivalence(b, a)`
  holds, return `a` itself. Otherwise continue with `b`. Exhaustion
  returns the value after the last allowed application.

The equality supplied to `iterate` governs convergence. In particular,
new arrays containing structurally equal table rows constitute a
fixpoint.

Use a bounded `Iterable.unfold`, consumed with `Iterable.reduce` to
retain the last changed value, starting with `initial`. The unfold
can terminate by returning none when a step finds equality. Bound the
applications through an explicit natural counter, or `Iterable.take`
with the natural bound.

In the explicit-counter form, test the bound before applying the step.
Start the counter at `zero` and advance with `succ`. The decreasing
measure is the bound minus the number of applications already made.

Every `Natural` the new code constructs comes from `zero` or `succ`.
The code never constructs a brand from an array length or a numeric
calculation.

### C3. Nullable

`seqNullable` uses a short-circuiting scan of the right-hand side.
An empty sequence is nullable. Every class symbol makes the result
false. A node symbol qualifies exactly when `nullableNode` holds for
its node. All symbols must qualify.

`nullableTable` begins with `blank(lowered, false)` and uses `iterate`
with `rounds(lowered)`.

In each round, visit every entry of `lowered.nodes` in order. Obtain
that entry's productions through `shapeProductions(entry.id,
entry.shape)`. Its new Boolean is true exactly when some production's
right-hand side passes `seqNullable`, reading its node tests through one
`indexTable(false, previousTable)` made for the round.

Each new row reads the previous round's complete table. An empty set
of productions gives false. The `Pure` production and the stop
production of `Star` have empty right-hand sides and qualify.

`nullable` computes the table and reads the requested node using
`valueAt` with fallback false.

### C4. Productive

`seqProductive` has the same universal condition over its symbols.
An empty sequence qualifies. For a class symbol, use
`isEmpty(algebra, terminalClass)` to decide whether it admits any
token. A productive class must be nonempty. For a node symbol, apply
the supplied node test.

The algebra's witness law governs emptiness. Keep classes
opaque and preserve the algebra's generic token and class types.

`productiveTable` uses exactly the rounds of C3 with `seqProductive`
in place of `seqNullable`. Every row starts false. `productive`
computes the table and reads the requested node with fallback false.

A productive node may derive the empty sequence. A cycle without a
finite derivation remains nonproductive regardless of the nonempty
terminal classes present in its productions.

### C5. Reachable

Start with `blank(lowered, false)`. For each round and each defined
node `n`, its new Boolean is true exactly when either:

- `nodeIdEquivalence(n, lowered.start)` holds.
- Some production in `productions(lowered)` has a left-hand node that
  was reachable in the preceding table and a right-hand symbol whose
  extracted node equals `n`.

In each round, collect once the nodes on the right-hand sides of the
productions whose left-hand node was reached, reading the previous table
through one `indexTable`. Pair each with `true` in a table of its own, and
test each row's id with a second `indexTable(false, ...)` over that table.
The productions and their targets are listed once, before the first round.
Searching the productions again for each row is what made the draft
cubic in the grammar's size.

The complete production list includes both productions of a repetition
and the production of every reference. All alternatives contribute,
including those that can never derive a finite terminal string.
Reachability expresses occurrence in a sentential form.

`reachable` computes the table and looks up the requested node with
fallback false.

The start becomes reachable in round one. Consequently, a path of
`d` edges becomes reachable by round `d + 1`. This is the indexing of
the approved executable definition. A shortest path among `L` defined
nodes has at most `L - 1` edges, leaving the last round of the bound
available to confirm equality.

### C6. The lookup, table equality, order and freezing

`indexTable(fallback, table)` returns a function that gives, for every
node, exactly what `valueAt(fallback, table, node)` gives.

- It groups the rows once, in table order, into buckets of an Effect
  `HashMap`. The bucket's key is a number: `Hash.string` of the rule,
  combined by `Hash.combine` with `Hash.number` of each path element, read
  by position with `Arr.reduce`. The build is linear in the table's length.
- A call finds the bucket of the queried id and returns
  `valueAt(fallback, bucket, node)`, or the fallback when there is none.
- Two ids equal under `nodeIdEquivalence` have the same key, so every row
  that `valueAt` could match is in the bucket, in its original order. Ids
  that differ and share a key do no harm, since `valueAt` still compares
  them. That is the whole argument that the two agree. It holds for a
  repeated id, whose first row wins, and for an id with an extra field.
- No id is copied, rebuilt or turned into text.
- A stored value of `undefined`, `false` or `Option.none()` is returned as
  it is. Only an absent id gives the fallback. The fallback and the stored
  values keep their identities.

All three analyses preserve the row order and the ids of `lowered.nodes`.
Compare whole Boolean tables as ordered lists of pairs, using
`nodeIdEquivalence` and Boolean equivalence on each pair. Use Effect's
array and tuple equivalence combinators or their equivalent local
composition.

The equality includes every row and its Boolean. It distinguishes
tables of different lengths and independently constructed ids with
different rules, paths or path order.

Freeze each newly allocated table and pair before returning it,
including the intermediate tables and `blank`'s empty table. Keep the
supplied ids and generic values by identity. The constructors that
supply normal lowered ids already freeze them and their paths.

Freeze the `Some` wrapper allocated by `nodeOf`. Effect's shared
`Option.none()` remains unfrozen.

`iterate` preserves the identity and existing freezing state of its
generic values. It must never freeze a caller's value. The responsibility
for the eventual deep checked snapshot remains with `makeChecked`.

### C7. Termination and cost

The bound and its justification are in design 6.5.
Of the witnesses of a nullable or productive node with the least height,
take one with the fewest nodes. It cannot repeat a node along a
root-to-leaf path, since replacing the upper subtree by the lower one
would give a witness no higher and with fewer nodes. Its height is
therefore at most `L`, and round `k` discovers witnesses of height at most `k`.

Together with the reachability argument of C5, this gives a bound of
`L + 1` rounds for all three computations from their all-false tables.

Every scan uses a total array or iterable operation. Its measure is
the number of remaining entries, productions or symbols. Nested scans
have their own finite measures. There is no recursive call chain that
grows with a grammar's size, a reference cycle, a right-hand side or
the number of analysis rounds.

Let `L` be the number of rows, `P` of productions, `S` of right-hand
symbols, `D` the cost of hashing or comparing one id, and `W` the cost of
an emptiness test. Hash lookups count as constant on average.

| Function | Cost |
| --- | --- |
| `indexTable` | `O(L·D)` to build, `O(D)` a lookup |
| `blank`, `rounds` | `O(L)` |
| `nodeOf` | constant |
| `iterate` | at most the bound's number of steps and comparisons, one live value |
| `seqNullable`, `seqProductive` | linear in the right-hand side, times the node test's cost, plus `W` for each class |
| `nullableTable` | up to `L + 1` rounds of `O((L + P + S)·D)` |
| `productiveTable` | the same, plus `O(S·W)` a round |
| `reachableTable` | up to `L + 1` rounds of `O((L + P + S)·D)` |
| `nullable`, `productive`, `reachable` | the table, plus one `valueAt` |

The coordinator times the three tables on the prototype's grammars. At
3,170 nodes each must take under 3 seconds on a quiet machine.

### C8. K4 and independent evidence

Run K4 on the whole approved families E and R and on the available
catalog entries. Use the following expectations.

- Nullable: query the verified span oracle on `[]` once per lowered
  grammar, and read the span from zero to zero at every defined
  node. Design 11.6 says why a negative result is conclusive.
- Productive: query the independently verified T04f2 productivity
  oracle at every defined node. The existence of its witness determines
  the expected Boolean.
  A shortest member may be longer than any enumerated test input.
- Reachable: in test code, perform an independent graph traversal
  starting at the actual start id. Visit every nonterminal occurrence
  in every production of each visited node, using a visited set keyed
  by the full rule and ordered path. Read the edges off
  the lowered shapes, so that a fault in `productions` shows, and use independent test-side structural comparisons.
  Its measure is a pair that falls in dictionary order at each step: the
  defined ids not yet expanded, then the visits still pending.

The graph traversal gives exactly the reachable nodes of a closed
lowered grammar. Each edge witnesses one production expansion in a
sentential form. Conversely, an occurrence introduced by a derivation
arises through such an edge. The handwritten reachability expectations
also exercise the shared production machinery independently.

The traversal and oracle callers must never import production analysis
functions to compute their expectations. In particular, they may not
use `nodeOf`, `iterate`, `blank`, `rounds`, `valueAt`, `indexTable` or an
analysis table for an expected answer.

Compare the complete ordered output tables, including their false rows,
against the independent results. On the handwritten catalog also
call all three single-node queries for every row, with freshly built
equal ids, and compare them to the handwritten or oracle expectations.

Establish the hypotheses of the semantic comparisons independently.
Include grammars with undefined references and with foreign owners
in the structural checks. On well-formed nonclosed lowered forms,
compare nullable and productive wherever the oracle supports the
missing target as having no productions. For reachability, compare
the defined rows with the graph traversal restricted to defined ids,
and assert the missing-id behavior separately. Report these cases
separately from the closed-form A2r comparisons.

For repeated ids, exercise the executable row and first-match semantics
directly. The mathematical specifications here require distinct ids.

K4c's exact stage 1 refusals and the closedness assertions on every
successful `check` remain in T04e.

What the oracles share with the analyses: `derive` and `productivity` read
`productions`, which uses the same `shapeProductions` as the rounds. A
fault there, such as a star without its stop production, can make both
sides wrong alike, and K4 would pass. The handwritten tables catch it, so
they stay in full and take nothing from an oracle.

The comparison is one function, and tests give it analysis tables with a
planted fault: one `true` made `false`, one `false` made `true`, one row
left out whose answers are all `false`, and two rows swapped. Each must
make it fail and name the row.

### C9. The generated comparison

- One new file, `test/oracle/k4.test.ts`, runs K4 on all 168,510 grammars
  of family E and all 2,000 of family R. The prototype's figures put the
  whole at well under two minutes, so it runs in `bun run test`, under Bun
  and under Node, and the exhaustive parts do not change.
- Family E runs in 169 batches of up to 1,000 grammars, named
  `K4 E [0, 1000)` and so on. Family R runs in ten batches of 200, `K4 R [0, 200)`
  and so on. The width goes in `widths` in `populations.ts`.
- Each batch asserts its ids in order and its number of grammars, compares
  all three complete tables with the oracles, and prints its name, its
  counts as JSON and `<n> ms`, as the O3 batches do. The counts are the
  grammars, the rows, the true answers of each analysis, and the grammars
  that are not closed. A closing test for each family, `K4 E totals` and
  `K4 R totals`, requires every batch's tally and pins the sums as
  literals, which the handoff reports.
- A closed grammar's reachable rows are compared under A2r. An open
  grammar's are compared with the traversal on its defined rows, and
  counted apart.
- A failure gives the case id, the node, the analysis, and the expected and
  actual values.
- `test/suite-registration.ts` expects all 181 names in the fast and the
  Node commands, and `isBatch` recognizes them.
- A test in `test/suite-batches.test.ts` pins the new names in both commands
  as literals of their own: 169 for
  K4 E, ten for K4 R, two totals and five rehearsal parts, with the first
  and last name of each group. It does not take them from `expectedBatches`.
- Every new test file is on the fast list in `test/suite-selection.ts` by
  its full path, and `k4.test.ts` among the names required there.
- Every batch takes at most 6,000 ms in CI and has a 60-second limit. If one
  is over it, the coordinator rules a smaller width, and the names and
  counts change with it. The corpus, the two commands and the margin stay.

The test "O3 rehearsal on 100 strided two-rule family E cases" took 5,712
and 5,790 ms in two CI runs, close to that margin. Split it into five
tests of 20 cases, `O3 rehearsal [0, 20)` to `O3 rehearsal [80, 100)`,
with the same cases in the same order and every assertion kept. Each
asserts the exact ids of its 20 cases, from the stride and not from the
cases it ran. Register them too. The Node command then expects 677 + 181 + 5 = 863 batches.

### C10. Test first

Write the new test files before their functions. Typed placeholders let a
test of new behavior fail on its assertion, and that failure is the
evidence. A missing import shows only the setup.

Some tests cover behavior that exists already: `valueAt` in M68,
`shapeProductions` in M66, and the split O3 rehearsal. They pass at once,
so their evidence is a planted fault, which the coordinator runs in an
isolated copy. The handoff lists which tests failed first and which wait
for a planted fault.

Use `expectTypeOf` for the exact signatures and the refusal of plain
numbers in place of `Natural`. A new type fact must fail first under
`bun run check` with the corresponding incorrect placeholder type.
Existing Domain type guards may be cited as existing evidence.

Record each failing run and its relevant output in the handoff. The
coordinator will plant the assigned defects in isolated copies after
the handoff.

## Tests

Add directed tests in `test/features/`, independent reachability test
support in `test/oracle/`, and extend the existing `test/catalog/`
analysis expectations.

### K19 and helper contracts

K19 requires both the grammar of 14.2 and `S -> a R`,
`R -> ε | b`.

| Fact | Counterexample |
| --- | --- |
| `blank` on 14.2 gives the twelve ids below in order, each with the supplied value. On the second grammar it gives `S`, `S/0`, `S/1`, `R`, `R/0`, `R/1`. Test a Boolean and another value. | M54: the last row left out; a constant `false`; rows in another order |
| `blank` on an empty form is empty. A repeated id keeps both rows in place. | a row made up for the start; ids made distinct |
| `rounds` is 13 on 14.2, seven on the second grammar, two on one node and one on an empty form. | M55: `L - 1`; `L` |
| `iterate` with bound zero gives back the initial value itself and calls nothing. | a step before the bound is read |
| When a step gives a distinct but equivalent object, the original object comes back, after one call each of the step and the equivalence. | equality by identity; the new object returned |
| The equivalence receives the new value first and the old one second. | the arguments swapped |
| `succ` from `zero` with bound three gives three, in exactly three steps and comparisons. | M56: one round; one round too many |
| A step that rises to two and then repeats it gives two after three applications, with bound 13. | a stop before the fixed point; all 13 run |
| An alternating Boolean step with bound five gives `true` from `false` after five applications. | a loop until nothing changes; the value before the last round |
| `nodeOf` gives the node of every `Node` symbol in both grammars, and none for every `Class` symbol, an empty class among them. | M58: always none; a class taken for a node |
| `indexTable` agrees with `valueAt` for every row's id built afresh, a missing rule, a missing path, a prefix of a path and a path in another order. An empty table gives the fallback. | ids compared by identity or by rule alone |
| `valueAt` and `nullable` read `true` for `L` in the handwritten nullable table of 14.2, with an id built afresh. | M68: `valueAt` always gives the fallback |
| For a repeated id whose values differ, `indexTable` gives the first. | the last row winning |
| Stored `undefined`, `false` and `Option.none()` come back as they are, with another fallback. | a falsy value replaced by the fallback |
| A row's id, or a queried id, with an extra field is found by its rule and path. So is one whose path has an iterator of its own that gives other values. | keys that are whole ids; ids copied with a spread |
| Two ids that differ and share a bucket each get their own value. Search the pool of seeded ids for such a pair, or give rows by hand if none turns up, and say which. | the bucket's first row returned without comparing |
| The rule `A/0` at the root and the child 0 of rule `A` stay apart. | a key that joins the rule and the path into text |
| On seeded random tables of up to 40 rows over a small pool of ids, `indexTable` and `valueAt` agree on the whole pool. The run counts repeated and absent ids and requires some of each. | any of the faults above |
| `indexTable` reads each row of its table once, however many calls follow. Count the reads through rows with a getter. | the buckets built again on each call |
| Each new table, pair and `Some` is frozen: a write that works on an unfrozen copy fails on it. Ids and values keep their identities, a caller's value stays writable, and `Option.none()` stays unfrozen. | only the outer table frozen; a caller's value frozen |
| `iterate` runs 100,000 changing rounds. Each sequence helper takes 100,000 symbols that qualify. Both hold under Bun and Node. | a call per round or per symbol |
| The exports have the types in C1. A plain `number` is refused as `iterate`'s bound. | a count widened to `number`; a writable table type |

### The twelve-node catalog

Use the actual lowered grammar of design 14.2. Its expected Boolean
tables have these rows, in this order.

| Node | Nullable | Productive | Reachable |
| --- | --- | --- | --- |
| `S` | false | true | true |
| `S/0` | false | true | true |
| `S/0/0` | false | true | true |
| `S/0/1` | false | true | true |
| `S/0/1/0` | true | true | true |
| `S/0/1/1` | false | true | true |
| `S/1` | false | true | true |
| `L` | true | true | true |
| `L/0` | false | true | true |
| `L/0/0` | false | true | true |
| `L/0/1` | true | true | true |
| `L/1` | true | true | true |

The hand trace establishes nullability in three changing rounds and
productivity in five. The next round in each case changes nothing.

Assert the complete three tables and all thirty-six single-node
answers. The expectations come from the table above, independent of
the analysis implementations. Compare the same grammar with the
three oracles.

This detects M2, M19, M56, M58 and M68 through the analysis functions as
well as through their assigned directed helper tests.

### K4 and separating examples

Use the grammar builders and `lower` for the source grammar cases.
Where a malformed lowered form is needed directly, construct its
typed Domain representation.

| Fact | Counterexample |
| --- | --- |
| Both sequence helpers accept an empty right-hand side. With every node test true, `seqNullable` rejects a class, empty or not. `seqProductive` accepts a nonempty class and rejects an empty one. | M32: a class taken as nullable; M8: an empty class taken as productive |
| Each helper rejects a sequence whose first, middle or last node test is false, and stops testing there. | only one end read; any symbol enough; the whole sequence read after a rejection |
| On an empty form all three tables are empty, and every query is false. | a row made up |
| `S = zip(pure(0), char("a"))`: `S` and `S/1` are not nullable and `S/0` is. All three are productive and reachable. | M31: `nullable` reads the first child's row |
| `S = char("a")` is not nullable. A terminal with the empty class is neither nullable nor productive. The start is reachable in both. | M32 and M8 in the tables |
| `S -> a D`, `D -> b D`: the roots, the sequences and the references to `D` are not productive, and the terminals are. Every node is reachable. | M33: every node starts productive; unproductive productions skipped in reachability |
| `S = oneOf(char("a"), oneOf())`: the root and the first child are productive, the second child is not, and all are reachable. | M34: `productive` reads the rule's root; only successful alternatives followed |
| `S = oneOf()` is reachable only. A choice of `oneOf()` and `pure(0)`, in either order, is productive and nullable. | an empty choice taken as empty input; only the first alternative read |
| `S = pure(0)` has all three true, also for an equal id built apart. | M35: `reachable` false at the start |
| With rules `U` then `S`, both `pure`, and start `S`, only `S` is reachable. | the first rule or every root taken as reached |
| `S = ref("R")`, `R = pure(0)`: both have all three true. A rule `U` that refers to `R` stays unreachable, and so does its reference. | M19: references left out; edges followed backward |
| `S = many(char("a"))` is nullable and productive. `S/0` is productive and not nullable. Both are reachable. | M66: a star without productions |
| `S = many(oneOf())` is nullable and productive, and its child is only reachable. `many(pure(0))` has every answer true. | reachability that asks for productivity |
| In the chains `N1 -> N2 -> ... -> N12` that end in `char("a")` and in `pure(0)`, every node is productive and reachable. Every node is nullable in the second alone. | M2 and M55: too few rounds |
| `A0 = char("a")`, `Ai = zip(ref(Ai-1), ref(Ai-1))` up to `A4`: every node is productive, though the shortest member has 16 tokens. | productivity read from short inputs |
| A map and a label give the answers of the node under them, for a `pure`, a terminal and an empty choice. That node is reachable. | a wrapper taken as a terminal |
| The hand-written form with the one node `S = Star(X)` and no `X` has one row, true in each table. Every query at `X` is false, though the traversal reaches `X`. | a row made up for `X`; A2r claimed for an open form |
| With the start missing, no defined node is reachable. | a start made up |
| `S = many(ref("X"))` with no `X`: the star is nullable and productive, the reference is neither, and both are reachable. | a missing rule taken as empty input |
| A root id is repeated, first as a terminal and then as `pure`. Its nullable rows are false, then true. A query gives false. | each row's shape found by its id; the last row winning |
| With the rows `D` (a terminal with the empty class), `D` (`pure`) and `S = ref(D)`, `S` is neither nullable nor productive. | a round that reads the last row of a repeated id |
| With start `D` and the rows `D` (`pure`), `D = ref(T)` and `T` (`pure`), `T` is reachable. | edges taken from the first row of a repeated id alone |
| A reference with another rule set's owner is read like any other: its target is reached when present, and has no row when absent. | a foreign reference skipped |
| Rows that share a rule but not a path keep their own answers, which differ. So do rows that share a path but not a rule. Two of the paths are `0, 1` and `1, 0`. | equality by the rule, or by the path, alone; paths compared without their order |
| The comparison of C8 fails on each planted table. | a comparison that skips false rows or missing ones |
| K4 agrees on every defined row of both families, open grammars among them, and its totals are pinned. | a batch left out; false rows skipped; expected answers taken from the analyses |
| The 181 K4 names and five O3 rehearsal names are registered in both commands. | each of the three groups with one name missing, and with one repeated |

Use named fixtures so the coordinator can identify each catching test
without a search through a generated corpus.

The assigned planted defects and their primary catching tests are:

| Defect | Function | Catching test |
| --- | --- | --- |
| M2 | `nullableTable` | 14.2, `L` and its two reference nodes |
| M8 | `seqProductive` | Empty terminal class |
| M19 | `reachableTable` | 14.2 and the `S` reference to `R` |
| M31 | `nullable` | Sequence of a pure and a terminal |
| M32 | `seqNullable` | Singleton class and `S = char("a")` |
| M33 | `productiveTable` | Nonproductive cycle `S -> a D`, `D -> b D` |
| M34 | `productive` | Productive choice with an empty-choice child |
| M35 | `reachable` | Singleton pure start |
| M54 | `blank` | All twelve blank rows of 14.2 |
| M55 | `rounds` | Exactly thirteen rounds for 14.2 |
| M56 | `iterate` | Bounded three-step iteration and 14.2 |
| M58 | `nodeOf` | Both symbol cases and 14.2 reachability |
| M66 | `productions` | Repetition child `S/0` reachable |
| M68 | `valueAt` | Direct positive lookup and 14.2 |

The defects are defined in design 15.3.

## Rulings from the task review (coordinator, 2026-12-25)

Task review `my3p13do-l5twlc` made seven findings. All are settled above.

- R1 (F1). The implementer reads AGENTS.md and does not edit it. The
  coordinator provides the tools and dependencies.
- R2 (F2). The lookup compares with `valueAt` inside a bucket and copies
  no id, so no form of id that the types allow is excluded.
- R3 (F3). C8 says what the oracles share with the analyses, and the
  comparison is itself tested with planted tables.
- R4 (F4). The witness argument and the traversal's measure are corrected.
- R5 (F5). The table has the cases for reading on after a rejection, empty
  forms, repeated ids inside a round, and foreign references.
- R6 (F6). C10 separates tests that fail first from tests that wait for a
  planted fault.
- R7 (F7). The new files and names are pinned apart from the registration
  they check.

## Not here

FIRST, FOLLOW, left cycles, items, factoring hints, empty derivation
tables and the remaining support helpers belong to the subsequent
slices. Refusal construction and stage integration, including K4c,
belong to T04e.

T05 adds the differential runner and T07 the correspondence gate. This
task supplies the annotations and tests they will need.

## Rules

- Files that change: the four new Features modules; `src/domain/Checked.ts`,
  for `indexTable` alone; `docs/source-map.md`, with a row for each new
  file in `src/`; new tests in `test/features/`, `test/domain/` and
  `test/oracle/`; new expectations beside the catalog's; the width in
  `test/oracle/populations.ts`; `test/oracle/o3-rehearsal.test.ts`, as C9
  says; and the lists and pinned counts in the `test/suite-*` files.
- Never edit any other source module, an existing oracle or generator,
  `proofs/`, vendored files, lint configuration, `package.json`, the
  workflow, the design, AGENTS.md or the layer drawing.
- No comment in `src/` cites the design, a ruling, a task or a path in this
  repository. `test/docs/source-comments.test.ts` checks it.
- An empty array in `src/` is `Arr.empty()`. No function calls itself, and
  the recursion gate checks that.
- The tests that guard CI's list of parts stay in
  `test/suite-gates.test.ts`, which CI's first job runs by name.
- Write each test before the code it covers (`test-first`), and give
  the failing runs in the handoff.
- Use Effect v4's existing total array, option, equivalence and
  iterable operations. Core case analysis must be exhaustive.
- No casts, suppressions, partial functions, skipped or focused tests,
  allowlist entries, new dependencies or direct mutation of caller
  data. If a rule blocks implementation, report the line and rule
  and stop.
- Every export has accurate TSDoc, its relevant edge cases and its
  Lean counterpart. Lines stay within 80 columns, and no module
  passes 250 lines. Keep tests split by concern.
- The worktree has Bun, `node_modules`, the Lean toolchain and every
  Lean dependency already built. `bun run proofs` may rewrite its
  normal generated build and scratch files. Never edit proof sources
  or `proofs/heald/.lake/packages`. Run at most one proof check at a
  time.
- Run without network access. Other sessions load this machine: report a
  time limit passed in a local run with the load, and never work around it.

## Done when

- All twelve Features exports implement their Lean definitions, and
  `indexTable` answers as `valueAt` does.
- K4 covers the complete generated families and the directed catalog
  cases, and K19 exercises both prescribed grammars.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff gives the failing test-first runs, the exact test
  catching each counterexample and all fourteen assigned defects,
  the pinned totals of K4, the observed times, and each function's
  decreasing measure.
- The handoff lists every departure from the Lean definitions besides the
  ones ruled here.
- The coordinator then plants every defect and counterexample, runs all
  parts in CI, and times the three tables on large grammars.