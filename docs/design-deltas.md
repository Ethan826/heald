# Design deltas

The design, `docs/plans/2026-12-13-heald-design.md`, is the approved
text and does not change except by the owner. The landed code departs
from it in the places below, each decided at the time and recorded in a
landing note. This table is the one place that lists them all, so a
task brief can cite rows here in place of reconstructing the deltas
from the landing record. The records commit of a landing that adds a
departure adds its row. A row changes what the code does; it never
changes what an approved Lean statement means, which goes back to the
owner (design, section 10).

| # | Delta | Decided | Design sections touched |
| --- | --- | --- | --- |
| 1 | `Grammar<T, C, A>` has the class type as a parameter, and `Rules.define<T, C, R>()(build, start)` has two calls | owner, 2026-12-16 and 2026-12-17 (T03a) | 5.1, 5.2, 12 |
| 2 | A rule set's `root` gives the start rule at its own type, and `lookup` is a property of the rule set; both work when taken from the object | T03a | 5.2, 10's helper table |
| 3 | A record resolver gives `none` for a name that is not its own key | T03a | 5.2 |
| 4 | `Owner` has a private brand, and the derived combinators live in their own module, `src/domain/Derived.ts` | T03a | 5.2, 12 |
| 5 | `kinds` takes a record `samples` with a token for each kind, in place of the function `sample`, and returns a `Result` that lists every fault | owner, 2026-12-17 (T03b) | 5.3 |
| 6 | Class values are built only by their module; both class types have a private field and are exported as types only | T03b | 5.3 |
| 7 | Equivalent classes of `representatives` may differ in witness, since they may list their tokens in other orders | T03b | 5.3 |
| 8 | Every index, path element and position is a `Natural`, built only from `zero` by `succ` (`src/domain/Natural.ts`) | T03c | 5.5, 12 |
| 9 | `Refusal<T, C>` takes the token type, so R7 holds the concrete witness; `check`'s result type changes with it | T03c | 6.6, 6.8 |
| 10 | Lowered shapes hold no functions; values are computed from the typed source grammar | T03c | 5.5, 10.3 |
| 11 | `Checked` holds the terminal algebra as a seventh field, since the public `parse` takes none and `firstOf` needs the empty class | T03d | 6.9, 10.5 |
| 12 | `makeChecked` copies and freezes every container; kept by identity: the rule set; the algebra; classes; epsilon trees. It never freezes Effect's shared `None`, and epsilon trees must be built by `Tree.ts` | T03d | 5.2 |
| 13 | Character helpers that can refuse their argument return a `Result`, composed with Effect's `Result.all` and `Result.gen` | owner, 2026-12-18 (T08a) | 9.4 |
| 14 | `positionAt` returns `none` past the end of the text and past a lone surrogate | T08b | 9.2 |
| 15 | The lowering is a loop over an explicit work list; a sparse array, and a grammar too large to unfold into one array, are outside the domain and stated in TSDoc, with no refusal | T04a1 | 5.5, 7.7 |
| 16 | A Features function that mirrors a Lean definition may exceed the declaration budget as far as its local helpers need, since design 11.2 allows no other top-level function there; its TSDoc says so. M1 splits into M1a and M1b for T07's inventory | T04a1 | 15.3 |
| 17 | `indexTable` (`src/domain/Checked.ts`) answers as `valueAt` does and is tested equal, and the analyses read each round through it; the design's section 10 records it. I1, which P-b2 added to section 10 and proved, shows that reading one bucket answers as the whole table does. That the code builds such buckets rests on reading it | owner, 2026-12-25 (T04b) | 10's introduction |
| 18 | Tables are searched from the front, as Lean's are, through `valueAt`; the hash-lookup cost model of 7.6 is met by delta 17, and T06 measures the parser with it | T03d | 6.9, 7.6 |
| 19 | Modules the map of section 12 does not list: `src/domain/Derived.ts`, `src/domain/Natural.ts`, `src/domain/Owner.ts`, `src/format/codePoint.ts`, `src/format/balanced.ts`, `src/format/sortedSearch.ts`. Their design targets are in `docs/source-map.md` | T03a to T08c | 12 |
| 20 | Additions owed to the correspondence gate's exclusion list at T07, for the owner's approval: the Lowered and Natural builders with their private helpers (T03c's list); the `PersistentStack` statics; `Checked.make`; the `source` getter; the freezing helpers (T03d's list); `itemEquivalence` in `src/domain/Diagnostic.ts`, which `unionExpected` and the items share (T04d1) | T03c, T03d, T04d1 | 11.2 |
| 21 | `followTable` gives each row its contributions by the position of the first row with that id, found once through `indexTable`. Lean compares every contribution with every row in every round. K5 and K6 test the result | T04c | 6.4, 10.5 |
| 22 | Unions in FIRST and FOLLOW put the earlier contribution on the left, which fixes a class's witness under `representatives`. Lean's sets have no order | T04c | 5.3, 6.3, 6.4 |
| 23 | K8 asks for more than the design's edge check: every group of left calls is reported, from its first node, with a shortest cycle. On a sample the edge check alone caught one of the six faults assigned to it. K8 also checks that the items of each row stand for its FIRST class | T04d1 | 11.6, 15.3 |
| 24 | `epsilonTable` stops at the first round that leaves every entry as it was, and compares two entries at their top node. Lean runs every round. The statement I2 covers equal tables. That entries which pass are equal trees is argued in T04d2's task and tested. It has no proof. `repeatSteps` stays for the correspondence gate, and nothing in `src/` calls it | owner, 2026-12-26 (T04d2) | 6.5, 6.9, 10.12 |
| 25 | `K14 E` and `K14 R` check empty trees and hints on both generated families, before `check` exists. The design leaves K14a to `check`. T04e still owes K14a, K14b and K15 through `check` | T04d2 | 11.6 |
| 26 | An oracle the design does not list, O4: whether a lookahead can follow a node or predict a production, decided exactly. `O4 E`, `O4 R` and `O4 rewriting` test it. K7 uses it in T04e | owner, 2026-12-18 (T04f3) | 11.6 |
| 27 | `Checked` has no map from FIRST to the alternative, which 6.9 describes. Neither the Lean `Checked` nor the parser in Lean has one: `expand` searches the alternatives by their FIRST entries | T03d, noted in T04e | 6.9 |
| 28 | `K7` compares `conflictsOf` with the context oracle on every generated form, whatever `check` says of it. The last stage of `check` sees 5,481 of family E's 168,510 grammars | T04e | 11.6 |
| 29 | M78 cannot be seen through `check`, since the analyses already freeze what they give. The tests of `makeChecked` in `test/domain/` catch it | T04e | 15.3 |
| 30 | `string` pairs its scalars in balanced rounds under one map, where decision 5 of the T04 split kept a left nesting. k scalars give 2k nodes about log2 k deep. What it matches and yields is unchanged | `string` task (owner, 2026-12-25 and 2026-12-27) | 9.4 |
| 31 | The result line has a row for every node of every grammar, also a refused one, read by position, with `productive`, `reachable` and the empty tree beside the design's fields, and then the left cycles. It leaves out `positions` and the witness, which Lean lacks. `parses` and `expected` come with T06 and T07 | T05a | 11.3 |
| 32 | A line's reader accepts exactly the texts its writer gives, builds no rule set, and refuses a line nested more than 200 deep. The owner of a reference is 0 or 1. A refusal gives the path of the field, or the UTF-16 index of the first difference | T05a | 11.3 |
| 33 | The runner is outside the approved modules: its root is `proofs/heald/Runner.lean`, and its reader is `proofs/heald/Runner/Read.lean` in place of `Heald/Wire.lean`. The gates on `Heald/` expect approved text or proofs, and each would need an exception. The Lean reader refuses a line by its number and the step that refused it, without a path or an offset | T05b | 11.3, 11.4 |
| 34 | The comparison has a third family, D: the 10,504 grammars of the fixed sample of E with two rules, with the second renamed to the first. Families E and R never repeat a name, and a row found by its last match passes both | T05b | 11.5, 11.6 |
| 35 | A case nests at most 200 deep, and its result may nest deeper, since an empty tree grows with a chain of references. Both sides write such a result in full, and the comparison compares texts | T05b | 11.3 |
| 36 | M43 changes `items`, which no result line calls, so the comparison cannot see it. Three tests of `test/features/items.test.ts` catch it | T05b | 15.3 |
| 37 | Eight kernel controls outside the fifteen of 10.8, in `proofs/heald/Runner/Kernel.lean`, hold the tables of two hand-written cases to the kernel. The compiled runner prints the same rows | owner, 2026-12-27 (T05b) | 10.8, 11.4 |

Rows 1 to 20 were compiled from the landing notes on 2026-12-25; the
notes themselves are in `docs/landings.md`, under each task.
