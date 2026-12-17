# T03b: the terminal algebras

## Task

Write `src/domain/TerminalAlgebra.ts`: what the core needs from an
alphabet, and the two alphabets that live in Domain, `kinds` and
`representatives`. It is the second third of tranche T03 (design,
section 17). The third alphabet, code points, comes with Format in T08.

Read AGENTS.md; the design
(`docs/plans/2026-12-13-heald-design.md`), section 5.3 and check K3 in
section 15; `src/domain/Grammar.ts` and its tests; and the skills
`effect-v4`, `readable-functional-code`, `exact-and-total`,
`decision-core-architecture` and `test-first`.

### What the coordinator tried on 2026-12-17

A complete prototype was written in a scratch copy, and rewritten after
the task review. It passed `tsc`, ESLint and the TSDoc gate. It showed:

- The laws of 5.3 can be checked on every class of a small alphabet, so
  the tests need no random inputs and no new dependency. Thirteen planted
  faults were each caught.
- A `sample` function cannot promise a token for every kind. A list held
  in a variable of type `ReadonlyArray<Kind>` may leave kinds out, and the
  compiler accepts it. A record of samples with a field for each kind is
  refused when a field is missing, whether the list is a literal, widened
  or held in a variable, and with explicit type arguments too.
- The law `kindOf(samples[k]) = k` is about values the user supplies. K3,
  as written, can check it only for heald's own test alphabet.
- A class type with a private field, exported as a type only, stops a
  caller from writing a class by hand. The compiler refuses it.

## Two changes to the design's public API

### O1. Faults are reported when the alphabet is built: decided

The owner approved on 2026-12-17 that `kinds` checks its parts when it is
built, which it can, since the list of kinds is finite. It returns a
`Result`: the algebra, or every fault found. The design's sketch returned
the algebra and left a wrong sample to appear as a wrong token in a
conflict report.

### O2. Samples are a record: decided

The owner approved on 2026-12-17 that the user gives one sample token for
each kind in a record, `samples`, in place of the design's function
`sample`. The compiler then refuses a missing sample however the list is
written, and `kinds` reports a kind that the list leaves out.

## Input domain

- Callers are TypeScript code that passes the compiler.
- The kind type is a finite union of string literals. A kind type of plain
  `string` is outside the domain, since no record of samples covers it.
- The list given to `kinds` may be empty when the token type has no value.
  It may repeat a kind or leave one out, and `kinds` refuses both. It has
  no holes: a sparse array is outside the domain, since its element type
  is false.
- The caller may change the list, the samples record or the options
  afterwards, and the algebra must not change. Tokens are the caller's, and
  heald neither copies nor freezes them.
- `kindOf`, the equivalence and the predicate of `satisfyKind` are taken to
  be pure and total, and the equivalence to be reflexive, symmetric and
  transitive. A token may be `undefined` if its type says so.
- Outside the domain: casts, a class from one algebra given to another,
  and patched built-ins.

## Rulings (coordinator, 2026-12-17; all settled)

### C1. The contract

`src/domain/TerminalAlgebra.ts` exports these, and T04 relies on them:

```ts
interface TerminalAlgebra<T, C> {
  readonly member: (terminals: C, token: T) => boolean
  readonly only: (token: T) => C
  readonly union: (left: C, right: C) => C
  readonly intersection: (left: C, right: C) => C
  readonly witness: (terminals: C) => Option.Option<T>
  readonly empty: C
  readonly equivalence: Equivalence.Equivalence<C>
}
const isEmpty: <T, C>(algebra: TerminalAlgebra<T, C>, terminals: C) => boolean

class KindClass<K> { readonly kinds: ReadonlyArray<K> }  // exported as a type only
interface KindAlgebra<T, K> extends TerminalAlgebra<T, KindClass<K>> {
  readonly satisfyKind: (predicate: (kind: K) => boolean) => KindClass<K>
}
interface KindsOptions<T, K extends string> {
  readonly kinds: ReadonlyArray<K>
  readonly kindOf: (token: T) => K
  readonly samples: Readonly<Record<K, T>>
}
type KindsProblem<K> =
  | { readonly _tag: "RepeatedKind"; readonly kind: K }
  | { readonly _tag: "MissingKind"; readonly kind: string }
  | { readonly _tag: "WrongSample"; readonly kind: K; readonly sampled: K }
const kinds: <T, K extends string>(options: KindsOptions<T, K>) =>
  Result.Result<KindAlgebra<T, K>, Arr.NonEmptyReadonlyArray<KindsProblem<K>>>

class RepresentativeClass<T> { readonly representatives: ReadonlyArray<T> }  // exported as a type only
const representatives: <T>(equivalence: Equivalence.Equivalence<T>) =>
  TerminalAlgebra<T, RepresentativeClass<T>>
```

Both classes keep their list in a private field and show the same list in
the public one. The constructors stay inside the module, so every class
value comes from an operation here, and its list has no two equal entries.

### C2. Kinds

- The faults come in this order: each repeated kind once, by its first
  repeat in the list; each kind of the samples record that the list leaves
  out, in the record's own order; and each listed kind whose sample has
  another kind, in list order, once each.
- `kinds` reads each sample once, when the algebra is built. `witness`
  returns that very token.
- Every class has its kinds in the order of the list.

### C3. Representatives

- `union` and `intersection` keep the order that section 5.3 gives. Use
  Effect's `Array.unionWith` and `Array.containsWith`. Their inputs are
  deduplicated, as `unionWith` requires, because C1 allows no other class.
- Two classes are equivalent when each holds every representative of the
  other. Equivalent classes may list their tokens in different orders, and
  so have different witnesses. The TSDoc says so. Section 5.3 promises the
  same witness for the same class value only.

### C4. Frozen values

Each algebra, each class value, its list, and each class with its
prototype are frozen, as the nodes of 5.4 and the classes of `Rules.ts`
are. Nothing the caller passes in is frozen. The functions are properties
that do not use `this`, so each works when taken from its object.

## Tests

Tests go in `test/domain/`. The alphabet has three kinds whose list order
differs from alphabetical order, and two distinct tokens of each kind. The
classes tested are, for kinds, all 8 subsets. For representatives, they
are every list of at most three tokens with no two equal, built with
`union` and `only`: 79 lists. Assert both counts. Expected membership comes
from the subset or list that built the class, and never from `member`.

| Fact | Counterexample that must not pass |
| --- | --- |
| `member` of a union and of an intersection follow 5.3, for every pair of classes and every token, in both alphabets. | Each exchanged with the other. |
| `only(u)` holds `t` exactly when they are equal, and no class separates equal tokens. | Tokens compared by identity, in each alphabet; an `only` that holds everything. |
| `witness` is none exactly when the class is empty, and is otherwise the first in the order of 5.3, the same object. | The last in each order; a copy of the token. |
| `isEmpty` asks the algebra's `witness`, shown with a stub algebra whose class has no known shape. | A test of the list's length. |
| A representative that is `undefined` is a witness, for a token type that allows it. | Absence read from the value. |
| `union` and `intersection` of representatives list exactly what 5.3 says, compared by identity with equal but distinct tokens on the two sides, and with either side empty. | The right side first; repeats kept; tokens taken from the right. |
| A class of kinds lists them in list order, however it was built. | The order of the operands. |
| `equivalence` agrees with membership for every pair, in both operand orders. Classes that list the same tokens in other orders, or by other equal tokens, are equivalent. | Inclusion in one direction, in each alphabet; an equality of lists. |
| `kinds` reports every fault in the order of C2, shown with two faults of each kind at once, and a kind that appears three times. Valid parts succeed. | Each kind of fault missed; the order of first appearance in place of first repeat; a fault reported twice. |
| Each sample is read once, when the algebra is built, counted with getters, also when the list repeats a kind. | Samples read by `witness`; one read for each entry of the list. |
| A caller who later writes to the list, the samples record or the options changes nothing in the algebra. The test shows that each of those writes succeeded. | The caller's list kept; `options.kindOf` read at each call. |
| The compiler refuses a record that misses a kind, in a call of `kinds` itself: with a literal list, a widened list, and explicit type arguments. It also refuses a class written by hand. A complete call compiles. | `samples` typed as a partial record; the class types without their private field. |
| `satisfyKind` asks the predicate once for each listed kind and keeps the kinds it accepts, in list order. An empty alphabet can be built, and has only the empty class. | The predicate inverted; asked of the samples' tokens. |
| Every function works when taken from its algebra. | One written as a method that reads `this`. |
| Algebras, class values, their lists, the two classes and their prototypes are frozen, on every path that builds one, `empty` included. Whatever the caller passed in stays writable. | Each `Object.freeze` call removed, one at a time; the caller's list frozen. |

The lint bans `@ts-expect-error`, so show a refused call through the type
of the parameter of the exported function at given type arguments, with
`.not.toExtend` beside a complete record that does extend it. The
coordinator also compiles each refused call in an isolated copy, so the
proof of refusal does not rest on that alone. A test of freezing tries a
write that would succeed on the same object unfrozen.

K3 also names three facts about equal but distinct tokens, and the
witness of a conflict. T04 covers the refused `oneOf` and the witness that
both alternatives predict. T06 covers the accepted input and its own text,
with planted defect M14.

The coordinator runs every counterexample in an isolated copy after the
handoff. In the handoff, name the test that should catch each one.

## Not here

Code points, `satisfy` and the character helpers (T08); the public entry
points (T09); and everything in T03c. Change no existing source file.

## Task review

Codex reviewed the first version at `0c79a8a` (`mxs2bnd9-8ckfgz`) and
asked for changes:
- F1: a record of samples covers every kind, and a list that leaves one
  out is reported (O2, C2).
- F2: no class value has repeated entries, since only the module builds
  one (C1).
- F3: the input domain covers sparse arrays, predicates and ownership, and
  C4 says what is frozen.
- F4: the compiler row uses the exported call, with a complete call beside
  it.
- F5 and F6: the table is rewritten, with the enumeration and its counts.
- F7: the rules say what the worktree has, and the handoff shows the
  failing runs.

## Rules

- Files that change: the new module and its new tests. Never edit
  `proofs/`, the vendored files, the lint configuration, the design or
  AGENTS.md.
- Write each test before the code it covers (`test-first`).
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.
- Every export has TSDoc that names the design section it implements.
- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean
  dependency already built, and no network. `bun run proofs` rewrites
  `proofs/.tmp` and the `.lake/build` folders, which is expected. Never
  touch `proofs/heald/.lake/packages`. There is no `tl-test` here; run
  `bun run test`.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff gives, for each test file, the failing run that came before
  the code and what it reported. The coordinator's faults do not replace
  that.
- The handoff names what catches each counterexample, and lists anything
  in the design that this code departs from.
