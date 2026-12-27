# T04d2: factoring hints and empty trees

## Task

Write the factoring hint for two alternatives, and the table of empty trees,
in the Features layer. Check both on every generated grammar.

The functions transcribe `leads`, `factorHint`, `repeatSteps`,
`epsilonStep` and `epsilonTable` in `proofs/heald/Heald/Analysis.lean`
(Statement block 9). `factorHint` gives the symbol that two alternatives both
begin with, when that symbol cannot match the empty input. `epsilonTable`
gives each nullable node its derivation of the empty input, which the parser
will use to finish a node at once.

Read AGENTS.md; the design's sections 6.5, 6.8, 6.9, 7.6, 10's introduction,
10.5, 10.12, 11.2, 11.5, 11.6, 14.1, 14.2 and 15; `src/domain/Tree.ts`,
`src/features/support.ts`, `items.ts` and `leftCycles.ts`; task T04d1
(`docs/plans/2026-12-26-t04d1-cycles-items-task.md`), whose code and checks
this follows; and the skills `effect-v4`, `readable-functional-code`,
`exact-and-total`, `decision-core-architecture`, `test-first` and
`gate-integrity`.

### What has been measured

The coordinator wrote the Lean text line by line in TypeScript, and the form
of C4. On 2026-12-26 both ran on all of families E and R, with equal tables,
and the comparisons of C6 found no mismatch.

| Grammar | Nodes | All rounds, ms | Stopping early, ms | Rounds then |
| --- | ---: | ---: | ---: | ---: |
| shaped like a play grammar, 32 rules | 1,448 | 1,934 | 17 | 3 |
| the same, 60 rules | 3,170 | not run | 40 | 3 |
| the sharing grammar of K14b | 61 | 8 | 9 | 42 |
| the same with 100 rules | 301 | 200 | 159 | 202 |

## Input domain

- Any finite lowered grammar over a lawful `TerminalAlgebra`, also one that
  `check` will refuse: left recursion, empty choices, empty classes, undefined
  targets, repeated ids, an absent start.
- `leads` takes any id and any `Natural` as fuel. `factorHint` takes any id and
  any two `Natural`s, equal, out of order or past the last alternative.
- `epsilonStep` takes any table of optional trees that `src/domain/Tree.ts`
  built. The nullable test given to it, or to `factorHint`, is pure and total,
  and need not be the grammar's own.
- A node id is its rule and path. Other fields never matter.
- Casts, patched built-ins, mutation during analysis and unlawful algebras
  are outside the domain.

## Rulings (coordinator, 2026-12-26; settled)

### C1. Modules and contracts

| Module | Exports |
| --- | --- |
| `src/features/factorHint.ts` | `leads`, `factorHint` |
| `src/features/epsilon.ts` | `epsilonStep`, `epsilonTable` |
| `src/features/support.ts` | `repeatSteps`, added |

```ts
declare const leads: <C>(
  lowered: Lowered<C>, fuel: Natural, node: NodeId,
) => Option.Option<ProductionSymbol<C>>

declare const factorHint: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  nullable: (node: NodeId) => boolean,
  node: NodeId,
  alternatives: { readonly left: Natural; readonly right: Natural },
) => Option.Option<ProductionSymbol<C>>

declare const repeatSteps: <V>(
  step: (value: V) => V, count: Natural, initial: V,
) => V

declare const epsilonStep: <T, C>(
  lowered: Lowered<C>,
  nullable: (node: NodeId) => boolean,
  previous: Table<Option.Option<Tree<T>>>,
) => Table<Option.Option<Tree<T>>>

declare const epsilonTable: <C>(
  lowered: Lowered<C>,
) => Table<Option.Option<Tree<never>>>
```

Each has a TSDoc `@mirrors` tag naming its counterpart in `Heald`. A helper
with no Lean counterpart is local to the function that uses it.

### C2. Hints

`leads` reads one shape for each unit of fuel, by the Domain function `shape`.
With no fuel, or no such node, it gives none. A `Term` gives its class, an
empty one too. A `Ref` gives its target's id, without looking there. `Map` and
`Label` go on at their child and `Seq` at its left part, even when that part
can match nothing. `Pure`, `Alt` and `Star` give none.

`factorHint` looks up the choice, then both alternatives by position. If the
node is no `Alt`, or either alternative is absent, it gives none. It asks
`leads` for each, with `rounds(lowered)` as fuel. When both give a symbol, the
two are equal, and `seqNullable` on that symbol alone is false, it gives the
first. Two classes are equal by the algebra, two nodes by
`nodeIdEquivalence`, and a class never equals a node.

### C3. One round of empty trees

`epsilonStep` rebuilds every row in order. It reads other entries from the
given table alone, through one `indexTable`. A row whose id fails the
nullable test has none. Otherwise:

| Shape | Entry |
| --- | --- |
| `Pure` | `unit()` |
| `Map`, `Label`, `Ref` | `one` over the child's or target's entry, if it has one |
| `Seq` | `two` over both entries, if both have one |
| `Alt` | the first alternative that passes the nullable test: `pick` with its position over its entry, if it has one |
| `Star` | `many` of nothing |
| `Term` | none |

The first nullable alternative is chosen before its entry is read. If it has
no entry yet, the row has none, even when a later alternative has one. Child
trees are used by identity, and a row makes at most one new tree node.

### C4. The table stops when a round changes nothing

`epsilonTable` starts from the blank table and runs rounds of `epsilonStep`
under `iterate`, with `rounds(lowered)` as the bound. After each round, a row
whose new entry is unchanged keeps its earlier pair. An entry is unchanged when
both are none, or both are trees with the same case at the top, the same
index for a `Pick`, and children that are the very same objects. Rows are
compared by position, so repeated ids are kept apart. The table is final when
every row is unchanged.

The owner approved this on 2026-12-26. It departs from the Lean text, which
runs every round, and the reason it gives the same table is this:

- Two nodes of the same case over the very same children are equal trees. So a
  round in which every row is unchanged gives a table equal to the one
  before. By I2 (10.12), every later round then does too.
- Keeping an earlier pair changes no value, only which of two equal trees is
  held. It lets a parent see the same child object in the next round.
- The comparison reads one node for each entry and never goes below it.

`repeatSteps` applies the step exactly `count` times, with no test for change.
Nothing in `src/` calls it, since `epsilonTable` stops early. It stays because
it is in the correspondence inventory, and C6 uses it to run every round.

### C5. Freezing and cost

Freeze each new table, pair, symbol and `Some`. Trees come from the Domain
constructors, already frozen. Keep ids, classes and child trees by identity,
and never freeze a caller's value or Effect's shared `None`. `repeatSteps`
returns what the step returned, untouched. No call chain grows with a grammar,
a count or a tree.

Give the cost of each function in the handoff, with the measure that
decreases. A round makes at most one tree node for each nullable row, so with
`L` rows the whole table makes at most `L·(L + 1)`. After the handoff the
coordinator times the code on the grammars above. On a quiet machine at 3,170
nodes, the table must take under 1 second.

### C6. The generated runs

One new file, `test/oracle/k14.test.ts`, compares both on all 168,510 grammars
of family E and all 2,000 of family R, under the fast and the Node commands:
`K14 E` with width 1,000 and `K14 R` with width 200, 179 batches, and the
closing tests `K14 E totals` and `K14 R totals`. Lay it out and register it as
T04d1 did for K8, each list separately. The Node command then expects
1,225 + 181 = 1,406 names.

For empty trees, with `derive` on the empty input saying which nodes derive
nothing:

- the table has one row for each lowered node, in order, with an equal id;
- it equals the table that `repeatSteps` gives over `epsilonStep` for all
  `rounds(lowered)` rounds. Compare trees by content, visiting each pair of
  objects once;
- a node that does not derive the empty input has none. A node that does, in a
  grammar where `leftCycles` finds nothing, has a tree;
- each tree is a derivation of the empty input from its node, checked against
  the shapes: at a choice it takes the first alternative that the oracle says
  derives the empty input.

For hints, on each pair of alternatives in order: the result equals what a
separate walk in test code gives, one that reads shapes from a map keyed by
rule and path and asks the oracle whether the symbol derives the empty input.
For each hint, the FIRST set of both alternatives is inside that of the shared
symbol, which is why the hint is a repair (6.8).

The design leaves K14a to `check`. This runs earlier and on more grammars, and
T04e still owes K14a, K14b and K15 through `check`.

The totals to pin, from the coordinator's trial. Report a difference; do not
adjust to it.

| Family | Grammars | No left cycle | Nullable rows | Of those with no tree | Pairs | Hints |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| E | 168,510 | 70,810 | 363,176 | 13,192 | 82,100 | 7,863 |
| R | 2,000 | 877 | 10,839 | 286 | 7,479 | 99 |

Count one step for each pair of tree objects compared, each tree node checked
against a shape, and each shape the separate walk reads. The limits in
`test/oracle/limits.ts` come from the measured maxima, rounded as the others
are.

### C7. Test first

Write each test before the code it covers, against typed placeholders, so
that it fails on its assertion, and give those failing runs in the handoff.
The handoff names the tests that cannot fail first.

In Codex's sandbox `bun run test` fails exactly the five tests of
`test/ci-workflow.test.ts`, with `ReferenceError: Bun is not defined`, and
never reaches the Node phase (`docs/backlog.md`). Do not work around them or
mark the work incomplete for them. List them as not verified. CI runs every
test under Bun and under Node on the exact files, and decides. The
coordinator sets `ELAN_HOME` and confirms before the launch that Lean
answers.

## Tests

Expected values are written by hand, before the code runs on them.

### Hints

| Fact | Counterexample that must not pass |
| --- | --- |
| A terminal needs one unit of fuel, a map over it two, and a map over a label over a sequence that starts with it four. One unit less gives none. | fuel off by one |
| An empty class is a lead. A reference leads with its target's id, an undefined one too, and also when its rule starts with a terminal. | an empty class dropped; a reference followed |
| `Pure`, `Alt`, `Star`, an absent id, and `zip(pure(0), a)` give none. A `Map` that points at itself gives none once 100,000 units are spent, under Bun and Node. | a nullable part skipped; a walk that does not end |
| In 14.1's `play` choice, alternatives 1 and 2 share `{K}`, built apart. The other two pairs give none. | the first two always read; classes compared by identity |
| K15 `labelLead`: `oneOf(label(zip(K, x), "kx"), zip(K, y))` gives `{K}`. | M45 |
| K15 `differentRules`: alternatives that begin with rules `A` and `B`, which both start with `a`, give none. With the same rule, by references built apart, they give its id. | M10; FIRST sets compared; ids by identity |
| Classes `{a, b}` and `{b, c}` give none. A class and a rule that matches that class give none. | overlap taken as equal |
| K15 `nullableShared`: with `A = pure(0)`, `A` then `pure(1)` against `A` then `pure(2)` gives none, and so does `A c` against `A c d`. With `A` a terminal rule both give `A`. | M10b |
| Two `pure` alternatives, an absent node, a node that is no choice, an empty choice, and a position past the end each give none. Equal positions on a terminal give its class. | another alternative read instead |

### Empty trees

| Fact | Counterexample that must not pass |
| --- | --- |
| `repeatSteps` with count 0 returns the initial object and never calls the step. With a step that returns its argument it still calls it three times for count 3. With `succ` and 100,000 it gives 100,000, under Bun and Node. | M57; a stop when nothing changes |
| With `rounds(lowered)`, `succ` and zero it gives 13 on the grammar of 14.2, and 7 on `S -> a R`, `R -> ε \| b`. | one round too many or too few |
| K14 `chain`: for `S = ref R`, `R = pure(0)`, one round from blank gives `S` none and `R` a unit. The next gives `S` a `One` whose child is that very unit. The table has `One(Unit)`, in both rule orders. | M46; M16; rows of the same round read |
| `S = oneOf(a, map(label(zip(ref R, many(b)), "pair")))` with `R = pure(0)` has `Pick(1, One(One(Two(One(Unit), Many()))))` at `S`. Every row is given, with none for the terminals and the first alternative. | M16; a node left out; parts swapped; position 0 |
| In a step over a sequence, two different entries land in their own places by identity. With either absent the row has none. | parts swapped or rebuilt; a tree made up |
| Two nullable alternatives, the first without an entry: none. Three, with only the last nullable: position 2. With the last two: position 1. | the first available tree taken; positions counted after filtering |
| Under a test that is always false even `Pure` and `Star` have none. Under one that is always true a `Term` has none, and so does an empty choice. | the test skipped |
| `S = oneOf(ref S, pure(0))`: the pure alternative has a unit, and `S` and the reference have none. `S = ref X` with no `X`: none. | the later alternative taken; a cycle followed |
| All twelve rows of 14.2: `L/1` has `Unit`, `L` has `Pick(1, Unit)`, and `S/0/1/0` and `L/0/1` each have `One(Pick(1, Unit))`. The others have none. | rows for rule roots only |
| Two rows `A`, the first pure and the second a reference to `A`: a unit, then `One` of that unit. | rows compared or kept by id and not by position |
| K14 `sharing`: the sharing grammar has 61 rows, all with trees. All roots together reach exactly 61 objects, and so does the root of `A20`. Count by identity with a work list. | M16b; earlier pairs not kept |
| The shape of `L/1` in 14.2's grammar is read the same number of times, counted by a getter, with 10 unused terminal rules added as with 100. The coordinator's prototype read it 8 times in both, and 27 and 117 times when it ran every round. | every round run |
| A chain of 40 rules, each a reference to the next and the last `pure(0)`, listed first to last, has a tree at every row. | a stop before the last change |
| New tables, pairs, symbols and `Some`s are frozen. The table given to `epsilonStep` and its trees are unchanged, and a caller's records stay writable. | one freeze missing; a caller's value frozen |
| The five signatures, with `expectTypeOf`. | `number` for `Natural`; a mutable result |

### The comparisons

| Fact | Counterexample that must not pass |
| --- | --- |
| The comparison of trees fails on each planted table, alone and after correct rows: a tree at a node that is not nullable; none at one that is; a wrong case; parts swapped; a later nullable alternative; an empty row left out; two equal rows swapped. Its message gives the case and the row. | the first row alone read |
| The comparison of hints fails on: a hint for a nullable symbol, a hint missing, and the second alternative's lead where the two differ. | a count alone |

## Not here

- `check`, its refusals and conflicts (T04e); the wording of hints
  (rendering); the parser (T06).
- Any change to `proofs/`, the design, AGENTS.md, vendored files or lint
  configuration. No change to `src/` than C1 names, and rows in
  `docs/source-map.md`.

## Rules

- No cast, non-null assertion, suppression, skipped test or allowlist entry.
  If a rule blocks you, report the line and the rule, and stop.
- No existing test is loosened. The counts that C6 moves are the only
  existing expectations to change.

## Done when

- `bun run check` and `bun run proofs` pass, and `bun run test` passes but for
  the five tests C7 names.
- The handoff gives the test for each counterexample, and for each of M10,
  M10b, M16, M16b, M45, M46 and M57 the test and the line where the fault is
  planted.
- It also gives the measured step maxima, the costs, and every departure from
  this task.
