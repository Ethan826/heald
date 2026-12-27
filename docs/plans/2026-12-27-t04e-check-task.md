# T04e: prediction, conflicts and `check`

## Task

Write `predict`, `conflictKind`, `conflictsOf` and `check` in
`src/features/check.ts`. `check` takes a grammar and gives either every refusal
of the first stage that has any, or a `Checked` grammar that a parser can run.
It completes the analysis.

The functions transcribe the last four definitions of Statement block 9 in
`proofs/heald/Heald/Analysis.lean`. Lean decides the order and content of every
refusal.

Read AGENTS.md; the design's sections 5.2, 5.3, 6.4, 6.6, 6.8, 6.9, 10's
introduction, 10.5, 11.2, 11.5, 11.6, 14.1, 14.2 and 15; `src/domain/Refusal.ts`,
`Rules.ts`, `Owner.ts`, `Lowered.ts` and `Checked.ts`; every module of
`src/features/`; `test/oracle/context.ts`, `k14.test.ts`, `o4-generated.ts`,
`source.ts`, `reachability.ts` and `productive-search.ts`; the grammars in
`test/catalog/`; tasks T04d2 and T04f3 in `docs/plans/`, whose code, batches and
registrations this follows; and the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`, `decision-core-architecture`,
`test-first` and `gate-integrity`.

### What has been measured

On 2026-12-27 the coordinator wrote the Lean text in TypeScript over the landed
analyses and ran it on every generated grammar. All comparisons of C7 agreed, and
every hand-written case below gave the answer stated.

| Nodes, play grammar without a conflict | `check` | FOLLOW alone |
| ---: | ---: | ---: |
| 1,640 | 1.9 s | 1.1 s |
| 3,570 | 6.3 s | 3.8 s |

FOLLOW works out every production again in each round, 182 of them on the larger
grammar. The Retrosheet spike decides what to do about that (`docs/backlog.md`).
This task leaves the analyses as they are.

## Input domain

- Any finite rule set from `define` or `fromList`, over a lawful
  `TerminalAlgebra`: also with a name defined twice, a reference to
  no rule or to another set's, an undefined start or no rules, recursion, empty
  choices and empty classes.
- `conflictsOf` takes any finite lowered grammar, also one that `check` would
  refuse earlier. `predict` and `conflictKind` take productions of any length.
- `predict` and `conflictKind` are given pure, total tests, which need not be
  the grammar's own.
- A node id is its rule and path. Other fields never matter.
- Casts, patched built-ins, sparse arrays, mutation during the analysis and
  unlawful algebras are outside the domain. So is a grammar whose lowered form or
  list of refusals does not fit in one array, as for `lower`
  (`docs/design-deltas.md`, row 15). A choice of 92,683 equal alternatives is
  one. The TSDoc of `check` and `conflictsOf` says so.

## Rulings (coordinator, 2026-12-27; settled)

### C1. Module and contracts

```ts
declare const predict: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  tests: {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
    readonly follow: (node: NodeId) => Lookaheads<C>
  },
  production: Production<C>,
) => Lookaheads<C>

declare const conflictKind: <T, C>(
  algebra: TerminalAlgebra<T, C>,
  tests: {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
  },
  left: Production<C>, right: Production<C>,
) => ConflictKind

declare const conflictsOf: <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
) => ReadonlyArray<Refusal<T, C>>

declare const check: <T, C, A>(
  algebra: TerminalAlgebra<T, C>, source: RuleSet<T, C, unknown, A>,
) => Result.Result<
  Checked<T, C, A>, Arr.NonEmptyReadonlyArray<Refusal<T, C>>
>
```

Each has a TSDoc `@mirrors` tag naming its counterpart in `Heald`. A helper with
no Lean counterpart is local to the function that uses it. If the module passes
250 lines, put `predict`, `conflictKind` and `conflictsOf` in
`src/features/conflicts.ts`, and name the split in the handoff for T07's
inventory. `check` never throws.

### C2. Prediction and kind

`predict` gives the FIRST class of the right-hand side, without end of input. If
the right-hand side is nullable it joins the FOLLOW class of the production's
node, and takes its end-of-input flag.

`conflictKind` gives follow/follow when both right-hand sides are nullable, and
first/first when neither is. When one is, it gives first/first if their FIRST
classes share a token, and first/follow if not.

### C3. Conflicts

For each row in order, take its productions by `shapeProductions`, and each pair
of them with the left index below the right, by left index and then right.
Intersect the two predict sets. A pair is a conflict when the class is not empty
or both end-of-input flags are set. It holds the row's id, both indices, the
kind, the whole intersection, a witness, and the hint of `factorHint`.

The witness is end of input when the shared flag is set. Otherwise it is
`algebra.witness` of the shared class, and when that is none the pair is no
conflict. So no assertion is needed.

Read the tables through `indexTable`, built once. Repeated ids each give their
own row's conflicts, as in Lean, while `factorHint` reads the first row with the
id.

### C4. Stage 1: names

In this order, and all of them:

1. `DuplicateRule` for each name that occurs twice or more, by first occurrence,
   with every position. Lean gives the name alone. The positions are the
   Domain's addition.
2. `UndefinedRule` for each `Ref` whose rule `source.lookup` does not find, in
   row order, with the reference's own id as the site.
3. `ForeignReference` for each `Ref` whose owner is not the rule set's, by
   `Owner.same`, in row order. One reference can be in both lists.
4. `UndefinedStart` when `source.lookup` does not find the start.

Scan every rule, also one that a duplicate hides or that nothing reaches.

### C5. Stage 2: structure

Only when stage 1 is empty, in this order, and all of them:

1. `Nonproductive` for each node that is not productive and is a rule's root or
   has a productive parent, in row order. The parent has the same rule and the
   path without its last step.
2. `UnreachableRule` for each rule whose root is not reachable, in rule order.
3. `LeftRecursion` for each cycle of `leftCycles`, in its order.

### C6. Stage 3, success, and freezing

Only when stage 2 is empty, the refusals are those of `conflictsOf`. If there are
none, `check` gives `makeChecked` of the source, the algebra, the lowered form
and the tables `nullableTable`, `firstTable`, `itemsTable` and `epsilonTable`.
`check` runs no action of the grammar and resolves no reference. A stage that has
refusals ends the work: no later analysis runs.

The seven fields of the landed `Checked` are what this gives. The design's 6.9
also speaks of a map from FIRST to the alternative. Neither the Lean `Checked` nor
the TypeScript one has it, since Lean's `expand` searches the alternatives by
their FIRST entries. The coordinator adds a row for that to
`docs/design-deltas.md` at the landing.

Freeze every new list and record in a refusal and in what `predict` gives. That
means the list of refusals, each refusal, its positions, its shared set and its
witness. Everything taken from the input or from an analysis is kept as the very
object: ids, cycles, hints, classes, tokens. `predict` never freezes the FOLLOW
entry it was given. `makeChecked` copies ids and
containers of its own, as it does now. Effect's `Result` around the answer stays
as Effect made it. Never freeze a caller's value or Effect's shared `None`. No call chain grows with a grammar. Give the cost of
each function in the handoff, with the measure that decreases.

### C7. The generated runs

One new file, `test/oracle/k7.test.ts`, with its comparisons beside it, under the
fast and the Node commands: `K7 E` on all 168,510 grammars of family E, width
1,000, and `K7 R` on all 2,000 of family R, width 200. On each grammar:

- The refusals of stages 1 and 2 equal, in order, a list the test makes itself:
  undefined and foreign references read from the shapes, nonproductive nodes by
  `productiveSearch`, unreachable rules by `shapeGraph`, and the cycles of
  `leftCycles`, which K8 checks. Where that list is empty, `check` passes both
  stages.
- `conflictsOf` runs on the lowered form whatever
  `check` says of it, since few generated grammars reach stage 3. For each pair
  of alternatives, each kind's sample and end of input, a lookahead that
  `contextOracle(...).predicts` gives for both is in the shared set. Where every
  node is productive nothing else is.
- On every form, productive or not, each conflict names a row of the form and two
  indices of its productions, the left below the right. No pair comes twice, the
  shared set is never empty, and the list is in row order and then index order.
  Where every node is productive the pairs are exactly those with a shared
  lookahead.
- The kind of a conflict follows from which right-hand sides derive
  the empty word, by `derive`, and from whether their `syntacticFirst` sets meet.
  The witness is in the shared set, and is end of input when that is shared. The
  hint is what `factorHint` gives, which K14 checks.
- Where stages 1 and 2 are empty, `check` refuses with exactly the
  list of `conflictsOf`, or succeeds when that is empty.
- On each grammar that reaches stage 3, for every word of the family's
  samples through length 5 for E and 4 for R, `prepareSource` counts the
  derivation trees of the start. No word is skipped, also after one with two
  trees. An accepted grammar gives none more than one. On
  a grammar refused for a conflict the test counts those with a word that has two
  or more, which shows that the count can tell.
- On each accepted grammar the four tables have one row
  for each lowered node, in order. Every node on a right-hand side, and the
  start, has a row (K4c). Each row's empty tree is the one tree the source oracle
  gives for the empty word at that node, and there is none where it gives none
  (K14a).

The totals to pin, from the coordinator's trial. Report a difference; do not
adjust to it.

| Family | Undefined | Foreign | Nonproductive | Unreachable | Cycles |
| --- | ---: | ---: | ---: | ---: | ---: |
| E | 122 | 100,162 | 53,034 | 72,520 | 44,733 |
| R | 518 | 127 | 2,034 | 1,372 | 1,456 |

The last three count only grammars that pass stage 1. No generated grammar has a
duplicate rule or an undefined start, so only the hand-written tests cover them.

| `conflictsOf`, every form | Pairs | Questions | Shared | Conflicts | First/first | First/follow | Follow/follow | Hints | End as witness |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| E | 155,990 | 467,970 | 71,894 | 64,474 | 23,391 | 3,325 | 37,758 | 3,375 | 36,990 |
| R | 10,186 | 50,930 | 4,593 | 2,769 | 793 | 309 | 1,667 | 49 | 1,586 |

`Shared` counts the questions where the oracle says that both alternatives are
predicted. 79,868 grammars of E and 410 of R have every node productive.

| `check` | Stage 1 | Stage 2 | Stage 3 | Accepted | Conflicts at stage 3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| E | 80,649 | 82,380 | 1,448 | 4,033 | 1,513 |
| R | 520 | 1,326 | 15 | 139 | 26 |

| Accepted | Words, accepted grammars alone | Members | Rows | Empty trees | Refused, with two trees for a word |
| --- | ---: | ---: | ---: | ---: | ---: |
| E | 254,079 | 26,830 | 22,197 | 9,343 | 1,301 of 1,448 |
| R | 47,399 | 1,948 | 469 | 228 | 11 of 15 |

With the refused ones, 345,303 words of E and 52,514 of R are counted.

That is 179 batches and the closing tests `K7 E totals` and `K7 R totals`, so the
Node command expects 1,643 + 181 = 1,824 names. The six files of T04f3's C7
change in the same way, each list by hand. The 1,824 are batches and closing
tests. Every other new test file goes into the first list of
`test/suite-selection.ts` too, or its gate fails. Count one step for each question on a
pair, each row compared and each word whose trees are counted. The landed
oracles count their own. The limits come from the measured maxima.

### C8. The comparisons can fail

Each check of C7 has a planted wrong result that it rejects, first by itself and
then after right ones, with a message that gives the case, the row or pair, and
what was expected: a refusal missing, added, or out of order in each of the first
two stages; a conflict missing, added, or out of order; a shared lookahead
missing or added; each wrong kind; a witness outside the set, and a token where
end of input is shared; another hint; a stage 3 list that is not that of
`conflictsOf`; a success where a conflict is due; a refusal where all three lists
are empty; a second tree for an accepted
grammar; a table with a row missing, added or moved; a node without a row; an
empty tree missing, added or wrong. On a form with an unproductive node an extra
shared lookahead passes, and so does a pair that has one. A pair twice, one with
its indices swapped, one that names no production, and one with an empty shared
set fail there too.

T04d2's and T04f3's first tests each left about ten such faults uncaught, most of
them in the comparisons. The coordinator plants a fault in each check here.

### C9. One repair in the context oracle

`predicts` in `test/oracle/context.ts` puts the pairs of the probe into a map and
reads them back at once. Use the pairs directly, and drop what then has no use.
No answer changes, and no step count.

### C10. Test first

Write each test before the code it covers, against typed placeholders, so that it
fails on its assertion, and give those failing runs in the handoff for every test
file. The handoff names the tests that cannot fail first. A signature test fails in
`bun run check` and not at run time, and C9 has no failing run, since nothing
changes.

In Codex's sandbox the tests of `bun run test` run under Node. It fails exactly
the five tests of `test/ci-workflow.test.ts`, with
`ReferenceError: Bun is not defined`, and so never starts its second command
(`docs/backlog.md`). Do not work around them or mark the work incomplete for
them. Run `bun run test:node` as well, on its own. It must pass. CI gives the
evidence under Bun. The coordinator sets `ELAN_HOME` and confirms before the
launch that Lean answers.

## Tests

Expected values are written by hand, before the code runs on them. Each compares
the whole list of refusals, with every field.

### Names and structure

| Fact | Counterexample that must not pass |
| --- | --- |
| R1: rules `T, S, S, T, T` give `T` at 0, 3, 4 and then `S` at 1, 2. | order by name or by second occurrence; a third position lost |
| R2: `S = ref X` gives `X` at `S`. K4c: `S = many(ref X)` gives `X` at `S/0`, and nothing of stage 2. | the target as the site |
| R3: the start `T` with a rule `S` alone gives `T`. No rules and the start `S` give `S`. | the first rule taken as the start |
| K18, R8: a first set has `x = pure(0)` and `y = map(ref x, v => v + 1)`. A second has `x = as(a, 1)` and as its start the first set's `ref x`: `x` at `start`. With the first set's body of `y`: `x` at `start/0`. | M50; names compared; roots alone read |
| Without `x` in the second set the same reference gives `UndefinedRule`, then `ForeignReference`. | one list for both |
| Each of the 15 combinations of R1, R2, R8 and R3 gives its whole list in C4's order, with two sites of R2 around one of R8. A reference in a rule that a duplicate hides is reported. | the first refusal alone; sites mixed by row |
| R4: `S = oneOf(a, oneOf())` gives `S/1`. `S = oneOf(a, zip(fail, fail))` gives `S/1` alone. `S = oneOf(a, ref D)`, `D = ref D` gives `S/1`, `D` and the cycle at `D`. | every nested node; a rule's root left out |
| R5: rules `W, S, V, U` with `S = ref V` as the start give `W`, then `U`. | reach from the first rule; order by name |
| R6: `S = oneOf(zip(ref A, zip(ref S, x)), y)`, `A = pure(0)` gives `S, S/0, S/0/1, S/0/1/0`. With the alternatives swapped the paths go under `S/1`. `many(pure(0))` gives `S`. Two groups, led by `T` and then by `S`, give two cycles in that order. | a nullable part not passed; one cycle alone |
| Each of the 7 combinations of R4, R5 and R6 gives its whole list in C5's order. | a stop after the first kind |
| `S = oneOf(a, a, oneOf(), ref X)` gives the undefined `X` alone. Without that alternative it gives `S/2` alone. Without `oneOf()` too, it gives the conflict. | stages joined or swapped |
| Those three run over an algebra that counts its calls. The first calls nothing. The second calls `witness` alone, and never `union`, `intersection` or `equivalence`. The third calls all four. | a later stage computed and thrown away |

### Prediction and conflicts

| Fact | Counterexample that must not pass |
| --- | --- |
| `predict`: an empty right-hand side gives FOLLOW with its flag. One that is not nullable gives FIRST alone, though FOLLOW has more. A nullable one with a FIRST class gives both. For `X Y c Z`, with `X` and `Y` nullable, FIRST classes `{a}`, `{b}` and `{d}` for `X`, `Y`, `Z` and FOLLOW `{e}`, it gives `{a, b, c}`. The given tests are used, and not the grammar's. A right-hand side of 100,000 nullable symbols is read without a deep stack, under Bun and Node. | M47; FOLLOW always joined; the flag lost |
| `conflictKind`: the four cases, each mixed one in both orders. Two nullable right-hand sides whose FIRST classes meet give follow/follow. | M48; nullability alone |
| K9: `oneOf(pure(1), pure(2))` gives `S (0,1)`, follow/follow, an empty class with end of input, end of input as witness, no hint. | M7, M47 |
| K9: `oneOf(a, optional(a))` gives first/first on `a`, no hint. | M48 |
| `S = zip(ref A, a)`, `A = oneOf(a, pure(0))` gives `A (0,1)`, first/follow on `a`. | first/first for every mixed pair |
| `S = zip(oneOf(pure(1), pure(2)), optional(a))` gives `S/0`, follow/follow, with `a` and end of input shared and end of input as witness. | one of the two alone |
| `zip(many(a), a)` gives `S/0 (0,1)`, first/follow on `a`. | explicit choices alone |
| `oneOf([ab], [bc], [abc], zip(x, oneOf(y, y)))` gives `(0,1)` on `b`, `(0,2)` on `ab`, `(1,2)` on `bc`, and then `S/3/1 (0,1)` on `y` with the hint `{y}`. | neighbors alone; the first conflict alone |
| `oneOf(a, b, b, a)` gives `(0,3)` and then `(1,2)`. | pairs by right index first |
| A choice with an empty class and `a`, `a` gives the pair of the two `a` alone. | an empty class in conflict |
| K3: with `kinds` whose order is not alphabetical, the witness of two shared kinds is the sample of the first in that order, the very object. With `representatives`, `[a, b1]` against `[b2]`, where `b1` and `b2` are equal but distinct, the witness is `b1`, the very object. | the first token of an alternative; the intersection turned round; a class compared by identity |
| K15: 14.1's `play` gives `(1,2)`, first/first on `K`, hint `{K}`. Its factored form is accepted. | the hint by filtered position |
| K15: `ref A` against `ref B`, both `a`, gives first/first on `a`, no hint. `zip(ref A, x)` against `zip(ref A, y)` gives the hint `A`. | M10 |
| K15: a labeled `K x` against `K y` gives the hint `{K}`. `[ab]` against `[bc]` gives `b` and no hint. | M45; overlap as equality |
| K15: with `A = pure(0)`, `ref A` before `pure(1)` against `pure(2)` gives follow/follow on end of input, no hint. `A c` against `A c d` gives first/first on `c`, no hint. | M10b |
| Seven terminals `p`, then `zip(oneOf(a, pure(0)), a)`: first/follow on `a` at the choice. `a` and seven `q`, then `x` against `y`: first/first on `a`. | a search by short words |
| On a raw form with two rows `S`, a choice of two `{a}` and then of two `{b}`, `conflictsOf` gives `(0,1)` on `a` and then `(0,1)` on `b`. Both hints are `{a}`, since the hint reads the first row. | rows found by id; a hint from the second row |

### Success

| Fact | Counterexample that must not pass |
| --- | --- |
| `S -> a R`, `R -> ε \| b` and the grammar of 14.2 are accepted. All four tables equal ones written by hand, or landed ones in `test/catalog/`. Source and algebra are the very objects given. | two tables swapped; the grammar rebuilt |
| `expectTypeOf`: the exact result for `define` with mixed rule types and for `fromList`, and the four signatures. | the start's type lost |
| On every accepted grammar of `test/catalog/` (the factored `play`, `numbers`, `optionalTail`, `recursive`) each row's empty tree is the one tree of `prepareSource` for the empty word there (K14a): 5 of 27 rows, 5 of 19, 3 of 6 and 4 of 12. The sharing grammar has its own test below, since its trees written out have four million nodes. | a tree at another row |
| Actions on a terminal, a map, a sequence and a repetition are never called, on an accepted grammar and on one refused in each stage. Neither is the resolver of a reference made by `refNode`, nor the rule set's `root`. | an action run, or a reference followed, while analyzing |
| K14b: the sharing grammar is accepted, with 61 rows and 61 tree objects from all rows, and 61 from `A20`. | a tree copied |
| K20: after `check`, the caller's record, list and kept pair are changed in three runs. The source's lookup, the tables and a new `check` still describe the first grammar. | a grammar read again from the caller |
| K20: on a fresh result for each write, `Reflect.set` is false and nothing changes for `algebra`, `lowered`, each table, an element of the node list, a pair of the FIRST table, and the class in such a pair. A writable copy of the same form takes each write. `source` is a getter and refuses a write even without a freeze, so its row proves nothing about M77 and says so. | M77 at the six data fields |
| Every list, refusal and part of one that `check` made is frozen, for each of the eight kinds of refusal. A caller's token, class, rule list and the FOLLOW entry given to `predict` stay writable. | one freeze missing; a caller's value frozen |

M78 cannot be seen through `check`, because the analyses already freeze all that
they give. The coordinator tried it: with `makeChecked` freezing the outer object
alone, nothing in the result of `check` is writable, so the writes inside it are
refused either way. The landed
`test/domain/checked.test.ts` and `checked-snapshots.test.ts` catch it, with
eight failures. No test here may claim it.

## Task review

Codex reviewed the first version at `e68816a` (`my5nxxmr-8n0hd9`). It found no
fault in C2 to C5.
- F1: a form or a list that does not fit in one array is outside the domain.
- F2: C6 says which objects are frozen and which ids are kept.
- F3 to F6: names in reverse order, four alternatives, longer right-hand sides,
  repeated ids with different conflicts, and a witness that only the
  intersection gives.
- F7: an algebra that counts its calls shows that later stages do not run, and
  rows are added for resolvers, depth and an empty class.
- F8: the writes of K20 are named, and the getter is set apart.
- F9: the accepted grammars of the catalog get K14a's comparison.
- F10: both counts of words are given.
- F11: what holds of every conflict is checked on every form.
- F12: ordinary test files are registered too.
- F13: the coordinator plants M77.
- F14: C6 says why there is no map from FIRST to the alternative.

## Not here

- The parser and evaluator (T06), rendered messages (rendering), the wire format
  (T05), the correspondence gate (T07), and the public facade (T09).
- Any change to `proofs/`, the design, AGENTS.md, vendored files or lint
  configuration, or to an existing module of `src/`. `docs/source-map.md` gets
  its rows.

## Rules

- No cast, non-null assertion, suppression, skipped test or allowlist entry.
  If a rule blocks you, report the line and the rule, and stop.
- No existing test is loosened. The registrations and counts of C7 are the only
  existing expectations to change.

## Done when

- `bun run check`, `bun run proofs` and `bun run test:node` pass, and
  `bun run test` passes but for the five tests C10 names.
- The handoff gives the test for each counterexample and each planted result of
  C8, and for each of M7, M47, M48 and M50 the test and the line where the fault is
  planted. M77 lies in `src/domain/Checked.ts`, which this task does not change.
  Name the test meant for it. The coordinator plants it in a copy.
- It also gives the measured step maxima, the costs, and every departure from
  this task.
