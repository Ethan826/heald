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
- An Effect `Option` still works after `Object.freeze`.
- Every reflective write of K20's checked case returns `false` on the
  prototype.

## Input domain

- Callers are heald's own later code (T04's `check`, T06's parser, T08's
  decoding cursor, T09's facade) and tests. Domain records passed in
  (node ids, trees, items, shapes) are values heald built; a test may
  write object literals of the exported types.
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

`fromArray` reads the array once, from the last element back. The end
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
that share it. `uncons` takes constant time. Every instance and every pair
is frozen, and the module freezes the class and its prototype when it
loads (design 5.2), as `Rules.ts` and `Owner.ts` do. The `Option` that
`uncons` returns is Effect's own; the instance's field is private, so
nothing can reach it to change it.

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
- each `Option` of the epsilon table, frozen in place, since an `Option`
  cannot be rebuilt without reading it;
- last, the `Checked` instance itself.

It keeps by identity, and does not freeze: the rule set (frozen when
built, 5.2), the algebra, classes and tokens (the user's data, 5.6),
and the trees inside the epsilon table. `Tree.ts`'s constructors freeze
every tree as they build it, and empty trees share subtrees (7.6), so
copying them could take time exponential in the grammar's size.
`Checked.ts` freezes the class and its prototype when it loads.

### C7. Test first

All three modules are new, so a test that imports one fails first on the
missing module. After writing a test file, write the module's exports as
typed placeholders that compile, then show a failing assertion for each
behavior before writing the code that passes it. The handoff gives, for
each test file, that failing run and what it reported.

### C8. The correspondence gate's exclusions

Design 10's introduction already excludes `fromArray`,
`persistentStack`, `makeChecked` and the freezing functions by name.
This task adds the static methods `PersistentStack.empty`,
`PersistentStack.push` and `PersistentStack.uncons`, `Checked.make` and
the getter `Checked.source`, and the private helpers of `Checked.ts`.
The coordinator records in `docs/backlog.md` that T07's exclusion list
needs the owner's approval for them.

## Tests

Tests go in `test/domain/`.

| Fact | Counterexample that must not pass |
| --- | --- |
| `fromArray` over an empty array is end of input with `bound` zero. Over `[a, b, a]` it gives the tokens in order, the very objects, then end; each `bound` is the number left, 3, 2, 1, 0; `next` on one cursor gives the same step twice; end stays end. | `bound` counted from one or left at the full length; tokens reversed or copied; a step that reads the next token. |
| A write to the input array after `fromArray` changes nothing read; the tokens stay writable. | The caller's array kept; the caller's array or a token frozen. |
| K20 cursor case: `Reflect.set` on a cursor's `bound` or `next`, and on a step's `token` or `rest`, returns `false`, each on its own. | M79, and each `Object.freeze` removed one at a time. |
| `persistentStack`: `uncons(empty)` is none. After `push(push(empty, 1), 2)`, `uncons` gives 2 with the stack holding 1, and that stack gives 1 with `empty`. Two pushes onto one stack change neither each other nor the stack they share. | Last in, last out; a `push` that changes the stack it was given. |
| `PersistentStack` has no public field: its `keyof` is `never`. The ops record, each instance, each pair, the class and its prototype are frozen. A stack built in a test over arrays meets `StackOps`. | A public field or length; an unfrozen instance or prototype. |
| `valueAt` gives the first pair's entry for an id equal to `node` (a separately built id), the fallback for an absent id, and the fallback for an id of another rule at the same path or of a longer path; repeated ids give the first. | The last pair; ids compared by identity; the rule ignored. |
| The four accessors give their table's entry, and for an absent node `false`, a class the algebra calls equal to `empty`, an empty array, and none. | Swapped tables; a wrong default, such as `true` or the first table entry. |
| K20 checked case, Domain half (M77, M78). Each attempt is on a fresh `makeChecked`, and `Reflect.set` must return `false`: on `source`, with another rule set; on `lowered`; on the node list's element for `x`'s root, with a pair of that id and the shape `pure`; on the FIRST table's element for that root, with a pair of that id and the empty class; on that pair's entry slot. The lookups give the same results after each attempt. | M77 (nothing frozen); M78 (the `Checked` frozen, its parts not). |
| Every container C6 names is frozen, each on its own: for each, a write that succeeds on the unfrozen input fails on the result. What was passed in stays writable, and a later write to it changes nothing in the result. The rule set, the algebra, each class and each tree returned is the very object passed in. | Each `Object.freeze` removed one at a time; an input frozen in place; a tree copied. |
| The types: an object holding every public field of a `Checked` is not a `Checked`; a `RecordRules` value fits `source`; `firstOf`'s result has the type `C`; a cursor's `bound` and a `Natural` from a plain number do not compile as each other's. | `Checked` as an interface; `bound` as a number. |

Type facts use `expectTypeOf` with `.not.toExtend`, since the lint bans
`@ts-expect-error`. A test of freezing tries a write that would succeed
on the same object unfrozen. The coordinator plants every counterexample
in an isolated copy after the handoff. In the handoff, name the test that
should catch each.

## Not here

The lowering, the analysis and `check` (T04); the decoding cursor
`fromString` (T08); the parser, K12's counting stack and the `parse` part
of K20 (T06); the facade, which re-exports none of `fromArray`,
`makeChecked` or the cursor types (T09, K21).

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
  the algebra as a seventh field, `bound` as a `Natural`, the cursors
  built from the end, `makeChecked` copying where the design freezes in
  place, and the trees kept by identity.
