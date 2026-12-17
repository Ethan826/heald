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

A complete prototype was written in a scratch copy. It passed `tsc`,
ESLint and the TSDoc gate. It also showed:

- The laws of 5.3 can be checked on every class of a small alphabet, so
  the tests need no random inputs and no new dependency: 8 classes of
  three kinds, and 79 lists of representatives. Twelve planted faults
  were each caught.
- When the kind type is inferred from the list of kinds, the compiler
  refuses a list that leaves out a kind that `kindOf` can return.
- The law `kindOf(sample(k)) = k` is about functions the user supplies.
  K3, as written, can check it only for heald's own test alphabet. O1
  settles what happens with a user's.

## A change to the design's public API

### O1. A faulty sample or a repeated kind: decided

The owner approved on 2026-12-17 that `kinds` checks its parts when it is
built, which it can, since the list of kinds is finite. It returns a
`Result`: the algebra, or every fault found. The design's sketch returned
the algebra and left a wrong sample to appear as a wrong token in a
conflict report.

## Input domain

- Callers are TypeScript code that passes the compiler.
- `kinds` may list no kind, or repeat one. The caller may change the list
  or the options afterwards, and the algebra must not change.
- `kindOf`, `sample` and the equivalence are the user's functions. They
  are taken to be pure and total, and the equivalence to be reflexive,
  symmetric and transitive.
- A class is plain data, so a caller can write one by hand, with its
  kinds in any order or repeated. Every operation reads it as a set.
- Outside the domain: casts, a class from one alphabet given to another,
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

interface KindClass<K> { readonly kinds: ReadonlyArray<K> }
interface KindAlgebra<T, K> extends TerminalAlgebra<T, KindClass<K>> {
  readonly satisfyKind: (predicate: (kind: K) => boolean) => KindClass<K>
}
interface KindsOptions<T, K extends string> {
  readonly kinds: ReadonlyArray<K>
  readonly kindOf: (token: T) => NoInfer<K>
  readonly sample: (kind: NoInfer<K>) => T
}
type KindsProblem<K> =
  | { readonly _tag: "RepeatedKind"; readonly kind: K }
  | { readonly _tag: "WrongSample"; readonly kind: K; readonly sampled: K }
const kinds: <T, const K extends string>(options: KindsOptions<T, K>) =>
  Result.Result<KindAlgebra<T, K>, Arr.NonEmptyReadonlyArray<KindsProblem<K>>>

interface RepresentativeClass<T> { readonly representatives: ReadonlyArray<T> }
const representatives: <T>(equivalence: Equivalence.Equivalence<T>) =>
  TerminalAlgebra<T, RepresentativeClass<T>>
```

### C2. Kinds

- A fault list holds each repeated kind once, in order of its first
  repeat, then each kind whose sample has another kind, in list order.
- `sample` is called once for each distinct kind, when the algebra is
  built. `witness` returns the token that was checked, and never calls
  `sample` again.
- Every class an operation builds has its kinds in the order of the
  list. The exception is `only`, which has one.

### C3. Representatives

- `union` and `intersection` keep the order that section 5.3 gives. Use
  Effect's `Array.unionWith` and `Array.containsWith`.
- Two classes are equivalent when each holds every representative of the
  other. Equivalent classes may list their tokens in different orders, and
  so have different witnesses. The TSDoc says so. Section 5.3 promises the
  same witness for the same class value only.

### C4. Frozen values

Each algebra, each class and each list inside a class is frozen, as the
nodes of 5.4 are. The functions are properties that do not use `this`, so
each works when taken from its object.

## Tests

Tests go in `test/domain/`. The alphabet has three kinds whose list order
differs from alphabetical order, and two distinct tokens of each kind.

| Fact | Counterexample that must not pass |
| --- | --- |
| `member` of a union and of an intersection follow 5.3, for every pair of classes and every token, in both alphabets. | Each exchanged with the other. |
| `only(u)` holds `t` exactly when they are equal, and no class separates equal tokens. | Representatives compared by identity. |
| `witness` is none exactly when no token is a member, and is otherwise the first in the order of 5.3. `isEmpty` agrees. | The first kind in a handwritten class's own order. |
| `union` and `intersection` of representatives list exactly what 5.3 says. | The right side first; repeats kept; tokens taken from the right. |
| `equivalence` agrees with membership for every pair of classes. | Inclusion in one direction, in each alphabet. |
| `kinds` reports every fault, and each once. | Either kind of fault missed; a kind repeated three times reported twice. |
| `sample` is called once for each kind, and a witness is the very token that was checked. | `sample` called again by `witness`. |
| The list and options can change afterwards with no effect. | The caller's list kept; `options.kindOf` read at each call. |
| The compiler refuses a kinds list that leaves out a kind of the token type. | `K` inferred from `kindOf` as well. |
| A handwritten class with its kinds repeated or out of order behaves as the set. | An equality of lists. |
| Algebras, classes and their lists are frozen. | Each `Object.freeze` call removed, one at a time. |

Type facts use `expectTypeOf` with `.not.toExtend`, since the lint bans
`@ts-expect-error`. A test of freezing tries a write that would succeed
on the same object unfrozen.

K3 also names three facts about equal but distinct tokens, and the
witness of a conflict. Those need `check` and `parse`, so they come in
T04 and T06 with planted defect M14.

The coordinator runs every counterexample in an isolated copy after the
handoff. In the handoff, name the test that should catch each one.

## Not here

Code points, `satisfy` and the character helpers (T08); the public entry
points (T09); and everything in T03c. Change no existing source file.

## Rules

- Files that change: the new module and its new tests. Never edit
  `proofs/`, the vendored files, the lint configuration, the design or
  AGENTS.md.
- Write each test before the code it covers (`test-first`).
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.
- Every export has TSDoc that names the design section it implements.
- The worktree has no network and no `tl-test`. Run `bun run test`.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff names what catches each counterexample, and lists anything
  in the design that this code departs from.
