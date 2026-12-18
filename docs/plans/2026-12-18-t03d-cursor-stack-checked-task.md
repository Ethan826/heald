# T03d: the cursor, the parse stack and the checked grammar

## Task

Write three Domain modules: the frozen cursor that the parser reads input
through, the stack interface with its persistent implementation, and the
checked grammar with its table lookups. They are the second half of what
remains of tranche T03 (design, section 17); the owner approved on
2026-12-17 splitting T03 into T03c and this task. Remove the extra blank
line at the end of `src/domain/Diagnostic.ts` and of
`src/domain/Lowered.ts`, which T03c landed.

Read AGENTS.md; the design (`docs/plans/2026-12-13-heald-design.md`),
section 5.2 "Rule snapshots" with check K20, sections 6.9, 7.4, 7.6 and
7.7, the module map in section 12, and the helper and exclusion lists of
section 10's introduction; `Table`, `Table.valueAt` and `Checked` with
its four accessors in `proofs/heald/Heald/Analysis.lean`; section 11.2
of the design on the correspondence gate; `src/domain/` as it stands;
and the skills `effect-v4`, `readable-functional-code`,
`exact-and-total`, `decision-core-architecture` and `test-first`.

### What the coordinator tried on 2026-12-18

A prototype of all three modules was written in a scratch copy. It
passed `tsc`, ESLint and the TSDoc gate with no cast, suppression or
allowlist entry, and a trial test passed. It showed:

- The house lint banned every call of a method named `push`, so the
  stack's operation could not keep the design's name. At the owner's
  request the lint was changed upstream: skills v2.6.0 judges array
  mutation by the receiver's type, and heald re-vendored it at
  `187c934`. `ops.push(stack, item)` is now allowed, and `push` on an
  array is still refused.
- A cursor's `bound` can be a `Natural` with no new way to make one:
  `fromArray` builds the cursors from the last token back, each `bound`
  the `succ` of the next cursor's.
- A class with a private field and a private constructor is opaque: an
  object that copies every public field of a `Checked` does not have its
  type. ESLint refuses a private field that nothing reads, so the field
  holds the rule set, read through a getter, as the rule sets hold
  `#rules`.
- A record rule set built by `define` is a value of
  `RuleSet<T, C, unknown, A>`, so `Checked<T, C, A>` takes the
  design's three type parameters.
- An Effect `Option` still works after `Object.freeze`: Effect caches
  hashes in a `WeakMap` (`node_modules/effect/src/Hash.ts`, line 197),
  never on the value. `Option.none()` is one object shared by the whole
  program (`node_modules/effect/src/internal/option.ts`, line 91), so
  nothing here may freeze it (C3, C6).
- Every reflective write of K20's checked case returns `false` on the
  prototype.

## Input domain

- Callers are heald's own later code (T04's `check`, T06's parser, T08's
  decoding cursor, T09's facade) and tests. Domain records passed in
  (node ids, trees, items, shapes) are values heald built; a test may
  write object literals of the exported types.
- Every tree in the epsilon table is built entirely by the constructors
  of `Tree.ts`, every subtree included, as T04's `epsilonStep` builds it.
  Those constructors freeze each tree they build, so such a tree is
  frozen all the way down. A tree literal anywhere in the epsilon table
  is outside the domain, since `Tree.ts`'s constructors keep a child as
  they are given it (`test/domain/tree.test.ts`, lines 22 to 35).
- Tokens, classes, the terminal algebra and the rule set are kept by
  identity. Nothing here looks inside a class except through the algebra.
- Every count, index and position is a `Natural`. Arrays have no holes.
- Outside the domain: casts, patched built-ins, `Proxy` wrapping,
  reflection beyond what K20 tries, and counts at or above 2^53.

## Rulings (coordinator, 2026-12-18; all settled)

### C1. Modules and contract

| Module | Exports | Mirrors |
| --- | --- | --- |
| `src/domain/Cursor.ts` | `Cursor`, `CursorStep`, `fromArray` | (`List T`) |
| `src/domain/Stack.ts` | `StackOps`, `PersistentStack`, `persistentStack` | (`List`) |
| `src/domain/Checked.ts` | `Table`, `CheckedParts`, `Checked`, `makeChecked`, `valueAt`, `nullableOf`, `firstOf`, `itemsOf`, `epsilonOf` | `Table`, `Checked`; `Table.valueAt` and the four `Checked` accessors |

- `CursorStep<T, E>`: a token with the cursor after it (`Token`), end of
  input (`End`), or an input error of type `E` (`Error`).
- `Cursor<T, E>`: `bound`, a `Natural` at least the number of tokens
  left, and `next`, a function of no arguments that returns the step.
- `fromArray(input)`: a `Cursor<T, never>` whose `bound` is the array's
  length; see C2.
- `StackOps<S, A>`: `empty: S`, `push(stack, item): S` and
  `uncons(stack): Option<readonly [A, S]>`, the top first. Nothing else.
- `PersistentStack<A>`: a class whose one field is private, with a private
  constructor and static `empty`, `push` and `uncons`.
  `persistentStack<A>()` returns frozen `StackOps<PersistentStack<A>, A>`
  that call them.
- `Table<V>`: `ReadonlyArray<readonly [NodeId, V]>`.
- `CheckedParts<T, C, A>`: what `check` hands over: `algebra`, `source`
  (`RuleSet<T, C, unknown, A>`), `lowered`, and the four tables `nullable`
  (`boolean`), `first` (`C`), `items` (`ReadonlyArray<Item<C>>`) and
  `epsilon` (`Option<Tree<T>>`).
- `Checked<T, C, A>`: a class with a private constructor and a static
  `make`, the rule set in a private field read through the getter
  `source`, and the other six parts as public readonly fields.
  `makeChecked(parts)` calls `Checked.make`.
- `valueAt(fallback, table, node)` and the four accessors: see C5.

### C2. The cursor

`fromArray` reads each element of the array exactly once. The end
cursor has `bound` `zero` and the step `End`; the cursor before a token
has `bound` `succ` of the next cursor's and the step `Token` with that
token and the next cursor. So `bound` is exactly the number of tokens
left, at every cursor, and no `Natural` is made outside `Natural.ts`'s
`zero` and `succ`. `next` returns the same frozen step on every call.
Every cursor and every step is frozen (M79). The array is not kept: a
later write to it changes nothing the cursors read. Tokens are kept by
identity and not frozen. The `Error` case is defined here for T08's
decoding cursor; nothing here builds one. The design's sketch types
`bound` as a number; a `Natural` is the stricter form of the same thing
(T03c's C2).

### C3. The stack

The parser reads and builds its stacks only through `StackOps`, so a
scan pays for every cell it reads (design 7.6), and K12 in T06 can pass a
counting implementation. `PersistentStack` holds its top in a private
field, as `Option.none()` when empty or `Option.some([item, rest])`, so
it exposes no length and no iteration. `push` allocates one instance and
never changes `rest`, so pushing twice onto one stack gives two stacks
that share it. `uncons` takes constant time and returns the stored
`Option`, so its pair holds the very `rest` that `push` was given. Every
instance, every pair and every `Some` that `push` builds is frozen, and
the module freezes the class and its prototype when it loads (design
5.2), as `Rules.ts` and `Owner.ts` do. The empty stack holds Effect's
shared `Option.none()`, which this module never freezes: it holds no
data, and freezing it would change an object every user of Effect
shares. A caller that `uncons` hands that `None` could write to it only
by reflection, which is outside the trust boundary of design 5.2.

### C4. The checked grammar holds the algebra

Lean's `Checked` has six fields. This one has seven: it also holds the
terminal algebra. The public `parse(checked, input)` of design 7.4 takes
no algebra, yet the parser must test membership in a class, and
`firstOf` must return the empty class for a node the table lacks, as
Lean's `Checked.firstOf` returns `∅`. In Lean, `Finset K` brings both
with its type. The algebra is the instance's own value and is kept by
identity. The handoff lists this departure.

### C5. The lookups

`valueAt(fallback, table, node)` returns the entry of the first pair
whose node id `nodeIdEquivalence` calls equal to `node`, and `fallback`
when there is none, as Lean's `Table.valueAt` does with `List.find?`.
`nullableOf`, `firstOf`, `itemsOf` and `epsilonOf` call it on their
table with Lean's defaults: `false`, the algebra's `empty`, an empty
frozen array, and `Option.none()`. Each of the five has the `@mirrors`
tag that design 11.2 prescribes. The correspondence gate that checks
these pairs comes in T07; until then the tests here are their evidence.

### C6. What `makeChecked` freezes

Design 5.2 says that `makeChecked` freezes every container it receives.
T03c's C5 instead copies an array passed in and freezes the copy, so the
caller's array stays writable. This task follows C5: `makeChecked`
copies each container and freezes the copy, deepest first, and leaves
what it was given unchanged. It copies and freezes:

- the lowered form, its node list, each node record, each shape, an
  `Alt` shape's array of children, and every node id in them through
  `nodeId`;
- each of the four tables, each pair, each pair's node id, each item
  array, each item record and a label item's node id;
- each `Some` of the epsilon table, rebuilt as a new `Some` of the same
  tree and frozen; a `None` is Effect's shared `Option.none()`, kept as it
  is and never frozen, for the reason C3 gives;
- last, the `Checked` instance itself.

It keeps by identity, and does not freeze: the rule set (frozen when
built, 5.2), the algebra, classes and tokens (the user's data, 5.6),
and the trees inside the epsilon table. `Tree.ts`'s constructors freeze
every tree as they build it (see the input domain), and empty trees
share subtrees (7.6), so copying them could take time exponential in the
grammar's size. So nothing passed in is frozen or changed: every input
stays as writable as it was. `Checked.ts` freezes the class and its
prototype when it loads.

### C7. Test first

All three modules are new, so a test that imports one fails first on the
missing module. After writing a test file, write the module's exports as
typed placeholders that compile, then show a failing assertion for each
behavior before writing the code that passes it. `bun run test` runs the
tests without checking types, and `bun run check` runs `tsc --noEmit`
over them. So a runtime fact fails first under `bun run test`, and a type
fact (an `expectTypeOf` line) fails first as a diagnostic of `bun run
check`. The handoff gives, for each test file, those failing runs and
what they reported. The coordinator checks each planted type-level fault
with `tsc`, and each runtime one with the tests.

### C8. The correspondence gate's exclusions

Design 10's introduction already excludes `fromArray`,
`persistentStack`, `makeChecked` and the freezing functions by name.
This task adds the static methods `PersistentStack.empty`,
`PersistentStack.push` and `PersistentStack.uncons`, `Checked.make` and
the getter `Checked.source`, and the private helpers of `Checked.ts`.
The coordinator records in `docs/backlog.md` that T07's exclusion list
needs the owner's approval for them.

### C9. Lean's tables govern

Design 6.9 says `check` keeps, for each `alt` and `star` node, a map from
FIRST to the alternative that begins with it, and 7.6 counts each
parser step as constant work, through hash lookups. The approved Lean
`Checked` (design 10, approved by the owner on 2026-12-17) keeps four
tables and no such map, and `Table.valueAt` searches a list from the
front. This task follows Lean: `valueAt` is a linear search, so each
lookup costs up to `L` comparisons of node ids. Parsing stays linear in
the input's length for a fixed grammar, with a larger factor of the
grammar's size than 7.6 states. Whether the parser needs an indexed
lookup proved equal to `valueAt` is for T06 and the owner; the
coordinator records it in `docs/backlog.md`. The handoff lists the
departure.

## Tests

Tests go in `test/domain/`.

| Fact | Counterexample that must not pass |
| --- | --- |
| `fromArray` over an empty array is end of input with `bound` zero. Over `[a, b, a, c]` it gives the tokens in order, the very objects, then end; each `bound` is the number left, 4, 3, 2, 1, 0; `next` on one cursor gives the same step twice; end stays end. A test that counts reads of the input (through a `Proxy` of the test's own array) sees each index read exactly once. | `bound` counted from one or left at the full length; tokens reversed or copied; an element read twice; a step that reads the next token. |
| A write to the input array after `fromArray` succeeds and changes nothing read; the tokens stay writable. | The caller's array kept; the caller's array or a token frozen. |
| K20 cursor case: `Reflect.set` returns `false`, each on its own, on `bound` and `next` of every cursor, the end cursor and the cursor of an empty array included, and on `token` and `rest` of every `Token` step and on the `End` step. | M79, and each `Object.freeze` removed one at a time, the end cursor's and the `End` step's included. |
| `fromArray` over 100,000 tokens builds without overflowing the call stack, and a walk through all of it gives the tokens in order and `bound` 0 at the end. `persistentStack` takes 100,000 pushes and gives them back by `uncons` in reverse order. | A builder or a stack that recurses once per token. |
| `persistentStack`: `uncons(empty)` is none. After `push(push(empty, 1), 2)`, `uncons` gives 2 with the very stack holding 1, and that stack gives 1 with the very `empty`. Two pushes onto one stack change neither each other nor the stack they share. | Last in, last out; a `push` that changes or copies the stack it was given. |
| `PersistentStack` has no public field: its `keyof` is `never`, and an object literal is not a `PersistentStack`. The ops record, each instance, each pair, each `Some` a push builds, the class and its prototype are frozen; `Option.none()` is not frozen after any stack is built. A stack built in a test over arrays meets `StackOps`. | A public field or length; a public constructor; an unfrozen instance, pair, `Some` or prototype; Effect's `None` frozen. |
| `valueAt` gives the first matching pair's entry for a separately built equal id, also when an unrelated pair comes first; with repeated ids, the first. It gives the fallback for an absent id, an id of another rule at the same path, a longer path, and a path of the same length that differs (`[0, 1]` against `[1, 0]`). A present entry that is `false` or `undefined` wins over a different fallback. | The last pair; ids compared by identity, by rule alone, or by path length; a present falsy entry replaced by the fallback. |
| The four accessors, on a node whose entries are `true`, a nonempty class, a nonempty item list and `Some` of a tree, give those entries. For an absent node they give `false`, the very `empty` object of the algebra passed in, a frozen empty array, and none. | Swapped tables; a wrong default, such as `true`, the first table entry, or an unfrozen array. |
| K20 checked case, Domain half (M77, M78). Each attempt is on a fresh `makeChecked`, and `Reflect.set` must return `false`: on each public field, `algebra`, `lowered`, `nullable`, `first`, `items` and `epsilon`; on `source`, with another rule set; on the node list's element for `x`'s root, with a node record of that id and the shape `Pure`; on the FIRST table's element for that root, with a pair of that id and the empty class; on that pair's entry slot. The lookups give the same results after each attempt. | M77 (nothing frozen; `source` alone does not show it, since a getter refuses a write anyway); M78 (the `Checked` frozen, its parts not). |
| Every container C6 names is frozen, each on its own: for each, a write that succeeds on the unfrozen input fails on the result. That covers each of the eight shapes and the three items, an `Alt`'s array and each id in it, both ids of a `Seq`, the child of `Map`, `Star` and `Label`, a `Ref`'s target, the lowered start id, a label item's node, each id's path, and the `Checked` class and its prototype. What was passed in stays writable, an algebra and classes that were writable included, and a later write to it changes nothing in the result. The rule set, the algebra, each class and each tree returned is the very object passed in, and `Option.none()` stays unfrozen. | Each `Object.freeze` removed one at a time; an input frozen in place; a tree copied; Effect's `None` frozen. |
| The types: an object holding every public field of a `Checked` is not a `Checked`; a `RecordRules` value fits `source`; `firstOf`'s result has the type `C`; a cursor's `bound` has exactly the type `Natural`, and a plain `number` is not assignable to it; `CursorStep<T, E>` is exactly the union of C1, each case readonly, `Error` holding `error: E`. | `Checked` as an interface; `bound` as a number; a `CursorStep` case missing, mutable or holding the wrong field. |

Type facts use `expectTypeOf`, with `.toEqualTypeOf` for an exact type
and `.not.toExtend` for a refusal, since the lint bans
`@ts-expect-error`. A test of freezing tries a write that would succeed
on the same object unfrozen. The coordinator plants every counterexample
in an isolated copy after the handoff. In the handoff, name the test that
should catch each.

## Not here

The lowering, the analysis and `check` (T04); the decoding cursor
`fromString` (T08); the parser, K12's counting stack and the `parse` part
of K20 (T06); the facade, which re-exports none of `fromArray`,
`makeChecked` or the cursor types (T09, K21).

## Task review

Codex reviewed the first version at `39b03bd` (`mxtdl00j-9vt8td`) and
asked for changes. The coordinator settled each without a product
decision:

- F1: C6 rebuilds and freezes each `Some` and never freezes Effect's
  shared `None`, so no input is changed.
- F2: the input domain requires epsilon trees built entirely by
  `Tree.ts`'s constructors.
- F3: C3 says that `uncons` returns the stored `Option`, and what is
  frozen.
- F4: C9 records that Lean's tables govern, and the cost of the linear
  search goes to T06 and the owner.
- F5, F6, F8 and F10: the table covers the rows the review listed.
- F7: the K20 row writes to each public field, since the `source`
  getter refuses a write whether or not the object is frozen.
- F9: the table asks for the exact `bound` type and the exact
  `CursorStep` union.
- F11: C7 says which command shows each failing run.

## Rules

- Files that change: the three new modules and their new tests, and the
  last line of `src/domain/Diagnostic.ts` and `src/domain/Lowered.ts`.
  Never edit `proofs/`, the vendored files, the lint configuration, the
  design or AGENTS.md.
- Write each test before the code it covers (`test-first`), and give the
  failing run for each test file in the handoff.
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.
- Every export has TSDoc that names the design section or Lean definition
  it implements. Lines stay within 80 columns, and no module passes 250
  lines.
- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean
  dependency already built, and no network. `bun run proofs` rewrites
  `proofs/.tmp` and the `.lake/build` folders, which is expected. Never
  touch `proofs/heald/.lake/packages`. There is no `tl-test` here; run
  `bun run test`.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff names what catches each counterexample, and lists anything
  in the design or the Lean model that this code departs from: at least
  the algebra as a seventh field, `bound` as a `Natural`, `makeChecked`
  copying where the design freezes in place, the trees kept by identity,
  Effect's `None` left unfrozen, and the tables searched from the front
  where the design has a predictive map and hash lookups.
