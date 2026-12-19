# T04a1: lowering and the first analysis catalog

## Task

Write `src/features/lower.ts`, the first Features module. Translate
each rule's source expression into the ordered lowered form of design
5.5 and `proofs/heald/Heald/Lowered.lean`, lines 36–67.

Lowering must preserve every source occurrence, its child indices,
alternative order, reference ownership and the declared start name.
The production analyses and parser will both depend on this translation.
A defect here can make them agree on the wrong grammar (design 5.5,
lines 899–906).

Begin the hand-written catalog under `test/catalog/` and exercise the
landed Domain helpers directly for K19. Update the layer drawing to
show Features as built.

Read AGENTS.md, the design (`docs/plans/2026-12-13-heald-design.md`),
sections 5.2, 5.4–5.7, 10's introduction and 10.3, 11.2, 11.5–11.7,
12, 14.2, 15 and 17. Read the corresponding Lean definitions and the
landed Domain modules. Load the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`,
`decision-core-architecture` and `test-first`.

### Planning already completed

The coordinator's T04 planning record assigns this slice the lowering,
the initial catalog and the direct K19 tests for M62 and M65. The owner
settled the five decisions in `docs/backlog.md`, lines 49–80, on
2026-12-18.

In particular, `string` keeps its existing left-nested structure.
Lowering uses a loop with an explicit work list. The existing
`src/format/chars.ts`, lines 57–64, builds one sequence per code point,
so the depth of an ordinary source expression can grow with the length
of a literal.

No implementation prototype or timing measurement is claimed for this
task.

## Input domain

- Rule sets built by `define` and `fromList` in `src/domain/Rules.ts`.
  Both mixed-result-type record grammars and uniform-result-type list
  grammars are supported.
- Every constructor of `Grammar<T, C, A>`, including empty choices,
  empty terminal classes, nested choices, nullable repetitions and
  reused source subexpressions.
- Rule sets with any finite number of rules, including zero, and any
  start name. The start may be absent or occur anywhere in rule order.
- Duplicate rule names, undefined references, foreign references,
  unreachable rules and recursion through references are in the domain.
  Lowering preserves the information that later stages of `check` need
  to refuse them.
- Source expressions have finite structure when references are treated
  as leaves. A shared source object contributes one occurrence at each
  path where it is used.
- Token classes are opaque values and may have any type `C`. The
  lowering needs no terminal algebra.
- Paths are dense arrays of `Natural`s. Counts and indices remain
  within the safe integer range.
- Outside the domain are forged brands, casts, cyclic objects made by
  tampering with source nodes, patched built-ins and `Proxy` wrappers
  around heald's objects. Design 5.2, lines 419–433, governs the trust
  boundary.
- Also outside the domain, by the owner's ruling of 2026-12-18 (C11):
  a source whose unfolded occurrence count is too large for one
  JavaScript array or for memory, such as `zip(g, g)` nested 32 times
  over one shared `g`; and sparse arrays, an array with holes passed to
  a builder (`oneOf`, `fromList`) or to `lowerAlts`, which TypeScript
  types as dense without a cast. `lower`'s TSDoc states both.

## Rulings (coordinator, 2026-12-18; all settled)

### C1. Module and contract

The module is `src/features/lower.ts`, as specified in design 12.
The two helpers are also named in the correspondence inventory in
design 10's introduction, line 1972.

```ts
export const lower: <T, C, A, S extends A>(
  source: RuleSet<T, C, A, S>,
) => Lowered<C>

export const lowerExpr: <T, C, A>(
  rule: string,
  path: ReadonlyArray<Natural>,
  source: Grammar<T, C, A>,
) => Lowered<C>["nodes"]

export const lowerAlts: <T, C, A>(
  rule: string,
  path: ReadonlyArray<Natural>,
  index: Natural,
  alternatives: ReadonlyArray<Grammar<T, C, A>>,
) => Lowered<C>["nodes"]
```

| TypeScript function | Approved Lean counterpart |
| --- | --- |
| `lower` | `Heald.lower`, `Lowered.lean`, lines 63–67 |
| `lowerExpr` | `Heald.lowerExpr`, `Lowered.lean`, lines 36–54 |
| `lowerAlts` | `Heald.lowerAlts`, `Lowered.lean`, lines 56–60 |

Give each function its exact `@mirrors` TSDoc tag.

`lower` reads the rule set's ordered `rules` and its `start` property.
It lowers each pair's body at that rule's empty path. It concatenates
the results in rule order and sets `start` to the root id of the
declared start name.

The landed `RuleSet` interface is in `Rules.ts`, lines 19–26. Its third
parameter is the union of the rule result types and its fourth is the
start rule's result type. The lowering keeps neither of these types in
its result.

### C2. The eight source cases

Use the existing `NodeId`, `Shape<C>` and `Lowered<C>` definitions in
`src/domain/Lowered.ts`, lines 7–50. In the following table, `n/i`
means `childOf(n, i)`.

| Source at `n` | Shape at `n` | Children to visit in order |
| --- | --- | --- |
| `Term` | `Term` with the original `terminalClass` | none |
| `Pure` | `Pure` | none |
| `Map` | `Map` with `child: n/0` | source at `n/0` |
| `Zip` | `Seq` with `left: n/0`, `right: n/1` | left, right |
| `OneOf` | `Alt` with children `n/0` through `n/(k-1)` | all alternatives in their given order |
| `Many` | `Star` with `child: n/0` | source at `n/0` |
| `Label` | `Label` with the original name as `label` and `child: n/0` | source at `n/0` |
| `Ref` | `Ref` with its original `owner` and the target rule's empty-path `target` | none |

Emit a node before its descendants. Emit all descendants of one child
before moving to its sibling.

Read `Map`, `Zip` and `Many` through their generic `open` visitors
(`Grammar.ts`, lines 29–45 and 53–60). Their children can be held as
`Grammar<T, C, unknown>`, as the existing test reader does in
`test/support/source.ts`, lines 55–87. Use ordinary type assignability.

No action is invoked. No pure value or action is stored in the lowered
shape. This follows the settled TypeScript representation of design 5.4
(`docs/backlog.md`, lines 476–487), whereas Lean's shapes also hold
values and functions.

References are leaves. Lowering reads their names and owners and never
calls `resolve`, `root` or `lookup`. A reference to an absent rule
still has that rule's root as its target. A foreign reference still has
its foreign owner, even if the destination rule set defines the same
name.

### C3. Alternatives, names and identities

`lowerAlts(rule, path, index, alternatives)` emits each alternative's
whole preorder subtree. Its first root has path `path ++ [index]`.
Subsequent roots use successive indices. An empty list gives an empty
result for every starting index.

An empty `OneOf` gives one `Alt` node with no children. The existing
`shapeProductions` gives it no productions.

Repeated alternatives and repeated rule names retain their occurrences.
In particular, two rules named `A` can produce two nodes with id
`A/[]` and different shapes. The lowerer must preserve both. The landed
`shape` and `lookup` helpers select the first matching entry.

The need for this distinction is recorded in `Spec.lean`, lines 67–77.
With duplicate rules, the first shape of an id can hide a reference in
a subsequent shape, though that reference still occurs in the lowered
productions.

Use rule names verbatim and respect `source.rules` order, including
the JavaScript string-key order of `RecordRules.rules` and the original
list order of `ListRules.rules` (`Rules.ts`, lines 57–61 and 102–111).

Produce indices with `zero`, `succ` and the landed `enumerate`
(`Natural.ts`, lines 8–27). Use `nodeId` and `childOf` to make ids.
Alternative identity is the ordered pair of node id and natural index,
as in design 5.7.

### C4. Stack safety, termination and cost

Transcribe the mutual Lean recursion as an explicit work-list
traversal. The owner requires this because of long literals
(`docs/backlog.md`, lines 78–80).

Use the existing `PersistentStack` or `persistentStack` from
`src/domain/Stack.ts`, lines 10–44, for pending expressions with their
ids. These give constant-time additions and removals. Effect's
`Array.unfold` is a suitable driver: its implementation in the installed
Effect package (`node_modules/effect/src/Array.ts`, lines 9515–9528)
uses a loop with an accumulator for the output.

Each step takes the first pending occurrence, constructs its shape,
emits its node and schedules its children ahead of the old remaining
work. For a stack, add siblings in reverse order so they are taken in
source order. Construct an `Alt` shape's children in source order.

The invariant is that the emitted prefix followed by the preorder
expansion of the pending work is the ordered list specified by
`lowerExpr`.

The decreasing measure is the sum of the source occurrence counts of
all pending expressions, counting references as leaves. Replacing a
pending expression with its immediate children decreases that sum by
exactly one. The sum is finite even in a grammar with recursive
references. It is a measure for the argument and need not be computed
by the implementation.

`lowerAlts` may use a finite indexed traversal of its alternatives,
calling the stack-safe `lowerExpr` for each. Its outer measure is the
number of alternatives remaining. Inside `lowerExpr`, scheduling an
`Alt`'s children has the same semantics as `lowerAlts`; the walker
schedules them on its work list without a recursive call between the
two functions. Test both entry points directly and the nested traversal
through `lower`.

`lower` traverses the finite rule list. Its outer measure is the number
of rules remaining. Every inner walk has the measure above.

Every visitor and helper called by a traversal step has bounded call
stack depth, independent of the source depth and choice width.
Use exhaustive Effect `Match` and combinators. The vendored lint
refuses literal loop statements and array mutation in Features.
Here the work-list loop is supplied by the Effect combinator.

For the cost report use:

- `N` for the number of source occurrences visited.
- `D` for their maximum path length, including any supplied prefix.
- `P` for the total path lengths of those occurrences.
- `R` for the rule count.

With a persistent work list, an accumulating unfold and one
construction of each occurrence's id, the traversal takes
`O(N + P)` time and space including its result. The landed `childOf`
copies paths (`Lowered.ts`, lines 12–18), so the worst case is
`O(N * (D + 1))`. For a forest add the cost of traversing its rule or
alternative list, including empty cases. Terminal classes and owners
are retained by identity.

Avoid repeatedly copying a growing output array or pending stack.
Report the actual cost of the implementation, including temporary
arrays. A left-nested literal has quadratic total path storage; an
iterative traversal solves its call stack problem.

No additional top-level Features function without a counterpart in the
approved inventory is introduced. Put traversal helpers local to the
corresponding function. Design 11.2, lines 3535–3543, includes private
top-level functions in the future gate.

### C5. Freezing

Freeze the new lowered record, its node array, each node record, each
shape and each `Alt` child array, including empty arrays.

Every id in the result has its own frozen path through the existing
`nodeId` and `childOf` constructors. Reusing such an id within the
result is allowed.

`lowerExpr` and `lowerAlts` also return frozen node arrays. A caller's
path array remains writable if it was writable before the call; a
subsequent change to it cannot change the output.

Keep classes and owners by identity. Do not freeze a caller's class,
pure value, action or source input array. The copy and freeze policy
follows the landed Domain constructors and T03d's checked snapshot
ruling.

### C6. The initial catalog

Create reusable source grammar fixtures under `test/catalog/`, with
focused modules for the following three grammars:

1. Design 14.2, the twelve-node recursive grammar.
2. `S -> a R`, `R -> ε | b`, from `Examples.lean`, lines 123–144.
3. The heterogeneous `numbers` rule set of design 5.2, lines 665–688.

Use the real code point terminal algebra and the existing character
helpers. The latter return `Result`, so compose fixture construction
through `Result.all` or `Result.gen` and assert success in the test.
The grammar of 14.2 may use the uniform `unknown` result type in a
list rule set, preserving the exact nested `zip`, `oneOf`, `ref` and
`pure` structure in the design, including the empty array value of
`L/1`. Adding a `Map` just to equalize alternative types would
introduce a node that the example does not have.

For `S -> a R`, use the sequence action that keeps the right result,
and give the two alternatives of `R` the values 1 and 2 as in the
Lean example. In TypeScript a terminal's action ordinarily yields
the token. A suitably typed test fixture for the `Term` case may
supply the constant action of the Lean example directly. The resulting
grammar must have six nodes, without an added `Map`.

Build `numbers` through `define`, with `num: number` and
`list: ReadonlyArray<number>`, using `many1`, `map`, `sepBy` and
`between` as in the design. Its start is `list`. The test fixture's
digit action computes the decimal value of its matched ASCII digits.

Each fixture contains hand-written examples of members, nonmembers
and their values where applicable. Include at least `x`, `()`, `(x)`
and `(xx)` as members of 14.2; `ε`, `xx` and `(()` as nonmembers.
For the second grammar, `a` yields 1, `ab` yields 2, and `ε`, `b`
and `abb` are nonmembers. For `numbers`, include `[]`, `[1]` and
`[1,23]` with their expected arrays, and `[1,]` and `[x]` as
nonmembers.

These expected results are catalog data for later consumers. This
slice executes the structural checks. No fixture derives its expected
structure by calling `lower`.

Use focused tests and fixtures within the catalog directory so later
slices can extend the same source grammars with their analysis
expectations. The catalog as a whole grows to the approximately
thirty grammars of design 11.6, lines 3908–3914, over subsequent
tranches.

### C7. K19's exact structural expectations

The catalog of 14.2 must pin the complete node list below. Paths are
written as slash-separated indices, with the rule name alone for a
root. Every unnumbered production in the table has index zero.

| Node | Shape | Productions |
| --- | --- | --- |
| `S` | `Alt` | 0: `S/0`; 1: `S/1` |
| `S/0` | `Seq` | `S/0/0 S/0/1` |
| `S/0/0` | `Term` | class `(` |
| `S/0/1` | `Seq` | `S/0/1/0 S/0/1/1` |
| `S/0/1/0` | `Ref` | `L` |
| `S/0/1/1` | `Term` | class `)` |
| `S/1` | `Term` | class `x` |
| `L` | `Alt` | 0: `L/0`; 1: `L/1` |
| `L/0` | `Seq` | `L/0/0 L/0/1` |
| `L/0/0` | `Ref` | `S` |
| `L/0/1` | `Ref` | `L` |
| `L/1` | `Pure` | empty |

The start is `S`. There are exactly twelve nodes and fourteen
productions, in the order shown (design 14.2, lines 4140–4153).

The second K19 grammar has these six nodes and seven productions,
from `Examples.lean`, lines 126–129, and `Lowered.lean`,
lines 137–148.

| Node | Shape | Productions |
| --- | --- | --- |
| `S` | `Seq` | `S/0 S/1` |
| `S/0` | `Term` | class `a` |
| `S/1` | `Ref` | `R` |
| `R` | `Alt` | 0: `R/0`; 1: `R/1` |
| `R/0` | `Pure` | empty |
| `R/1` | `Term` | class `b` |

Its start is also `S`.

Compare the entire ordered shape records, with their child ids,
terminal classes and reference owners. Compare the entire ordered
production lists, including each left-hand node, alternative index and
right-hand symbol list.

On both grammars, call `ids`, `shape`, `shapeProductions` and
`productions` separately against the hand-written expectations.
Query shapes with independently constructed ids and query an absent id.
Class comparisons use the terminal algebra's equivalence. Reference
owners are checked by identity.

Call the rule set's `lookup` directly for every named rule and for an
absent name. The result for a later rule must contain that very source
body. This checks the landed helpers against `Grammar.lean`,
lines 28–31, and `Lowered.lean`, lines 28–34 and 137–148.

### C8. The drawing

In `docs/diagrams/layers.ts`, line 22, set Features' `planned` field to
`false`. Run `bun run diagram` to regenerate
`docs/diagrams/layers.svg`.

Keep all layer names, imports, notes and captions. The existing
`test/docs/layers.test.ts`, lines 41–61, checks both the generated SVG
and the relation between the drawing, lint table and source directories.

### C9. Test first and correspondence

Write the tests before implementing the lowering they cover. Once a
test has failed for the missing module, introduce typed placeholders
that compile and demonstrate failing assertions before implementing
their behavior.

K19 tests exercise existing code. For the assigned M62 and M65, show
that the named tests fail on the planted defect in an isolated copy.
The coordinator conducts the planted-defect runs if the supervised
session cannot create that copy. Apply the same method to additional
tests of behavior already implemented in Domain.

The structural tests for M1, M29 and M30 provide immediate evidence of
the lowering. Their required independent source and lowered membership
comparisons remain assigned to T04a2 (K10).

The correspondence table, its gate and its planted-defect coverage
test come in T07. This slice supplies the lowering's annotations and
the catching tests.

### C11. Owner rulings from the task review (2026-12-18)

- Representability (task review F1): a source whose unfolded occurrence
  count exceeds what one JavaScript array or memory can hold is outside
  the domain, as T08b put strings of 2^53 units outside it. No refusal
  is added; the approved Lean `lower` has none. `lower`'s TSDoc says so.
- Sparse arrays (task review F2): an array with holes is outside the
  domain, like a cast, since TypeScript types it as dense. `lower`'s
  TSDoc says so. Whether the Domain builders should refuse holes is in
  the backlog for a later decision; this task leaves the builders as
  they are.
- Declaration budget (task review F3): design 11.2 puts every top-level
  function of `src/features` in the correspondence inventory, each with
  a Lean counterpart, so lowering's traversal helpers stay local to the
  function that uses them. The readable-functional-code budget of 30
  lines and eight local bindings per declaration gives way for that one
  function, `lowerExpr`, and only as far as its local helpers need. Its
  TSDoc says why and cites design 11.2. No lint rule enforces the budget,
  and inline lint directives are off (`noInlineConfig`), so there is no
  directive to write. Keep each local helper small and named, and keep
  `lower` and `lowerAlts` within the budget.

### C12. Coordinator rulings from the task review (2026-12-18)

- M1 has two sites (F4). `lowerAlts` lowers a list of alternatives
  directly; inside `lowerExpr`, the walk schedules an `Alt`'s children
  on its work list without calling `lowerAlts`, so that nesting depth
  cannot grow the stack. Each site gets its own planted defect, "drops
  the last alternative of a choice with three or more": M1a in
  `lowerAlts`, caught by the direct `lowerAlts` test; M1b in the walk,
  caught here by the structural tests through `lower` and `lowerExpr`,
  and by K10 in T04a2. The split is recorded for T07's inventory.
- Star productions through `productions` (F5): the repetition fixture
  asserts the complete global production list, both star productions
  included, which also catches M66.
- Separating fixtures (F6): add record keys whose written order differs
  from JavaScript's enumeration order (an integer-like key after a
  string key) and unusual rule names kept verbatim (an empty name, one
  with a slash, one with non-ASCII letters); a choice inside a choice,
  the inner one with three alternatives; `many(pure(0))`; an edit that
  changes the size of a rule before an unchanged rule, whose ids and
  shapes must stay equal; and a terminal class whose value is
  `undefined`, kept by identity.
- Caller-owned values (F7): after lowering, a write to the retained pure
  value, to a property set on an action and to the caller's alternatives
  array each succeeds; a caller's path array given to `lowerExpr` and to
  `lowerAlts` stays writable, and changing it leaves the result's paths
  unchanged.
- Timeouts (F8): the deep-literal and wide-choice tests each pass an
  explicit per-test timeout of 30,000 milliseconds as vitest's third
  argument; no global configuration changes. The handoff reports each
  test's measured time.

## Task review

Codex reviewed the first version at `3e7e63b` (`mxttci1w-jpkrac`) and
asked for changes. The owner settled F1 to F3 (C11) and the coordinator
F4 to F8 (C12).

## Tests

Use hand-written expected records constructed independently of the
implementation.

| Fact | Counterexample that must not pass |
| --- | --- |
| **K19, twelve-node grammar.** `lower` gives exactly the start, twelve nodes and fourteen productions of C7, in that order. Each child id and reference target is exact. | A postorder traversal, an omitted rule body, a dropped node, a reversed sequence or an expanded reference. Checking the node count alone would miss several of these. |
| **K19, six-node grammar.** Assert the six complete nodes and seven complete productions of C7, plus the direct Domain helper results on both catalog grammars. | An `ids` list reversed; `shape` comparing ids by identity or by rule alone; a reference's production omitted; the alternatives numbered from one. |
| **M62, direct lookup.** On both K19 grammars, the second rule's lookup gives its own body and a missing name gives `none`. Also exercise list rules with duplicate names and distinct first and second bodies. Lookup gives the first matching body. | `lookup` always returns the first rule, returns the last matching rule or supplies a fallback for an absent name. M62 is design 15.3, line 4807. |
| **M65, direct alternative production identity.** `shapeProductions` of the lowered root of `oneOf(pure(1), pure(2))` gives exactly alternatives zero and one, with respective right-hand sides naming children zero and one. Test this helper independently of `productions`. | Alternative indices begin at one, or are interchanged despite correct child paths. M65 is design 15.3, line 4810. |
| **M29, nonfirst start.** Lower the heterogeneous `numbers` fixture. The first rule's root is `num`, both rule bodies occur, and the start is exactly `list/[]`. Also use an ordered two-rule list whose second rule is the start. | Selecting the first rule's root as start or placing the start rule first by reordering the node list. M29 is design 15.3, line 4746. |
| **M30, sequence order.** For `zip(char("a"), char("b"))`, assert all three nodes, the sequence's left and right fields, the terminal class at each child path and the complete sequence production's right-hand side. | Reversing the references in the sequence shape while leaving the child nodes in their correct order. M30 is design 15.3, line 4747. |
| **M1a and M1b, nested alternatives.** Lower a choice with three distinguishable alternatives, at least one with descendants. Assert the entire ordered preorder list and the root's three child ids and productions. Repeat the three-alternative case directly through `lowerAlts` with a nonempty prefix and starting index two. | A traversal that drops the last alternative; one that restarts the supplied index at zero; one that emits siblings before their descendants. M1 is design 15.3, line 4748. |
| Empty root path, nonempty prefix, empty alternatives and one alternative. Exercise `lowerExpr` and `lowerAlts` directly, including `lowerAlts` of an empty list with a nonzero index. | A helper that ignores the supplied path; one that invents an alternative; a `lowerAlts` result with an enclosing choice node. |
| All eight shape cases. Include a `Map` with a hidden input type, `Label(Many(terminal))`, an empty terminal class and an empty choice. Assert both `Star` productions, stop at zero and repeat at one with child followed by self. | An erased wrapper; an empty class read as an empty production; repetition replaced by one match; an epsilon production for an empty choice. |
| A reused source object at two choice positions creates two distinct occurrence ids and two alternatives, even when the source object is identical. An edit to another rule leaves the unaffected rule's ids equal. | Deduplicating by source object or by expression equality, or using a grammar-wide serial number as a node path. |
| Two `A` rules, first a pure node and second a reference to an absent `B`, produce two root entries in order. `ids` retains both and `shape` returns the first shape. `productions` retains the second root's reference production. | A lowering that goes through name lookup; duplicates removed before stage 1; a hidden second rule body. |
| A rule set with no rules has no nodes and retains its specified start id. A nonempty set whose start is absent likewise retains that absent root. | A refusal; a node made up for the start; a defined root put in its place. |
| **K4c, structural case.** `start = many(ref("X"))` with no `X` rule gives exactly the `Star` root and reference child at `start/0`. The child's target is `X/[]`, with no corresponding node. Its owner is the rule set's owner. | An expanded missing rule; the reference replaced by an empty choice; the undefined target removed. Assert absence directly with `shape`. |
| Recursive references are leaves. Exercise self-reference and the mutually recursive catalog grammar. Exercise the two moved-reference cases from `test/support/moved-references.ts`, lines 14–27, and assert exact reference positions and foreign owner identities. | A lowering that follows a resolver; one that walks reference cycles; a foreign owner replaced by the destination's owner. |
| Lowering invokes zero semantic actions. Put a typed spy on every action: of each terminal, map, sequence and repetition. Keep a mutable pure value. A test-only typed reference probe can count calls to `resolve`; a rule-set probe can count calls to `root` and `lookup`. All remain at zero. | A lowerer that evaluates values, or calls a resolver and discards its result. An unchanged final shape would fail to reveal these calls. |
| All owned result containers in C5 are frozen, each on its own, including all eight shape cases, every child array and the empty node lists returned by the helpers. A mutable class retains its identity and stays writable; a mutable caller path stays writable and changing it leaves the result path intact. | Any one freeze removed; a mutable caller path shared with the result; caller-owned data frozen. |
| `lower` accepts a mixed-type `RecordRules` and a uniform `ListRules`. `expectTypeOf` establishes the exact `Lowered<C>` result with its opaque class type preserved. The helper signatures also preserve `C` and return readonly node arrays. | A signature that loses the class type, requires uniform rule result types or exposes mutable arrays. |
| A deep literal lowers to the nodes of C10, in that order and at those paths. A wide choice produces its full list of ordered alternatives. | A tree walk that recurses; pending work taken in reverse; an alternative lost at the end of a large list. |
| The existing drawing tests pass after regenerating the SVG. | Features remains marked as planned, a stale generated drawing or a changed layer import list. |

For freezing probes, construct an unfrozen copy with the same own
properties and prototype, with writable descriptors where appropriate.
Assert that the particular write succeeds on the copy and fails on the
result. Also assert `Object.isFrozen`. Follow the T03d follow-up in
`docs/backlog.md`, lines 501–509.

### C10. Test sizes

The catalog and separating cases above are finite, hand-written
tests. There is no generated grammar family in this slice.

For the deep literal, use `string` on 4,096 scalars, all `a` except a
final `b`. Let `d` be that scalar count. Its lowered form has exactly
`2d + 1` nodes:

- `d` consecutive `Seq` nodes at paths of zeroes, from length zero
  through `d - 1`;
- one `Pure` node at the path of `d` zeroes;
- `d` terminal nodes in literal order, at paths consisting of
  `d - 1` through zero zeroes followed by one.

Check the whole ordered sequence of tags and paths, each sequence's
child fields, and every terminal class. The last node is the
`b` terminal at path `[1]`. Check that independently constructed
expected paths agree, without retaining a second complete deep
lowered form or dumping the whole result on failure.

For width, use one choice of 4,096 pure alternatives. Check its 4,097
nodes, every child path and the entire alternative production identity
sequence.

The deep fixture has quadratic path storage under the landed
representation. Report elapsed time for this test and the wide test
separately. Each is expected to finish within 30 seconds and the new
lowering tests together within 60 seconds. These are estimates to
measure during implementation. If exceeded, report the measurements
and cause to the coordinator before changing a bound or test timeout.

Bun can conceal tail recursion through its proper tail calls
(`docs/backlog.md`, lines 129–139). The stack-safety tests must also
run under Node when the separately approved Node test task is
available. Review the implementation's complete traversal call graph
for stack depth in this slice.

## Assumes from earlier slices

No earlier T04 slice is required. The task uses T03's landed Domain
interfaces and T08's landed character helpers. It adds no replacement
Domain representation or test interpreter.

## Rules

- Files that change are `src/features/lower.ts`, new fixtures and tests
  under `test/catalog/`, `docs/diagrams/layers.ts` and the regenerated
  `docs/diagrams/layers.svg`.
- Never edit `proofs/`, the vendored files, the lint configuration,
  the design, AGENTS.md or existing Domain and Format modules.
- Use the landed constructors, helpers and types. No new branding
  function, unchecked indexing, casts, suppressions, skipped tests
  or allowlist entries.
- Match every source constructor exhaustively. No recursion whose
  call stack depth grows with the grammar.
- Keep lines within 80 columns and every module within 250 lines.
  Every exported source declaration has TSDoc.
- Follow `test-first`. Record the failing runs and what they reported.
  Type facts use `expectTypeOf` and are checked by `bun run check`.
- The three required verification commands are run exactly as written.
  Never run two instances of `bun run proofs` concurrently.
- The supervised session has no network. Do not modify Lean
  dependencies or gates.

## Open questions for the coordinator

- Is the separately approved Node stack-safety test task available
  before T04a1 starts? The current `package.json` runs tests with
  `bun --bun vitest`. If the Node runner has landed, supply its
  authorized command and require the two C10 tests under it. Otherwise
  retain the existing Node follow-up, with the new tests included in
  its scope.
- The landed `Rules.ts` lookup methods have no `@mirrors` annotation,
  although design 10 names `Grammar.lookup` in the inventory.
  This slice tests those methods without editing them. Settle their
  correspondence entries when preparing T07.

## Done when

- All three lowering functions implement the approved preorder
  semantics and meet C1 to C5.
- The three initial catalog fixtures exist and the complete ordered
  structural expectations of C7 pass.
- The layer drawing is regenerated and its existing tests pass.
- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff identifies each failing test-first run and the exact
  catching test for every counterexample in the table. In particular,
  name the direct K19 tests for M62 and M65 and the structural tests
  for M1, M29 and M30.
- The handoff states each function's termination measure and its actual
  time and space cost. It gives the measured duration of the deep test
  and of the wide test.
  It records the Node stack-safety result or the outstanding Node
  runner dependency.
- The handoff lists every departure from the design and Lean model,
  including the landed structural-only shapes and the iterative
  implementation of the recursive Lean definitions.
- The independent K10 membership comparisons remain required in
  T04a2. The generators, oracles, analyses, refusals, parser and
  correspondence gate remain in their assigned later slices.