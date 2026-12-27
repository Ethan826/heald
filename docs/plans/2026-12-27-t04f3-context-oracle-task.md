# T04f3: the exact context oracle

## Task

Write a test oracle that decides, for a lowered grammar, whether a lookahead can
follow a node, and whether it predicts a production. `check` (T04e) will report
conflicts, and each names lookaheads that two alternatives share. This oracle
confirms each one apart from the code that found it.

The meaning is `FollowSpec` and `PredictSpec` in
`proofs/heald/Heald/Mathlib.lean`. The owner decided on 2026-12-18
(`docs/backlog.md`, T04 decision 2) that K7 gets such an oracle, and that its
procedure is reviewed before it is built. The review is below.

Everything here is test code, in `test/oracle/`. Nothing in `src/` changes.

Read AGENTS.md; the design's sections 6.4, 6.6, 11.5 and 11.6;
`src/domain/Lowered.ts` and `src/domain/TerminalAlgebra.ts`;
`test/oracle/derive.ts`, `work.ts`, `batch.ts`, `span-support.ts`,
`lookahead-batches.ts` and `k14.test.ts`; task T04d2
(`docs/plans/2026-12-26-t04d2-hints-epsilon-task.md`), whose batches and
registrations this follows; and the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`, `test-first` and
`gate-integrity`.

## Input domain

- Finite lowered grammars whose node ids are distinct, over a lawful
  `TerminalAlgebra`: also with left recursion, unproductive and unreachable
  nodes, empty classes and choices, undefined targets and an absent start.
- Any node id, also one the grammar never names. A node id is its rule and
  path. Other fields never matter.
- Any token of the algebra, also `undefined`, and end of input.
- Grammars with repeated ids are outside the domain, as are casts and unlawful
  algebras. `check` refuses repeated ids first.

## Rulings (coordinator, 2026-12-27; settled)

### C1. Modules and contracts

| Module | Exports |
| --- | --- |
| `test/oracle/context.ts` | `contextOracle`, `ContextOracle`, `Context`, `hole` and the type `Marked` |
| `test/oracle/context-witness.ts` | `acceptsContext` |
| `test/oracle/rewriting.ts` | `rewriteContexts` |

```ts
interface Context<T> {
  /** The marked word, or none when it has more than `most` entries. */
  readonly word: (most: Natural) => Option.Option<ReadonlyArray<Marked<T>>>
}

interface ContextOracle<T, C> {
  readonly context: (node: NodeId, lookahead: Lookahead<T>) =>
    Option.Option<Context<T>>
  readonly predicts: (production: Production<C>, lookahead: Lookahead<T>) =>
    boolean
}

declare const contextOracle: <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
) => ContextOracle<T, C>

declare const acceptsContext: <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
  lookahead: Lookahead<T>, word: ReadonlyArray<Marked<T>>,
) => boolean

declare const rewriteContexts: <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  alphabet: ReadonlyArray<T>,
  limits: { readonly symbols: number; readonly forms: number },
) => {
  readonly closed: boolean
  readonly shows: (node: NodeId, lookahead: Lookahead<T>) => boolean
}
```

`Lookahead` is the tagged type of `src/domain/Refusal.ts`. End of input is never
an absent token, since `undefined` can be a token. `Marked<T>` tells the hole
from every token by a tag, and never by a value that a token could have. `most`
is at most 1,000,000. A larger one is outside the domain, since an array holds
fewer than 2^32 entries.

### C2. The procedure

1. Take the productions from `productions(lowered)`. `U` holds the start, every
   row's id and every node on a right-hand side. A row whose choice is empty has
   no production and is still in `U`. A node outside `U` has no context.
2. Add one production, `n -> hole`. The others stay, those of `n` too.
3. There are three states: 0 before the hole, 1 just after it, 2 after the
   lookahead. An ordinary terminal keeps 0 and 2. The hole leads from 0 to 1. A
   terminal that is the lookahead leads from 1 to 2. Nothing else moves.
4. For each node keep the pairs of states `(i, j)` such that it derives a word
   leading from `i` to `j`. A class gives `(0,0)` and `(2,2)` when the algebra
   has a witness for it, and `(1,2)` when the token is a member. An empty
   right-hand side gives `(0,0)`, `(1,1)` and `(2,2)`. A longer one composes its
   symbols from the left.
5. Begin with `(0,1)` at `n` alone. Each round adds what every production gives
   from the pairs of the round before. Stop after a round that adds nothing.
6. A token follows `n` when the start has `(0,2)`, and end of input when it has
   `(0,1)`.

Each of the `6·|U|` pairs is added at most once, and `(0,1)` at `n` is there at
the start, so `6·|U|` rounds are enough, with the last one that adds nothing.
The number of nodes is not a bound: C6 has a form of 13 rows that takes 24.

### C3. Predictions

For a production `p` add a start `probe -> mark p.rhs`, and ask step 6 about
`mark`. `probe` and `mark` are symbols of a kind of their own, told from a node
by a tag. So no node id can equal them, also none in a production that a caller
wrote and the grammar does not have. A token follows `mark` exactly when
the right-hand side derives a word that begins with it. End of input follows
`mark` exactly when the right-hand side derives the empty word.

`predicts(p, t)` holds when the right-hand side derives a word that begins with
`t`, or derives the empty word while `t` follows `p.node`. For end of input it
is the second part alone. That is `PredictSpec`.

`contextOracle` uses no function of `src/features/`, and neither do the other
two modules.

### C4. Words

A pair keeps the first way it was found, as links to the pairs it came from and
never as a joined list. On a chain of rules that each use the next one twice, a
word doubles with every rule: 25 rules gave one of four million tokens. Each
link also holds the length of its word, which stops growing at 1,000,001.
`word` gives none at once when that length is over `most`. Otherwise it walks
the links with a list of its own. No call chain grows with the grammar or the
word.

A pair whose word is empty holds no links, and joining an empty word to another
gives the other's links. So each join has two parts that are not empty, and a word of
`k` entries has `2k - 1` links. Without this the same chain over `pure` has a
word of one entry and millions of links.

### C5. Checking a word

`acceptsContext` shares nothing with the relation. It holds when:

- the word has exactly one hole;
- the hole is last for end of input. For a token, the next entry is a member of
  `algebra.only(token)`;
- `derive` accepts the whole word from the start, in the form with `n -> hole`
  added. In that form `n` becomes a choice of its old shape and the hole. The
  repetition of a `Star` leads back to `n` itself and not to the old shape, or
  valid words are refused. An `n` with no row gets one, with the hole alone.

### C6. Hand-written forms

Each row is a form and the exact answers for a node, for `a`, `b`, `c` and end
of input. The coordinator's prototype gives every answer below, and those to the
predictions. Eleven faults planted in it each fail a row, or the comparisons of
C7 for the two in `predicts`.

| Form | Node | Follows | Counterexample that must not pass |
| --- | --- | --- | --- |
| 13 times `a`, then `N b c`, `N` empty | `N` | `b` | any later token; a short search |
| `S = X b`, `X = N E`, `N = a`, `E` empty | `N` | `b` | only the own production read |
| `S = D N`, `D = ref D`, `N` empty | `N` | none | the left side unchecked |
| `S = E N`, `E` an empty class, `N` empty | `N` | none | an empty class passed |
| `S = N b D`, `D = ref D`, `N` empty | `N` | none | the rest after the lookahead unchecked |
| `S = N b`, `N = ref N` | `N` | `b` | the hole asked to be productive |
| `S = N N b`, `N = ref N` | `N` | none | both occurrences left |
| `S = N N`, `N = a` | `N` | `a`, end | the own productions of `N` dropped |
| `S = ref S` | `S` | end | the start forgotten |
| `S = N E`, `E` the class `{a, b}`, `N` empty | `N` | `a`, `b` | the class's own witness alone |
| `S = ref X`, no `X` | `X` | end | an undefined node refused |
| the same | `Z` | none | an unknown node taken as reached |
| `S = a`, `N` empty and named by no rule | `N` | none | reach ignored |
| `S = a`, `N` a choice of nothing, named by no rule | `N` | none | a failure where a row has no production, which the prototype had. A row silently left out of `U` gives the same answer |
| `S = many N`, `N = a` | `N` | `a`, end | the repetition dropped |
| `S = R b`, `R = many N`, `N = a` | `N` | `a`, `b` | the same |
| the same | `R` | `b` | the whole repetition refused as the hole. It does not show that the repetition is there |
| `S = R b`, `R = many N`, `N = ref N` | `N` | `b` | the same |
| `S = many X`, no `X` | `X` | end | the same |
| `T1` to `T10`, each a reference to the next, `T10` empty or `T1 H`, `S = ref T1` | `H` | end | rounds stopped at the number of nodes |
| the start has no row, `A` empty | the start | end | an absent start refused |
| `S = N E`, `N` empty, `E = a`, asked with new ids that have a field more | `N` | `a` | ids by identity |
| the same, asked for `N` with a path | that id | none | ids by rule alone |
| `S = N E`, `E` the class of the token `undefined`, `N` empty | `N` | that token, and not end | an absent token read as end of input |

Also by hand:

- `acceptsContext` takes `a hole` and `hole` for `S = many a` at `S` with end of
  input, and `hole` for `S = ref X` at `X`. For `S = N E` with `N` empty and
  `E = a` it takes `hole a` at `N` and refuses `a`. For `S = ref N` it takes
  `hole` with end of input and refuses the empty word. In both the grammar
  derives the word without the hole. Each other refusal differs from an accepted
  word in one condition alone: two holes where the grammar derives both, a next
  token that the grammar derives and that is not the lookahead, a token after
  the hole for end of input that the grammar derives, and a right hole in a word
  that it does not derive.
- A token of the right kind with another payload follows `N` there, and is the
  very object in the word.
- With 60 rules that each use the next one twice, before `a`, the context of
  the node in front is found, and `word` gives none for 12. Over `pure` in place
  of `a` the word is the hole alone. The walk visits no link in the first case
  and one in the second, counted by `countStep`.
- For the word `a a hole`, `word` gives it for 3 and none for 2, and the same
  again when asked again.
- `predicts`, for `S = a | A b`, `A` empty or `c`: the first alternative by `a`
  alone, the second by `b` and `c`, the empty one of `A` by `b` alone. For
  `S = ref N`, `N` empty, both by end of input alone. An unreachable `A = pure`
  is predicted by nothing, and an unreachable `A = b` by `b`, as `PredictSpec`
  has it. `P = B D` with `B = b` and `D = ref D` is predicted by nothing. So is a
  production, written by the test, whose right-hand side is a node that the
  grammar never names.
- `rewriteContexts`: with a limit of three symbols `S = a a a` is closed and
  `S = a a a a` is not. With a limit on forms equal to the number of forms the
  grammar is closed, and with one less it is not. Two ways to one form add it
  once. A node between two others is rewritten while they stand. The test
  counts the steps of both new modules on one small form each, and pins them.

### C7. The generated runs

One new file, `test/oracle/o4.test.ts`, under the fast and the Node commands.

`O4 E` on all 168,510 grammars of family E, width 1,000, and `O4 R` on all 2,000
of family R, width 200. On each row's id and each production, for each kind's
sample and for end of input:

- `acceptsContext` takes the word of every context, with 12 as `most`. No word
  is longer.
- Each context is in `followTable`, and each prediction is in what
  `firstSeq`, `seqNullable` and `followTable` give for the production.
- Where every node is productive the two are equal. A1, A3, A4 and A5 prove
  these tables for the Lean definitions there, on closed forms. Elsewhere the
  tables can hold more.

`O4 rewriting` on the fixed sample of family E, 10,914 grammars, width 200. It
rewrites sentential forms directly from `[start]`, breadth first: each position
from the left, each production in order, each kind in order where a class comes
in. A form longer than six symbols is cut, and so is a new one once 3,000 are
known. The grammar is closed if nothing was cut. A form with exactly one node
shows a context: that node, followed by the next kind, or by the end. Two forms
are one when they agree symbol by symbol, nodes by rule and path and tokens by
kind. The alphabet is each kind's sample, as for `O4 E`.

The questions are each row's id with each sample and end of input. `Shown` counts
those that rewriting shows, and the oracle must find each. `Confirmed negatives`
counts the others on a closed grammar, and the oracle must find none. `Open`
counts the others elsewhere, about which rewriting says nothing.

The totals to pin, from the coordinator's trial. Report a difference; do not
adjust to it.

| Family | Grammars | All productive | Questions on contexts | Contexts | Questions on predictions | Predictions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| E | 168,510 | 79,868 | 2,881,710 | 618,624 | 3,199,437 | 806,196 |
| R | 2,000 | 410 | 109,415 | 16,769 | 127,870 | 26,623 |

| `O4 rewriting` | Grammars | Closed | Shown | Confirmed negatives | Open |
| --- | ---: | ---: | ---: | ---: | ---: |
| sample of E | 10,914 | 7,120 | 39,074 | 94,307 | 49,991 |

That is 169 + 10 + 55 batches and the closing tests `O4 E totals`,
`O4 R totals` and `O4 rewriting totals`, so the Node command expects
1,406 + 237 = 1,643 names. The same six files change as in T04d2's C6, each list
by hand: `test/suite-selection.ts`, `test/oracle/populations.ts`,
`test/suite-registration.ts` with `isBatch`, `test/oracle/limits.ts`,
`test/suite-batches.test.ts` and `test/suite-counts.test.ts`.

Count one step for each two pairs that composition tries to join, each link that
`word` visits, and each form taken from the rewriting's list. `derive` counts its own. The limits come from
the measured maxima, rounded as the others are.

### C8. The comparisons can fail

Every check of C7 has a planted wrong result that it rejects, first by itself
and then after right ones, with the message that gives the case, the node or
production, and the lookahead:

- a word that `acceptsContext` refuses, and one that is too long;
- a context that the table lacks, and one missing on a grammar whose nodes are
  all productive;
- a prediction that the tables lack, and one missing there;
- a context shown by rewriting that the oracle lacks, and one that the oracle
  has on a closed grammar and rewriting does not show;
- on a grammar that is not closed, or not all productive, a missing one passes.

T04d2's first tests left such gaps, and its review found eleven faults that
passed. The coordinator plants a fault in each check here after the handoff.

### C9. Test first

Write each test before the code it covers, against typed placeholders, so that
it fails on its assertion, and give those failing runs in the handoff. The
handoff names the tests that cannot fail first.

In Codex's sandbox the tests of `bun run test` run under Node. It fails exactly
the five tests of `test/ci-workflow.test.ts`, with
`ReferenceError: Bun is not defined`, and so never starts its second command
(`docs/backlog.md`). Do not work around them or mark the work incomplete for
them. Run `bun run test:node` as well, on its own. It must pass. CI gives the
evidence under Bun. The coordinator sets `ELAN_HOME` and confirms before the
launch that Lean answers.

## The source of the procedure

Cutting a context-free grammar by a finite automaton is the construction of
Bar-Hillel, Perles and Shamir (1961), checked in
`docs/references/parsing-sources.md`, entry 20. The pairs of C2 are its triples
`(i, node, j)` that derive some word. That such triples are found by adding facts
until none is new is the usual test for productive symbols, as in the design's
6.5. The marked occurrence, the automaton of three states and the probe of C3 are
this project's own, and the review below covers them.

## The review of the procedure

The coordinator wrote the procedure as a prototype on 2026-12-27, and an
independent reviewer looked for a false statement. It found no wrong answer of
the procedure. What it found in the prototype and the evidence is settled above:

- An absent token stood for end of input, so the token `undefined` was not
  answered (C1). The hole was a string that a token could be (C1).
- The check of a word passed one with no hole, and refused valid words at a
  repetition and at an undefined node (C5).
- Words were joined in every round and doubled in length with each rule (C4).
- Rewriting never closes on a grammar with a repetition that is reached. Dropping
  the repetition passed the random forms and the hand-written ones. C6 has five
  rows for it, and C7 compares with the tables.
- The tables have no row for an undefined node. C7 asks about rows alone, and
  C6 covers the others.
- The probe of C3 is the reviewer's idea.

| Claim | Backing |
| --- | --- |
| A context found is real | induction on the round in which a pair is added; every word checked by `derive` |
| A context not found does not exist | induction on the marked derivation, whose path splits at each symbol; closed rewriting; the tables where every node is productive; 774 random forms, 693 with an unproductive node and 339 with a repetition, by a second method that splits the grammar in two copies |
| `6·|U|` rounds are enough | each round but the last adds a pair |
| The same input gives the same word | the order of productions, states and kinds is fixed |

A negative answer about a repetition beside an unproductive node rests on the
argument, the hand-written rows and the second method, which uses `followTable`.

## Task review

Codex reviewed the first version at `2a45421` (`my5h9rj2-kfkdzz`). It gave the
same totals as C7's from its own checks, and found no fault in the procedure.
- F1: `most` has a bound.
- F2: `probe` and `mark` are no node ids, so nothing can equal them.
- F3: empty words hold no links, links hold lengths, and a test counts the links
  a walk visits.
- F4: two rows say what they show and what they do not.
- F5: the refusals start from words the grammar derives, and rows are added.
- F6: `rewriteContexts` has a contract, its counts are defined, and its limits
  and both step counts have tests.
- F7: the coordinator gives Codex a Lean that answers, as for every task (C9).
- F8: the construction has its source, in the references.

## Not here

- `check`, K7 and the conflicts (T04e). There the oracle confirms each shared
  lookahead for both alternatives, over every kind of the alphabet, and that no
  shared one is left out.
- Any change to `src/`, `proofs/`, the design, AGENTS.md, vendored files or lint
  configuration.

## Rules

- No cast, non-null assertion, suppression, skipped test or allowlist entry.
  If a rule blocks you, report the line and the rule, and stop.
- No existing test is loosened. The registrations and counts of C7 are the only
  existing expectations to change.

## Done when

- `bun run check`, `bun run proofs` and `bun run test:node` pass, and
  `bun run test` passes but for the five tests C9 names.
- The handoff gives the test for each counterexample of C6 and each planted
  result of C8, the measured step maxima, the cost of each function with the
  measure that decreases, and every departure from this task.
