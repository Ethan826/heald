# heald's design

Status: approved by the owner on 2026-12-13, with the answers in
section 19. Written for task T01 (`docs/plans/2026-12-13-design-task.md`).
Nothing here is built yet. Every theorem in this document is proposed:
none has a kernel-checked proof. The owner's approval covers the Lean
statements and definitions in section 10 (ruling 14); a change to what
one of them means goes back to the owner (C14).

Sections 1 to 4 say what heald is for and why it is built this way.
Sections 5 to 9 describe the library: the grammar, the analysis, the
parser, expected-next and the character instance. Section 10 states the
Lean model and its theorems exactly, and section 11 says how the proofs
are tied to the TypeScript that ships. Sections 12 to 17 are for the
builder: the module map, where each algorithm comes from, worked
examples, the checks, an adversarial review and the order of work.
Sections 18 and 19 list later work and the owner's open questions.

The document uses these conventions throughout:

- "Entry n" is entry n of `docs/references/parsing-sources.md`. An entry
  is cited only for what its part (c), the summary of what the work
  contains, says it contains. Where only a
  section title was checked, the citation says "title only", and no
  algorithm or theorem rests on it.
- "Mathlib note" is `docs/references/mathlib-cfg.md`; "JSON note" is
  `docs/references/json-rfc8259.md`.
- "Owner ruling n" is a ruling of the owner and "C n" a ruling of the
  coordinator, both recorded in the task. "Guard n" is one of the
  owner's four guards against later rewiring (listed in section 3).
- Each decision states its anchor, the kind of evidence it rests on:
  (A1) established computer science with its published proofs, (A2) the
  choices of well-tested libraries, (A3) proofs tied to the shipped
  code, (A4) strong tests.
- "Hand trace" marks evidence the author worked out by hand while
  writing this design. T01 ran no executable checks (C16); every
  executable check here is proposed for a named tranche in section 17.
- Grammar rules in examples are written `A -> x B | ε` inside code
  formatting, where `ε` is the empty sequence.

## 1. Intent

heald is a parser library for TypeScript on Effect v4. A grammar is a
value built from a small set of combinators, and its shape never
depends on the input. Because the whole grammar is known before any
input arrives, heald can do two things with it (`vision.md`, "What it
is"):

1. parse input, and on failure report where it failed and which tokens
   would have been accepted there;
2. analyze the grammar without input: which rules match the empty
   input, what each rule can start with, and, given the start of an
   input, what may come next.

The second is what an editor needs to check a line as it is typed and
say "expected a base number or `H` here" while the line is half
written. The first user is fourth-out's raw editor for Retrosheet event
lines (`docs/use-cases.md`). The second grammar is JSON, chosen to show
that the core is general.

The owner cannot judge parsing theory on its merits and said so. This
design is therefore built so that each part can be judged by something
other than the author's word: a published result, the choice of a
well-tested library, a kernel-checked proof about the very functions the
TypeScript transcribes, or a test with an independent oracle. This
follows the vision's principle: always do the most rigorous thing.

## 2. Goals, non-goals and anti-goals

### Goals

From `vision.md`, "Goals", each with the section that delivers it:

| Goal | Where |
| --- | --- |
| Pure values, `map`, `zip` and `ap` | 5.1 |
| Choice, unordered, with the empty grammar as its unit | 5.1, 6.6 |
| Repetition, optional, separated lists, left-associative chains | 5.1 |
| Labels for named expectations | 5.1, 8.4 |
| Explicit recursion through a lazy reference, by name | 5.2 |
| A parse interpreter with positions and merged expected sets | 7, 9.2 |
| An analysis interpreter: nullability, FIRST, expected-next | 6, 8 |
| Character and string building blocks | 9.4 |
| Laws stated and tested: the applicative and alternative laws; the parser's agreement with the analysis | 10.6 (theorems L1 to L16), 15 |

Two goals come from the rulings:

- Grammars that are not LL(1) are refused when they are checked, with a
  message a grammar author can act on (owner rulings 2 and 3).
- The analysis, the parser and expected-next are proved correct in Lean
  against Mathlib's definition of a context-free language, and the
  TypeScript is tied to the proved functions (owner rulings 6 and 7).

### Non-goals for 1.0

From `vision.md`, "Non-goals", and the task's input domain:

- Monadic bind. A grammar whose shape depends on parsed values cannot be
  analyzed ahead of time.
- Left recursion. heald detects it and refuses it by name, with the
  cycle (owner ruling 12).
- Speed competitive with a generated LR parser. heald is linear in the
  input for a fixed grammar (section 7.6), with constants sized for
  editor lines and configuration files well under a megabyte.
- Streaming input.
- A separate lexer, error recovery past the first error, an editor
  plugin, and grammars beyond LL(1). Section 18 says what the design
  leaves in place for each.

### Anti-goals

From `vision.md`, "Anti-goals":

- An analysis that disagrees with the parser. heald's expected-next is
  exact over the grammar's language (C1, section 8), and theorem P5 in
  section 10 states it against Mathlib.
- Baseball, or any one grammar, in the core. The Retrosheet and JSON
  grammars are test material under `test/grammars/` (section 12).
- A second functional-programming library beside Effect.

## 3. Constraints

The table gives each constraint, its source and the section that meets
it.

| Constraint | Source | Where |
| --- | --- | --- |
| Effect v4, exact pins, `Result` for outcomes, data-first and data-last forms, TSDoc on every export | `vision.md`, "What success looks like"; AGENTS.md | 5, 12 |
| Decision-core layers: Domain, Features, Format, facade; no Runtime or Program layer | AGENTS.md, "Architecture"; owner ruling 9 | 12 |
| Pure, total core: no throwing, no partial functions, exhaustive matches, a structurally smaller argument or a decreasing natural-number measure on every recursion and loop | AGENTS.md; skill `exact-and-total` | 6.5, 7.7 |
| In `src/`: no loop statements, no `let`, no mutation outside classes, and every number other than 0 and 1 named as a constant | `.claude/skills/effect-v4/lint/eslint.rules.js`, lines 386 to 410 | 7.7 |
| No casts, no non-null assertions, no lint-disable comments | AGENTS.md, "Agent baseline"; same lint file | 5.4 |
| The grammar type, the parse interpreter and the analysis are separate | AGENTS.md; `vision.md`, "Anti-goals" | 5, 6, 7 |
| Nothing in the core knows one grammar | `vision.md`; AGENTS.md | 12 |
| No Node type package; any Node call a test needs is declared in `test/support/node.d.ts` | AGENTS.md | 11.3 |
| Lean toolchain v4.35.0; Mathlib `v4.35.0` at commit `56a005855ea17e0b0958f73ec801ae140b0a1679` for `proofs/heald`; fixtures free of Mathlib | owner ruling 7; `docs/dependency-intake.md` | 10, 17 |
| No `sorry` or `admit`; axioms report regenerated by `bun run proofs` | AGENTS.md, "Proofs"; skill `proof-dossier` | 10.8, 17 |
| The sandbox has no network | AGENTS.md, "Working under tarlatan" | 17 (Mathlib cache), C13 |
| Grammars well under a megabyte of input; editor lines under 100 characters | `vision.md`, "Non-goals"; `docs/use-cases.md` | 7.6 |

### Rulings and guards, with pointers

The table lists every ruling of the owner and of the coordinator, and
each approved guard, with the section where the design applies it.

| Ruling | What it settles | Where |
| --- | --- | --- |
| Owner 1 | Context-free meaning, unordered choice, Mathlib's `language` as the reference | 4.1, 5.5, 10.2 |
| Owner 2 | LL(1) only, checked at build; ambiguity undecidable; conflicts reported, never repaired | 4.2, 6.6, 6.8 |
| Owner 3 | `check` returns a `Result`; only a checked grammar parses; a test helper | 6.8, 12 |
| Owner 4 | Generic core over `T`, characters first, labels, no lexer | 4.3, 5.3, 9, 18 |
| Owner 5 | Stop at the first error; non-empty list of diagnostics | 7.4 |
| Owner 6 | Verification-guided development, executable Lean model, differential tests | 4.4, 10, 11 |
| Owner 7 | Mathlib pin; fixtures free of it; Lean totality for termination | 10.1, 10.7, 17 |
| Owner 8 | Grammars are data | 5.1, 5.4 |
| Owner 9 | The layers | 12 |
| Owner 10 | Characters are code points; positions give line, column and offset | 9.1, 9.2 |
| Owner 11 | The four anchors; a provenance table | every decision; 13 |
| Owner 12 | Left recursion refused by name; the shipped combinators cover the usual cases | 5.1, 6.7 |
| Owner 13 | Error precedence by reading order | 9.3, 14.7 |
| Owner 14 | Approval of the design approves the theorem statements | 10 |
| Owner, trust boundary (2026-12-13) | No D5 for a grammar and input built through the public API when no other code mutates heald's objects or the built-ins it uses; in-process tampering is a stated assumption, freezing and `#rules` are defense in depth; cursors are internal, with no public cursor constructor | 5.2 ("Rule snapshots"), 7.4, 11.7, 12, 15.1 (rows 37 and 38) |
| C1 | Expected-next is exact; FOLLOW conventions | 6.4, 8, 14.5 |
| C2 | LL(1) implies unambiguous, as a proposed theorem | 10.6 (theorem U1) |
| C3 | Exact input; unpaired surrogates refused | 9.3 |
| C4 | Production-identified derivations, values, bridge to Mathlib | 5.6, 7.5, 10.3 |
| C5 | Shared serialization, bounded generator, correspondence gate | 11 |
| C6 | Comparison with entries 2, 3 and 4 | 10.9 |
| C7 | Conflict witnesses that may be end of input; alternative identity; factoring hints only when supported | 5.7, 6.8 |
| C8 | Cost model, progress and stack safety | 7.6, 7.7 |
| C9 | Position units, line breaks, `JSON.parse` scope, the LL(1) JSON grammar | 9.2, 14.6 |
| C10 | Three kinds of evidence; an independent oracle; planted defects | 11.5, 15, 16 |
| C11 | Gates in the first tranches | 17 |
| C12 | Departures from `docs/lean.md`; every vision goal; laws at an observation boundary | 2, 10.6, 10.10 |
| C13 | The sandbox | 17 |
| C14 | Statement blocks are the approval text; proof status apart from provenance | 10 |
| C15 | Terminals by equality and by class; payloads | 5.3, 6.3 |
| C16 | Evidence that does not go through the lowering | 11.6, 15 |
| C17 | Mathlib in CI and in the sandbox; where the runner builds | 11.4, 17 |
| Guard 1 | The core is exercised on a non-character alphabet from the start | 5.3, 11.4, 15 |
| Guard 2 | The result type of owner ruling 5 | 7.4 |
| Guard 3 | Editor feedback goes through `check` alone | 6.8, 18 |
| Guard 4 | Grammars stay plain data | 5.4 |

## 4. Approaches

The owner decided four questions on 2026-12-13. For each question, this
section gives the options, what each trades off, and the choice.

### 4.1 What a grammar means (owner ruling 1)

| Option | What it gives | What it costs |
| --- | --- | --- |
| Context-free grammar, unordered choice | A grammar denotes a language, a set of strings, defined by derivations. Choice between alternatives is symmetric, so the analysis can reason about every branch. Mathlib defines the language, so the proofs rest on a definition heald did not write (Mathlib note). | Some grammars are ambiguous, and ambiguity is undecidable in general (entry 9). heald needs a decidable sufficient condition (4.2). |
| Parsing expression grammar, ordered choice (entry 13) | "PEGs instead use prioritized choice", so a PEG cannot be ambiguous and parses in linear time (entry 13). | A mistake in a grammar is resolved silently by the order of alternatives. The meaning of a grammar is its procedure, so the analysis is weaker: a later alternative can be dead with no warning. |

The owner chose context-free meaning with unordered choice, stated
against Mathlib's `ContextFreeGrammar.language` (A1: entry 13 for the
contrast; the Mathlib note for the definition).

### 4.2 Which grammars heald accepts (owner ruling 2)

Ambiguity of an arbitrary context-free grammar is undecidable (entry 9:
Cantor 1962, Floyd 1962, Chomsky and Schützenberger 1963, confirmed
through Hoogeboom's notes, Theorem 8). So heald cannot accept exactly
the unambiguous grammars. It accepts a decidable subclass instead.

| Option | Decided when | What it costs |
| --- | --- | --- |
| LL(1), checked when the grammar is built, from nullability, FIRST and FOLLOW (entries 3, 10 and 11) | Before any input | Refuses some unambiguous grammars, such as `S -> a \| a b`; the author left-factors them. |
| A general parser: Earley's algorithm (entry 14), as the Haskell `Earley` library does (entry 16) | Never: ambiguity appears at runtime, as several parses | O(n³) in general (entry 14); expected-next and errors must merge many parse states. |
| ALL(*), verified as CoStar (entry 5) | At runtime | "Detects ambiguous inputs", so ambiguity is found per input and never per grammar. |
| LR(1) with a validator (entry 18) | Before input | A parser generator and an automaton; expected-next from LR states; far from an applicative combinator library. |
| Typed context-free expressions (entry 2) | Before input, by type checking | Uses FLast in place of FOLLOW; well-typed grammars are proved unambiguous (entry 2). A close cousin; section 10.9 compares. |
| LL(1) by derivatives and zippers (entry 4) | Before input | Uses "should-not-follow" sets in place of FOLLOW (entry 4). Also a cousin; section 10.9. |

The owner chose LL(1) with classical nullability, FIRST and FOLLOW,
checked by `check` before a grammar can parse (A1: entries 3, 10 and 11;
A2: Swierstra and Duponcheel restricted their applicative parsers to
LL(1) with static first sets and nullability, entry 1). The LL(1) check
is sufficient for unambiguity and is not necessary for it:
`S -> a | a b` is unambiguous and refused. No checked source shows that LL(1)
implies unambiguity (entry 10 marks it NOT FOUND), so the design proposes to prove it
(theorem U1, section 10.6).

heald never rewrites a grammar. A conflict is reported with both
alternatives and the shared lookahead, and, when the structure supports
it, with a left-factored form for the author to adopt (C7, section 6.8).

### 4.3 What the terminals are (owner ruling 4)

| Option | Gives | Costs |
| --- | --- | --- |
| A core generic over a terminal type `T`, with characters as the first instance | Mathlib's grammar is generic over its alphabet (Mathlib note), so the proofs are generic too. A lexer can be added later as a second instance with no core change. | The core cannot assume anything about characters; ranges and positions live in Format. |
| A character-only core | Simpler types | A lexer would need a core change; the proofs would be about code points only. |
| Two levels in 1.0 (lexer, then grammar), as typescript-parsec does (`docs/prior-art.md`, checked by `npm view` for version only) | Expected sets over tokens read better | More machinery before the first user is served. |

The owner chose a generic core, a character instance in 1.0 and no lexer
(A1: the Mathlib note; A2: labels as Parsec's `<?>`, entry 12, give
named expectations without a lexer). Guard 1 holds from the first test:
the core is exercised on a structured token alphabet (section 5.3).

### 4.4 How the proofs reach the code (owner ruling 6)

| Option | Link to shipped code | Costs |
| --- | --- | --- |
| Verification-guided development (entry 6): an executable Lean model, theorems about it, the TypeScript transcribed function for function and compared with the compiled model by differential tests | Differential tests, bounded | The gap between model and code is closed by testing only; section 11.7 states it. |
| Write the core in Dafny and compile it to JavaScript | Translation | No Mathlib definition to state against, output that is not idiomatic Effect, a runtime dependency. Declined by the owner. |
| Extraction from Lean | Translation | Lean has no JavaScript extraction in its toolchain; output would not be Effect code. |
| No proofs, a bounded oracle only (`docs/lean.md`, "Proposal") | Tests only | Superseded by owner rulings 6 and 7. |
| Translation validation (entry 18): check each artifact against the grammar | A verified checker per artifact | Fits generated automata; heald has no generated artifact to validate. |

The owner chose verification-guided development (A1 and A3: entry 6
reports 4 soundness bugs found by proof and 21 by differential and
property testing in Cedar).
## 5. The grammar

### 5.1 The combinators

A grammar of type `Grammar<T, A>` recognizes sequences of terminals of
type `T` and yields a value of type `A`. Eight forms are primitive: they
are the Domain's data constructors and the Lean model's `Expr`
constructors (section 10.2). Every other combinator is defined from
them.

| Combinator | Primitive or derived | Meaning |
| --- | --- | --- |
| `terminal(c)` | primitive `Term` | One terminal that the class `c` admits (5.3); yields the input terminal itself |
| `pure(a)` | primitive `Pure` | Matches the empty sequence; yields `a` |
| `map(g, f)` | primitive `Map` | Matches what `g` matches; yields `f` of its value |
| `zipWith(g, h, f)` | primitive `Zip` | Matches a `g` then an `h`; yields `f` of the two values (the applicative product) |
| `oneOf(g1, ..., gk)` | primitive `OneOf` | Matches what any alternative matches; unordered (4.1) |
| `many(g)` | primitive `Many` | Zero or more `g`, yields the array of values |
| `label(g, name)` | primitive `Label` | Matches what `g` matches; in expected sets, stands for `g`'s first terminals under `name` (8.4) |
| `ref(name)` | primitive `Ref` | The rule called `name` (5.2) |
| `fail` | derived: `oneOf()` | The empty grammar: matches nothing; the unit of `oneOf` |
| `zip(g, h)` | derived: `zipWith(g, h, (a, b) => [a, b])` | Pair of values |
| `ap(gf, ga)` | derived: `zipWith(gf, ga, (f, a) => f(a))` | Applicative apply |
| `as(g, b)` | derived: `map(g, () => b)` | |
| `zipLeft(g, h)`, `zipRight(g, h)` | derived from `zipWith` | Keep one side's value |
| `optional(g)` | derived: `oneOf(map(g, Option.some), pure(Option.none()))` | |
| `many1(g)` | derived: `zipWith(g, many(g), cons)` | One or more; yields a non-empty array |
| `sepBy1(g, s)` | derived: `zipWith(g, many(zipRight(s, g)), cons)` | |
| `sepBy(g, s)` | derived: `map(optional(sepBy1(g, s)), toArray)` | |
| `chainLeft(g, op)` | derived: `zipWith(g, many(zip(op, g)), foldLeft)` | Left-associative chains with no left recursion (owner ruling 12) |
| `chainRight(g, op)` | derived: `zipWith(g, many(zip(op, g)), foldRight)` | Right-associative chains |
| `between(open, close, g)` | derived from `zipRight`, `zipLeft` | |

The character instance adds `char`, `string`, `range`, `anyOf`,
`noneOf`, `asciiDigit`, `hexDigit`, `asciiLetter` and `anyCodePoint`
(section 9.4); all of them build `terminal` and `zipWith` nodes.

Repetition is primitive. The task's input domain lists recursion
through named references as the way to recurse, so `many` could be
written as a named rule (`R -> g R | ε`). But a combinator cannot invent
a rule name without either breaking plain data (a thunk) or giving the
rule an identity that depends on how the grammar was assembled. So
`Many` is a primitive whose meaning is defined by its lowering, a fresh
node `n` with the two productions `n -> ε` and `n -> m n` (5.5). The
analysis sees only those standard productions, so repetition brings in
no new theory. The owner chose this (question Q2, section 19).

### 5.2 Named references and recursion

Recursion goes through names (owner ruling 8). A rule set is an ordered
list of named grammars and a start name. In the TypeScript facade it is
written as a record, so names are checked by the compiler:

```ts
// Sketch, facade: a rule set written as a record. The value types are
// given once, so each ref is typed by the rule it names.
const json = Rules.define<{ value: Json; array: ReadonlyArray<Json> }>()(
  (r) => ({
    value: oneOf(r.ref("array"), jsonString, jsonNumber /* ... */),
    array: between(token("["), token("]"), sepBy(r.ref("value"), token(","))),
  }),
  "value",
)
```

The reference is lazy: `r.ref("array")` is a data node holding the
name, which the lowering, the analysis and the wire format read. The
Domain's rule set is a plain list of `[name, grammar]` pairs, so data
built in other ways (the differential tests' wire format, generators, a
future grammar loader) can hold a duplicate name or an undefined
reference. `check` refuses both (section 6.8, refusals R1 to R3). A
reference also records the rule set that built it, and `check` refuses
a reference that another rule set built (R8, "Reference ownership"
below).

#### Typed references without casts

A rule set's rules have different result types (above, `Json` and
`ReadonlyArray<Json>`), and evaluation (7.5) must hand the value of the
referenced rule back at the reference's own type. Looking the rule up
by its name in a list of rules of mixed types cannot do that: the list
entry's type is hidden, and recovering it would need a cast. heald
never looks a rule up by name at a type. Instead, each reference node
holds, beside its name, a resolver that returns the referenced grammar
at the reference's type:

```ts
// Sketch, Domain. The resolver is used only by evaluation; the
// lowering and the analysis read the name and the owner.
interface RefNode<T, A> {
  readonly _tag: "Ref"
  readonly owner: Owner // the rule set that built this reference
  readonly name: string
  readonly resolve: () => Option.Option<Grammar<T, A>>
}
```

No public function builds a `RefNode` from a name alone. References are
made only by the two rule-set entry points, which tie the name and the
resolver to the same rule:

- The record entry point, `Rules.define<R>()(build, start)`, where `R`
  maps each rule name to its result type. It builds the rules in the
  constructor of a Domain class, `RecordRules`, roughly
  `this.#rules = snapshot(build({ ref: (k) => refNode(k, () => Option.some(this.#rules[k])) }))`,
  where `snapshot` makes the frozen copy described under "Rule
  snapshots" below. The class never keeps the record `build` returns.
  `#rules` is an ECMAScript private field, so no code outside the class
  body can read it or assign it, and the constructor freezes the
  instance before it returns (see "Rule snapshots").
  `this.#rules` has the type `{ readonly [K in keyof R]: Grammar<T, R[K]> }`,
  so for a key `k` of type `K`, `this.#rules[k]` has the type
  `Grammar<T, R[K]>`, and `r.ref(k)` returns `Grammar<T, R[K]>`. The
  name-to-type relation is the record type itself; TypeScript checks it
  at every `r.ref` and every rule body, and no value is ever converted
  from one type to another. The resolver reads `this.#rules` only when
  evaluation calls it, after the constructor has finished; the field is
  readonly and assigned once, which the lint allows inside a class. The
  record's keys are distinct, so this entry point cannot produce R1.
- The list entry point, `Rules.fromList<T, V>(build, start)`, where
  every rule has the one result type `V`, as in the Lean model. `build`
  receives `ref: (name: string) => Grammar<T, V>` and returns the list
  of `[name, grammar]` pairs. The builder keeps only a frozen copy of
  that list, in the private field `#rules` of a frozen instance of a
  second Domain class, `ListRules` (see "Rule snapshots" below). A
  reference's resolver finds the first rule of that name in the copy,
  as Lean's `Grammar.lookup` does (10.2), and returns `Option.none()`
  when there is none. This is the form that the
  wire reader, the generators and any future loader use, and it can
  hold R1 and R2, which `check` reports.

Evaluation calls `resolve()` at a reference and evaluates the subtree
against the grammar it returns. For the record form it is always
`some`. For the list form it is `none` only for an undefined name,
which `check` refuses, so a checked grammar never meets it; if it did,
evaluation would return `none` and the parse would end in D5, the
mirror of Lean's `seval` returning `none`. T03 must pass one
TypeScript check: the record type above compiles with no cast. If
TypeScript needs one, the tranche stops and reports the line (5.4).

#### Rule snapshots

The record or list that `build` returns belongs to the caller.
TypeScript's `readonly` holds only at compile time: a caller can build
an ordinary mutable record, return it through the readonly type, keep
an alias to it, and assign to it after `check`. Take the rule set
`start = ref("x")`, `x = as(token(a), 1)`, built with
`Rules.define<{ start: number; x: number }>()`, where `token(a)`
stands for `terminal(c)` with `c` the class of the test alphabet's
kind `a` (5.3). `check` passes. If the builder kept the returned record, the caller could then assign
`x = pure(0)` through the alias. The checked grammar's lowered form and
tables would still describe `as(token(a), 1)`, so the parser on input
`a` would build the tree `one(tok(a))` under the reference, while the
resolver would now return `pure(0)`, which expects `unit`. Evaluation
would fail, and the parse would end in D5 after a successful `check`.
The list form is open to the same change through the returned array,
and through any `[name, grammar]` pair the caller keeps.

So each builder, when it constructs the rule set, takes an immutable
snapshot of the rules and owns it. The guarantee covers the record or
list the caller passed in: keeping an alias to it is ordinary use of
the public API, and the snapshot makes the alias harmless.

The guarantee and its trust boundary follow an owner ruling of
2026-12-13. For a grammar and input built through heald's public API,
when no other code mutates heald's objects or the JavaScript built-ins
heald uses, D5 is never produced; theorem P1 proves this for the
model, and P1p for expected-next. heald assumes, and does not
guarantee, that no other code running in the same JavaScript program
tampers with it: patched built-ins, `Proxy` wrappers around heald's
objects, and reflection on heald's objects (`Reflect.set`,
`Object.defineProperty`, assignment to a prototype) are outside what
heald promises. The mechanisms below that go past the snapshot (the
private field `#rules`, frozen instances, classes, prototypes, nodes,
owners, cursors and checked grammars) are defense in depth. They make
the common forms of tampering fail loudly or do nothing, and K20
checks them, but the guarantee does not rest on them, and reviews do
not hunt for further tampering routes.

A caller can reach six kinds of object after `check` (the record and
the list are one kind, with a bullet each): the record or list it
passed in, the rule set, the nodes, the owner, the cursors
heald builds for it (7.4), and the checked grammar (with anything a
result shares with it). Each has its own runtime mechanism:

- The record form reads each own enumerable key of the returned record
  once, and copies each key with its grammar into a fresh object that
  only the `RecordRules` instance holds. It freezes that object with
  `Object.freeze` before the constructor returns. Every resolver and
  `lookup` read the frozen copy, never the returned record. A getter or
  proxy on the returned record runs once, at the snapshot, and never
  again.
- The list form reads the returned list once, element by element, and
  copies each pair's name and grammar into a fresh frozen pair inside a
  fresh frozen array. Copying the outer array alone would not be
  enough: a caller who kept a pair could still assign its grammar slot.
- Protecting the rule set itself is defense in depth. `RecordRules`
  and `ListRules` hold the snapshot in the ECMAScript private field `#rules`, which no code outside the
  class body can read, assign or replace: `Reflect.set(ruleSet, "rules", …)`
  names a different, public property, and nothing in heald reads one.
  The constructor freezes the instance as its last step, so its public
  fields (`owner` and `start`) cannot be assigned, and no property can
  be added to shadow a method. The module that declares each Domain
  class (`RecordRules`, `ListRules`, `Owner`, and any added later)
  freezes the class and its prototype when it loads, so a method cannot
  be replaced through the prototype either. A frozen object cannot have
  its prototype changed.
- Protecting nodes is defense in depth. Every smart constructor of
  `src/domain/Grammar.ts` returns a frozen node whose children are nodes those constructors made, so a node the
  caller holds, such as the `as(token(a), 1)` above, cannot be changed
  either. A reference node holds its owner, its name and its resolver,
  and the resolver reads only the private snapshot.
- An `Owner` has no fields, and the builder freezes it, so nothing can
  be added to it (defense in depth).
- Cursors. heald builds every cursor itself, from the array or string
  the caller passes to `parse` or `expectedNext`, and freezes it; it
  exports no cursor constructor and no cursor type a caller could
  implement (7.4). So a cursor's `bound` is always the one heald
  computed from the input, never a value a caller chose. The freezing is
  defense in depth; what the guarantee needs is that no caller supplies
  a cursor.
- Protecting the checked grammar is defense in depth. `makeChecked`
  (`src/domain/Checked.ts`) freezes every container it receives before it returns, deepest first: the
  lowered form, its node list, each `[id, shape]` pair, each shape and
  each array a shape holds, and each node id with its path; each of the
  four tables, each `[id, entry]` pair, and each entry heald built (an
  item list and its items, an epsilon tree, a class of the character
  instance); and last the `Checked` object itself. Each container has a
  known Domain type, so there is one freezing function per type, and
  each recurses on a structurally smaller part: the lowered form is
  flat (nodes name each other by id, never by pointer), and trees are
  finite. A frozen container rejects every assignment, so
  `Reflect.set` on `source`, `lowered`, a table field, a table's array,
  a pair or an entry returns `false` and changes nothing. A result that
  shares a part with the tables, such as the expected items of a
  diagnostic, shares a frozen part, so changing the result cannot reach
  the tables.

A checked grammar holds the snapshot rule set and the lowered form and
tables that `check` computed from it. No caller can reach the snapshot
through the public API, and heald itself never writes to the snapshot,
the lowered form or the tables. So, under the trust boundary above, the
lowered form, the tables, the parser and every resolver read the same
rules for as long as the checked grammar exists. The Lean model makes
this assumption for free: there a `Grammar` is a value, and nothing can
change it after `check` (11.7).

heald states three assumptions and guarantees none of them:

1. No other code in the same program mutates heald's objects: no
   reflection on them (`Reflect.set`, `Object.defineProperty`,
   prototype assignment) and no `Proxy` wrapping of them. The defense
   in depth above makes the usual forms fail, but heald does not
   promise that every form does.
2. The JavaScript built-ins heald uses (`Object.freeze`,
   `Array.prototype` and the rest) are unmodified.
3. The data the user supplies is not changed afterward. Freezing stops
   at it, because freezing it would change the user's own objects: the
   value of a `pure`, the functions passed to `map`, `zipWith` and
   `many`, the input's tokens, and the kinds and classes a user's own
   terminal algebra returns. These fall under the purity assumption of
   5.6, which this design extends from functions to the data the user
   hands heald, as Effect code requires. A function whose closure reads
   mutable state is outside that assumption.

The regression test for the guarantee itself is the record and list
cases of check K20 below. They use the public API only: each keeps an
alias to what `build` returned. The node, rule-set, cursor and checked
cases of K20 use reflection, which is outside the guarantee. Section 15 labels
them defense-in-depth checks, and they stay so that K20 catches a change
that drops a freeze or the private field.

Check K20 (section 15) runs through the Domain builders over the
structured test alphabet. It builds `start = ref("x")`,
`x = as(token(a), 1)` and keeps an alias to what `build` returned. In
the record case (the guarantee), after `check` passes, the caller
assigns `x = pure(0)` through the alias. In the list case (the
guarantee) the caller first replaces the array's element for `x` with
`["x", pure(0)]`, and in a second run assigns the grammar slot of the
pair it kept. The remaining cases are defense in depth. In the node
case the caller tries `Reflect.set` on the held `as(token(a), 1)` node,
which must return `false`. In the cursor case, a Domain test calls
`fromArray` on `[a]` and tries `Reflect.set` on the cursor's `bound`
with `0`, which must return `false`. In the rule-set case the caller tries
`Reflect.set(ruleSet, "rules", { start: ref("x"), x: pure(0) })`, then
`Reflect.set` on `owner` and on `start`, then defining an own `lookup`
on the instance, then `Reflect.set` on `lookup` of the class's
prototype; each must return `false`. In the checked case the caller
holds the `Checked` that `check` returned and tries, each attempt on a
fresh `check`, `Reflect.set` on its `source` (with the rule set of
`start = ref("x")`, `x = pure(0)`), on its `lowered`, on the element of
`lowered`'s node list for `x`'s root (with the pair of that id and the
shape `pure 0`), on the element of the FIRST table for `x`'s root (with
the pair of that id and the empty class), and on the entry slot of that
table pair (with the empty class); each must return `false`. After
each attempt, `lookup("x")` on the rule set must still return the original node, `check` must return the same result as
before, and `parse` on `a`, with the same `Checked` in the checked case,
must return `Result.succeed(1)`, never D5 or a syntax error.
Planted defect M73, a record builder that keeps the returned record in
place of the snapshot, fails the record case: `lookup("x")` returns
`pure(0)` and `parse` on `a` ends in D5. M74, a list builder that copies
the outer array but keeps the caller's pairs, fails the pair case. M75,
a smart constructor that returns an unfrozen node, fails the
`Reflect.set` case. M76, a rule set that keeps its snapshot in a public
field `rules` and is not frozen, fails the rule-set case:
`Reflect.set(ruleSet, "rules", …)` returns `true`, `lookup("x")`
returns `pure(0)`, and `parse` on `a` ends in D5. M77, a `makeChecked`
that freezes nothing, fails the checked case at `source`: the
assignment succeeds, the parser builds `one(tok(a))` under the
reference from the unchanged tables, evaluation reads `pure(0)` through
the new source, and `parse` on `a` ends in D5. M78, a `makeChecked` that
freezes the `Checked` object but not what it holds, passes the `source`
and `lowered` attempts and fails the three inner ones. At the node list,
the parser still admits `a` at `x`'s root from the FIRST table, `expand`
finds the shape `pure 0`, and `parse` on `a` ends in D5. At the FIRST
table, the step at `x`'s root finds `a` outside the empty class and
`x`'s root is not nullable, so `parse` on `a` ends in a syntax error;
the entry slot gives the same. Both results are wrong, because K20
requires `Result.succeed(1)`. M79, a `fromArray` that returns an unfrozen cursor, fails
the cursor case: `Reflect.set` returns `true`, and the parse of `a` run
on that cursor through the internal Features `parse` gets fuel
`4 · L · 0 + 2`, too little, and ends in D5. M73 and M74 break the
guarantee itself; M75 to M79 break only the defense in depth.

The guarantee also requires that no caller can supply a cursor, and
check K21 (section 15) covers this. At runtime it lists what every
package entry point exports and fails if `fromArray`, `fromString` or a
cursor type is among them. At the type level (vitest's `expectTypeOf`)
it asserts that the input parameter of the public
`parse` and `expectedNext` is exactly `ReadonlyArray<T>` and that of
`Text.parse` and `Text.expectedAfter` exactly `string`. Planted defect
M80, a facade that re-exports `fromArray`, fails the runtime half;
M81, a public `parse` that takes a `Cursor`, fails the type half.

Whether `Object.freeze` and ECMAScript private fields pass the vendored
lint rules is unverified; T03 checks both first. If a rule blocks
either, T03 stops and reports the line and the rule (AGENTS.md, "Agent
baseline").

#### Reference ownership

A reference node is an ordinary `Grammar<T, A>`, so nothing in its type
stops it from leaving the rule set that built it. A reference made by
one rule set can be placed in another, either directly or inside a
rule body copied from the first set. Its resolver still reads the first
set, while `check` and the parser read the name in the second. Without
a further rule the two would disagree. Take a first rule set whose
rule `x` is `pure(0)`, and a second whose rule `x` is
`as(char("a"), 1)`, both of type `number`. Suppose the second set's
start rule is the first set's reference to `x`. `check` would validate
the second set's `x` by name, and on the input `a` the parser would
build, under the reference, the tree `one(tok(a))` of the second set's
`x`. Evaluation would then hand that subtree to the first set's
`pure(0)`, which expects `unit`, and the parse would end in D5
after a successful `check`.

heald rules this out with ownership, enforced by a named refusal:

- Each call of `Rules.define` or `Rules.fromList` makes one fresh
  `Owner` value, a Domain class with no fields, and stores it in the rule
  set it returns. Every reference that call builds holds that owner.
  `Owner` has no public constructor, and nothing else makes one.
- Two owners are compared by reference identity (`===`). It is the only
  identity comparison in the core, and it is what ownership means: two
  calls of a builder are two rule sets, even when their rules are
  written alike.
- Stage 1 of `check` refuses every reference whose owner is not the
  owner of the rule set being checked, with R8 `ForeignReference`
  (6.8), which gives the reference's rule name and its node id. A
  checked grammar therefore holds only its own references. For those
  the resolver and the name agree: the record form's resolver reads
  `this.#rules[k]`, the rule named `k` in the same set, and the list
  form's resolver finds the first rule of the name in the same list, as
  `lookup` does.
- The Lean model records the owner as a number on each reference and on
  the rule set (`Expr.ref o r` and `Grammar.owner`, 10.2), and its
  `check` makes the same comparison, so the refusal is in the approved
  definitions and in the differential tests. The wire format numbers
  owners (11.3). The lowering copies the owner into each reference
  node; the analysis and the parser never read it, and only stage 1
  does.

The regression is check K18 (section 15). It builds the two rule sets
above through the public API, with one more rule in the first set:
`y: map(ref("x"), (v) => v + 1)`, whose body wraps the first set's
reference to `x`. In the first case the second set's start rule is the
bare reference, and `check` on the second set must return exactly
`[ForeignReference("x", ⟨start, []⟩)]`. In the second case the second
set's start rule is the first set's whole `y` body, `map` over that
reference. The `map` node is `⟨start, []⟩` and its child, the
reference, is `⟨start, [0]⟩` (5.5, the `Map` row of the lowering
table), so `check` must return exactly
`[ForeignReference("x", ⟨start, [0]⟩)]`. Planted defect M50, a `check`
that skips the ownership test, accepts the grammar, and `parse` on `a` then ends
in D5; K18 also asserts that no input gives D5 after a successful
`check`.

Whether `===` on class instances passes the vendored lint rules is
unverified; T03 checks it first. If a rule blocks it, T03 stops and
reports the line and the rule (AGENTS.md, "Agent baseline").

The Lean model has one value type `V` for the whole grammar, so it has
no typed lookup to model. The record form corresponds to the Lean
grammar whose `V` is the tagged union of `R`'s value types: the same
trees, the same functions on the values, the same results. The extra
typing is a TypeScript refinement that guarantees each function gets a
value of the type it expects; it does not change which value it gets,
and the gap table (11.7) lists it.

The following example, traced by hand, has two rules with different
result types.

```ts
// Sketch, facade. `num` yields a number; `list` yields an array of them.
const numbers = Rules.define<{ num: number; list: ReadonlyArray<number> }>()(
  (r) => ({
    num: map(many1(asciiDigit), digitsToNumber),               // Grammar<CodePoint, number>
    list: between(char("["), char("]"), sepBy(r.ref("num"), char(","))),
  }),
  "list",
)
```

| Step | Types and values |
| --- | --- |
| 1 | In `build`, `r.ref("num")` has the type `Grammar<CodePoint, R["num"]>`, that is `Grammar<CodePoint, number>`, and holds the name `"num"` and a resolver reading `this.#rules.num` |
| 2 | `sepBy(r.ref("num"), char(","))` has the type `Grammar<CodePoint, ReadonlyArray<number>>`, so `list` has the type `R["list"]` demands; a rule body of the wrong type fails to compile |
| 3 | `check` lowers both rules by name: the reference becomes a node of shape `ref` whose one production is the root node of `num` |
| 4 | Parsing `[1,23]` builds a tree whose `list` part holds two subtrees of the shape `one(d)` at the reference node, each `d` a tree of `num`'s root |
| 5 | `evaluate` reaches the reference node with `one(d)`, calls `resolve()`, gets `some(this.#rules.num)` at the type `Grammar<CodePoint, number>`, and evaluates `d` against it: `digitsToNumber([0x31])` is `1`, and for the second `23` |
| 6 | `sepBy`'s `zipWith(..., cons)` receives `1` and `[23]` at the type `number` and `ReadonlyArray<number>`, and `list` yields `[1, 23]` |

At no step does a value pass through a type it does not have.

### 5.3 Terminals: equality, classes and payloads (C15)

Terminals reach a grammar two ways: as one terminal matched by the
supplied equality, and as a class matched by a decidable test. Both are
classes in one algebra that the instance supplies:

```ts
// Sketch, Domain: what the generic core needs from an alphabet.
// C is the instance's class type; every operation is total.
export interface TerminalAlgebra<T, C> {
  readonly member: (c: C, t: T) => boolean
  readonly only: (t: T) => C          // the class of terminals equal to t
  readonly union: (a: C, b: C) => C
  readonly intersection: (a: C, b: C) => C
  readonly witness: (c: C) => Option.Option<T> // the first member in the witness order, or none
  readonly empty: C
  readonly equivalence: Equivalence.Equivalence<C>
}
// Derived, not supplied: isEmpty(c) = Option.isNone(witness(c)).
```

Each instance must satisfy the following laws, which property tests
check per instance (section 15): `member(union(a, b), t)` is `member(a, t) || member(b,
t)`; `member(intersection(a, b), t)` is `member(a, t) && member(b, t)`;
`witness(c)` is `none` exactly when no terminal `t` is a member, and
when it is `some(t)`, `member(c, t)` holds and `t` comes first among
the members of `c` in the instance's witness order; `member(only(u),
t)` holds exactly when `t` equals `u` under the instance's equality;
and a class never separates two terminals that the equality calls
equal. The witness order is the instance's own, stated in the "Witness"
column of the table below, and it need not order all of `T`: it orders
the members of each class value, so `witness` is a function of the
class and the same class always gives the same witness. Members equal
under the instance's equality count as one place in the order, and the
witness is the token that the order's rule names for that place.

So a class is inhabited exactly when it is non-empty, and emptiness is
a statement about actual terminals. The witness is what a conflict
report shows as its concrete shared terminal
(6.6), and what the Lean model's `Realized` hypothesis (below) asks of
every class in a grammar.

FIRST and FOLLOW sets are classes, and the LL(1) check compares two
classes by `isEmpty(intersection(a, b))`. Three instances ship:

| Instance | Classes | Witness, and the witness order | Layer |
| --- | --- | --- | --- |
| Kinds: `kinds({ kindOf, kinds, sample })` for a token type whose equality is "same kind", with a finite kind type `K` (a string literal union), the list of all kinds in display order, and a sample token of each kind | Finite sets of kinds | Order: tokens ordered by the position of their kind in `kinds`. Witness: `sample` of the first kind in the class in that order | Domain |
| Representatives: `representatives(equivalence)` for any `Equivalence<T>` | Finite unions of equivalence classes, each given by a representative; intersection and emptiness decided by the equivalence; no complement | Order: the order in which the class's representatives were named, which the class value stores as a list. `only(u)` names `u`; `union(a, b)` lists `a`'s representatives, then those of `b` that no representative of `a` equals; `intersection(a, b)` keeps, in `a`'s order, those of `a`'s representatives that some representative of `b` equals. Witness: the first representative in that list. There is no order on all of `T`, and the law does not need one | Domain |
| Code points (section 9.4) | Finite unions of code point ranges, sorted and disjoint | Order: numeric order of code points. Witness: the lowest code point of the first range | Format |

The kinds instance's law for `sample` is `kindOf(sample(k)) = k` for
every `k` in `kinds`, checked by K3. It is what makes every kind
inhabited: without it, a class holding a kind that no token has would
be non-empty as a set of kinds and empty as a set of tokens.

A class is never an arbitrary function `(t: T) => boolean` (C15),
because the analysis must intersect classes and
decide emptiness, and a bare function supports neither. A decidable
predicate enters a grammar through the instance, which turns it into
an exact class:

- code points: `satisfy(p)` evaluates `p` on every scalar value once,
  when the grammar is built, and records the maximal runs where it
  holds as ranges. The domain is finite (1,112,064 values), so the
  class is exact; the cost is one pass, paid once per helper. The
  shipped helpers (`asciiDigit`, `hexDigit` and the others of 9.4) are
  written as ranges directly and pay nothing.
- kinds: `satisfyKind(p)` takes a predicate on kinds and evaluates it
  on each kind in `kinds`. A predicate on tokens could separate two
  tokens of the same kind, which the class law forbids, so
  the type does not offer it.
- representatives: no predicate form. Each class of this instance is
  the union of the representatives named, since the instance has no
  list of all equivalence classes to test.

A terminal parser yields the actual input terminal, never the
representative in the grammar (C15). The parser stores the input token
in the derivation tree (5.6), and `map` reads the tree. With the kinds
instance over tokens `{ kind: "num", text: "1" }` and `{ kind: "num",
text: "2" }`, which are distinct and equal under the supplied equality:

- `oneOf(token(num1), token(num2))` is refused with a conflict on kind
  `num`;
- `token(num1)` accepts the input `num2`;
- `map(token(num1), (t) => t.text)` on the input `num2` yields `"2"`.

This test alphabet is guard 1: from the first Features tranche on
(section 17), tests exercise the generic core on structured tokens with
equal-but-distinct values.

Mathlib's rules form a finite set, so classes reach Mathlib through
kinds. The Lean model (section 10.2) takes a kind type `K` and a function `kind : T ->
K`, and a class is a `Finset K`. A class node expands to one Mathlib
rule per kind in the class, a finite set. For the kinds instance this
is exact. For code points, `K` is the type of Unicode scalar values,
which is finite, so a range expands to finitely many rules. For the
representatives instance with an infinite `T`, the restriction is
stated: the Lean theorems apply through the finite quotient formed by
the equivalence classes of the representatives that the grammar
mentions plus one class for every other terminal. A grammar never
distinguishes two terminals in the same block of that quotient, so the
quotient language determines the token language. That last step is an
argument, not yet checked; the representatives instance has its own
property tests (section 15, check K3).

Mathlib's language, the kind language, is a set of strings of kinds,
while C1 speaks of tokens. The kind language and the token language
agree only when
every kind a grammar's classes mention is the kind of some token. In
Lean this is the hypothesis `Lowered.Realized g kind` (10.3): for every
class node and every kind in its class, some token has that kind.
Without it the statements fail at the token level: with `T` the unit
type, `kind` constant at `a`, and a start rule matching the class
`{b}`, the grammar is admissible and its kind language is `{b}`, but no
token sequence is a member, and offering `b` would be offering a token
that does not exist. Each shipped instance meets the hypothesis:

| Instance | Lean `K` and `kind` | Why every kind in a class is realized |
| --- | --- | --- |
| Kinds | `K` and `kindOf` | `kindOf(sample(k)) = k` (K3) |
| Code points | scalar values, the identity | every scalar value is its own token |
| Representatives | the quotient blocks, the block map | a class is a union of named representatives, so each kind in it contains its representative; the block of "every other terminal" is in no class, because the instance has no complement |

The token-level theorems (P5t and the lifting lemma G4 in 10.3 and
10.6) assume `Realized` and state C1 over tokens. The kind-level ones
(P5) need no such hypothesis and remain the statements against
Mathlib's `language`.

### 5.4 Grammars are plain data (owner ruling 8, guard 4)

A grammar is an immutable tree of tagged nodes. It has no hidden
behavior and no shape that depends on input. The functions passed to
`map`, `zipWith` and `many` are stored in nodes as values; the analysis
never calls them.

Through the public API the grammar is immutable at runtime as well as
in the `readonly` types: each rule set keeps its own snapshot of the
rules, so an alias the caller kept to the record or list it passed in
cannot reach them, and heald never writes to a grammar or a checked
grammar. That holds within the trust boundary of 5.2, "Rule
snapshots": no other code mutates heald's objects or the built-ins it
uses. The absence of in-process tampering (patched built-ins, `Proxy`
wrapping, reflection on heald's objects) is a stated assumption. As defense in
depth, every node is frozen when it is built, the snapshot sits in the
ECMAScript private field `#rules` of a frozen rule set, and
`makeChecked` deeply freezes the checked grammar.

TypeScript cannot store `map(g: Grammar<T, X>, f: (x: X) => A)` in a
union over `A` without hiding `X`. heald hides it with an existential
encoding and no casts:

```ts
// Sketch, Domain: the map node keeps X private. Code that needs the
// parts calls `open` with a function generic in X.
interface MapNode<T, A> {
  readonly _tag: "Map"
  readonly open: <R>(k: <X>(source: Grammar<T, X>, f: (x: X) => A) => R) => R
}
```

The analysis and the parser work on the lowered form (5.5), which is
untyped data. Values are computed afterward by walking the typed source
grammar together with the untyped derivation tree (7.5), so the typed
code never meets an untyped value. The walk crosses from one rule to
another through each reference node's resolver (5.2), never through a
lookup by name, so it keeps the referenced rule's type as well. If the
Domain tranche finds a place where TypeScript needs a cast, it stops and reports the line and the
rule (AGENTS.md, "Agent baseline").

Smart constructors build nodes and check nothing that needs the whole
grammar; whole-grammar invariants are `check`'s (section 6.8). Only
`check` produces a `Checked` grammar, and only a `Checked` grammar has
`parse` and `expectedNext` (owner ruling 3; skill `exact-and-total`,
rule 2).

### 5.5 The lowered form

`check` first translates the rule set into a flat lowered form. Every
node of every rule body becomes a node of the lowered form, identified
by a `NodeId`: the rule's name and the path of child indices from the
rule's root. Each node has one shape and one or more productions. A
production's right-hand side is a list of symbols, each a class or a
node.

| Source node at id `n` | Shape | Productions (alternative index: right-hand side) |
| --- | --- | --- |
| `Term(c)` | `term c` | 0: `c` |
| `Pure(a)` | `pure a` | 0: empty |
| `Map(g, f)` | `map f n/0` | 0: `n/0` |
| `Zip(g, h, f)` | `seq f n/0 n/1` | 0: `n/0 n/1` |
| `OneOf(g1..gk)` | `alt [n/0 .. n/(k-1)]` | i: `n/i`, for each i; none when k = 0 |
| `Many(g)` | `star f n/0` | 0: empty ("stop"); 1: `n/0 n` ("repeat") |
| `Label(g, l)` | `label l n/0` | 0: `n/0` |
| `Ref(r)`, owned by `o` | `ref o r` | 0: the root node of rule `r` |

`n/i` is the id whose path is `n`'s path with `i` appended. A rule's
root has the empty path.

A lowered form is closed when its start node and every node that a
production names have a definition (`Lowered.Closed`, 10.4). The
lowering defines every child node it names, so a lowering is closed
exactly when the start rule and every referenced rule exist (theorem
G3c). Stage 1 of `check` refuses the other cases (R2, R3), so every
checked grammar's lowered form is closed (theorem H1c). The analysis
theorems that read a node's table entry where the node may lack a
definition assume closedness, because a table has no row for an
undefined node and returns its default there (10.5).

The lowered form is an ordinary context-free grammar over classes, with
one nonterminal per node, as the Mathlib note anticipates ("each
combinator node and each reference becomes a nonterminal"). The
analysis, the parser and expected-next read only the lowered form. A
mistake in the lowering would mislead all three in the same way, so
section 11.6 adds evidence that bypasses the lowering (C16), and
theorem G2 in section 10.3 proves that the lowering preserves
derivations and values.

### 5.6 Values, derivations and the map assumption (C4)

The parser returns a derivation tree. A tree records, at each choice,
which alternative was taken, and at each repetition, how many times it
repeated:

| Tree | Built for |
| --- | --- |
| `tok(t)` | a `term` node that matched the input terminal `t` |
| `unit` | a `pure` node |
| `one(d)` | a `map`, `label` or `ref` node |
| `two(d1, d2)` | a `seq` node |
| `pick(i, d)` | alternative `i` of an `alt` node |
| `many([d1, ..., dk])` | a `star` node that repeated `k` times |

A tree's value is computed by a fold over the source grammar and the
tree together (`seval` in Lean, section 10.3; `evaluate` in TypeScript,
section 7.5). Two alternatives with the same strings and different
values are told apart by `pick(i, ...)`. The bridge theorem G1 says a
string has such a derivation exactly when it is in Mathlib's `language`
of the translated grammar, and theorem P2 says a successful parse
returns the value of the unique derivation of its input.

This design assumes that every function passed to `map`, `zipWith`
and `many` is pure and total, as the core's own code is
required to be (AGENTS.md). heald does not catch an exception thrown by
one; it propagates as a defect. heald calls each such function once per
node of the derivation tree that uses it, at evaluation time, and never
during `check` or the analysis. In the Lean model these functions are
Lean functions, which are pure and total by construction of the
language.

The differential tests cannot send TypeScript functions to Lean. Their
wire format (section 11.3) holds the grammar's structure and functions
drawn from a fixed set of named constructors (tag a value, pair, first,
second, constant, list). Arbitrary user functions are covered by the
Lean theorems, which quantify over all functions, and by TypeScript
property tests; the differential tests cover the fixed set only.

### 5.7 Stable identity of alternatives (C7)

An alternative is identified by its node id and its alternative index:
`(rule, path, index)`. The id depends only on the rule set's structure,
so the same grammar built twice gives the same ids, and an edit to one
rule leaves the ids in other rules unchanged. A conflict report gives
the rule name, the path of the choice node, both alternative indices,
and a short description of what each alternative begins with (section
6.8). For a repetition, index 0 is "stop" and index 1 is "repeat".

### 5.8 Translation to Mathlib (C4)

The lowered form translates to a Mathlib `ContextFreeGrammar K` with
`NT := NodeId`, `initial` the start rule's root, and one rule per
production, where a class symbol expands to one rule per kind in the
class. The translation forgets alternative indices and values, which is
why the theorems use derivation trees (5.6) and relate them to Mathlib
by the bridge theorem G1. The exact definition is the Statement block
`toCFG` in section 10.3, for review with the other statements.
## 6. The analysis

All of the analysis runs inside `check`, on the lowered form, before
any input. Write `L` for the number of lowered nodes and `P` for the
number of productions. Each set below is computed by rounds of a
monotone step function, starting from the empty set, with a fixed
upper bound on the number of rounds (6.5). Sets of terminals are
classes of the instance's algebra (5.3), so they stay small for code
points.

Every claim in this section about a checked grammar assumes that its
rules cannot change after `check`, as a Lean `Grammar` value cannot.
The TypeScript meets that assumption within the trust boundary of 5.2,
"Rule snapshots": for a grammar built through heald's public API, when
no other code mutates heald's objects or the JavaScript built-ins it
uses. Both builders keep their own snapshot of the rules, so a caller
who kept an alias to the record or list it passed to a builder can
assign to the alias, but the rule set, its lowered form and the tables
`check` computed from it do not see the change (K20, record and list
cases). heald itself never writes to them. heald assumes there is no
in-process tampering (patched built-ins, `Proxy` wrapping, reflection on
heald's objects), and gives no guarantee against it. As defense in
depth, the snapshot sits in the private field `#rules` of a frozen rule
set, every node is frozen,
and `makeChecked` freezes the `Checked` object, its lowered form and
every table container before `check` returns it, so the usual
reflective assignments return `false` and change nothing (K20, the
other cases). The data the user supplies (values, functions, tokens,
and the classes of a user's own algebra) is not frozen and falls under
the purity assumption of 5.6.

### 6.1 Nullable

A node is nullable when it derives the empty sequence. Round `k + 1`
adds every node with a production whose right-hand side consists only of
nodes that were nullable after round `k` (an empty right-hand side
qualifies; a class never does).

Source: nullability is defined in entry 3, section 2, and is one half
of Swierstra and Duponcheel's static information (entry 1). Entry 10,
section 4.4.2 (title only) and entry 11, section 8.2.2 (title only)
treat it. The round-by-round algorithm and its bound are stated here
(provenance row 2a). Theorem A1 (section 10.5) states it against
Mathlib.

### 6.2 Productive and reachable

A node is productive when it derives at least one finite sequence of
terminals. Round `k + 1` adds every node with a production whose
right-hand side consists of non-empty classes and nodes productive
after round `k`. A node is reachable when it occurs in some sentential
form derived from the start node; round `k + 1` adds every node on the
right-hand side of a production of a node reachable after round `k`.

Source: none of the checked entries defines productivity or
reachability, so neither definition rests on a citation. The rules
above are this design's own statement of the two properties (provenance
rows 2b and 2c). Theorems A2 and A2r state them against Mathlib's
derivation relation, and that relation is the reference that settles
them.

heald refuses every nonproductive node that a grammar author could fix
in one place (refusal R4, 6.8), and every unreachable rule (refusal R5;
open question Q1). After a successful `check`, then, every node derives
some string and occurs in some derivation from the start. This is the
convention C1 asks the design to state, and it makes the syntactic sets
below equal to the language-based ones (theorems A3 and A4).

### 6.3 FIRST

`first(n)` is the class of terminals that can begin a string derived
from `n`. For a right-hand side `x1 .. xr`, its first class is the union
of the first classes of `x1 .. xi`, where `i` is the largest index
such that `x1 .. x(i-1)` are all nullable nodes; a class symbol contributes itself and stops the scan.
Round `k + 1` sets `first(n)` to the union, over `n`'s productions, of
the first class of the right-hand side computed with the round-`k`
values.

Two notions of FIRST differ on grammars with nonproductive parts
(C1, and `docs/lean.md` claim A2):

- syntactic FIRST, what the rounds compute: `t` is in `first(n)` when
  `n` derives a sentential form that begins with a class admitting `t`;
- language FIRST: `t` is in it when `n` derives a finite string of
  terminals that begins with `t`.

In `S -> a D`, `D -> b D`, syntactic FIRST of `D` is `{b}` and language
FIRST of `D` is empty, since `D` derives no finite string. heald uses
syntactic FIRST inside `check`, and refuses `S` and `D` as
nonproductive before any FIRST set is used (the stages of 6.8). On every
grammar that passes, the two coincide (theorems A3 and A4). Theorem A3n
records the example above as a proved counterexample to the claim
without the productivity hypothesis.

Sources: FIRST is defined in entry 3, section 2, and is in Swierstra
and Duponcheel's static information (entry 1). Entry 10, section 4.4.2,
and entry 11, section 8.2 (titles only) treat it. The algorithm is
stated here (provenance row 3).

### 6.4 FOLLOW, and its conventions (C1)

`follow(n)` is a set of lookaheads: terminals, as a class, plus a flag
for end of input. heald computes it under these conventions:

- End of input follows the start node.
- Only productions whose left-hand node is reachable contribute. An
  unreachable node therefore has an empty FOLLOW set. (After `check`,
  every node is reachable, so the convention matters only inside the
  algorithm and its theorem.)
- For a production `n -> x1 .. xr` and each node `xi`: `follow(xi)`
  includes the first class of `x(i+1) .. xr`, and includes `follow(n)`
  when `x(i+1) .. xr` are all nullable.
- Round `k + 1` recomputes every FOLLOW set from the round-`k` sets,
  after nullable and FIRST are final.

The specification defines FOLLOW by the contexts a node occurs in
(Statement `FollowSpec`, section 10.4): terminal `t` is in `follow(n)`
when the start derives `u n t z` for terminal strings `u` and `z`; end
of input is in it when the start derives `u n`. Because these contexts
are fully expanded strings, a nonproductive part of a grammar never
contributes, and the specification is over the language. Theorem A5
states that the algorithm meets it on productive grammars.

FOLLOW sets are global: one per node, for all the contexts it occurs in.
heald uses them for one purpose only, the LL(1) check. It never uses
them to answer what may come next after a given prefix, since a global
FOLLOW set can be wrong in both directions for a particular prefix
(section 8.1).

Sources: FOLLOW is defined in entry 3, section 2; entry 10, section
4.4.2 and entry 11, section 8.2.2 (titles only). Krishnaswami and Yallop
explain that FOLLOW is a property of a grammar and not of a language,
which is why they use FLast in its place (entry 2). heald keeps the
classical FOLLOW for the check and gets the per-prefix answer from the
parser's stack (section 8).

### 6.5 Termination: bounds and measures

Each analysis runs at most `L + 1` rounds and stops early when a round
changes nothing. The measure is the number of rounds left, a natural
number that falls by one each round; the loop exits when it reaches
zero (skill `exact-and-total`, review check 1). The bound suffices:

- Nullable and productive: a node in the least fixpoint has a witness
  tree of minimal height, and a minimal witness never repeats a node on
  a root-to-leaf path, so its height is at most `L`. Round `k` finds
  every node with a witness of height at most `k`.
- Reachable: a reachable node has a path from the start of at most
  `L - 1` edges; round `k` finds paths of at most `k` edges.
- FIRST: a terminal class reaches `first(n)` along a path of
  "begins with" edges (an edge from `n` to `m` when some production of
  `n` has `m` after a nullable prefix). The shortest such path is
  simple, so it has at most `L - 1` edges; round `k` covers paths of
  fewer than `k` edges.
- FOLLOW: a lookahead reaches `follow(n)` from a direct contribution
  along a path of "inherits" edges (from `xi` to `n` when the rest of
  the production is nullable); the same argument applies.
- The left-call closure (6.7) and the items table (8.4) use the same
  argument with the same bound.
- Empty trees (6.9): an entry reads only entries of nodes it
  left-calls, so on a grammar without left recursion the chain of
  entries below any entry has at most `L` nodes, and round `k` makes
  final every entry whose chain has at most `k` nodes. In Lean these
  rounds run exactly `L + 1` times, with no early stop (`repeatSteps`,
  10.5), since their entries are trees. The TypeScript runs at most that
  many and stops as 6.9 says.

In Lean, each analysis is a function `iterate step (L + 1) init`,
structurally recursive on the round count, which Lean's totality checker
accepts (owner ruling 7). Each correctness theorem (A1 to A6) includes
the fact that the bound reaches the least fixpoint, so a fixpoint loop
with too small a bound would fail its proof. In TypeScript, the same rounds
run as a bounded unfold (section 7.7) whose count is the measure.

The bound argument is this design's own: the notes give the definitions
of nullable, FIRST and FOLLOW but no algorithm, and nothing on
productivity or reachability (provenance rows 2a to 5).

### 6.6 The LL(1) check

For a production `p` of node `n` with right-hand side `α`:

```text
predict(p) = first(α)                    if α is not nullable
predict(p) = first(α) ∪ follow(n)        if α is nullable
```

`predict(p)` is a set of lookaheads, with end of input possible through
`follow(n)`. A grammar passes the LL(1) check when, for every node and
every two of its productions, the two predict sets are disjoint. Only
`alt` and `star` nodes have two or more productions, so only they can
conflict.

The check is decidable: the sets are finite classes, computed by
bounded rounds, and disjointness is `isEmpty(intersection(...))` plus a
comparison of the two end-of-input flags. It is sufficient for
unambiguity (theorem U1) and is not necessary for it: `S -> a | a b` is
unambiguous, its two alternatives both predict `a`, and heald refuses
it. heald does not claim to detect every ambiguous grammar, and cannot
(entry 9).

A conflict has one of three kinds, which heald keeps for the message:

| Kind | Meaning | Example |
| --- | --- | --- |
| first/first | both alternatives can begin with a shared terminal | `oneOf(char("K"), zip(char("K"), x))` |
| first/follow | one alternative is nullable and a terminal in the other's FIRST can follow the node | `S -> A a`, `A -> a \| ε` |
| follow/follow | both alternatives are nullable; they share all of `follow(n)`, which after `check` is never empty | `oneOf(pure(1), pure(2))` as the start: they conflict on end of input and share no terminal |

The witness of a conflict is a lookahead, which may be end of input
(C7). The report holds the whole shared set, as a class and an
end-of-input flag, and one concrete witness taken from it: end of input
when the flag is set, and otherwise `witness(shared)` from the
instance's algebra (5.3), a real terminal that both alternatives
predict. Between them, the flag and `witness` always yield a witness
for a reported conflict: the check reports a pair only when the flag is set or
`isEmpty(shared)` is false, and `isEmpty` is defined as "`witness`
returns none". The rendered message shows the witness and how many
other lookaheads are shared. For the kinds instance the witness is the
`sample` token of the first shared kind, displayed by its kind.

Sources: the predict condition is the LL(1) condition of entry 3
("generates an LL(1) parse table if such a table exists"), entry 10,
section 4.4.3, and entry 11, sections 8.2.2 and 8.2.3 (titles only).
heald's check uses one global FOLLOW per node. Entry 11's section
8.2.3, "LL(1) versus Strong-LL(1)", treats the difference between this
and other formulations, but its content was not checked, so heald relies
on no claim about it. heald's own definition of the check is the predict
condition above, and theorems U1, P1 to P5 are proved about that
definition directly.

### 6.7 Left recursion (owner ruling 12)

Node `n` left-calls node `m` when some production of `n` has `m` after a
prefix of nullable nodes. A grammar is left-recursive when the
left-call relation has a cycle. heald computes, for each node, the set
of nodes it reaches by left calls (rounds, bound `L + 1`), and finds the
nodes that reach themselves. For each strongly connected group of those
nodes it reports one shortest cycle, found by breadth-first search from
the group's least node in a fixed order. Each reported cycle is a real
cycle (theorem A6s); the grammar has no reported cycle exactly when it
has no left recursion (theorem A6).

Hidden left recursion through a nullable prefix is caught: in
`S -> A S x | y`, `A -> ε`, the node for `A S x` left-calls `S` because
`A` is nullable. So is repetition of a nullable grammar: `many(g)` with
`g` nullable lowers to `n -> g n`, and `n` left-calls itself.

Sources: left recursion and its elimination appear in entry 10, section
4.3.3 (title only). Detection over the left-call graph, and the
breadth-first search for a shortest cycle, have no checked entry; they
are stated here with their argument (provenance row 6).

### 6.8 Refusals, conflicts and messages

`check` returns `Result<Checked<T, C, A>, NonEmptyReadonlyArray<Refusal<C>>>`.
Each refusal has its own case and reports where it applies:

| Case | Reports | Stage |
| --- | --- | --- |
| R1 `DuplicateRule` | the name, and the positions of both definitions in the rule list | 1 |
| R2 `UndefinedRule` | the name, and the node id of the reference | 1 |
| R8 `ForeignReference` | the name the reference holds, and its node id: a reference that another rule set built (5.2, "Reference ownership") | 1 |
| R3 `UndefinedStart` | the start name | 1 |
| R4 `Nonproductive` | a node that derives no finite string: either a rule's root, or the topmost such node below a productive parent (the alternative that can never be chosen) | 2 |
| R5 `UnreachableRule` | a rule that no derivation from the start uses | 2 |
| R6 `LeftRecursion` | a cycle of node ids, rendered with rule names and paths | 2 |
| R7 `Conflict` | the node id, both alternative indices with what each begins with, the kind, the shared lookahead set (class and end-of-input flag), a concrete witness lookahead from it (6.6), and a left-factoring hint or the reason there is none | 3 |

`check` runs stage 1, then stage 2, then stage 3, and returns
the refusals of the first stage that has any, all of them. Stage 1 must
pass before the lowered form means anything. Stage 3 runs on a grammar
whose nodes are all productive and reachable and that has no left
recursion, so its FIRST and FOLLOW sets are the language-based ones
(6.3) and each conflict it reports is a fact about the language
(theorem H2). The cost is that an author who has both a nonproductive
rule and a conflict sees the conflict only after fixing the first; open
question Q5 asks the owner about this.

A conflict's message may include a factoring hint (C7). heald never
rewrites a grammar. To decide on a hint, it looks through `map` and
`label` nodes at what each alternative begins with: a class, a
reference to a rule, or a `seq` whose first part is one of those. The message shows the left-factored form,
`zipWith(shared, oneOf(rest1, rest2), ...)`, and tells the author to run
`check` again, only when both of these hold:

- both alternatives begin with the same class or the same rule
  reference;
- that shared symbol is not nullable: a class never is, and a reference
  qualifies only when its rule cannot match the empty input.

The second condition makes the factored form a repair. When the shared
symbol cannot match the empty input, every terminal that either
alternative can begin with is a terminal the shared symbol begins with.
Factoring the symbol out therefore removes this conflict, and any
conflict left between the two remainders is a new one, which the next
`check` reports. When the shared symbol can match the empty input, the
factored form still has the conflict. Let `A = pure(unit)`
and let the start choice be `zipRight(ref(A), pure(1))` or
`zipRight(ref(A), pure(2))`: both alternatives begin with `ref(A)`,
they conflict on end of input, and moving `ref(A)` in front of the
choice leaves the same two empty alternatives with different values. No
hint is offered there.

A shared symbol that cannot match the empty input makes both
alternatives unable to match it, so every hinted conflict is
first/first; theorem H3k (10.5) states this. When no hint is offered,
the message says why there is no left-factored form: for example, "the alternatives begin with different
rules, `a` and `b`, that can both start with `1`", or "both begin with
`A`, which can match the empty input, so factoring it out would not
remove the conflict". A follow/follow conflict between two nullable
alternatives, such as two `pure` values with different values, has no
left-factored repair, and the message says so: "both alternatives match
the empty input; at most one alternative may". The hint is a property
of the grammar's structure, decided by the Features function
`factorHint`, and its theorems (H3 and H3k in section 10.5) say it is
offered only when both alternatives begin with the same symbol, that
symbol is not nullable, and the conflict is first/first. Check K15
holds both examples above.

Editor feedback goes through `check` alone (guard 3). A test helper,
`Testing.checkOrFail` in a separate entry point, fails a test with the
full rendered refusal list (owner ruling 3). A command-line check and an
editor plugin are later work (section 18).

### 6.9 Tables kept for the parser

After stage 3 passes, `check` keeps:

- for each node, its nullable flag, its FIRST class, and, for `alt` and
  `star` nodes, a map from FIRST to the alternative that begins with
  it;
- for each nullable node, its derivation of the empty sequence, a tree
  (the "empty tree"); it is unique by theorem U1;
- for each node, its expectation items (section 8.4).

The empty trees are computed by rounds, like the other tables, and
trees share their children. A nullable node's empty tree is built from
the empty trees of the nodes in its one nullable production (there is
exactly one, since two nullable productions would conflict on
`follow(n)`), and the node left-calls each of those nodes. Each round
rebuilds every nullable node's entry as one new tree node whose
children are the previous round's entries for those nodes, read from
the table and never rebuilt (Lean `epsilonStep`, 10.5). An entry is
final once the entries it reads are final. It reads only entries of
nodes it left-calls, so with no left recursion every entry is final
after at most `L` rounds; the Lean `epsilonTable` runs exactly `L + 1`. The
TypeScript stops at the first round that changes no entry, as the owner
approved on 2026-12-26. Every round run to the end took about two seconds at
1,448 nodes. The TypeScript never compares two trees in full, since that would
walk each as if it were unshared. It compares two entries at their top node: the
same case, the same index, and children that are the very same objects. An
entry that passes keeps its earlier object. The stop is right for two reasons.
Entries that pass are equal trees, so a round in which every entry passes gives
an equal table, which T04d2 is to argue and test. And once a round gives an
equal table, no later round changes it, which is I2 (10.12).

Each round allocates at most one tree node per nullable node and
reads each `alt` node's alternatives once, so `check` builds at most
`L · (L + 1)` tree nodes and does `O(L + P)` work per round, however
large the trees are when written out without sharing. For `A₀ -> ε` and
`Aᵢ -> Aᵢ₋₁ Aᵢ₋₁` (written `Aᵢ = zip(ref(Aᵢ₋₁), ref(Aᵢ₋₁))`, so `L = 61`
for `i` up to 20), the empty tree of `A₂₀` written out has about four
million nodes (`4 · 2²⁰ - 3`). The table holds it in 61 shared nodes,
one per lowered node on the chain. Check K14b counts them, and planted defect M16b, which rebuilds the
children instead of reading the table, fails it. Walking such a tree
during evaluation still costs its unshared size; that is the factor `E`
of 7.6.
## 7. The parser

The parser is a nonrecursive predictive parser driven by the tables of
section 6.9 (entry 10, section 4.4.4, "Nonrecursive Predictive
Parsing", title only). It departs from the textbook table-driven parser
in one place: how it decides to complete a nullable node. The change
keeps it from ever moving on a lookahead that cannot be accepted (7.3). Provenance
row 7 records the change.

### 7.1 State

- A symbol stack, top first. Its entries are nodes to process, classes
  to match, and close markers `close(n, i, r)` that build the tree of
  node `n`'s alternative `i` from the top `r` finished trees.
- A tree stack of finished subtrees.
- The input position: the number of terminals matched so far.
- A target: either unset, or a count `k ≥ 1`. The count is the number
  of entries above the entry known to accept the current lookahead,
  and it includes the top (7.3). It falls by one with each pop and is
  unset when it would reach zero, so reading and updating it takes
  constant time and nothing ever measures the stack.

The lookahead is the terminal at the input position, or end of input.
The initial state has the start node on the symbol stack, empty trees,
position 0, and no target.

### 7.2 Steps

One step looks at the top entry and the lookahead:

| Top entry | Lookahead | Step |
| --- | --- | --- |
| none (stack empty) | end of input | accept: the tree stack holds one tree, the start node's |
| none | terminal `t` | fail (below) |
| `close(n, i, r)` | any | pop it, pop `r` trees, push the tree for `n` (5.6); count the target down |
| class `c` | `t` with `c` admitting `t` | match: pop, push `tok(t)`, advance the position, unset the target |
| class `c` | anything else | fail |
| node `n` | `t` in `first(n)` | expand: pop `n`; for a `term` node push its class; otherwise push `close(n, i, r)` and then the right-hand side of the production `i` whose FIRST admits `t`, first symbol on top; unset the target |
| node `n` | not in `first(n)`, `n` nullable, target set | complete with the empty sequence: pop `n`, push its empty tree (6.9); count the target down |
| node `n` | not in `first(n)`, `n` nullable, no target | scan (7.3); if the scan returns a count `k`, set the target to `k`, then complete `n` as in the row above; otherwise fail |
| node `n` | not in `first(n)`; `n` is not nullable | fail |

"Count the target down" replaces `k` by `k - 1`, and unsets it when `k`
is 1.

When a row fails, the parser classifies the diagnostic in one place,
from the exact expected set and nothing else. The parser reads the expected
set `E` from the current stack as section 8.2 does, then:

- if the lookahead is end of input, the diagnostic is D2 (unexpected
  end of input), with `E`;
- if the lookahead is a terminal `t` and `E` is end of input alone, the
  diagnostic is D3 (trailing input), with `t` and `E`;
- otherwise it is D1 (unexpected terminal), with `t` and `E`.

The row a failure came from never decides the case. For `S -> a R`,
`R -> ε` on the input `ax`: after `a`, the top is `R`, nullable, with
an empty FIRST class; the scan passes nothing and reaches the bottom
with the lookahead `x`, which is not end of input, so it fails. Reading
out the stack `R`, `R` adds nothing and is nullable, and the bottom adds
end of input. `E` is end of input alone, so the diagnostic
is D3 at position 1, as theorem P4k requires, and not D1.

The production chosen by expansion is unique: if two productions of `n`
both had `t` in their FIRST sets, their predict sets would share `t`,
and `check` would have refused the grammar. A `pure` node is nullable
and has an empty FIRST class, so it is always completed with its empty
tree, `unit`.

### 7.3 The viability scan and the target

The textbook parser completes a nullable node whenever the lookahead is
in that node's FOLLOW set. FOLLOW is global, so that move can be wrong
for the prefix at hand. Grune and Jacobs record that "a strong-LL(1)
parser will sometimes perform some incorrect parsing actions, connected
with ε-matches, when confronted with an erroneous input symbol, before
signalling an error" (entry 11, citing Fischer, Tai and Milton 1979).
The error is still reported at the right terminal, but the stack has
changed, and an expected set read from it is wrong (C1; worked example
14.5).

heald completes a nullable node only after checking, from the stack
itself, that the lookahead can be accepted. The scan walks down from the
entry below the top. It keeps a count that starts at 1 (the top) and
rises by one for each entry it passes:

- a close marker is passed;
- a class entry: found if it admits the lookahead, otherwise fail;
- a node entry: found if the lookahead is in its FIRST class; otherwise
  pass it if it is nullable, and fail if it is not;
- the bottom of the stack: found if the lookahead is end of input,
  otherwise fail.

On "found", the scan returns its count: the number of entries above the
found entry, counting the top. The count becomes the target. While the
target is set, the entries above the found entry are completed or
closed with no further scan: they are all nullable nodes or close
markers that the scan passed, and the lookahead has not changed. Each
of those pops counts the target down, and the target is unset just as the
found entry reaches the top, which is then expanded or matched (or, at
the bottom, the parse accepts). Without the target, a long run of
nullable entries would be rescanned once per entry, which is quadratic
(7.6).

The target counts entries from the top on purpose. A depth from the
bottom would have to be computed from the length of the stack below the
found entry, and in a linked list that means walking the whole
remaining stack. The count is accumulated by the walk the scan already makes, so
it costs nothing extra, and both the Lean `scan` (10.7) and the
TypeScript compute it the same way.

As a result, every move the parser makes is justified by a lookahead
that some continuation of the input so far can accept. When the parser
reports an error, the stack is exactly as it was after the last match,
apart from close markers popped since, which do not change the language
the stack can derive. Expected-next reads that stack (section 8).

### 7.4 Result and diagnostics (owner ruling 5, guard 2)

The generic parser reads terminals from a cursor, a pure value whose
`next` gives the next terminal, end of input, or an input error of the
instance's type `E` (for strings, malformed text; section 9.3). It asks
for the terminal at a position only when a step needs that lookahead,
so a problem later in the input is never seen before an earlier one
(owner ruling 13).

Cursors are internal (owner ruling, 2026-12-13). heald builds every
cursor itself, from the array or string the caller passes, and freezes
it: `fromArray` (Domain) from a `ReadonlyArray<T>`, and `fromString`
(Format) from a string. The cursor a `next` returns as "the rest" is
built and frozen the same way. The package exports neither function,
nor the `Cursor` and `CursorStep` types, so no caller can build a
cursor, implement the type, or pass one in. The public entry points
take the input itself:

```ts
// Sketch, facade: the public signatures. Each builds its cursor inside.
declare const parse: {
  <T, C, A>(input: ReadonlyArray<T>): (checked: Checked<T, C, A>) => ParseResult<T, C, never, A>
  <T, C, A>(checked: Checked<T, C, A>, input: ReadonlyArray<T>): ParseResult<T, C, never, A>
}
declare const expectedNext: {
  <T, C, A>(prefix: ReadonlyArray<T>): (checked: Checked<T, C, A>) => ExpectedResult<T, C, never>
  <T, C, A>(checked: Checked<T, C, A>, prefix: ReadonlyArray<T>): ExpectedResult<T, C, never>
}
// Text.parse(checked, text: string) and Text.expectedAfter(checked, text: string)
// build a decoding cursor with fromString; their E is MalformedText.
```

The Features functions `parse` and `expectedNext` of
`src/features/parse.ts` and `src/features/expected.ts` take a cursor,
since they mirror the Lean functions over a list; the facade does not
re-export them, and wraps them in the signatures above. `ExpectedResult`
stands for the expected set or the first-error diagnostic of 8.5.

```ts
// Sketch, Domain, internal: the cursor. Not exported from the package.
interface Cursor<T, E> {
  // An upper bound on the number of terminals left, known without
  // reading any of them, computed by heald from the input.
  readonly bound: number
  readonly next: () => CursorStep<T, E> // a terminal and the rest, end of input, or an input error
}

// Sketch, Domain: the result of parsing.
type ParseResult<T, C, E, A> = Result.Result<A, NonEmptyReadonlyArray<ParseFailure<T, C, E>>>

type ParseFailure<T, C, E> =
  | UnexpectedToken<T, C>      // D1: position, the terminal found, the expected set
  | UnexpectedEndOfInput<C>    // D2: position (the input length), the expected set
  | TrailingInput<T, C>        // D3: position, the terminal found, the expected set (end of input alone)
  | InputError<E>              // D4: position and the instance's error, such as malformed text
  | Stuck                      // D5: position; never produced for a checked grammar within the trust boundary below (P1, P2)
```

The failure list is non-empty and holds exactly one failure in 1.0, so
that error recovery (section 18) can add more without changing the
type. Positions in the generic core are terminal indices; the
character instance turns them into the four fields of 9.2. The
expected set is a value of section 8's type: the items to show, the
exact class of terminals and the end-of-input flag. D1, D2 and D3 all
hold the expected set that the read-out of 8.2 gives for the stack at
the failure, and the case is chosen from that set and the lookahead
alone (7.2, "Fail"): D2 at end of input, D3 when the set is end of
input alone, D1 otherwise.

D5 mirrors the Lean parser's `.stuck` result: the loop ran out of fuel,
or a tree did not fit the grammar during evaluation. The claim, with
its trust boundary (owner ruling, 2026-12-13), is that D5 is never
produced for a grammar and input built through heald's public API, when
no other code mutates heald's objects or the JavaScript built-ins it
uses.
Theorems P1 and P2 prove this for the model (P1p for expected-next),
and check K17 asserts that no test ever sees D5. P1 and P2 are about a
Lean `Grammar`, a value that nothing can change after `check`. They
apply to the TypeScript because, within the boundary, a checked grammar
there cannot change either (5.2, "Rule snapshots"): the builders own
snapshots of the rules that an alias the caller kept cannot reach, and
heald never writes to a grammar, a checked grammar or a cursor. K20's
record case and list case check this. Planted defects M73 and M74 show
that these cases catch a builder that keeps the caller's record or pairs.

The claim assumes there is no in-process tampering (patched built-ins,
`Proxy` wrapping, reflection on heald's objects); tampering lies outside
it. As defense in depth, the snapshot sits in the private field `#rules` of a
frozen rule set; nodes and owners are frozen, as is every cursor; and
`makeChecked` deeply freezes the `Checked` object, its lowered form and
its tables. K20's other cases check those, and planted defects M75 to
M79 show that these cases catch a node that is not frozen, a rule set whose rules
sit in a public field, a `Checked` frozen not at all or only at the
top, and a cursor that is not frozen. User-supplied data stays under
the purity assumption of 5.6. D5 exists so that the TypeScript is total
without a cast or a thrown exception where the type system cannot see
the theorem, and so that tampering outside the boundary ends in a
result and never in an exception.

The cursor's bound sets the parse loop's fuel. The loop needs its fuel
before it starts, and the fuel bound of 7.6 is in terms of the input
length `n`. A string's length in code points is not known without
decoding the whole string, and decoding it all would meet malformed
text ahead of an earlier syntax error, which breaks owner ruling 13. So the cursor holds `bound`,
an upper bound on `n` known without reading, which heald computes from
the input when it builds the cursor; no caller supplies it. For an array
cursor it is the array's length, so `bound = n`. For a string cursor it
is the string's length in UTF-16 code units, so `bound ≥ n`, since every
code point takes at least one unit and decoding stops at the first
malformed unit. The fuel is `4 · L · bound + 2`, which is therefore at
least `4 · L · n + 2` for every cursor a caller can cause heald to
build. Theorem P1f (10.6) shows that any fuel at least `4 · L · n + 2`
gives the same result as exactly that much, so the larger fuel changes
nothing but the cut-off, which is never reached. Since no caller
supplies a bound, the claim does not depend on a contract about one.

### 7.5 Values (C4)

The parser builds the derivation tree (5.6) on its tree stack. On
success, `evaluate` computes the value from the typed source grammar
and the tree, so user functions run after parsing and only on a
successful parse. `evaluate` mirrors the Lean function `seval`
(section 10.3), and theorem G2 says `seval` on the source grammar equals
`eval` on the lowered form.

`evaluate` is written as an explicit work list in place of recursion
over the tree, because a tree can be as deep as the input is long (a
JSON array nested a million deep). Each work item either visits a
grammar node with its subtree and pushes the children's visits and a
continuation, or applies a continuation to finished values.
Continuations are closures created inside `open` (5.4), so each is
typed and no cast appears. At a
reference node the visit calls the node's resolver (5.2) and visits the
subtree with the grammar it returns, at the reference's own type; a
`none` from the resolver ends evaluation with `none`, which `parse`
reports as D5 (never reached after `check`, within the trust boundary
of 7.4). The number of work items is at most twice the number of tree
nodes plus one, and that number is the work list's measure.

### 7.6 Cost model (C8)

For a fixed checked grammar with `L` lowered nodes and an input of `n`
terminals:

| Quantity | Bound | Argument |
| --- | --- | --- |
| Expansions | `L · n` | Each expansion has a real terminal as lookahead, in the FIRST class of the node expanded. Between two matches, each expansion is of a node left-called by the previous one, and a repeat would be a left-call cycle, which `check` refuses. So at most `L` expansions per matched terminal, none at end of input. |
| Entries pushed | `1 + 3 · L · n` | An expansion pushes at most three entries: a close marker and at most two symbols (`seq` and the repeat of `star`). |
| Steps | `4 · L · n + 2` | Each step is an expansion, or pops one entry (match, close, empty completion), or is the final accept or error. |
| Scan work | `2 · (1 + 3 · L · n) + L · n` stack cells read | A scan reads each entry from below the top down to the found entry, once, and adds one to its count per entry; it never measures the stack. Every entry it passes is popped before the next scan can start (charged to that pop), the found entry is charged to its later expansion or match, and one failing scan at an error reads at most the stack depth. Target upkeep is a decrement per pop. |
| Tree nodes built | at most the number of steps | Empty trees are shared, so completing a node with one costs one step. |
| Evaluation | `(4 · L · n + 2) · (1 + E)` visits | `E` is the size of the largest empty tree, a constant of the grammar that `check` records. Shared empty trees are walked each time they occur, since caching their values would need a cast (5.4). `E` is small in practice; a contrived grammar can make it exponential in `L`. |
| User functions | one call per tree-node visit that uses one | 5.6 |
| Expected set at an error | the stack depth times the items per node, once | 8.2 |
| Decoding strings | one pass over the UTF-16 code units | 9.3 |
| `check` | `(L + 1)` rounds per analysis, each `O(P)` class operations; for the empty trees, `L + 1` rounds of `O(L + P)` work that build at most `L · (L + 1)` shared tree nodes in all | 6.5, 6.9 |

Each step's work is a constant for the kinds instance (hash lookups),
and a binary search over a class's ranges for code points. So parsing
is linear in `n` for a fixed grammar, with a factor of at most `L` from
the expansion chains.

The parser does not rescan a growing run of nullable symbols. For
`S -> a S A | ε`, `A -> ε` on `aⁿ`, the stack after the last `a` holds
`S` and then `n` copies of `A` (with their close markers). At end of
input one scan walks to the bottom and sets the target there; then the
`n` completions and closes run with no further scan, `O(n)` in total. A
parser that scanned again before each completion would take `n + (n -
1) + ... + 1` scan visits, quadratic in `n`.

The target must also be cheap to record. In `S -> a A S B | ε`, `A ->
ε`, `B -> ε`, on `aⁿ`, each `a` is followed by a scan from `A` that
finds `S` at once (count 1), while the stack below `S` grows by one `B`
per `a`. A target recorded as "the length of the stack below the found
entry", computed by walking that stack, would read `1 + 2 + ... + n`
cells: quadratic, even though each scan is short. heald's count needs
no walk.

Both grammars are in check K12 (section 15), which counts actual stack
reads as well as steps. The parser is written against a small stack interface
in Domain, `StackOps` (`empty`, `push`, `uncons`), and has no other way
to read a stack: the persistent list type exposes no length and no
iteration. The shipped parser passes the persistent list; K12 passes a
counting implementation for the symbol stack, a test-only class whose
`uncons` increments a private counter, and asserts that the total
number of `uncons` calls stays within `3 + 10 · L · n` (at most `1 + 3
· L · n` pops, plus the scan bound above) for `n` = 10, 100, ...,
100,000 on both grammars. The planted defect M12b, a target computed by
walking the stack, fails it on the second grammar; M12, a scan before
every completion, fails it on the first.

### 7.7 Progress and stack safety (C8)

- Measure of the parse loop: the fuel, `4 · L · n + 2` in Lean and
  `4 · L · bound + 2` in TypeScript (7.4), minus the steps taken, a
  natural number that falls by one per step. The `bound` is the one
  heald computed when it built the cursor from the caller's array or
  string, so `bound ≥ n` always (7.4). Theorem P1 says a checked
  grammar never exhausts the first, and P1f that the larger fuel gives
  the same result. In TypeScript the fuel is an exact integer up to
  `Number.MAX_SAFE_INTEGER` and saturates there; saturation would need
  more than nine quadrillion steps, and it is listed in the gap (11.7).
  If it were ever exhausted, the result would be D5, never an
  exception.
- Repetition consumes input on every repeat: `check` refuses `many(g)`
  with `g` nullable, as left recursion (R6) and as a conflict (R7), so
  every repeat matches at least one terminal before the node returns to
  the top.
- Paths that consume nothing: at most `L` expansions between matches
  (7.6), and every completion and close pops an entry.
- Stack safety: no part of the TypeScript recurses to a depth that
  grows with the input. The lint rules forbid loop statements and `let`
  in `src/` (section 3), so the parse loop is a bounded unfold:
  Effect's `Iterable.unfold` over immutable states, cut at the fuel by
  `Iterable.take` and consumed by a search for the final state. The
  symbol and tree stacks are persistent linked lists behind `StackOps`
  (7.6), so a step allocates a constant amount. `evaluate` (7.5), the analysis rounds
  (6.5), the lowering's walk over the grammar and the decoder use the
  same pattern. Whether Effect 4.2.1 provides `Iterable.unfold`,
  `Iterable.take` and a short-circuiting search is unverified. The
  parser tranche checks this first; if one is missing, it writes the
  combinator in a class, which the lint allows to mutate, and reports
  the choice.

## 8. Expected-next

### 8.1 The specification (C1)

After a prefix `p` of terminals:

- terminal `t` is offered exactly when some `w` makes `p t w` a member
  of the grammar's language;
- end of input is offered exactly when `p` is itself a member;
- if no continuation of `p` is a member, `p` is an invalid prefix, and
  the answer is the first-error diagnostic in place of an expected set.

The query is over the language, so a branch that derives no finite
string contributes nothing; heald also refuses such branches at `check`
(6.2).

Global FOLLOW sets cannot answer this query. In `S -> x A b | y A c`,
`A -> a | ε` (an LL(1) grammar, which heald accepts):

- the exact set after `x` is `{a, b}`;
- `follow(A)` is `{b, c}`, so a completer that offers `first(A) ∪
  follow(A)` for the top symbol `A` offers `c` too, a completion the
  parser then rejects;
- on the input `xc`, a strong-LL(1) parser predicts the empty
  production for `A` on `c` (since `c` is in `follow(A)`), then fails
  at `b`, and reads `{b}` as the expected set, which misses `a`.

Worked example 14.5 traces both.

### 8.2 The method

`expectedNext(checked, p)` runs the parser of section 7 on `p` in prefix
mode: it processes each terminal of `p` as lookahead, and stops right
after matching the last one, before looking at anything after `p`. If
an error occurs first, the answer is that diagnostic. Otherwise it reads
the expected set from the stack, top first:

- close markers are skipped;
- a class entry adds that class and stops;
- a node entry adds the node's FIRST class, and stops unless the node
  is nullable;
- reaching the bottom adds end of input.

This read-out is the FIRST set of the remaining stack. The closest
published idea is entry 4's: "the first set of a syntax can be used to
suggest fixes in case of parse errors", where the syntax is the residual
after parsing (entry 4, section 8.2). Entry 4 gives no exactness claim
for it, and entry 11's sections 8.2.4, "Full LL(1) Parsing", and
16.6.3, "Acceptable-Sets Derived from Continuations", were checked for
title only. heald therefore states the method itself, labels it adapted
(provenance row 8), and proves it (theorem P5).

### 8.3 Why the set is exact

The argument, which theorem P5 makes precise:

1. Every move the parser made while reading `p` used a terminal of `p`
   as lookahead (prefix mode stops before using the next one). Each
   such move is forced: an expansion picks the one production whose
   FIRST admits the lookahead (7.2), and an empty completion happens
   only after the scan found an entry that accepts the lookahead (7.3).
   In any derivation of a string `p z`, a leftmost derivation must make
   the same choices, because the LL(1) condition leaves one production
   for each node and lookahead.
2. So every member of the language that begins with `p` is `p` followed
   by a string the remaining stack derives, and every string the stack
   derives completes `p` to a member. The continuations of `p` are
   exactly the language of the stack.
3. Every node is productive after `check`, so the FIRST classes of the
   stack's entries are language-based (6.3), and the read-out of 8.2 is
   exactly the set of first terminals of the stack's language, with end
   of input exactly when the whole stack can derive the empty sequence.

An expected set therefore offers no extra terminal, misses none, and at
a complete prefix with longer continuations offers both end of input and
those continuations. For `S -> a R`, `R -> ε | b`, the answer after `a`
is `{b}` with end of input.

### 8.4 Labels and items

An expected set has three parts: the items to show, the exact class of
terminals, and the end-of-input flag. An item is a class, a label, or
end of input. The node read-out of 8.2 adds the node's items in place
of its bare FIRST class:

- the items of a `label` node are that label alone, standing for the
  label node's whole FIRST class, when that class is non-empty; when it
  is empty (a label over a grammar that matches only the empty
  sequence), the node has no items, since a label that stands for no
  terminal would show the reader something that cannot come next;
- the items of a `term` node are its class;
- every other node's items are computed from its productions as FIRST
  is, with the same nullable prefixes, by rounds with the same bound
  (6.5).

The union of what the items stand for is exactly the class and flag of
the set (theorem P5i), and every item stands for at least one lookahead
(theorem P5n). Together they make the item list a function of the set
in the one case that matters for diagnostics: when the set is end of
input alone, the items are exactly `[end of input]`. For `S -> a
label(R, "tail")`, `R -> ε`, after `a` the read-out passes the label
node, whose FIRST class is empty and which therefore has no items, and
reaches the bottom: items `[end of input]`, set `{end}`. On the input
`ax`, the D3 diagnostic holds that same record, so P4's equality
between the diagnostic's expected set and `expectedNext` of the viable
prefix holds item for item. Items are listed in read-out order with
duplicates removed (first occurrence kept), so the list is
deterministic.

A label hides the terminals it covers only while its node is still
unexpanded on the stack; once part of the labeled grammar has matched
input, its remaining entries show their own items.
This follows Parsec's `<?>`, which sets the expected productions to the
label "when it fails without consuming input" (entry 12).

The read-out reaches a label's node only when every entry above it on
the stack can derive the empty sequence, and the label stands for its
node's FIRST class, which is language-based after `check`. So every
terminal the label covers is a valid continuation. A label over `oneOf(char("2"),
char("3"))` therefore never stands for `1` (worked example 14.4).

### 8.5 Invalid prefixes

If `p` is invalid, the parser stops at the first terminal of `p` that no
continuation accepts. `expectedNext` returns that diagnostic, which is
also what `parse` returns on `p` (theorem P6). Its expected set is the
exact expected set of the part of `p` before the failing terminal,
because the stack was left as it was after the last match (7.3).

### 8.6 Cost

A query costs one parse of `p` plus one read-out, linear in the length
of `p` (7.6). An editor that asks after every keystroke parses the line
again each time; reusing the state from the previous keystroke is later
work (section 18).
## 9. The character instance

### 9.1 Terminals are code points (owner ruling 10)

In the character instance, `T` is a Unicode scalar value: a code point
from U+0000 to U+10FFFF other than the surrogates U+D800 to U+DFFF,
held as a number. Equality is numeric equality; classes are finite
unions of ranges (9.4). In the Lean model, `K` is the same finite type
and `kind` is the identity (5.3).

Input is a JavaScript string, a sequence of UTF-16 code units (entry
19, section 6.1.4 of ECMA-262 as cited there). The string iterator
"iterates over the code points of a String value", but it yields an
unpaired surrogate "as its own one-unit string instead of rejecting it"
(entry 19). heald therefore does not use the iterator; its decoder reads
code units and refuses unpaired surrogates (9.3).

### 9.2 Positions and their units (C9)

A position in the character instance has four fields:

| Field | Counts | Base |
| --- | --- | --- |
| `offset` | code points before the position | 0 |
| `utf16Offset` | UTF-16 code units before the position | 0 |
| `line` | line breaks before the position, plus one | 1 |
| `column` | code points between the start of the line and the position, plus one | 1 |

Line breaks are exactly `\n` (U+000A), the pair `\r\n` (one break), and
`\r` (U+000D) when not followed by `\n`. A break's own characters belong
to the line they end. No other character breaks a line; U+2028, U+2029
and U+0085 are ordinary characters. Columns count code points, so a
character outside the Basic Multilingual Plane is one column wide and
two UTF-16 units long. The `utf16Offset` is there for editors whose
positions are in UTF-16 units. Which unit the column uses is open
question Q4.

A hand trace shows the fields. The string `"a\u{1D11E}\r\nb"` holds `a`, U+1D11E
(a character outside the Basic Multilingual Plane, two UTF-16 units),
a carriage return, a line feed and `b`:

| Code point | `offset` | `utf16Offset` | `line` | `column` |
| --- | --- | --- | --- | --- |
| `a` | 0 | 0 | 1 | 1 |
| U+1D11E | 1 | 1 | 1 | 2 |
| `\r` | 2 | 3 | 1 | 3 |
| `\n` | 3 | 4 | 1 | 4 |
| `b` | 4 | 5 | 2 | 1 |
| end of input | 5 | 6 | 2 | 2 |

With a lone carriage return, `"a\rb"`, the `b` is at line 2, column 1,
offset 2.

### 9.3 Exact input, malformed text and error precedence (C3, owner ruling 13)

The decoder reads the code unit at the current UTF-16 index:

- a unit outside U+D800 to U+DFFF is one code point;
- a high surrogate (U+D800 to U+DBFF) followed by a low surrogate
  (U+DC00 to U+DFFF) is one code point, `0x10000 + (high - 0xD800) *
  0x400 + (low - 0xDC00)`, two units long;
- a high surrogate followed by anything else or by the end, and a low
  surrogate on its own, are malformed text.

heald refuses malformed text with diagnostic D4, `MalformedText`, at
the position of the bad unit, and the diagnostic gives the unit's value. It is never read as
U+FFFD or skipped (skill `exact-and-total`, rule 1). The decoder follows
ECMA-262's `CodePointAt` contract, which reports `[[IsUnpairedSurrogate]]`
for the cases above (entry 19); heald refuses where `CodePointAt` would
report it. The combining formula is the UTF-16 definition, which the
notes do not quote; check F1 compares the decoder with
`String.prototype.codePointAt` on every single unit and every pair of
units (section 15).

Decoding happens as parsing advances: the cursor (7.4) decodes a code
point only when the parser asks for that lookahead. The parser stops at
its first problem, so heald reports whichever problem comes first in
reading order. With the grammar `S -> a` (hand trace):

- `"x\uD800"`: the parser asks for the terminal at offset 0, gets `x`,
  and fails: D1 at offset 0, found `x`, expected `a`. The surrogate is
  never decoded.
- `"\uD800x"`: the parser asks for the terminal at offset 0, and the
  decoder reports D4 at offset 0, `utf16Offset` 0, unit U+D800.

Worked example 14.7 traces a longer case.

### 9.4 Character helpers and code point classes

Code point classes are finite unions of closed ranges of scalar values,
kept sorted, disjoint and non-adjacent, so that each class has one
representation. Union and intersection merge two sorted lists in one
pass; membership is a binary search; emptiness is an empty list; the
complement is taken within the scalar values. This representation has
no checked source (provenance row 10); the standard alternative, a bit
set over all 1,112,064 scalar values, costs about 136 KiB per class.
Check K2 tests the range algebra against a bit set over a reduced
universe.

The helpers are all in Format, and all build `terminal` and `zipWith`
nodes:

| Helper | Matches | Yields |
| --- | --- | --- |
| `char(c)` | the one code point `c` | the code point |
| `string(s)` | the code points of `s` in order | the string `s` |
| `range(lo, hi)` | any code point from `lo` to `hi` | the code point |
| `anyOf(s)`, `noneOf(s)` | any code point in, or not in, `s` | the code point |
| `asciiDigit`, `hexDigit`, `asciiLetter` | the ASCII ranges their names give | the code point |
| `anyCodePoint` | any scalar value | the code point |

Each helper's class is described for messages: `char("H")` renders as
`"H"`, a range as `"0" to "9"`, and a class with no shorter description
as its ranges.

### 9.5 Diagnostics as text

Format renders a diagnostic with its position, what was found, the
expected items, and the line with a caret under the column. For the
Retrosheet event `S8/L8LM.1-5` against the illustrative grammar of
section 14.3:

```text
line 1, column 11: unexpected "5"; expected a base number (2 or 3) or "H"
  S8/L8LM.1-5
            ^
```

The label "a base number" is shown with the terminals it stands for at
this position, so the reader sees that `1` is not among them. Refusals
render the same way; worked example 14.1 shows a conflict.
## 10. The Lean model

The Lean model is executable (owner ruling 6): nullable, productive,
reachable, FIRST, FOLLOW, the left-cycle search, the LL(1) check, the
parser and expected-next are Lean functions. The theorems are about
those functions, stated against Mathlib's `ContextFreeGrammar` and
`language` at tag `v4.35.0` (Mathlib note), with derivation trees for
values (C4).

Blocks headed "Statement" are the approval text of owner ruling 14 and
C14. Each is complete: every definition has its body, and every theorem
its full signature. That includes every executable function that a
theorem or the TypeScript correspondence attaches to (coordinator
ruling R4, 2026-12-13): the lowering in 10.3, the analysis in 10.5, and
the parser and expected-next in 10.7. The owner's approval therefore
covers the definitions as well as the specifications and theorems, and
the theorems are stated against exactly these definitions. There are no
bare signatures and no placeholder parameters. Blocks headed "Sketch"
are not approval text.

The Statement blocks have not been elaborated: T01 has no Mathlib (C13,
C14). The first proof tranche, T02, elaborates them verbatim against
pinned Mathlib before proving anything: the definitions as definitions
and the theorems as named propositions (`def G1 : Prop := ...` in
`Heald/Spec.lean`, skill `proof-dossier`, section 7), and the text of
each proposition is the theorem's statement unchanged. A change of syntax only (a
renamed library function such as `List.idxOf`, a `decide` the
elaborator needs inserted, a termination hint, an implicit argument
made explicit) is recorded in the dossier. A change that alters what a
definition computes or what a statement means returns to the owner,
including any change a proof later needs in a definition's body.

The executable definitions, each marked `@[heald_exec]` in Lean, are
the correspondence inventory of 11.2. The list is fixed here, so that
the gate checks the annotations against it as well as against each
other:

| Lean definition (10.x) | TypeScript export |
| --- | --- |
| `lower`, `lowerExpr`, `lowerAlts` (10.3) | `src/features/lower.ts#lower` and its two helpers |
| `seval` (10.2) | `src/features/evaluate.ts#evaluate` |
| `nullableTable`, `nullable`, `seqNullable` (10.5) | `src/features/nullable.ts` |
| `productiveTable`, `productive`, `seqProductive` | `src/features/productive.ts` |
| `reachableTable`, `reachable` | `src/features/reachable.ts` |
| `firstTable`, `first`, `firstSeq` | `src/features/first.ts` |
| `followTable`, `follow`, `followOf` | `src/features/follow.ts` |
| `leftHeads`, `leftCallsOf`, `leftReach`, `shortestCycle`, `leftCycles` | `src/features/leftCycles.ts` |
| `itemsTable`, `items`, `itemsSeq` | `src/features/items.ts` |
| `leads`, `factorHint` | `src/features/factorHint.ts` |
| `epsilonStep`, `epsilonTable` | `src/features/epsilon.ts` |
| `predict`, `conflictKind`, `conflictsOf`, `check` | `src/features/check.ts` |
| `scan`, `expand`, `build`, `fail`, `step`, `run`, `parse` | `src/features/parse.ts` |
| `runPrefix`, `parsePrefix` | `src/features/parse.ts` |
| `readOut`, `expectedNext` | `src/features/expected.ts` |

The shared helpers are in the inventory too. Each has one fixed home:

| Lean helper | TypeScript function |
| --- | --- |
| `Grammar.lookup` | `src/domain/Rules.ts#lookup` |
| `Lowered.ids`, `Lowered.shape` | `src/domain/Lowered.ts#ids`, `#shape` |
| `Shape.prods`, `Lowered.prods` | `src/domain/Lowered.ts#shapeProductions`, `#productions` |
| `Expected.union` | `src/domain/Diagnostic.ts#unionExpected` |
| `Table.valueAt` | `src/domain/Checked.ts#valueAt` |
| `Checked.nullableOf`, `Checked.firstOf`, `Checked.itemsOf`, `Checked.epsilonOf` | `src/domain/Checked.ts#nullableOf`, `#firstOf`, `#itemsOf`, `#epsilonOf` |
| `Lowered.blank`, `Lowered.rounds`, `iterate`, `repeatSteps`, `Sym.node?` | `src/features/support.ts#blank`, `#rounds`, `#iterate`, `#repeatSteps`, `#nodeOf` |
| `State.init`, `admits`, `countDown`, `fuelFor` | `src/features/support.ts#initialState`, `#admits`, `#countDown`, `#fuelFor` |

`Table.valueAt` and the four accessors live in Domain because
`Checked` is a Domain type and Domain may import nothing (AGENTS.md,
"Architecture"). Every definition marked `@[heald_exec]` in a Statement
block below appears in one of these two tables, and nothing else does.

The Domain functions in the helper table are the only Domain functions
in the inventory. Every other top-level function declared in
`src/domain` is excluded by name, in a list that is also stored in
`required.json` (11.2), for one of these reasons:

- The smart constructors of `src/domain/Grammar.ts` (`terminal`,
  `pure`, `map`, `zipWith`, `oneOf`, `many`, `label`, `ref`) and the
  builders of `src/domain/Rules.ts` (`Rules.define`, `Rules.fromList`
  and the methods of `RecordRules` and `ListRules`, which also make
  each rule set's `Owner`, 5.2) build grammar data and decide nothing.
  They mirror the constructors of `Heald.Expr` and the fields of
  `Heald.Grammar`, which are not definitions and are not marked
  `@[heald_exec]`. They are covered by the grammar translation's tests:
  K10 compares the source-level interpreter, which reads the data these
  functions build, with the lowered pipeline; and the source-level
  results of C16 (K13 and the hand-written catalog T1) go through these
  functions without going through `lower`.
- The terminal algebra instances of `src/domain/TerminalAlgebra.ts`
  (`kinds`, `representatives` and the functions they return) mirror
  `Finset K`, which comes from Lean's library and not from heald's
  model. They are covered by the per-instance law tests of 5.3 and K3.
- `fromArray` (`src/domain/Cursor.ts`) and `persistentStack`
  (`src/domain/Stack.ts`) mirror `List T` and `List`. They are covered
  by K12, which counts their calls, and by every parser test.
  `fromArray` is internal: it builds a frozen cursor whose `bound` is the
  array's length, and the package does not export it (7.4, K21).
- Every case constructor of every Domain data type is excluded, as a
  rule and not type by type: whatever data type `src/domain` declares,
  the functions that build its cases build data and decide nothing. In
  this design that means the case constructors of `Tree` (`tok`,
  `unit`, `one`, `two`, `pick`, `many`, which `step` and `build`
  construct), `Item`, `Shape`, `ConflictKind`, `Refusal` and
  `ParseFailure`. They mirror the constructors of the Lean inductive
  types `Heald.Tree`, `Item`, `Shape`, `ConflictKind`, `Refusal` and
  `Diagnostic`, which are not definitions and are not marked
  `@[heald_exec]`. The same rule covers a function that builds a value
  of a Domain structure with a single constructor, such as `Expected`.
  It also covers any Domain data type added later, whose case
  constructors are then added to the list by name.
- `makeChecked` (`src/domain/Checked.ts`) is the one constructor of
  `Checked`; `check` in Features calls it to build its result. It
  packs the six fields of the Lean structure `Heald.Checked` (`source`,
  `lowered` and the four tables) into the opaque type and deeply
  freezes the result (5.2, "Rule snapshots"). It checks nothing and
  decides nothing, and it mirrors the structure constructor
  `Checked.mk`, which is not marked `@[heald_exec]`. What a `Checked`
  holds is decided by `check`, which is in the inventory. The facade
  does not re-export `makeChecked`, so outside the library only `check`
  builds a `Checked`.
- The freezing functions that `makeChecked`, the rule-set builders,
  the cursor builders and the smart constructors call (one per Domain
  container type, 5.2, "Rule snapshots") decide nothing: each returns
  its argument, frozen, and Lean has no counterpart, because a Lean
  value cannot be changed. They are defense in depth, covered by K20 and
  planted defects M75 to M79, and each is added to the list by name.

- `indexTable` (`src/domain/Checked.ts`), approved by the owner on
  2026-12-25, returns a lookup that answers as `valueAt` does for the
  same fallback and table. `Table.valueAt` searches a list from the front,
  and the analyses read a table once for each symbol of each production
  in each round. A draft that did so took 5.7 seconds on a grammar of 243
  nodes. The lookup groups the rows once into buckets of an Effect
  `HashMap`, by a hash of the rule and path, and runs `valueAt` on one
  bucket. Equal ids share a bucket, which keeps their order, so the two
  agree. I1 (10.11) proves that step for every hash, for buckets that hold
  exactly the rows of one hash in the table's order. That `indexTable`
  builds such buckets rests on reading its grouping loop. What the tests
  check, on bounded inputs, is its answers: directly against `valueAt`, and
  through the analyses in K4 to K6 on families E and R. A bucket that held
  each row twice would pass them, and would answer the same.

A Domain function in neither list fails the gate (11.2), so a new
Domain function that decides something cannot stay out of the
inventory by accident.

Proof status (proposed, then proved) is tracked apart from provenance
(published, derived, experimentally checked, unresolved), as the skill
`proof-dossier` requires; 10.8 has both columns.

### 10.1 Modules under `proofs/heald`

| Module | Contents |
| --- | --- |
| `Heald/Attr.lean` | the attribute `heald_exec`, declared in its own module because Lean does not let a module use an attribute it declares |
| `Heald/Grammar.lean` | `Expr`, `Grammar`, `Tree`, `SValid`, `seval`, `SSem` |
| `Heald/Lowered.lean` | `NodeId`, `Shape`, `Lowered`, `lowerExpr`, `lower`, `Valid`, `eval`, `Sym`, `Prod`, `prods`, `Closed`, `Realized` |
| `Heald/Mathlib.lean` | `Shape.rules`, `toCFG`, `DerivesK` and the specifications of 10.4 |
| `Heald/Analysis.lean` | the executable analysis of 10.5: `iterate`, `repeatSteps`, `Table`, the tables and lookups for nullable, productive, reachable, FIRST, FOLLOW and items, `leftCycles`, `factorHint`, `epsilonStep`, `epsilonTable`, `conflictsOf`, `check` |
| `Heald/Parser.lean` | the parser of 10.7: `Entry`, `State`, `scan`, `expand`, `build`, `readOut`, `fail`, `step`, `run`, `parse`, `runPrefix`, `parsePrefix`, `expectedNext` |
| `Heald/Spec.lean` | `Admissible`, `Refusal.Holds`, `Viable`, and each theorem's statement as a named proposition (`def G1 : Prop := ...`), the interface of the skill's section 7 |
| `Heald/Theorems/*.lean` | the proofs, each `theorem g1 : G1` |
| `Heald/Examples.lean` | non-vacuity witnesses and negative controls (10.8) |
| `Heald/Wire.lean`, `Heald/Runner.lean` | the differential runner's reader, writer and `main` (section 11) |
| `Heald/Axioms.lean`, `axioms-report.txt`, `theorems.txt`, `functions.txt` | the gate's files (skill `proof-dossier`, section 5), plus the inventory of executable functions for the correspondence gate (11.2) |

Every function is total by Lean's checker: the analyses recurse
structurally on a round count, the parser on its fuel, and the rest on
lists or trees (owner ruling 7). The model uses no `partial`, no
`sorry` and no `native_decide`.

### 10.2 The source grammar

```lean
-- Statement. Heald/Grammar.lean
import Mathlib.Computability.ContextFreeGrammar

namespace Heald

/-- Rule names. -/
abbrev Name := String

/-- Source expressions over tokens `T`, kinds `K` and values `V` (5.1).
`alt []` is the empty grammar. A reference records the owner `o`, the
rule set that built it (5.2, "Reference ownership"). -/
inductive Expr (T K V : Type) where
  | term  (c : Finset K) (f : T → V)
  | pure  (v : V)
  | map   (f : V → V) (e : Expr T K V)
  | seq   (f : V → V → V) (e₁ e₂ : Expr T K V)
  | alt   (es : List (Expr T K V))
  | star  (f : List V → V) (e : Expr T K V)
  | label (l : String) (e : Expr T K V)
  | ref   (o : Nat) (r : Name)

/-- A rule set, its owner and the name of its start rule. -/
structure Grammar (T K V : Type) where
  owner : Nat
  rules : List (Name × Expr T K V)
  start : Name

/-- The first rule named `r`. -/
@[heald_exec] def Grammar.lookup {T K V : Type} (G : Grammar T K V) (r : Name) :
    Option (Expr T K V) :=
  (G.rules.find? (fun p => p.1 == r)).map (·.2)

/-- Derivation trees: the alternative taken at each choice and the
iterations of each repetition (5.6). -/
inductive Tree (T : Type) where
  | tok  (t : T)
  | unit
  | one  (d : Tree T)
  | two  (d₁ d₂ : Tree T)
  | pick (i : Nat) (d : Tree T)
  | many (ds : List (Tree T))

/-- Source semantics, read directly from the expressions: tree `d`
derives tokens `w` from `e`. This relation never goes through the
lowering (C16). A reference is resolved by name in `G` whatever its
owner; `check` refuses a reference that `G` does not own (R8), and for
the references it owns the TypeScript resolver gives the same rule
(5.2). -/
inductive SValid {T K V : Type} (G : Grammar T K V) (kind : T → K) :
    Expr T K V → Tree T → List T → Prop
  | term {c : Finset K} {f : T → V} {t : T} :
      kind t ∈ c → SValid G kind (.term c f) (.tok t) [t]
  | pure {v : V} : SValid G kind (.pure v) .unit []
  | map {f : V → V} {e : Expr T K V} {d : Tree T} {w : List T} :
      SValid G kind e d w → SValid G kind (.map f e) (.one d) w
  | seq {f : V → V → V} {e₁ e₂ : Expr T K V} {d₁ d₂ : Tree T} {w₁ w₂ : List T} :
      SValid G kind e₁ d₁ w₁ → SValid G kind e₂ d₂ w₂ →
      SValid G kind (.seq f e₁ e₂) (.two d₁ d₂) (w₁ ++ w₂)
  | alt {es : List (Expr T K V)} {i : Nat} {e : Expr T K V} {d : Tree T} {w : List T} :
      es[i]? = some e → SValid G kind e d w → SValid G kind (.alt es) (.pick i d) w
  | stop {f : List V → V} {e : Expr T K V} :
      SValid G kind (.star f e) (.many []) []
  | more {f : List V → V} {e : Expr T K V} {d : Tree T} {ds : List (Tree T)}
      {w₁ w₂ : List T} :
      SValid G kind e d w₁ → SValid G kind (.star f e) (.many ds) w₂ →
      SValid G kind (.star f e) (.many (d :: ds)) (w₁ ++ w₂)
  | label {l : String} {e : Expr T K V} {d : Tree T} {w : List T} :
      SValid G kind e d w → SValid G kind (.label l e) (.one d) w
  | ref {o : Nat} {r : Name} {e : Expr T K V} {d : Tree T} {w : List T} :
      G.lookup r = some e → SValid G kind e d w → SValid G kind (.ref o r) (.one d) w

/-- The value of a source derivation; `none` when the tree does not fit. -/
@[heald_exec] def seval {T K V : Type} (G : Grammar T K V) : Expr T K V → Tree T → Option V
  | .term _ f, .tok t => some (f t)
  | .pure v, .unit => some v
  | .map f e, .one d => (seval G e d).map f
  | .seq f e₁ e₂, .two d₁ d₂ => do
      let a ← seval G e₁ d₁
      let b ← seval G e₂ d₂
      pure (f a b)
  | .alt es, .pick i d => do
      let e ← es[i]?
      seval G e d
  | .star f e, .many ds => (ds.attach.mapM fun ⟨d, _⟩ => seval G e d).map f
  | .label _ e, .one d => seval G e d
  | .ref _ r, .one d => do
      let e ← G.lookup r
      seval G e d
  | _, _ => none
termination_by e d => sizeOf d

/-- What an expression denotes at the observation boundary of C12:
each string it derives, with each value it yields for that string. -/
def SSem {T K V : Type} (G : Grammar T K V) (kind : T → K) (e : Expr T K V) :
    Set (List T × V) :=
  {x | ∃ d, SValid G kind e d x.1 ∧ seval G e d = some x.2}
```

### 10.3 The lowered form, derivations, values and the bridge (C4)

```lean
-- Statement. Heald/Lowered.lean and Heald/Mathlib.lean
variable {T K V : Type} [DecidableEq K]

/-- A lowered node: a rule and the path of child indices from its root. -/
structure NodeId where
  rule : Name
  path : List Nat
deriving DecidableEq

/-- The shape of a lowered node (5.5). -/
inductive Shape (T K V : Type) where
  | term  (c : Finset K) (f : T → V)
  | pure  (v : V)
  | map   (f : V → V) (m : NodeId)
  | seq   (f : V → V → V) (m₁ m₂ : NodeId)
  | alt   (ms : List NodeId)
  | star  (f : List V → V) (m : NodeId)
  | label (l : String) (m : NodeId)
  | ref   (o : Nat) (m : NodeId)

structure Lowered (T K V : Type) where
  nodes : List (NodeId × Shape T K V)
  start : NodeId

@[heald_exec] def Lowered.ids (g : Lowered T K V) : List NodeId := g.nodes.map (·.1)

/-- Node ids are distinct. -/
def Lowered.WF (g : Lowered T K V) : Prop := g.ids.Nodup

@[heald_exec] def Lowered.shape (g : Lowered T K V) (n : NodeId) : Option (Shape T K V) :=
  (g.nodes.find? (fun p => decide (p.1 = n))).map (·.2)

mutual
/-- The lowered nodes of expression `e` of rule `r` at `path` (5.5): the
node itself first, then its children's nodes, in child order. -/
@[heald_exec] def lowerExpr (r : Name) : List Nat → Expr T K V → List (NodeId × Shape T K V)
  | path, .term c f => [(⟨r, path⟩, .term c f)]
  | path, .pure v => [(⟨r, path⟩, .pure v)]
  | path, .map f e =>
      (⟨r, path⟩, .map f ⟨r, path ++ [0]⟩) :: lowerExpr r (path ++ [0]) e
  | path, .seq f e₁ e₂ =>
      (⟨r, path⟩, .seq f ⟨r, path ++ [0]⟩ ⟨r, path ++ [1]⟩) ::
        (lowerExpr r (path ++ [0]) e₁ ++ lowerExpr r (path ++ [1]) e₂)
  | path, .alt es =>
      (⟨r, path⟩, .alt ((List.range es.length).map fun i => ⟨r, path ++ [i]⟩)) ::
        lowerAlts r path 0 es
  | path, .star f e =>
      (⟨r, path⟩, .star f ⟨r, path ++ [0]⟩) :: lowerExpr r (path ++ [0]) e
  | path, .label l e =>
      (⟨r, path⟩, .label l ⟨r, path ++ [0]⟩) :: lowerExpr r (path ++ [0]) e
  | path, .ref o r' => [(⟨r, path⟩, .ref o ⟨r', []⟩)]

/-- The nodes of the alternatives `es`, the first of them at index `i`. -/
@[heald_exec] def lowerAlts (r : Name) (path : List Nat) :
    Nat → List (Expr T K V) → List (NodeId × Shape T K V)
  | _, [] => []
  | i, e :: es => lowerExpr r (path ++ [i]) e ++ lowerAlts r path (i + 1) es
end

/-- The lowering of 5.5: every rule's nodes, in rule order; the start is
the start rule's root. A reference to an undefined rule points at a node
id that no node has; `check` refuses it (R2). -/
@[heald_exec] def lower (G : Grammar T K V) : Lowered T K V :=
  ⟨G.rules.flatMap (fun p => lowerExpr p.1 [] p.2), ⟨G.start, []⟩⟩

/-- Every kind that a class of `g` mentions is the kind of some token
(5.3). The token-level theorems assume it. -/
def Lowered.Realized (g : Lowered T K V) (kind : T → K) : Prop :=
  ∀ n c f, g.shape n = some (.term c f) → ∀ k ∈ c, ∃ t : T, kind t = k

/-- Lowered semantics: tree `d` derives tokens `w` from node `n`. -/
inductive Valid (g : Lowered T K V) (kind : T → K) : NodeId → Tree T → List T → Prop
  | term {n : NodeId} {c : Finset K} {f : T → V} {t : T} :
      g.shape n = some (.term c f) → kind t ∈ c → Valid g kind n (.tok t) [t]
  | pure {n : NodeId} {v : V} :
      g.shape n = some (.pure v) → Valid g kind n .unit []
  | map {n m : NodeId} {f : V → V} {d : Tree T} {w : List T} :
      g.shape n = some (.map f m) → Valid g kind m d w → Valid g kind n (.one d) w
  | seq {n m₁ m₂ : NodeId} {f : V → V → V} {d₁ d₂ : Tree T} {w₁ w₂ : List T} :
      g.shape n = some (.seq f m₁ m₂) → Valid g kind m₁ d₁ w₁ → Valid g kind m₂ d₂ w₂ →
      Valid g kind n (.two d₁ d₂) (w₁ ++ w₂)
  | alt {n m : NodeId} {ms : List NodeId} {i : Nat} {d : Tree T} {w : List T} :
      g.shape n = some (.alt ms) → ms[i]? = some m → Valid g kind m d w →
      Valid g kind n (.pick i d) w
  | stop {n m : NodeId} {f : List V → V} :
      g.shape n = some (.star f m) → Valid g kind n (.many []) []
  | more {n m : NodeId} {f : List V → V} {d : Tree T} {ds : List (Tree T)}
      {w₁ w₂ : List T} :
      g.shape n = some (.star f m) → Valid g kind m d w₁ → Valid g kind n (.many ds) w₂ →
      Valid g kind n (.many (d :: ds)) (w₁ ++ w₂)
  | label {n m : NodeId} {l : String} {d : Tree T} {w : List T} :
      g.shape n = some (.label l m) → Valid g kind m d w → Valid g kind n (.one d) w
  | ref {n m : NodeId} {o : Nat} {d : Tree T} {w : List T} :
      g.shape n = some (.ref o m) → Valid g kind m d w → Valid g kind n (.one d) w

/-- The value of a lowered derivation. -/
def eval (g : Lowered T K V) : NodeId → Tree T → Option V
  | n, .tok t => match g.shape n with
    | some (.term _ f) => some (f t)
    | _ => none
  | n, .unit => match g.shape n with
    | some (.pure v) => some v
    | _ => none
  | n, .one d => match g.shape n with
    | some (.map f m) => (eval g m d).map f
    | some (.label _ m) => eval g m d
    | some (.ref _ m) => eval g m d
    | _ => none
  | n, .two d₁ d₂ => match g.shape n with
    | some (.seq f m₁ m₂) => do
        let a ← eval g m₁ d₁
        let b ← eval g m₂ d₂
        pure (f a b)
    | _ => none
  | n, .pick i d => match g.shape n with
    | some (.alt ms) => do
        let m ← ms[i]?
        eval g m d
    | _ => none
  | n, .many ds => match g.shape n with
    | some (.star f m) => (ds.attach.mapM fun ⟨d, _⟩ => eval g m d).map f
    | _ => none
termination_by n d => sizeOf d

open Classical in
/-- The Mathlib rules of one lowered node. A class expands to one rule
per kind (C15). -/
noncomputable def Shape.rules (n : NodeId) :
    Shape T K V → Finset (ContextFreeRule K NodeId)
  | .term c _ => c.image fun k => ⟨n, [Symbol.terminal k]⟩
  | .pure _ => {⟨n, []⟩}
  | .map _ m => {⟨n, [Symbol.nonterminal m]⟩}
  | .seq _ a b => {⟨n, [Symbol.nonterminal a, Symbol.nonterminal b]⟩}
  | .alt ms => (ms.map fun m =>
      (⟨n, [Symbol.nonterminal m]⟩ : ContextFreeRule K NodeId)).toFinset
  | .star _ m => {⟨n, []⟩, ⟨n, [Symbol.nonterminal m, Symbol.nonterminal n]⟩}
  | .label _ m => {⟨n, [Symbol.nonterminal m]⟩}
  | .ref _ m => {⟨n, [Symbol.nonterminal m]⟩}

open Classical in
/-- The Mathlib grammar of a lowered form (5.8). -/
noncomputable def toCFG (g : Lowered T K V) : ContextFreeGrammar K where
  NT := NodeId
  initial := g.start
  rules := g.nodes.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅

/-- Node `n` derives the string of kinds `u`, in Mathlib's sense. -/
def DerivesK (g : Lowered T K V) (n : NodeId) (u : List K) : Prop :=
  (toCFG g).Derives [Symbol.nonterminal n] (u.map Symbol.terminal)
```

```lean
-- Statement. Theorems G1 to G3.

/-- G1, the bridge: a production-identified derivation exists exactly
when Mathlib's derivation relation derives the kinds of the tokens. -/
theorem G1_bridge (g : Lowered T K V) (hwf : g.WF) (kind : T → K)
    (n : NodeId) (w : List T) :
    (∃ d, Valid g kind n d w) ↔ DerivesK g n (w.map kind)

/-- G1L, the bridge at the start node, in terms of `language`. -/
theorem G1_language (g : Lowered T K V) (hwf : g.WF) (kind : T → K) (w : List T) :
    (∃ d, Valid g kind g.start d w) ↔ w.map kind ∈ (toCFG g).language

/-- G2: the lowering preserves derivations and values, rule by rule. -/
theorem G2_lower (G : Grammar T K V) (hn : (G.rules.map (·.1)).Nodup)
    (kind : T → K) (r : Name) (e : Expr T K V) (he : G.lookup r = some e)
    (d : Tree T) (w : List T) :
    (SValid G kind e d w ↔ Valid (lower G) kind ⟨r, []⟩ d w) ∧
      seval G e d = eval (lower G) ⟨r, []⟩ d

/-- G3: the lowering of a rule set with distinct names is well formed,
and starts at the start rule's root. -/
theorem G3_lower_wf (G : Grammar T K V) (hn : (G.rules.map (·.1)).Nodup) :
    (lower G).WF ∧ (lower G).start = ⟨G.start, []⟩

/-- G4, lifting: when every class kind is realized, every string of
kinds that a node derives is the kinds of a token string it derives. -/
theorem G4_lift (g : Lowered T K V) (hwf : g.WF) (kind : T → K)
    (hr : g.Realized kind) (n : NodeId) (u : List K) (h : DerivesK g n u) :
    ∃ w : List T, w.map kind = u ∧ ∃ d, Valid g kind n d w
```

### 10.4 Specifications

```lean
-- Statement. Heald/Mathlib.lean and Heald/Spec.lean

def NullableSpec (g : Lowered T K V) (n : NodeId) : Prop := DerivesK g n []

def ProductiveSpec (g : Lowered T K V) (n : NodeId) : Prop := ∃ u, DerivesK g n u

def AllProductive (g : Lowered T K V) : Prop := ∀ n ∈ g.ids, ProductiveSpec g n

/-- Language FIRST: `n` derives a terminal string that begins with `k`. -/
def FirstSpec (g : Lowered T K V) (n : NodeId) (k : K) : Prop :=
  ∃ u, DerivesK g n (k :: u)

def ReachableSpec (g : Lowered T K V) (n : NodeId) : Prop :=
  ∃ α β : List (Symbol K NodeId),
    (toCFG g).Derives [Symbol.nonterminal g.start] (α ++ Symbol.nonterminal n :: β)

/-- FOLLOW by contexts (C1): `k` follows `n` when the start derives
`u n k z` with `u` and `z` terminal strings; end of input (`none`)
follows `n` when the start derives `u n`. -/
def FollowSpec (g : Lowered T K V) (n : NodeId) : Option K → Prop
  | some k => ∃ u z : List K, (toCFG g).Derives [Symbol.nonterminal g.start]
      (u.map Symbol.terminal ++ Symbol.nonterminal n :: (k :: z).map Symbol.terminal)
  | none => ∃ u : List K, (toCFG g).Derives [Symbol.nonterminal g.start]
      (u.map Symbol.terminal ++ [Symbol.nonterminal n])

/-- Symbols of heald's own productions: a class or a node. -/
abbrev Sym (K : Type) := Symbol (Finset K) NodeId

/-- A production with its stable identity: node and alternative index. -/
structure Prod (K : Type) where
  lhs : NodeId
  alt : Nat
  rhs : List (Sym K)

@[heald_exec] def Shape.prods (n : NodeId) : Shape T K V → List (Prod K)
  | .term c _ => [⟨n, 0, [.terminal c]⟩]
  | .pure _ => [⟨n, 0, []⟩]
  | .map _ m => [⟨n, 0, [.nonterminal m]⟩]
  | .seq _ a b => [⟨n, 0, [.nonterminal a, .nonterminal b]⟩]
  | .alt ms => ms.zipIdx.map fun (m, i) => ⟨n, i, [.nonterminal m]⟩
  | .star _ m => [⟨n, 0, []⟩, ⟨n, 1, [.nonterminal m, .nonterminal n]⟩]
  | .label _ m => [⟨n, 0, [.nonterminal m]⟩]
  | .ref _ m => [⟨n, 0, [.nonterminal m]⟩]

@[heald_exec] def Lowered.prods (g : Lowered T K V) : List (Prod K) :=
  g.nodes.flatMap fun p => p.2.prods p.1

/-- Closed (5.5): the start node and every node that a production names
have a definition. The tables of 10.5 have a row for each defined node
only, so the theorems that compare a table with a specification at
any node assume this. -/
def Lowered.Closed (g : Lowered T K V) : Prop :=
  g.start ∈ g.ids ∧ ∀ p ∈ g.prods, ∀ m, Symbol.nonterminal m ∈ p.rhs → m ∈ g.ids

/-- A right-hand side derives a string of kinds. -/
inductive SeqDerives (g : Lowered T K V) : List (Sym K) → List K → Prop
  | nil : SeqDerives g [] []
  | term {c : Finset K} {k : K} {α : List (Sym K)} {u : List K} :
      k ∈ c → SeqDerives g α u → SeqDerives g (.terminal c :: α) (k :: u)
  | node {m : NodeId} {α : List (Sym K)} {u₁ u₂ : List K} :
      DerivesK g m u₁ → SeqDerives g α u₂ → SeqDerives g (.nonterminal m :: α) (u₁ ++ u₂)

/-- The lookaheads that predict production `p`, over the language. -/
def PredictSpec (g : Lowered T K V) (p : Prod K) : Option K → Prop
  | some k => (∃ u, SeqDerives g p.rhs (k :: u)) ∨
      (SeqDerives g p.rhs [] ∧ FollowSpec g p.lhs (some k))
  | none => SeqDerives g p.rhs [] ∧ FollowSpec g p.lhs none

def SymNullable (g : Lowered T K V) : Sym K → Prop
  | .terminal _ => False
  | .nonterminal m => NullableSpec g m

/-- `n` left-calls `m`: some production of `n` has `m` after a nullable prefix. -/
def LeftCalls (g : Lowered T K V) (n m : NodeId) : Prop :=
  ∃ p ∈ g.prods, p.lhs = n ∧ ∃ α β, p.rhs = α ++ .nonterminal m :: β ∧
    ∀ x ∈ α, SymNullable g x

def ChainTo {α : Type} (R : α → α → Prop) : α → List α → α → Prop
  | a, [], b => R a b
  | a, x :: xs, b => R a x ∧ ChainTo R x xs b

def IsCycle {α : Type} (R : α → α → Prop) : List α → Prop
  | [] => False
  | x :: xs => ChainTo R x xs x

/-- What stage 1 of `check` requires (6.8): distinct rule names, a
defined start rule, and every reference defined and owned by `G`. -/
structure NamesSound (G : Grammar T K V) : Prop where
  names : (G.rules.map (·.1)).Nodup
  start : (G.lookup G.start).isSome
  refs : ∀ n o m, (lower G).shape n = some (.ref o m) → (G.lookup m.rule).isSome
  owned : ∀ n o m, (lower G).shape n = some (.ref o m) → o = G.owner

/-- What `check` accepts, stated without its algorithm. -/
structure Admissible (G : Grammar T K V) : Prop where
  sound : NamesSound G
  productive : AllProductive (lower G)
  reachable : ∀ r ∈ G.rules.map (·.1), ReachableSpec (lower G) ⟨r, []⟩
  noLeftRec : ∀ n, ¬ Relation.TransGen (LeftCalls (lower G)) n n
  ll1 : ∀ p ∈ (lower G).prods, ∀ q ∈ (lower G).prods, p.lhs = q.lhs → p.alt ≠ q.alt →
    ∀ la, ¬ (PredictSpec (lower G) p la ∧ PredictSpec (lower G) q la)

/-- `n`, seen through `map` and `label` nodes, is the symbol `s`, or a
`seq` whose first part is (used by factoring hints). -/
inductive Leads (g : Lowered T K V) : NodeId → Sym K → Prop
  | term {m : NodeId} {c : Finset K} {f : T → V} :
      g.shape m = some (.term c f) → Leads g m (.terminal c)
  | ref {m r : NodeId} {o : Nat} : g.shape m = some (.ref o r) → Leads g m (.nonterminal r)
  | map {m m' : NodeId} {f : V → V} {s : Sym K} :
      g.shape m = some (.map f m') → Leads g m' s → Leads g m s
  | label {m m' : NodeId} {l : String} {s : Sym K} :
      g.shape m = some (.label l m') → Leads g m' s → Leads g m s
  | seq {m a b : NodeId} {f : V → V → V} {s : Sym K} :
      g.shape m = some (.seq f a b) → Leads g a s → Leads g m s

inductive ConflictKind where
  | firstFirst
  | firstFollow
  | followFollow

/-- Refusals (6.8). -/
inductive Refusal (K : Type) where
  | duplicateRule (r : Name)
  | undefinedRule (r : Name) (site : NodeId)
  | foreignReference (r : Name) (site : NodeId)
  | undefinedStart (r : Name)
  | nonproductive (n : NodeId)
  | unreachableRule (r : Name)
  | leftRecursion (cycle : List NodeId)
  | conflict (n : NodeId) (i j : Nat) (kind : ConflictKind)
      (shared : Finset (Option K)) (hint : Option (Sym K))

/-- What each refusal asserts about the grammar. -/
def Refusal.Holds (G : Grammar T K V) : Refusal K → Prop
  | .duplicateRule r => 2 ≤ (G.rules.filter (fun p => p.1 == r)).length
  | .undefinedRule r n => (∃ o, (n, Shape.ref o ⟨r, []⟩) ∈ (lower G).nodes) ∧ G.lookup r = none
  | .foreignReference r n => ∃ o, (n, Shape.ref o ⟨r, []⟩) ∈ (lower G).nodes ∧ o ≠ G.owner
  | .undefinedStart r => r = G.start ∧ G.lookup r = none
  | .nonproductive n => n ∈ (lower G).ids ∧ ¬ ProductiveSpec (lower G) n
  | .unreachableRule r => r ∈ G.rules.map (·.1) ∧ ¬ ReachableSpec (lower G) ⟨r, []⟩
  | .leftRecursion c => IsCycle (LeftCalls (lower G)) c
  | .conflict n i j _ s _ => i < j ∧ s.Nonempty ∧
      ∃ p ∈ (lower G).prods, ∃ q ∈ (lower G).prods,
        p.lhs = n ∧ q.lhs = n ∧ p.alt = i ∧ q.alt = j ∧
        ∀ la, la ∈ s ↔ (PredictSpec (lower G) p la ∧ PredictSpec (lower G) q la)

/-- The prefix `p` has a continuation in the language. -/
def Viable (g : Lowered T K V) (kind : T → K) (p : List T) : Prop :=
  ∃ z : List K, DerivesK g g.start (p.map kind ++ z)
```

### 10.5 The analysis: definitions and theorems

```lean
-- Statement. Heald/Analysis.lean: types the executable functions share.

/-- An expectation item (8.4). -/
inductive Item (K : Type) where
  | cls (c : Finset K)
  | label (l : String) (n : NodeId)
  | endOfInput
deriving DecidableEq

/-- An expected set: items to show, in read-out order without repeats,
and the exact lookaheads (`none` is end of input). -/
structure Expected (K : Type) where
  items : List (Item K)
  set : Finset (Option K)

@[heald_exec] def Expected.union (a b : Expected K) : Expected K :=
  ⟨(a.items ++ b.items).eraseDups, a.set ∪ b.set⟩

/-- A table: one entry per lowered node, in the order of `Lowered.nodes`. -/
abbrev Table (α : Type) := List (NodeId × α)

/-- The entry of node `n`, or `d` when the table has none. -/
@[heald_exec] def Table.valueAt {α : Type} (d : α) (tb : Table α) (n : NodeId) : α :=
  ((tb.find? fun p => decide (p.1 = n)).map (·.2)).getD d

/-- The table with `d` for every node: where every analysis starts. -/
@[heald_exec] def Lowered.blank {α : Type} (g : Lowered T K V) (d : α) : Table α :=
  g.nodes.map fun p => (p.1, d)

/-- The number of rounds every analysis may run, `L + 1` (6.5). -/
@[heald_exec] def Lowered.rounds (g : Lowered T K V) : Nat := g.nodes.length + 1

/-- Apply `step` at most `k` times, stopping early at a fixed point (6.5).
Structural recursion on `k`. -/
@[heald_exec] def iterate {α : Type} [DecidableEq α] (step : α → α) : Nat → α → α
  | 0, a => a
  | k + 1, a => let b := step a; if b = a then a else iterate step k b

/-- The node a symbol names, if it is a node. -/
@[heald_exec] def Sym.node? : Sym K → Option NodeId
  | .nonterminal m => some m
  | .terminal _ => none

/-- What `check` keeps for the parser (6.9). -/
structure Checked (T K V : Type) where
  source : Grammar T K V
  lowered : Lowered T K V
  nullableT : Table Bool
  firstT : Table (Finset K)
  itemsT : Table (List (Item K))
  epsilonT : Table (Option (Tree T))

@[heald_exec] def Checked.nullableOf (c : Checked T K V) (n : NodeId) : Bool :=
  c.nullableT.valueAt false n
@[heald_exec] def Checked.firstOf (c : Checked T K V) (n : NodeId) : Finset K :=
  c.firstT.valueAt ∅ n
@[heald_exec] def Checked.itemsOf (c : Checked T K V) (n : NodeId) : List (Item K) :=
  c.itemsT.valueAt [] n
@[heald_exec] def Checked.epsilonOf (c : Checked T K V) (n : NodeId) : Option (Tree T) :=
  c.epsilonT.valueAt none n

/-- Diagnostics (7.4). All three carry the expected set of the stack at
the failure, read by `readOut` (10.7). -/
inductive Diagnostic (T K : Type) where
  | unexpectedToken (pos : Nat) (found : T) (expected : Expected K)
  | unexpectedEnd (pos : Nat) (expected : Expected K)
  | trailingInput (pos : Nat) (found : T) (expected : Expected K)

def Diagnostic.pos : Diagnostic T K → Nat
  | .unexpectedToken p _ _ => p
  | .unexpectedEnd p _ => p
  | .trailingInput p _ _ => p

def Diagnostic.expected : Diagnostic T K → Expected K
  | .unexpectedToken _ _ e => e
  | .unexpectedEnd _ e => e
  | .trailingInput _ _ e => e

inductive ParseResult (T K V : Type) where
  | ok (tree : Tree T) (value : V)
  | error (d : Diagnostic T K)
  | stuck

inductive ExpectedResult (T K : Type) where
  | ok (E : Expected K)
  | error (d : Diagnostic T K)
  | stuck
```

```lean
-- Statement. Heald/Analysis.lean: nullable, productive, reachable (6.1, 6.2).

/-- A right-hand side is nullable when the node test `N` holds for each
of its symbols, all of them nodes. -/
@[heald_exec] def seqNullable (N : NodeId → Bool) : List (Sym K) → Bool
  | [] => true
  | .terminal _ :: _ => false
  | .nonterminal m :: rest => N m && seqNullable N rest

@[heald_exec] def nullableTable (g : Lowered T K V) : Table Bool :=
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (p.2.prods p.1).any fun q => seqNullable (tb.valueAt false) q.rhs))
    g.rounds (g.blank false)

@[heald_exec] def nullable (g : Lowered T K V) (n : NodeId) : Bool :=
  (nullableTable g).valueAt false n

/-- A right-hand side is productive when each class on it is non-empty
and each node on it passes the node test `P`. -/
@[heald_exec] def seqProductive (P : NodeId → Bool) : List (Sym K) → Bool
  | [] => true
  | .terminal c :: rest => decide c.Nonempty && seqProductive P rest
  | .nonterminal m :: rest => P m && seqProductive P rest

@[heald_exec] def productiveTable (g : Lowered T K V) : Table Bool :=
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (p.2.prods p.1).any fun q => seqProductive (tb.valueAt false) q.rhs))
    g.rounds (g.blank false)

@[heald_exec] def productive (g : Lowered T K V) (n : NodeId) : Bool :=
  (productiveTable g).valueAt false n

/-- The start is reachable; so is every node on a right-hand side of a
production whose left-hand node is reachable. -/
@[heald_exec] def reachableTable (g : Lowered T K V) : Table Bool :=
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, decide (p.1 = g.start) || g.prods.any fun q =>
        tb.valueAt false q.lhs && q.rhs.any fun x => Sym.node? x == some p.1))
    g.rounds (g.blank false)

@[heald_exec] def reachable (g : Lowered T K V) (n : NodeId) : Bool :=
  (reachableTable g).valueAt false n
```

```lean
-- Statement. Heald/Analysis.lean: FIRST and FOLLOW (6.3, 6.4).

/-- The first class of a right-hand side under the nullable test `N`
and the FIRST table `F`: a class contributes itself and stops the scan;
a node contributes its FIRST class and lets the scan go on only if it is
nullable. -/
@[heald_exec] def firstSeq (N : NodeId → Bool) (F : NodeId → Finset K) :
    List (Sym K) → Finset K
  | [] => ∅
  | .terminal c :: _ => c
  | .nonterminal m :: rest => F m ∪ (if N m then firstSeq N F rest else ∅)

@[heald_exec] def firstTable (g : Lowered T K V) : Table (Finset K) :=
  let N := (nullableTable g).valueAt false
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (p.2.prods p.1).foldr (fun q acc => firstSeq N (tb.valueAt ∅) q.rhs ∪ acc) ∅))
    g.rounds (g.blank ∅)

@[heald_exec] def first (g : Lowered T K V) (n : NodeId) : Finset K :=
  (firstTable g).valueAt ∅ n

/-- What right-hand side `α` adds to the FOLLOW set of each node on it,
when `fl` follows its left-hand node (6.4). -/
@[heald_exec] def followOf (N : NodeId → Bool) (F : NodeId → Finset K)
    (fl : Finset (Option K)) : List (Sym K) → List (NodeId × Finset (Option K))
  | [] => []
  | .terminal _ :: rest => followOf N F fl rest
  | .nonterminal m :: rest =>
      (m, (firstSeq N F rest).image some ∪ (if seqNullable N rest then fl else ∅)) ::
        followOf N F fl rest

/-- End of input follows the start; only productions whose left-hand
node is reachable contribute (the conventions of 6.4). -/
@[heald_exec] def followTable (g : Lowered T K V) : Table (Finset (Option K)) :=
  let N := (nullableTable g).valueAt false
  let F := (firstTable g).valueAt ∅
  let R := (reachableTable g).valueAt false
  iterate (fun tb =>
      let gifts := g.prods.flatMap fun q =>
        if R q.lhs then followOf N F (tb.valueAt ∅ q.lhs) q.rhs else []
      g.nodes.map fun p =>
        (p.1, (if p.1 = g.start then {none} else ∅) ∪
          gifts.foldr (fun x acc => if x.1 = p.1 then x.2 ∪ acc else acc) ∅))
    g.rounds (g.blank ∅)

@[heald_exec] def follow (g : Lowered T K V) (n : NodeId) : Finset (Option K) :=
  (followTable g).valueAt ∅ n
```

```lean
-- Statement. Heald/Analysis.lean: left recursion (6.7).

/-- The nodes that `α` calls with only nullable nodes before them. -/
@[heald_exec] def leftHeads (N : NodeId → Bool) : List (Sym K) → List NodeId
  | [] => []
  | .terminal _ :: _ => []
  | .nonterminal m :: rest => m :: (if N m then leftHeads N rest else [])

/-- The nodes that `n` left-calls, in production order, without repeats. -/
@[heald_exec] def leftCallsOf (g : Lowered T K V) (N : NodeId → Bool) (n : NodeId) :
    List NodeId :=
  ((g.prods.filter fun q => decide (q.lhs = n)).flatMap fun q => leftHeads N q.rhs).eraseDups

/-- For each node, every node it reaches by one or more left calls. -/
@[heald_exec] def leftReach (g : Lowered T K V) : Table (Finset NodeId) :=
  let N := (nullableTable g).valueAt false
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (leftCallsOf g N p.1).foldr (fun m acc => insert m (tb.valueAt ∅ m ∪ acc)) ∅))
    g.rounds (g.blank ∅)

/-- A shortest left-call cycle through `x`, by breadth-first search over
at most `L + 1` layers, keeping the first path to each new node. Paths
are kept newest node first. The result starts at `x` and does not repeat
it at the end, the form `IsCycle` reads. -/
@[heald_exec] def shortestCycle (g : Lowered T K V) (N : NodeId → Bool) (x : NodeId) :
    Option (List NodeId) :=
  go g.rounds [[x]] [x]
where
  go : Nat → List (List NodeId) → List NodeId → Option (List NodeId)
  | 0, _, _ => none
  | k + 1, frontier, seen =>
    let steps := frontier.flatMap fun path => match path with
      | [] => []
      | y :: _ => (leftCallsOf g N y).map fun m => m :: path
    match steps.find? (fun path => path.head? == some x) with
    | some path => some path.tail.reverse
    | none =>
      let fresh := steps.filter fun path => match path with
        | m :: _ => !seen.contains m
        | [] => false
      let next := fresh.foldl (fun acc path =>
        if acc.any (fun q => q.head? == path.head?) then acc else acc ++ [path]) []
      go k next (seen ++ next.filterMap List.head?)

/-- One shortest cycle for each group of nodes that reach one another by
left calls, searched from the group's first node in `g.nodes` order. -/
@[heald_exec] def leftCycles (g : Lowered T K V) : List (List NodeId) :=
  let N := (nullableTable g).valueAt false
  let R := (leftReach g).valueAt ∅
  let cyclic := g.ids.filter fun n => decide (n ∈ R n)
  let leaders := cyclic.filter fun n => !(cyclic.any fun m =>
    decide (m ∈ R n ∧ n ∈ R m ∧ g.ids.idxOf m < g.ids.idxOf n))
  leaders.filterMap (shortestCycle g N)
```

```lean
-- Statement. Heald/Analysis.lean: items, factoring hints, empty trees (8.4, 6.8, 6.9).

/-- The items of a right-hand side, read as `firstSeq` reads classes. An
empty class gives no item. -/
@[heald_exec] def itemsSeq (N : NodeId → Bool) (I : NodeId → List (Item K)) :
    List (Sym K) → List (Item K)
  | [] => []
  | .terminal c :: _ => if c = ∅ then [] else [.cls c]
  | .nonterminal m :: rest => (I m ++ (if N m then itemsSeq N I rest else [])).eraseDups

/-- A label node's items are its label alone when its FIRST class is
non-empty, and none otherwise; every other node's items come from its
productions (8.4). -/
@[heald_exec] def itemsTable (g : Lowered T K V) : Table (List (Item K)) :=
  let N := (nullableTable g).valueAt false
  let F := (firstTable g).valueAt ∅
  iterate (fun tb => g.nodes.map fun p => (p.1, match p.2 with
      | .label l _ => if F p.1 = ∅ then [] else [.label l p.1]
      | s => ((s.prods p.1).flatMap fun q => itemsSeq N (tb.valueAt []) q.rhs).eraseDups))
    g.rounds (g.blank [])

@[heald_exec] def items (g : Lowered T K V) (n : NodeId) : List (Item K) :=
  (itemsTable g).valueAt [] n

/-- What node `m` begins with, seen through `map`, `label` and the first
part of `seq`, with fuel against cycles. -/
@[heald_exec] def leads (g : Lowered T K V) : Nat → NodeId → Option (Sym K)
  | 0, _ => none
  | k + 1, m => match g.shape m with
    | some (.term c _) => some (.terminal c)
    | some (.ref _ r) => some (.nonterminal r)
    | some (.map _ m') => leads g k m'
    | some (.label _ m') => leads g k m'
    | some (.seq _ a _) => leads g k a
    | _ => none

/-- A factoring hint for alternatives `i` and `j` of choice node `n`
(6.8): the symbol both begin with, if they begin with the same one and
it cannot match the empty input under the nullable test `N`. -/
@[heald_exec] def factorHint (g : Lowered T K V) (N : NodeId → Bool) (n : NodeId) (i j : Nat) :
    Option (Sym K) :=
  match g.shape n with
  | some (.alt ms) =>
    match ms[i]?, ms[j]? with
    | some mi, some mj =>
      match leads g g.rounds mi, leads g g.rounds mj with
      | some a, some b => if a = b ∧ seqNullable N [a] = false then some a else none
      | _, _ => none
    | _, _ => none
  | _ => none

/-- Apply `step` exactly `k` times, with no test for a fixed point: the
entries of the empty-tree table are trees, and comparing two of them
would walk each as if it were unshared (6.9). Structural recursion on
`k`. -/
@[heald_exec] def repeatSteps {α : Type} (step : α → α) : Nat → α → α
  | 0, a => a
  | k + 1, a => repeatSteps step k (step a)

/-- One round of empty trees (6.9). Each nullable node's entry is one
new tree node over the entries that the table `tb` holds for the nodes
of its first nullable production; those entries are read, never
rebuilt, so the trees share their children. A node that is not nullable
has no empty tree. -/
@[heald_exec] def epsilonStep (g : Lowered T K V) (N : NodeId → Bool)
    (tb : Table (Option (Tree T))) : Table (Option (Tree T)) :=
  let E := tb.valueAt none
  g.nodes.map fun p => (p.1, if N p.1 = false then none else match p.2 with
    | .pure _ => some .unit
    | .map _ m => (E m).map .one
    | .label _ m => (E m).map .one
    | .ref _ m => (E m).map .one
    | .seq _ a b => match E a, E b with
      | some da, some db => some (.two da db)
      | _, _ => none
    | .alt ms => match ms.findIdx? N with
      | some i => match ms[i]? with
        | some m => (E m).map (.pick i)
        | none => none
      | none => none
    | .star _ _ => some (.many [])
    | .term _ _ => none)

/-- The empty trees (6.9): `L + 1` rounds of `epsilonStep` from the
blank table. On a grammar without left recursion every nullable node's
entry is final after `L` rounds; on other grammars an entry may stay
`none`, and `check` never keeps such a grammar. -/
@[heald_exec] def epsilonTable (g : Lowered T K V) : Table (Option (Tree T)) :=
  repeatSteps (epsilonStep g ((nullableTable g).valueAt false)) g.rounds (g.blank none)
```

```lean
-- Statement. Heald/Analysis.lean: conflicts and `check` (6.6, 6.8).

/-- The lookaheads that predict production `q` (6.6). -/
@[heald_exec] def predict (N : NodeId → Bool) (F : NodeId → Finset K)
    (Fo : NodeId → Finset (Option K)) (q : Prod K) : Finset (Option K) :=
  (firstSeq N F q.rhs).image some ∪ (if seqNullable N q.rhs then Fo q.lhs else ∅)

@[heald_exec] def conflictKind (N : NodeId → Bool) (F : NodeId → Finset K)
    (p q : Prod K) : ConflictKind :=
  match seqNullable N p.rhs, seqNullable N q.rhs with
  | true, true => .followFollow
  | false, false => .firstFirst
  | _, _ => if firstSeq N F p.rhs ∩ firstSeq N F q.rhs = ∅ then .firstFollow else .firstFirst

/-- Every pair of productions of one node whose predict sets meet, in
node order and then alternative order. The hint is `factorHint`'s, which
is `none` unless both alternatives begin with the same symbol that
cannot match the empty input; such a conflict is always first/first
(theorem H3k). -/
@[heald_exec] def conflictsOf (g : Lowered T K V) : List (Refusal K) :=
  let N := (nullableTable g).valueAt false
  let F := (firstTable g).valueAt ∅
  let Fo := (followTable g).valueAt ∅
  g.nodes.flatMap fun p =>
    let ps := p.2.prods p.1
    ps.flatMap fun q => ps.filterMap fun q' =>
      let shared := predict N F Fo q ∩ predict N F Fo q'
      if q.alt < q'.alt ∧ shared ≠ ∅ then
        some (.conflict p.1 q.alt q'.alt (conflictKind N F q q') shared
          (factorHint g N p.1 q.alt q'.alt))
      else none

/-- `check` (6.8): names, then structure, then conflicts; the refusals of
the first stage that has any, all of them. -/
@[heald_exec] def check (G : Grammar T K V) : Except (List (Refusal K)) (Checked T K V) :=
  let g := lower G
  let names := G.rules.map (·.1)
  let stage1 : List (Refusal K) :=
    ((names.eraseDups.filter fun r => decide (2 ≤ names.count r)).map .duplicateRule) ++
    (g.nodes.filterMap fun p => match p.2 with
      | .ref _ m => if (G.lookup m.rule).isSome then none else some (.undefinedRule m.rule p.1)
      | _ => none) ++
    (g.nodes.filterMap fun p => match p.2 with
      | .ref o m => if o = G.owner then none else some (.foreignReference m.rule p.1)
      | _ => none) ++
    (if (G.lookup G.start).isSome then [] else [.undefinedStart G.start])
  if !stage1.isEmpty then .error stage1 else
  let P := (productiveTable g).valueAt false
  let R := (reachableTable g).valueAt false
  let stage2 : List (Refusal K) :=
    (g.nodes.filterMap fun p =>
      if P p.1 then none
      else if p.1.path = [] ∨ P ⟨p.1.rule, p.1.path.dropLast⟩ then some (.nonproductive p.1)
      else none) ++
    ((names.filter fun r => !R ⟨r, []⟩).map .unreachableRule) ++
    ((leftCycles g).map .leftRecursion)
  if !stage2.isEmpty then .error stage2 else
  let stage3 := conflictsOf g
  if !stage3.isEmpty then .error stage3 else
  .ok ⟨G, g, nullableTable g, firstTable g, itemsTable g, epsilonTable g⟩

/-- What an item stands for. -/
def Item.denote (g : Lowered T K V) : Item K → Finset (Option K)
  | .cls c => c.image some
  | .label _ n => (first g n).image some
  | .endOfInput => {none}
```

```lean
-- Statement. Theorems G3c, A1 to A7, and H1 to H3k.

/-- G3c: a lowering of a rule set with distinct names is closed exactly
when its start rule and every rule that a reference names are defined.
Distinct names are needed because `shape` finds the first node of an id:
with two rules `A`, the first `pure` and the second a reference to an
undefined `B`, `shape` never shows the reference, and the lowering is
not closed. -/
theorem G3c_lower_closed (G : Grammar T K V) (hn : (G.rules.map (·.1)).Nodup) :
    (lower G).Closed ↔
      ((G.lookup G.start).isSome ∧
        ∀ n o m, (lower G).shape n = some (.ref o m) → (G.lookup m.rule).isSome)

theorem A1_nullable (g : Lowered T K V) (hwf : g.WF) (n : NodeId) :
    nullable g n = true ↔ NullableSpec g n

theorem A2_productive (g : Lowered T K V) (hwf : g.WF) (n : NodeId) :
    productive g n = true ↔ ProductiveSpec g n

/-- A2r needs `Closed`: in a lowered form whose start `S` is `star f X`
with no node `X`, Mathlib derives `S ⇒ X S`, so `X` is reachable, while
the table has no row for `X` and `reachable` returns `false` there. -/
theorem A2r_reachable (g : Lowered T K V) (hwf : g.WF) (hc : g.Closed) (n : NodeId) :
    reachable g n = true ↔ ReachableSpec g n

theorem A3_first_complete (g : Lowered T K V) (hwf : g.WF) (n : NodeId) (k : K) :
    FirstSpec g n k → k ∈ first g n

theorem A4_first_sound (g : Lowered T K V) (hwf : g.WF) (hp : AllProductive g)
    (n : NodeId) (k : K) :
    k ∈ first g n → FirstSpec g n k

/-- A3n: without productivity, syntactic FIRST exceeds language FIRST
(the grammar `S -> a D`, `D -> b D` of 6.3). -/
theorem A3n_first_needs_productive :
    ∃ (g : Lowered Bool Bool Unit) (n : NodeId) (k : Bool),
      g.WF ∧ k ∈ first g n ∧ ¬ FirstSpec g n k

/-- A5 needs `Closed` for the reason A2r does: in the same lowered form,
`S ⇒ X S ⇒ X`, so end of input follows `X`, while `follow` returns the
empty set at a node with no row. -/
theorem A5_follow (g : Lowered T K V) (hwf : g.WF) (hc : g.Closed) (hp : AllProductive g)
    (n : NodeId) (la : Option K) :
    la ∈ follow g n ↔ FollowSpec g n la

theorem A6_leftCycles_none (g : Lowered T K V) (hwf : g.WF) :
    leftCycles g = [] ↔ ∀ n, ¬ Relation.TransGen (LeftCalls g) n n

theorem A6s_leftCycles_sound (g : Lowered T K V) (hwf : g.WF) :
    ∀ c ∈ leftCycles g, IsCycle (LeftCalls g) c

theorem A6c_leftCycles_cover (g : Lowered T K V) (hwf : g.WF) (n : NodeId)
    (h : Relation.TransGen (LeftCalls g) n n) :
    ∃ c ∈ leftCycles g, ∃ m ∈ c,
      Relation.TransGen (LeftCalls g) n m ∧ Relation.TransGen (LeftCalls g) m n

theorem A7_items (g : Lowered T K V) (hwf : g.WF)
    (hnl : ∀ m, ¬ Relation.TransGen (LeftCalls g) m m) (n : NodeId) :
    (items g n).foldr (fun i acc => Item.denote g i ∪ acc) ∅ = (first g n).image some ∧
      ∀ i ∈ items g n, (Item.denote g i).Nonempty

theorem H1_check_ok (G : Grammar T K V) :
    (∃ c, check G = .ok c) ↔ Admissible G

theorem H1l_check_lowered (G : Grammar T K V) (c : Checked T K V)
    (h : check G = .ok c) :
    c.source = G ∧ c.lowered = lower G

/-- H1c: every grammar `check` keeps has a well-formed, closed lowering,
so the analysis theorems' hypotheses `WF` and `Closed` hold for it. -/
theorem H1c_check_closed (G : Grammar T K V) (c : Checked T K V)
    (h : check G = .ok c) :
    c.lowered.WF ∧ c.lowered.Closed

theorem H2_refusals_hold (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs) :
    rs ≠ [] ∧ ∀ r ∈ rs, r.Holds G

/-- H2c: once the structure is sound, every conflicting pair and every
shared lookahead is reported. -/
theorem H2c_conflicts_complete (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs)
    (hs : NamesSound G ∧
      AllProductive (lower G) ∧
      (∀ r ∈ G.rules.map (·.1), ReachableSpec (lower G) ⟨r, []⟩) ∧
      (∀ n, ¬ Relation.TransGen (LeftCalls (lower G)) n n))
    (p q : Prod K) (hp : p ∈ (lower G).prods) (hq : q ∈ (lower G).prods)
    (hl : p.lhs = q.lhs) (hi : p.alt < q.alt) (la : Option K)
    (hpla : PredictSpec (lower G) p la) (hqla : PredictSpec (lower G) q la) :
    ∃ k s hint, Refusal.conflict p.lhs p.alt q.alt k s hint ∈ rs ∧ la ∈ s

/-- H2n: once names are sound, every nonproductive node is reported,
itself or through an ancestor in its rule. -/
theorem H2n_nonproductive_complete (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs) (hs : NamesSound G)
    (n : NodeId) (hn : n ∈ (lower G).ids) (hnp : ¬ ProductiveSpec (lower G) n) :
    ∃ m, Refusal.nonproductive m ∈ rs ∧ m.rule = n.rule ∧ m.path <+: n.path

theorem H2l_leftRecursion_reported (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs) (hs : NamesSound G) :
    ∀ c ∈ leftCycles (lower G), Refusal.leftRecursion c ∈ rs

/-- H3: a factoring hint is offered only when both alternatives begin
with the same symbol, and that symbol cannot match the empty input. -/
theorem H3_factorHint_sound (g : Lowered T K V) (hwf : g.WF) (n : NodeId) (i j : Nat)
    (s : Sym K) (h : factorHint g (nullable g) n i j = some s) :
    ∃ ms mi mj, g.shape n = some (.alt ms) ∧ ms[i]? = some mi ∧ ms[j]? = some mj ∧
      Leads g mi s ∧ Leads g mj s ∧ ¬ SymNullable g s

/-- H3k: a conflict that `conflictsOf` reports with a hint is first/first,
and its hint is the one `factorHint` gives. So the hint condition of 6.8
and C7 holds of the approved definition: two alternatives that both
match the empty input, such as `zipRight(ref(A), pure(1))` and
`zipRight(ref(A), pure(2))` with `A = pure(unit)`, get no hint. -/
theorem H3k_hint_firstFirst (g : Lowered T K V) (hwf : g.WF) (n : NodeId) (i j : Nat)
    (k : ConflictKind) (s : Finset (Option K)) (x : Sym K)
    (h : Refusal.conflict n i j k s (some x) ∈ conflictsOf g) :
    k = .firstFirst ∧ factorHint g (nullable g) n i j = some x
```

### 10.6 Unambiguity, the parser, expected-next and the laws

```lean
-- Statement. Theorems U1, P1 to P6 and L1 to L16.

/-- U1 (C2): an admissible grammar has at most one derivation of any
string from any node. -/
theorem U1_unambiguous (G : Grammar T K V) (hG : Admissible G) (kind : T → K)
    (n : NodeId) (w : List T) (d₁ d₂ : Tree T)
    (h₁ : Valid (lower G) kind n d₁ w) (h₂ : Valid (lower G) kind n d₂ w) :
    d₁ = d₂

theorem P1_parse_not_stuck (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) :
    parse c kind w ≠ .stuck

/-- P1f: more fuel than `fuelFor` changes nothing (the TypeScript's
fuel comes from the bound heald computes for its internal cursor, at
least the input length, 7.4). -/
theorem P1f_fuel (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (f : Nat)
    (hf : fuelFor c w.length ≤ f) :
    run c kind w f (State.init c) = parse c kind w

theorem P1p_prefix_not_stuck (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) :
    expectedNext c kind p ≠ .stuck

theorem P2_parse_sound (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (d : Tree T) (v : V)
    (h : parse c kind w = .ok d v) :
    Valid (lower G) kind (lower G).start d w ∧ eval (lower G) (lower G).start d = some v

theorem P3_parse_complete (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (d : Tree T)
    (h : Valid (lower G) kind (lower G).start d w) :
    ∃ v, parse c kind w = .ok d v

/-- P4: the first error is at the end of the longest viable prefix, and
its expected set is that prefix's exact expected set. -/
theorem P4_parse_error (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (e : Diagnostic T K)
    (h : parse c kind w = .error e) :
    e.pos ≤ w.length ∧
    Viable (lower G) kind (w.take e.pos) ∧
    (e.pos < w.length → ¬ Viable (lower G) kind (w.take (e.pos + 1))) ∧
    (e.pos = w.length → ¬ DerivesK (lower G) (lower G).start (w.map kind)) ∧
    expectedNext c kind (w.take e.pos) = .ok e.expected

/-- P4k: which diagnostic is used. It is decided by the exact expected
set and the position alone (7.2, "Fail"); a trailing-input diagnostic
shows end of input as its only item. -/
theorem P4k_parse_error_kind (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (e : Diagnostic T K)
    (h : parse c kind w = .error e) :
    ((∃ x, e = .unexpectedEnd w.length x) ↔ e.pos = w.length) ∧
    ((∃ t x, e = .trailingInput e.pos t x) ↔
      (e.pos < w.length ∧ e.expected.set = {none})) ∧
    ((∃ t x, e = .trailingInput e.pos t x) → e.expected.items = [.endOfInput])

/-- P5 (C1): expected-next is exact. -/
theorem P5_expected_exact (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (E : Expected K)
    (h : expectedNext c kind p = .ok E) :
    (∀ k, some k ∈ E.set ↔ ∃ z, DerivesK (lower G) (lower G).start (p.map kind ++ k :: z)) ∧
    (none ∈ E.set ↔ DerivesK (lower G) (lower G).start (p.map kind))

theorem P5i_expected_items (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (E : Expected K)
    (h : expectedNext c kind p = .ok E) :
    E.items.foldr (fun i acc => Item.denote (lower G) i ∪ acc) ∅ = E.set

/-- P5n: items are listed once each, and each stands for something, so a
set of end of input alone has `[.endOfInput]` as its items (8.4). -/
theorem P5n_expected_items_nonempty (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (E : Expected K)
    (h : expectedNext c kind p = .ok E) :
    E.items.Nodup ∧ ∀ i ∈ E.items, (Item.denote (lower G) i).Nonempty

/-- P5t (C1 over tokens, 5.3): when every class kind is realized, a token
is offered exactly when some token continuation completes the prefix
with it, end of input exactly when the prefix is a member, and every
offered kind is the kind of an actual token. -/
theorem P5t_expected_tokens (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (hr : (lower G).Realized kind)
    (p : List T) (E : Expected K) (h : expectedNext c kind p = .ok E) :
    (∀ t : T, some (kind t) ∈ E.set ↔
      ∃ w : List T, ∃ d, Valid (lower G) kind (lower G).start d (p ++ t :: w)) ∧
    (none ∈ E.set ↔ ∃ d, Valid (lower G) kind (lower G).start d p) ∧
    (∀ k, some k ∈ E.set → ∃ t : T, kind t = k)

theorem P5v_expected_viable (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) :
    (∃ E, expectedNext c kind p = .ok E) ↔ Viable (lower G) kind p

theorem P6_expected_error (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (e : Diagnostic T K)
    (h : expectedNext c kind p = .error e) :
    parse c kind p = .error e

-- Laws (C12), at the observation boundary `SSem`, for any `G` and `kind`.
variable (G : Grammar T K V) (kind : T → K)

theorem L1_map_id (e : Expr T K V) : SSem G kind (.map id e) = SSem G kind e
theorem L2_map_comp (f g : V → V) (e : Expr T K V) :
    SSem G kind (.map f (.map g e)) = SSem G kind (.map (f ∘ g) e)
theorem L3_seq_pure_left (f : V → V → V) (a : V) (e : Expr T K V) :
    SSem G kind (.seq f (.pure a) e) = SSem G kind (.map (f a) e)
theorem L4_seq_pure_right (f : V → V → V) (b : V) (e : Expr T K V) :
    SSem G kind (.seq f e (.pure b)) = SSem G kind (.map (fun x => f x b) e)
theorem L5_seq_assoc (f₁ f₂ g₁ g₂ : V → V → V) (a b c : Expr T K V)
    (h : ∀ x y z, f₂ (f₁ x y) z = g₂ x (g₁ y z)) :
    SSem G kind (.seq f₂ (.seq f₁ a b) c) = SSem G kind (.seq g₂ a (.seq g₁ b c))
theorem L6_seq_map (f : V → V → V) (g : V → V) (a b : Expr T K V) :
    SSem G kind (.seq f (.map g a) b) = SSem G kind (.seq (fun x y => f (g x) y) a b)
theorem L7_alt_comm (a b : Expr T K V) :
    SSem G kind (.alt [a, b]) = SSem G kind (.alt [b, a])
theorem L8_alt_assoc (a b c : Expr T K V) :
    SSem G kind (.alt [.alt [a, b], c]) = SSem G kind (.alt [a, .alt [b, c]])
theorem L9_alt_unit (a : Expr T K V) :
    SSem G kind (.alt [.alt [], a]) = SSem G kind a ∧ SSem G kind (.alt []) = ∅
theorem L10_seq_alt_left (f : V → V → V) (a b c : Expr T K V) :
    SSem G kind (.seq f (.alt [a, b]) c) = SSem G kind (.alt [.seq f a c, .seq f b c])
theorem L11_seq_alt_right (f : V → V → V) (a b c : Expr T K V) :
    SSem G kind (.seq f a (.alt [b, c])) = SSem G kind (.alt [.seq f a b, .seq f a c])
theorem L12_seq_fail (f : V → V → V) (a : Expr T K V) :
    SSem G kind (.seq f (.alt []) a) = ∅ ∧ SSem G kind (.seq f a (.alt [])) = ∅
theorem L13_label (l : String) (e : Expr T K V) :
    SSem G kind (.label l e) = SSem G kind e
theorem L14_star (f : List V → V) (e : Expr T K V) :
    SSem G kind (.star f e) =
      {x | ∃ xs : List (List T × V), (∀ y ∈ xs, y ∈ SSem G kind e) ∧
        x = ((xs.map (·.1)).flatten, f (xs.map (·.2)))}
theorem L15_map_alt (f : V → V) (a b : Expr T K V) :
    SSem G kind (.map f (.alt [a, b])) = SSem G kind (.alt [.map f a, .map f b])
theorem L16_seq_map_right (f : V → V → V) (g : V → V) (a b : Expr T K V) :
    SSem G kind (.seq f a (.map g b)) = SSem G kind (.seq (fun x y => f x (g y)) a b)
```

The laws are stated at the observation boundary of C12: which strings
an expression derives and which values it yields for each. Two
expressions equal there can still differ in whether `check` admits
them. By L11, `zipWith(char("K"), oneOf(x, y), f)` and `oneOf(zipWith(
char("K"), x, f), zipWith(char("K"), y, f))` denote the same pairs; the
first can pass `check` and the second always has a first/first conflict
on `K`. L7 is the law that ordered choice breaks: in a PEG, the two
orders of a choice can denote different languages (entry 13).

### 10.7 The parser and expected-next: definitions

The definitions below are approval text (coordinator ruling R4). The TypeScript in
`src/features/parse.ts` and `src/features/expected.ts` transcribes them
one for one (11.1); where the TypeScript reads a cursor and Lean reads
`w[s.pos]?`, 11.7 lists the difference.

```lean
-- Statement. Heald/Parser.lean.

/-- Stack entries (7.1). -/
inductive Entry (K : Type) where
  | node (n : NodeId)
  | cls (c : Finset K)
  | close (n : NodeId) (i r : Nat)

/-- Parser state (7.1). `target` is the number of entries above the entry
the last scan found, counting the top (7.3). -/
structure State (T K : Type) where
  stack : List (Entry K)
  trees : List (Tree T)
  pos : Nat
  target : Option Nat

@[heald_exec] def State.init (c : Checked T K V) : State T K :=
  ⟨[.node c.lowered.start], [], 0, none⟩

/-- Class `cl` admits the lookahead; end of input is admitted by no class. -/
@[heald_exec] def admits (cl : Finset K) : Option K → Bool
  | some a => decide (a ∈ cl)
  | none => false

/-- The target after one pop: one less, unset when it would reach zero. -/
@[heald_exec] def countDown : Option Nat → Option Nat
  | some (k + 2) => some (k + 1)
  | _ => none

/-- The viability scan (7.3) over the entries below the top. `k` is the
number of entries above the one being read, counting the top; the
first call passes 1. Returns that count at the entry that accepts `la`. -/
@[heald_exec] def scan (c : Checked T K V) (la : Option K) : Nat → List (Entry K) → Option Nat
  | k, [] => if la = none then some k else none
  | k, .close .. :: rest => scan c la (k + 1) rest
  | k, .cls cl :: _ => if admits cl la then some k else none
  | k, .node m :: rest =>
      if admits (c.firstOf m) la then some k
      else if c.nullableOf m then scan c la (k + 1) rest else none

/-- The entries that replace node `m`, top first, when the lookahead is in
its FIRST class (7.2). -/
@[heald_exec] def expand (c : Checked T K V) (m : NodeId) (la : Option K) :
    Option (List (Entry K)) :=
  match c.lowered.shape m with
  | some (.term cl _) => some [.cls cl]
  | some (.map _ a) => some [.node a, .close m 0 1]
  | some (.label _ a) => some [.node a, .close m 0 1]
  | some (.ref _ a) => some [.node a, .close m 0 1]
  | some (.seq _ a b) => some [.node a, .node b, .close m 0 2]
  | some (.alt ms) =>
    match ms.findIdx? (fun a => admits (c.firstOf a) la) with
    | some i => (ms[i]?).map fun a => [.node a, .close m i 1]
    | none => none
  | some (.star _ a) => some [.node a, .node m, .close m 1 2]
  | _ => none

/-- The tree of node `n`'s alternative `i` from its finished children,
oldest first (5.6). -/
@[heald_exec] def build (c : Checked T K V) (n : NodeId) (i : Nat) :
    List (Tree T) → Option (Tree T)
  | [d] => match c.lowered.shape n with
    | some (.alt _) => some (.pick i d)
    | some (.map _ _) => some (.one d)
    | some (.label _ _) => some (.one d)
    | some (.ref _ _) => some (.one d)
    | _ => none
  | [d₁, d₂] => match c.lowered.shape n, d₂ with
    | some (.seq _ _ _), _ => some (.two d₁ d₂)
    | some (.star _ _), .many ds => some (.many (d₁ :: ds))
    | _, _ => none
  | _ => none

/-- The expected set of a stack, top first (8.2). -/
@[heald_exec] def readOut (c : Checked T K V) : List (Entry K) → Expected K
  | [] => ⟨[.endOfInput], {none}⟩
  | .close .. :: rest => readOut c rest
  | .cls cl :: _ => ⟨[.cls cl], cl.image some⟩
  | .node m :: rest =>
    let here : Expected K := ⟨c.itemsOf m, (c.firstOf m).image some⟩
    if c.nullableOf m then here.union (readOut c rest) else here

/-- The diagnostic of a failing step (7.2, "Fail"), chosen from the
expected set of the stack and the lookahead alone. -/
@[heald_exec] def fail (c : Checked T K V) (la : Option T) (s : State T K) : Diagnostic T K :=
  let E := readOut c s.stack
  match la with
  | none => .unexpectedEnd s.pos E
  | some t => if E.set = {none} then .trailingInput s.pos t E else .unexpectedToken s.pos t E

inductive Step (T K V : Type) where
  | next (s : State T K)
  | done (r : ParseResult T K V)

/-- One parser step (7.2) on lookahead `la`. -/
@[heald_exec] def step (c : Checked T K V) (kind : T → K) (la : Option T) (s : State T K) :
    Step T K V :=
  let lk := la.map kind
  match s.stack with
  | [] =>
    match la, s.trees with
    | none, [d] =>
      match c.source.lookup c.source.start with
      | some e => match seval c.source e d with
        | some v => .done (.ok d v)
        | none => .done .stuck
      | none => .done .stuck
    | none, _ => .done .stuck
    | some _, _ => .done (.error (fail c la s))
  | .close n i r :: rest =>
    match build c n i (s.trees.take r).reverse with
    | some d => .next ⟨rest, d :: s.trees.drop r, s.pos, countDown s.target⟩
    | none => .done .stuck
  | .cls cl :: rest =>
    match la with
    | some t =>
      if admits cl lk then .next ⟨rest, .tok t :: s.trees, s.pos + 1, none⟩
      else .done (.error (fail c la s))
    | none => .done (.error (fail c la s))
  | .node m :: rest =>
    if admits (c.firstOf m) lk then
      match expand c m lk with
      | some es => .next ⟨es ++ rest, s.trees, s.pos, none⟩
      | none => .done .stuck
    else if c.nullableOf m then
      let tgt := match s.target with
        | some k => some k
        | none => scan c lk 1 rest
      match tgt, c.epsilonOf m with
      | some k, some d => .next ⟨rest, d :: s.trees, s.pos, countDown (some k)⟩
      | some _, none => .done .stuck
      | none, _ => .done (.error (fail c la s))
    else .done (.error (fail c la s))

/-- Apply `step` at most `f` times; structural recursion on the fuel. -/
@[heald_exec] def run (c : Checked T K V) (kind : T → K) (w : List T) :
    Nat → State T K → ParseResult T K V
  | 0, _ => .stuck
  | f + 1, s => match step c kind w[s.pos]? s with
    | .next s' => run c kind w f s'
    | .done r => r

/-- The fuel of 7.6 for an input of `n` terminals. -/
@[heald_exec] def fuelFor (c : Checked T K V) (n : Nat) : Nat :=
  4 * c.lowered.nodes.length * n + 2

@[heald_exec] def parse (c : Checked T K V) (kind : T → K) (w : List T) : ParseResult T K V :=
  run c kind w (fuelFor c w.length) (State.init c)

inductive PrefixResult (T K : Type) where
  | reached (s : State T K)
  | error (d : Diagnostic T K)
  | stuck

/-- Prefix mode (8.2): step while a token of `p` is unread, and stop
right after matching the last one, before any lookahead past `p`. -/
@[heald_exec] def runPrefix (c : Checked T K V) (kind : T → K) (p : List T) :
    Nat → State T K → PrefixResult T K
  | 0, _ => .stuck
  | f + 1, s =>
    match p[s.pos]? with
    | none => .reached s
    | some t => match step c kind (some t) s with
      | .next s' => runPrefix c kind p f s'
      | .done (.error d) => .error d
      | .done _ => .stuck

@[heald_exec] def parsePrefix (c : Checked T K V) (kind : T → K) (p : List T) :
    PrefixResult T K :=
  runPrefix c kind p (fuelFor c p.length + 1) (State.init c)

/-- Expected-next (8.2): the read-out of the stack after prefix mode, or
the first-error diagnostic for an invalid prefix. -/
@[heald_exec] def expectedNext (c : Checked T K V) (kind : T → K) (p : List T) :
    ExpectedResult T K :=
  match parsePrefix c kind p with
  | .reached s => .ok (readOut c s.stack)
  | .error d => .error d
  | .stuck => .stuck
```

The notes in this paragraph are for the builder and are not approval
text. `step` computes the
value with `seval` on the source grammar, as the TypeScript's
`evaluate` does (7.5); theorem P2 states the value through `eval` on
the lowered form, and G2 links the two. A `.stuck` result is the
mirror of D5 (7.4); P1 and P1p rule it out after `check`.

### 10.8 Statements, labels and status

Provenance labels follow the skill `proof-dossier`: published (a
citation covers the statement as stated), derived (a kernel-checked
theorem here), experimentally checked (an oracle run), unresolved
(neither yet). No heald theorem is published as stated, because each is
about heald's own definitions; the column "Nearest published" gives the
variant a source covers, as the skill asks. Every status but I1's and I2's is
the one at the approval of 2026-12-13, when no proof had been started. The
dossier's README gives the current ones.

| Id | Claim | Provenance | Nearest published | Status | Separating example (section 15) |
| --- | --- | --- | --- | --- | --- |
| G1 | Trees derive exactly what Mathlib derives | unresolved | none; Mathlib defines `language` only (Mathlib note) | proposed | a translation that drops alternative 2 of a 3-way choice fails G1 on a string only alternative 2 derives |
| G2 | The lowering preserves derivations and values | unresolved | none | proposed | K10 |
| G3 | The lowering is well formed | unresolved | none | proposed | duplicate rule names break it; H1 refuses them |
| G3c | The lowering is closed exactly when the start and every referenced rule are defined | unresolved | none | proposed | two rules named `A`, the second a reference to an undefined `B`: `shape` shows no reference, and the lowering is not closed, so the hypothesis of distinct names is needed |
| G4 | Kind strings lift to token strings when every class kind is realized | unresolved | none | proposed | `T` the unit type, `kind` constant at `a`, a class `{b}`: not realized, and the kind string `b` has no token string (5.3) |
| A1 | Nullable is exact | unresolved | definition in entry 3, section 2; entry 1 | proposed | K4: one round too few |
| A2, A2r | Productive and reachable are exact; reachable on closed lowered forms | unresolved | none in the notes (provenance rows 2b and 2c) | proposed | K4: one round too few; M19; without `Closed`, the start `star f X` with no node `X` makes `X` reachable in Mathlib's sense while the table has no row for it (K4c) |
| A3, A4, A3n | FIRST complete; sound on productive grammars; not sound without | unresolved | entry 3, section 2 | proposed | `S -> a D`, `D -> b D`; `S -> A b`, `A -> ε \| a` |
| A5 | FOLLOW equals its context specification on closed, productive grammars | unresolved | entry 3, section 2 | proposed | `S -> x A b \| y A c`, `A -> a \| ε`; without `Closed`, the start `star f X` with no node `X`, where end of input follows `X` (K4c) |
| A6, A6s, A6c | Left cycles found exactly; each reported cycle real; every cycle covered | unresolved | entry 10, section 4.3.3 (title only) | proposed | `S -> A S x \| y`, `A -> ε` |
| I1 | Reading a node from the bucket of its own hash answers as the whole table does | derived | none; its proof rests on Lean's `List.find?_filter` | proved | a bucket of another hash misses the node's row; a bucket in reverse order gives the later of two rows with one id |
| I2 | Rounds that have stopped changing give the final result | derived | Mathlib's `Function.iterate_fixed`, with `Function.iterate_add_apply`, for its own iteration | proved | a step that still changes something: `n + 1` from 0, stopped after one round of two; `min (n + 1) 1` from 0 settles after one round, and no round at all has not |
| A7 | Items denote FIRST | unresolved | entry 12 (labels) | proposed | a label over a nullable grammar |
| H1, H1l, H1c | `check` succeeds exactly on admissible grammars, and what it keeps is well formed and closed | unresolved | entry 3: a table "if such a table exists" | proposed | `S -> a R`, `R -> ε \| b` accepted; `S -> a \| a b` refused; a reference built by another rule set refused with R8 (K18) |
| H2, H2c, H2n, H2l | Every refusal is true; conflicts, nonproductive nodes and left cycles reported completely within their stage | unresolved | none | proposed | `oneOf(pure(1), pure(2))` conflicts on end of input |
| H3, H3k | Factoring hints only when both alternatives begin with the same symbol, that symbol cannot match the empty input, and the conflict is first/first | unresolved | none | proposed | alternatives beginning with different rules that share a FIRST terminal: no hint; `zipRight(ref(A), pure(1))` against `zipRight(ref(A), pure(2))` with `A = pure(unit)`: no hint (K15) |
| U1 | Admissible grammars are unambiguous | unresolved | entry 2 proves well-typed grammars unambiguous in its own type system; entry 10 NOT FOUND for LL(1) | proposed | `S -> a \| a b` is unambiguous and not admissible (necessity fails) |
| P1, P1f, P1p | The parser and prefix mode never run out of fuel, and more fuel changes nothing | unresolved | entry 3 proves termination without fuel for its parser | proposed | K12; the grammar `pure(0)` on the empty input needs both steps of its fuel of 2 (M23) |
| P2, P3 | Parsing is sound and complete, with values | unresolved | entry 3 (sound and complete parsers); entry 5 | proposed | a recognizer that always yields the same value fails P2 |
| P4, P4k | The first error is at the right position with the exact expected set; diagnostics by case | unresolved | entry 11's correct-prefix discussion (no section found) | proposed | input `xc` in 14.5 |
| P5, P5i, P5n, P5t, P5v, P6 | Expected-next is exact over kinds, and over tokens when classes are realized; items denote the set, once each and never empty; invalid prefixes give the parse diagnostic | unresolved | entry 4, section 8.2, residual first sets, with no exactness claim | proposed | 14.5; `S -> a b c` with an oracle bounded at length 2; a label over `ε` (8.4) |
| L1 to L16 | Applicative and alternative laws at the observation boundary | unresolved | entry 8 (applicative laws); entry 7 (free applicative laws) | proposed | L7 separates unordered from ordered choice |

`toCFG` and `Shape.rules` are classical, so every theorem that
mentions `DerivesK`, `language` or a specification built on them is
expected to depend on the axioms `propext`, `Classical.choice` and `Quot.sound`,
and on nothing else. The laws and U1 may need fewer. Any other axiom in
the report is a finding.

`Heald/Examples.lean` shows that the theorems are not vacuous: a
concrete grammar meets each hypothesis that a theorem assumes, and each
refusal has a negative control.

- `Admissible` holds for `S -> a R`, `R -> ε | b`, for the C1 grammar of
  section 8.1, for the grammar of worked example 14.2, and for a
  reduced JSON grammar, each shown by evaluating `check` in the kernel
  (`decide` or `rfl`, never `native_decide`) and applying H1.
- `check` returns each refusal R1 to R8 on its own small grammar.
- A3n is itself the negative control for A4. The lowered form whose only
  node is the start `S = star f X`, with no node `X`, is the negative
  control for the hypothesis `Closed` of A2r and A5: it is well formed
  and productive, `reachable g X = false` and `follow g X = ∅` evaluate
  in the kernel, and `S ⇒ X S ⇒ X` shows `ReachableSpec g X` and
  `FollowSpec g X none`.
- P2 is shown non-trivial by two inputs of one grammar whose values
  differ, and P5 by a prefix whose expected set holds both end of input
  and a terminal.
- `Realized` holds for each of those grammars with `T = K` and `kind`
  the identity, so P5t and G4 apply to grammars that exist; and the
  unit-type grammar of 5.3 is a negative control for the hypothesis.

### 10.9 Prior verified LL(1) work (C6)

This comparison goes only as deep as the notes do.

| Work | What it contains (notes) | What heald takes | What heald does differently |
| --- | --- | --- | --- |
| Lasser et al., ITP 2019 (entry 3) | A verified LL(1) parser generator in Coq. Generator and parsers are proved sound, complete, and terminating without fuel. Section 2 defines the three sets. A JSON case study runs in linear time, 2 to 4 times slower than an unverified parser. | The plan's shape: first prove the analysis sets right, then prove the table-driven parser sound and complete against a derivation semantics. JSON as the second grammar's benchmark. | Lean, with Mathlib's `language` as the reference. Derivation trees keep alternative identity and values. An exactness theorem for expected-next. A parser that scans before empty completions. Termination by fuel with a proved-sufficient bound (P1); the notes do not give entry 3's measure, so heald's is its own (labeled invented, provenance row 7). |
| Krishnaswami and Yallop, PLDI 2019 (entry 2) | Types `{Null; First; FLast}` for context-free expressions with a fixed-point operator. The type system is proved sound, and well-typed grammars are proved unambiguous. Parsing is linear, with no backtracking and one token of lookahead. | Unambiguity as a theorem to prove (U1). Their remark that FOLLOW belongs to a grammar, never to a language. | Classical FOLLOW over named rules, so that a conflict is reported by rule and alternative. Unambiguity proved for the predict condition. |
| Edelmann et al., PLDI 2020 (entry 4) | LL(1) parsing with derivatives on a zipper, in linear time. The syntax properties and the parser are proved in Coq (about 9,000 lines). The Scala library is a hand-written port with no extraction. LL(1) is defined with "should-not-follow" sets. Residual first sets are suggested for fixes. | Reading what may come next from what is left to parse; heald's stack plays the residual's part. | An exactness theorem for that read-out (P5), which entry 4 does not claim. Classical FOLLOW for the check. Differential tests that compare the hand transcription with the model (section 11). |

The proof structure (statements first, named propositions, dependent
results from hypotheses) comes from the skill `proof-dossier`. The fuel
bound, the scan and the items table are heald's own.

### 10.10 The claims of `docs/lean.md`, revised for LL(1), and departures (C12)

| `docs/lean.md` | heald | Change |
| --- | --- | --- |
| A1 nullable is right | A1 | none |
| A2 FIRST is right | A3, A4, A3n, A2 | language FIRST equals the computed FIRST on productive grammars; A3n shows the hypothesis is needed |
| A3 expected-next is right | P5, P5i, P5v, P6, P4 | adds end of input and the diagnostic for invalid prefixes (C1) |
| A4 the analysis terminates | Lean's totality check, plus the bound inside A1 to A7 and P1 | no separate theorem: every Lean function is total, and the substantive claim, that the round bound reaches the fixpoint, is part of each correctness theorem |
| A5 left-recursion detection is sound | A6, A6s, A6c, H2l, P1 | also complete, and reported with the cycle |
| A6 the parser accepts exactly the language | P2, P3, U1 | Departure: A6 assumed backtracking and proposed a bounded oracle in place of a proof. heald has no backtracking, and owner rulings 6 and 7 call for the proof. |
| A7 the laws hold | L1 to L16 | Departure: `docs/lean.md` proposed property tests and no proof. They are cheap over the source semantics, so the design proposes proofs, and keeps the property tests on the TypeScript (section 15). |
| (new) | G1 to G3, G3c, A2r, A5, A7, H1 to H3, H1c, H3k, P4k | the bridge to Mathlib, the lowering and its closedness, the check and its refusals, the factoring hints |

Other departures from `docs/lean.md`:

- Its proposal that 1.0 ship with the bounded oracle and no proofs is
  superseded by owner rulings 6 and 7. The bounded oracle still comes
  first, in the Features tranches (section 17), as "The cheap check
  comes first" proposes.
- Its prior-art list was from memory. CoStar (entry 5), Jourdan,
  Pottier and Leroy (entry 18), Danielsson (entry 17) and Mathlib's
  grammars (Mathlib note) are now checked. Aho et al. is checked for
  section titles only (entry 10).
### 10.11 The indexed lookup

The owner approved this statement on 2026-12-26, as an addition to the
approval text. `indexTable` reads one bucket of rows in place of the whole
table (the introduction to this section). I1 says that the bucket of a
node's own hash answers as the table does, for every hash.

```lean
-- Statement. Heald/Analysis.lean and Heald/Spec.lean: the indexed lookup.

/-- The rows of a table whose ids have the hash `k`, in the table's order. -/
def Table.bucket {α : Type} (hash : NodeId → Nat) (tb : Table α) (k : Nat) : Table α :=
  tb.filter fun p => decide (hash p.1 = k)

/-- I1: reading a node from the bucket of its own hash gives what reading
the whole table gives. It holds for every hash, collisions included, and
for tables that repeat an id. -/
theorem I1_index {α : Type} (hash : NodeId → Nat) (d : α) (tb : Table α) (n : NodeId) :
    (tb.bucket hash (hash n)).valueAt d n = tb.valueAt d n
```

### 10.12 Stopping the rounds of the empty trees

The owner approved this statement on 2026-12-26, as an addition to the
approval text. In Lean `epsilonTable` runs `L + 1` rounds. I2 says that a table
which one round leaves equal to itself is the result of all of them. That the
TypeScript's comparison of entries finds such a round is not part of I2 (6.9).

```lean
-- Statement. Heald/Spec.lean: stopping the rounds of `repeatSteps`.

/-- I2: once a round changes nothing, no later round does. So the rounds may
stop there, whatever their number was to be. -/
theorem I2_repeat_stops {α : Type} (step : α → α) (j k : Nat) (a : α) : j ≤ k →
    step (repeatSteps step j a) = repeatSteps step j a →
      repeatSteps step k a = repeatSteps step j a
```

## 11. The link between proof and code

The theorems are about Lean functions. The TypeScript in `src/features`
transcribes those functions one for one, and three checks tie the two
together: a correspondence gate, differential tests against Lean's
compiled program, and an oracle independent of both (C5, C10). These
checks are the "differential checks" link of the skill `proof-dossier`, section 6,
and the "differential random testing" of entry 6.

### 11.1 Function for function

Each Features module mirrors one Lean function, with the same inputs,
the same outputs up to the wire format, and the same structure: the
same rounds with the same bound, the same steps of the parser, the same
scan. The TypeScript differs from Lean in four ways, each listed in the
gap (11.7): loops are bounded unfolds where Lean recurses on fuel (7.7);
stacks are persistent linked lists where Lean uses `List`; class sets
come from the instance's algebra where Lean uses `Finset K`; and the
parser reads a cursor that can report an input error where Lean reads a
`List T`.

### 11.2 The correspondence table and its gate

The table is a JSON file, `test/correspondence/table.json`. Each row
gives a Lean function, the TypeScript export that mirrors it, and a
digest of each side's definition:

```json
{ "lean": "Heald.first", "leanDigest": "…", "ts": "src/features/first.ts#first", "tsDigest": "…" }
```

- The Lean side's inventory is `proofs/heald/functions.txt`: every
  definition marked `@[heald_exec]`, with a digest of its definition,
  printed by a Lean metaprogram. `bun run proofs` regenerates the file
  from the clean build and fails on any difference from the committed
  one, as it does for the axioms report.
- The gate reads the TypeScript side's inventory from the syntax tree
  the TypeScript compiler builds, with a digest of each function's
  source text. The inventory has exactly two groups: every top-level
  function declared in `src/features`, exported or not; and the Domain
  functions named in the helper table of section 10's introduction, by
  module and name. Membership depends on where a function is declared
  and, in Domain, on its name; no annotation decides it. A `@mirrors` TSDoc tag gives
  the Lean counterpart, and the gate fails if an inventory function
  lacks it.
- The gate also reads every top-level function declared in
  `src/domain` and fails on any that is neither in the helper table
  nor in the exclusion list of section 10's introduction (the smart
  constructors, the `Rules` builders, the terminal algebra instances,
  the cursor and stack builders, the case constructors of every Domain
  data type, and `makeChecked`, each with its reason given there). A
  Domain function named in the exclusion list is outside the inventory
  and needs no row.
- A third list, independent of every annotation, names what both
  inventories and the table must contain:
  `test/correspondence/required.json`, which holds the two tables of
  section 10's introduction (Lean definitions with their TypeScript
  homes) and the Domain exclusion list, copied once from this design.
  It changes only with a design change, which goes through review.
- The gate, `test/correspondence/correspondence.test.ts`, run by
  `bun run test`, fails when a function on either side has no row
  (missing), when a row refers to a function that does not exist (extra),
  when a row's digest differs from the current one on either side
  (stale), when either inventory is empty, or when a name in
  `required.json` is absent from either inventory or from the table.
  Deleting a function's annotations and its row together therefore
  still fails: its name stays in `required.json`, and on the
  TypeScript side the function stays in the inventory because of where
  it is declared.

A stale row means one side changed. Updating its digests is the record
that someone compared the two definitions again; the commit that
updates a row says so. Following the skill `gate-integrity` (C16), the
gate itself is tested on seven must-fail fixtures under
`test/correspondence/fixtures/`: a missing row, an extra row, a stale
digest, an empty inventory, a required name missing from one side, a
function whose annotations and row were both removed, and a Domain
function in neither the helper table nor the exclusion list.

### 11.3 The shared serialization (C5)

Grammars, inputs and results cross between TypeScript and Lean as JSON
lines. The format is defined outside `src/`: its TypeScript reader and
writer are in `test/differential/wire.ts`, its Lean reader and writer
in `proofs/heald/Heald/Wire.lean`.

```text
case       = { "id": string, "kinds": [kind...], "grammar": grammar,
               "inputs": [[token...]...], "prefixes": [[token...]...] }
grammar    = { "owner": nat, "rules": [[name, expr]...], "start": name }
expr       = { "term": [kind...] } | { "pure": value } | { "map": [fn1, expr] }
           | { "seq": [fn2, expr, expr] } | { "alt": [expr...] }
           | { "star": [fnList, expr] } | { "label": [string, expr] }
           | { "ref": [nat, name] }     ; the reference's owner and rule name
kind       = string                     ; one of the case's "kinds"
token      = [kind, nat]                ; the kind and a payload
value      = null | nat | { "tok": token } | [value, value]
           | { "tag": [string, value] } | { "list": [value...] }
fn1        = "id" | { "tag": string } | "fst" | "snd" | { "const": value }
fn2        = "pair" | "left" | "right"
fnList     = "list" | "count"

result     = { "id": string, "check": checkResult,
               "parses": [parseResult...], "expected": [expectedResult...] }
checkResult = { "ok": { "nodes": [nodeInfo...] } } | { "refused": [refusal...] }
nodeInfo   = { "id": nodeId, "nullable": bool, "first": [kind...],
               "follow": [lookahead...], "items": [item...] }
nodeId     = [name, [nat...]]           ; rule and path
lookahead  = kind | null                ; null is end of input
item       = { "cls": [kind...] } | { "label": [string, nodeId] } | "end"
sym        = { "cls": [kind...] } | { "node": nodeId }
refusal    = { "duplicateRule": name } | { "undefinedRule": [name, nodeId] }
           | { "foreignReference": [name, nodeId] }
           | { "undefinedStart": name } | { "nonproductive": nodeId }
           | { "unreachableRule": name } | { "leftRecursion": [nodeId...] }
           | { "conflict": { "node": nodeId, "i": nat, "j": nat,
                             "kind": "firstFirst" | "firstFollow" | "followFollow",
                             "shared": [lookahead...], "hint": sym | null } }
tree       = { "tok": token } | "unit" | { "one": tree } | { "two": [tree, tree] }
           | { "pick": [nat, tree] } | { "many": [tree...] }
expectedSet = { "items": [item...], "set": [lookahead...] }
diagnostic = { "unexpectedToken": { "pos": nat, "found": token, "expected": expectedSet } }
           | { "unexpectedEnd": { "pos": nat, "expected": expectedSet } }
           | { "trailingInput": { "pos": nat, "found": token, "expected": expectedSet } }
parseResult = { "ok": { "tree": tree, "value": value } } | { "error": diagnostic } | "stuck"
expectedResult = { "ok": expectedSet } | { "error": diagnostic } | "stuck"
```

The meaning of each named function is total, so every generated
grammar has a defined value for every tree, and both runners compute the
same one:

| Function | Value |
| --- | --- |
| a `term` node's function (fixed) | `{ "tok": t }` for the input token `t` |
| `id` | its argument |
| `{ "tag": s }` | `{ "tag": [s, v] }` for the argument `v` |
| `fst`, `snd` | the first or second component when the argument is a pair `[a, b]`; otherwise `null` |
| `{ "const": c }` | `c` |
| `pair` | `[a, b]` |
| `left`, `right` | `a`, or `b` |
| `list` | `{ "list": [v...] }` |
| `count` | the number of values, a natural number |

So `map(fst, pure(null))` yields `null`, a defined value and the same
on both sides. The generator does not try to avoid such
applications; they test the fallback row as much as any other.

On the wire, the case's grammar has owner 0. In TypeScript an owner is an
object compared by identity (5.2), so the writer numbers owners: 0 for
the rule set being written, and 1, 2, ... for other owners in the
order their references first appear (rules in list order, each body in
preorder). The reader builds the case's rule set with `Rules.fromList`.
To get a reference with any other owner number, it builds one more rule
set per number, a set with one rule whose body is that reference, and
places that body in the case's grammar, as a user would (5.2). The
generators draw owners from `{0, 1}` (11.5), so both families include
refusals R8.

The writers fix ordering and form so that equal results are equal text:

- positions in diagnostics are terminal indices, natural numbers; the
  character instance's positions never cross the wire;
- `nodes` follow the lowering's order (rules in list order, each rule's
  nodes in preorder with children in index order), which is
  `Lowered.nodes` in Lean;
- every set (`first`, `follow`, `shared`, `set`, the kinds of a `cls`)
  is an array sorted by the order of the case's `kinds` list, with
  `null` first, and no repeats;
- lists whose order the definitions fix are written in that order and
  never sorted: `items` in read-out order (10.5 and 10.7), refusals in
  the order `check` returns them, a cycle in the order `leftCycles`
  gives, a `many` tree's children in input order;
- objects are written with their keys in the order the grammar above
  gives them, with no spaces; each side's writer produces this
  canonical text and nothing else, and the comparison is by text, line
  by line.

Functions are limited to the named constructors, so the differential
tests cover grammar structure and those functions only (5.6). The token
payload makes equal-but-distinct tokens part of every case: equality is
equality of kinds, and the value `{ "tok": token }` shows which token a
terminal yielded (C15, guard 1). On the Lean side, `V` is the type of
wire values above, `T` is the pair of a kind and a payload, `K` is the
kind, and `kind` takes the first component; every kind in `kinds` has a
token, so `Realized` holds for every case.

### 11.4 The runner, where it builds, and where the check runs (C17)

`proofs/heald/lakefile.toml` declares an executable, `heald-runner`,
whose `main` reads cases on standard input and writes results on
standard output. The differential check runs at the end of
`bun run proofs`, after the axioms gate:

1. The gate's clean build of the library (it begins with `lake clean`).
2. `lake build heald-runner` in the same project, which reuses that
   build and only compiles and links the runner.
3. `bun test/differential/generate.ts` writes the cases.
4. The runner reads them and writes Lean's results.
5. `bun test/differential/compare.ts` runs the TypeScript on the same
   cases and fails on the first difference, printing the case.

The check runs there because it needs the gate's build, and because the three
commands a handoff must pass are `bun run check`, `bun run test` and
`bun run proofs` (AGENTS.md); a separate script would let a session
skip it. The scripts are package scripts, so no session needs globs or
redirects in a command line.

Mathlib has to be available in both places the check runs (C17), and
that means solving three problems together. The sandbox has no network, so Mathlib must be fetched
before the session that needs it. That session, T02, is also the one
that creates `proofs/heald`, so the project files the fetch reads must
exist before T02 starts. And the vendored `check-axioms.sh` begins with
a bare `lake clean`, which deletes the fetched Mathlib build and would
force a rebuild that takes hours. The skills repository's coordinator
checked this on 2026-12-13: `lake help clean` says that with no package
named it "deletes the build directories of every package in the
workspace", and a scratch project with one dependency lost both builds,
while `lake clean root` kept the dependency's. The shim below is
therefore needed until `check-axioms.sh` changes.

1. The coordinator stages the files outside the sandbox, before the
   T02 session. It writes two project files into `proofs/heald` in the
   supervisor worktree: `lakefile.toml`, exactly as given after this
   list, and `lean-toolchain`, whose one line is
   `leanprover/lean4:v4.35.0`, the toolchain the fixtures pin. It then
   runs, in `proofs/heald`, `lake update`, which installs the toolchain through elan if needed,
   resolves Mathlib and every package it requires, and writes
   `lake-manifest.json` with each one pinned by commit. Then it runs
   `lake exe cache get`, which fetches Mathlib's compiled files into
   `.lake/packages/` (ignored by git). If the manifest pins Mathlib at
   any commit other than the one the `lakefile.toml` below names, the coordinator stops and
   reports. These three files are left uncommitted, and the T02 brief
   names them as its inputs. T02 commits them unchanged, beside an
   intake record in `docs/dependency-intake.md` that lists every
   manifest entry, and adds `Heald.lean` and the modules of 10.1. The
   executable `heald-runner` (T05) is the only part a later session adds
   to `lakefile.toml`; the rest stays as staged.
2. The clean build keeps the dependencies. T02 adds a shim,
   `proofs/bin/lake`, beside the existing `proofs/bin/mktemp`, and
   `proofs/check.sh` already puts that directory first on `PATH`. The
   shim passes every command to the real `lake` unchanged, except a
   bare `lake clean` run in `proofs/heald`. For that one it moves
   `.lake/packages` aside to `proofs/.lake/kept-packages`, runs the real
   `lake clean`, and moves the directory back. That directory is
   outside the project, so no `lake` command in `proofs/heald` reaches it, and it is
   not `proofs/.tmp`, which `proofs/check.sh` deletes on exit, so an
   interrupted run cannot delete Mathlib. Git ignores it through the
   existing `.lake/` pattern. If a kept directory is already there when
   the shim starts, it was left by an interrupted run. The shim then
   moves it back before doing anything else when `.lake/packages` is
   absent. When both exist, the shim fails with both paths in its
   message. So heald's own build is removed and rebuilt from source on
   every run, whichever scope `lake clean` has, and the fetched
   dependencies stay exactly as staging left them.
   The fixtures are untouched, since they have no packages. Like the
   `mktemp` shim, it is a reviewed workaround for a vendored script.
   Its header comment says to remove it when the skills
   repository's `check-axioms.sh` can clean the root package alone, and
   T02 records that request in `docs/backlog.md`.
3. The shim's effect is checked on every run. `proofs/check.sh`, after
   the gate on `proofs/heald`, fails unless `Heald.olean` is newer than
   a marker file it wrote before the gate (heald was rebuilt) and
   Mathlib's compiled files are still present (the dependencies were
   kept). A must-fail fixture in the style of the existing ones runs the
   check against a shim that skips the move, on a copy of the package
   directory that holds only a marker file, so the fixture never
   touches the real Mathlib build.
4. In CI, from a clean checkout, the workflow gets a step before
   `bun run verify` that runs `lake exe cache get` in `proofs/heald`; CI has
   network, and elan installs the pinned toolchain on the first `lake`
   call. The shim behaves the same there, so the cached Mathlib also
   survives the gate's clean in CI. T02 adds the step.
5. The runner (step 2 of the list above) builds after the gate in the
   same project, against the same kept dependencies and the freshly
   rebuilt `Heald`.

The staged `lakefile.toml`:

```toml
# proofs/heald/lakefile.toml
name = "heald"
defaultTargets = ["Heald"]

[[require]]
name = "mathlib"
git = "https://github.com/leanprover-community/mathlib4"
rev = "56a005855ea17e0b0958f73ec801ae140b0a1679"

[[lean_lib]]
name = "Heald"
```

The plan leaves unverified how the staging commands behave under Lean
v4.35.0: whether `lake update` writes every transitive pin, and whether
`lake exe cache get` fills `.lake/packages`. The coordinator sees both
happen while staging, outside the sandbox, and records the output in
the intake record; if either does not, T02 does not start, and the
coordinator reports to the owner. The owner accepted the shim
(question Q7, section 19).

### 11.5 The generator and its bounds (C5)

The families and bounds below are fixed now, before any run, as the
skill `adversarial-procedure-review` requires. A change after a run is labeled and reported with results
from before and after.

Exhaustive family E:

- kinds `a` and `b`; token payloads 0 and 1;
- one or two rules; each rule body an expression of at most four
  constructors, drawn from: `term` with a class among `{a}`, `{b}`,
  `{a, b}`; `pure` with value 0 or 1; `map` with `{ "tag": "m" }`;
  `seq` with `pair`; `alt` with zero, one or two alternatives; `star`
  with `list`; `label` with the label `L`; `ref` to rule 0 or rule 1,
  owned by 0 (the grammar's own owner) or 1 (another rule set's);
- start rule 0;
- inputs: every string of kinds of length at most 5 with payload 0 (63
  strings), and every string of tokens of length at most 2 over both
  payloads (21 strings);
- prefixes for expected-next: every string of kinds of length at most 4
  (31 strings).

The tranche that builds the generator reports the number of grammars
before the first run. If it exceeds 200,000, it lowers the expression
size to three and records the change before running.

Random family R:

- kinds `a`, `b`, `c`, `d`; up to three rules; bodies of at most ten
  constructors; the full set of named functions; each reference owned
  by 1 in one case out of twenty, and by 0 otherwise;
- 2,000 grammars per run, from a seed printed with the results and
  fixed in the commit that adds the generator;
- for each grammar, 200 random token strings of length at most 12, plus
  up to 50 members found by random top-down derivation from the grammar
  with a depth limit of 12, so that accepted inputs are well
  represented.

Both families include grammars that `check` refuses, and the comparison
then covers the refusal lists.

### 11.6 The independent oracle and evidence outside the lowering (C10, C16)

Comparing Lean with TypeScript can expose a transcription error, but
not an error both share. So the tests also compare both with checks
that share none of their logic:

1. Bounded oracle over the translated grammar, `test/oracle/derive.ts`.
   It decides whether a node derives the substring of the input between
   two positions as the least fixpoint of the derivation rules on the
   finitely many triples (node, start, end): a production derives the
   span when its symbols derive consecutive sub-spans, empty sub-spans
   allowed. This is Mathlib's derivation relation restricted to the
   substrings of one input, and it is exact for that input: the
   fixpoint is computed over a finite set and no derivation depth is
   cut off, so a "no" from it is a true "no". The only bound is on which
   inputs are enumerated.
2. Viability without enumerating continuations. For expected-next, the
   oracle decides whether a prefix has any continuation in the
   language, with a second least fixpoint built from the first and from
   productivity, so a continuation of any length counts and an answer
   near the enumeration bound misses nothing. Its transitions, for a
   prefix `p` of length `m` (written as kinds):

   - `Span(x, i, j)`: symbol `x` derives exactly `p[i..j)`, from the
     first fixpoint (for a class, `j = i + 1` and it admits `p[i]`).
   - `Prod(x)`: `x` derives some string, computed by the oracle's own
     rounds (a class is productive when it is non-empty). `AllProd(β)`:
     every symbol of `β` is productive.
   - `Pre(x, i)`: `x` derives some string that begins with `p[i..m)`.
   - `Pre(x, m)` holds exactly when `Prod(x)`.
   - For `i < m` and a class `c`: `Pre(c, i)` holds exactly when `i = m
     - 1` and `c` admits `p[i]`.
   - For `i < m` and a node `n`: `Pre(n, i)` holds exactly when some
     production `n -> β` has `SeqPre(β, i)`.
   - `SeqPre(β, i)`: the sequence `β` derives some string that begins
     with `p[i..m)`. `SeqPre(β, m)` holds exactly when `AllProd(β)`. For
     `i < m`, `SeqPre([], i)` is false, and `SeqPre(x β, i)` holds
     exactly when either some `j` with `i ≤ j < m` has `Span(x, i, j)`
     and `SeqPre(β, j)` (the prefix ends inside `β`), or `Pre(x, i)` and
     `AllProd(β)` (the prefix ends inside `x`, or exactly at its end,
     and the productive suffix `β` supplies the rest).

   `Pre` is the least relation closed under these rules, over the
   finitely many pairs (node, position), computed by rounds with the
   bound `L · m + 1`. `Pre` is exact. A derivation of a string `p[i..m)
   z` from `x β` splits its string between `x` and `β`; either `x`'s
   part ends before position `m`, the first case, or it covers the rest
   of `p`, the second, in which `β` derives some string and is
   therefore productive. The converse builds a derivation from the
   witnesses. Each fact has a finite derivation tree behind it, so the
   least fixpoint loses none. This is an argument, checked by O3 below.

   The prefix `p` is viable exactly when `Pre(start, 0)`. Terminal `t`
   is offered after `p` exactly when `p t` is viable, and end of input
   exactly when `Span(start, 0, m)`. In a separating case (C16), with
   inputs enumerated only up to length 2, against `S -> a b c`, the oracle
   still offers `b` after `a`, since `a b` is viable through `c`, which
   is productive; an oracle that searched members up to length 2 would
   find none and offer nothing.
3. A source-level interpreter, `test/oracle/source.ts`: the same span
   fixpoint over the source expressions themselves, with choices,
   sequences, repetitions and references read from the rule set, never
   from the lowered form. It enumerates every derivation tree of an
   input and its value, for any grammar without left recursion,
   admissible or not (the height bound is in K13); for an admissible
   grammar there is at most one (U1). A lowering that drops an
   alternative changes the lowered language and leaves this one alone.
4. Hand-written expected results, `test/catalog/`: about thirty source
   grammars, each with members and non-members, values, expected sets
   at chosen prefixes, and refusals, written by hand from the
   semantics before the implementation runs on them. The worked
   examples of section 14 are among them.
5. Hand traces in this document, labeled as such; they become catalog
   entries in the tranche that can run them.

### 11.7 The gap that remains

The table lists what no proof covers and the check that covers it.

| Gap | Covered by |
| --- | --- |
| TypeScript Features functions against their Lean counterparts | differential tests on E and R (bounded evidence); the correspondence gate; the oracle |
| Bounded unfolds and persistent lists in place of Lean recursion and `List` | the same; and step-count tests (K12) |
| Fuel saturation at `Number.MAX_SAFE_INTEGER` in TypeScript | argument: unreachable below nine quadrillion steps |
| The class algebra of each instance against `Finset K` | property tests of the laws in 5.3 per instance (K2, K3) |
| The representatives instance's quotient argument (5.3) | argument, not yet checked; K3 |
| The cursor and its input errors, which Lean does not model | Format tests F1 to F4, both orders of owner ruling 13 |
| `evaluate`'s work list against Lean's `seval` | differential values; value tests on user functions |
| Typed references in the record form (5.2), which Lean models with one value type `V` | the TypeScript compiler; the cross-rule example of 5.2 in the catalog |
| Owners: TypeScript compares objects by identity where Lean compares numbers, and the TypeScript resolver reads a captured rule where Lean's `seval` looks the name up in `G` (5.2) | R8 in both `check`s, so a checked grammar holds only references its own builder made, for which the resolver and the name agree by construction; the wire numbering (11.3); K18 through the public API |
| Sharing of empty trees: Lean's `epsilonStep` reads the previous round's entries as values, and the TypeScript reads them as shared objects | equal results (D1 compares the trees); the allocation count of K14b, which only the TypeScript has |
| Fuel from the cursor's `bound` in place of the input length | cursors are internal: heald builds each one from the caller's array (`bound = n`) or string (`bound` = UTF-16 length `≥ n`), freezes it, and exports no cursor constructor or type (7.4), so no caller supplies a bound; then theorem P1f; K17; K21 with planted defects M80 and M81 |
| Immutability of a checked grammar: the Lean theorems (P1, P2 and the rest) take a `Grammar` value that cannot change after `check`, while TypeScript's `readonly` holds only at compile time | The claim, with its trust boundary: for a grammar and input built through heald's public API, when no other code mutates heald's objects or the JavaScript built-ins it uses, D5 is never produced; P1 proves this for the model. Covered by the builders' own snapshots, which an alias the caller kept cannot reach, and by heald never writing to its objects (5.2, "Rule snapshots"); K20's record and list cases, with planted defects M73 and M74. Stated assumptions, which heald does not guarantee: in-process tampering (patched built-ins, `Proxy` wrapping, reflection on heald's objects), and user-supplied data (values, functions, tokens, the classes of a user's own algebra), which is not frozen and rests on the purity assumption of 5.6. Defense in depth, outside the guarantee: the private field `#rules`; frozen rule sets with their classes and prototypes; frozen nodes and owners; frozen cursors; `makeChecked`'s deep freeze; K20's other cases, with planted defects M75 to M79 |
| User functions are pure and total | assumption (5.6) |
| The decoder, positions, rendering, helpers (Format) | Format tests F1 to F6; no Lean model |
| The wire readers and writers on both sides | round-trip tests on each side; a shared bug in both could hide a difference, so the oracle and the catalog read grammars from TypeScript values directly |
| Lean's compiler, which builds the runner, against Lean's kernel, which checks the theorems | trusted; the theorems are about the definitions the compiler compiles |
| Mathlib's definitions | trusted as the reference (owner ruling 1) |
| The JavaScript engine | trusted |

## 12. Module map

The table gives each TypeScript module, its layer, what it exports and
the Lean function it mirrors. Layers and their allowed imports are
`eslint.layers.json`: Domain imports nothing; Features imports Domain;
Format imports Domain and Features; the facade imports all three.
Format imports only the result types of Features (AGENTS.md), with
`import type`, which review checks.

| Module | Layer | Exports | Mirrors |
| --- | --- | --- | --- |
| `src/domain/Grammar.ts` | Domain | `Grammar` and its node types; `terminal`, `pure`, `map`, `zipWith`, `oneOf`, `many`, `label`, `ref` | `Heald.Expr` |
| `src/domain/Rules.ts` | Domain | `RuleSet`, `Rules.define` (record form), `Rules.fromList` (list form), the classes `RecordRules` and `ListRules` (rules in the private field `#rules`, instances frozen), the class `Owner` (no public constructor); each class and its prototype frozen at load; reference nodes and owners are built only here (5.2); `lookup` | `Heald.Grammar` (its `owner` field is the rule set's `Owner`); `lookup` mirrors `Grammar.lookup` |
| `src/domain/TerminalAlgebra.ts` | Domain | `TerminalAlgebra`, `kinds`, `representatives` | (`Finset K`) |
| `src/domain/Lowered.ts` | Domain | `NodeId`, `AlternativeId`, `Shape`, `Lowered`, `Production`; `ids`, `shape`, `shapeProductions`, `productions` | `Heald.NodeId`, `Shape`, `Lowered`, `Prod`; the four functions mirror `Lowered.ids`, `Lowered.shape`, `Shape.prods`, `Lowered.prods` |
| `src/domain/Tree.ts` | Domain | `Tree` | `Heald.Tree` |
| `src/domain/Refusal.ts` | Domain | `Refusal` and its eight cases, `ConflictKind` | `Heald.Refusal` |
| `src/domain/Diagnostic.ts` | Domain | `Expected`, `Item`, `ParseFailure` and its five cases, D1 to D5 (7.4); `unionExpected` | `Heald.Item`, `Expected`, `Diagnostic`; `unionExpected` mirrors `Expected.union` |
| `src/domain/Cursor.ts` | Domain | `Cursor`, `CursorStep` (with its `bound`, 7.4), `fromArray` (a frozen cursor, `bound` the array's length); internal to the package: the facade re-exports none of them (K21) | (`List T`) |
| `src/domain/Stack.ts` | Domain | `StackOps`, `persistentStack` (7.6) | (`List`) |
| `src/domain/Checked.ts` | Domain | `Checked` (opaque; built only by `check`, through `makeChecked`, which the facade does not re-export); `makeChecked`, `valueAt`, `nullableOf`, `firstOf`, `itemsOf`, `epsilonOf` | `Heald.Checked`; the functions mirror `Table.valueAt` and the four `Checked` accessors |
| `src/features/lower.ts` | Features | `lower` | `Heald.lower` |
| `src/features/nullable.ts` | Features | `nullable` | `Heald.nullable` |
| `src/features/productive.ts` | Features | `productive` | `Heald.productive` |
| `src/features/reachable.ts` | Features | `reachable` | `Heald.reachable` |
| `src/features/first.ts` | Features | `first` | `Heald.first` |
| `src/features/follow.ts` | Features | `follow` | `Heald.follow` |
| `src/features/leftCycles.ts` | Features | `leftCycles` | `Heald.leftCycles` |
| `src/features/items.ts` | Features | `items` | `Heald.items` |
| `src/features/factorHint.ts` | Features | `factorHint` | `Heald.factorHint` |
| `src/features/epsilon.ts` | Features | `epsilonTable`, `epsilonStep` | `Heald.epsilonTable`, `Heald.epsilonStep` |
| `src/features/check.ts` | Features | `check` | `Heald.check` |
| `src/features/parse.ts` | Features | `parse`, `parsePrefix`, `run`, `runPrefix`, `step`, `scan`, `expand`, `build`, `fail` | the Lean definitions of the same names (10.7) |
| `src/features/expected.ts` | Features | `expectedNext`, `readOut` | `Heald.expectedNext`, `Heald.readOut` |
| `src/features/support.ts` | Features | none; module-internal helpers only | the Features helpers in section 10's introduction: `Lowered.blank`, `Lowered.rounds`, `iterate`, `repeatSteps`, `Sym.node?`, `State.init`, `admits`, `countDown`, `fuelFor` |
| `src/features/evaluate.ts` | Features | `evaluate` | `Heald.seval` |
| `src/format/decode.ts` | Format | `fromString` (a frozen cursor over code points, `bound` the string's UTF-16 length; internal, and the facade re-exports it nowhere, K21), `MalformedText` | none |
| `src/format/position.ts` | Format | `Position`, `positionAt` | none |
| `src/format/codePoints.ts` | Format | `CodePointClass`, the code point algebra | none |
| `src/format/chars.ts` | Format | `char`, `string`, `range`, `anyOf`, `noneOf`, `asciiDigit`, `hexDigit`, `asciiLetter`, `anyCodePoint` | none |
| `src/format/render.ts` | Format | `renderFailure`, `renderRefusals` | none |
| `src/facade/index.ts` | Facade | the public API: re-exports, with data-first and data-last forms through `dual`; `parse(checked, input: ReadonlyArray<T>)` and `expectedNext(checked, prefix: ReadonlyArray<T>)`, each building its cursor with `fromArray` inside (7.4). It re-exports no cursor type or constructor, and not the cursor-taking Features `parse` and `expectedNext` (K21) | none |
| `src/facade/Text.ts` | Facade | `Text.parse(checked, text: string)`, `Text.expectedAfter(checked, text: string)`: each builds a decoding cursor with `fromString` inside, passes it to the Features `parse` or `expectedNext`, and attaches positions | none |
| `src/facade/Testing.ts` | Facade, separate entry point | `checkOrFail` | none |

Every exported declaration has TSDoc (AGENTS.md, "Documentation"). No
module under `src/` names a Retrosheet code or a JSON construct; the
grammars live in `test/grammars/retrosheet.ts` and
`test/grammars/json.ts`, as test material outside the core.

## 13. Provenance

The table has one row per algorithmic component (skill
`compose-published-primitives`).
"Faithful" follows the source as the notes describe it; "adapted" says
what changed; "invented" says why no checked source fits and what the
standard alternative would cost.

| # | Component | Source | Fidelity |
| --- | --- | --- | --- |
| 1 | Grammar as data with several interpreters | entry 7 (free applicative functors, static analysis of applicative values); entry 1 (static first sets and nullability in applicative-style parsers) | adapted: entry 7's free structure gains choice and repetition; labels and named references are heald's additions |
| 2a | Nullable | definition: entry 3, section 2; entry 1 | adapted: the notes give the definition and no algorithm; heald's rounds and the bound `L + 1` with its argument are stated in 6.5 and proved in A1 |
| 2b | Productive | none in the notes | invented: no checked entry defines productivity. heald's rule (6.2: a production of non-empty classes and productive nodes) is stated here and proved against Mathlib's derivation relation in A2, which is the reference that settles it. The standard alternative, the textbook removal of useless symbols, is not in the notes (unverified) and would give the same set with one more source to check. |
| 2c | Reachable | none in the notes | invented: no checked entry defines reachability. heald's rule (6.2: every node on a right-hand side of a reachable node) is stated here and proved in A2r against `ReachableSpec`, which is stated with Mathlib's `Derives`. Standard alternative as in row 2b. |
| 3 | FIRST | definition: entry 3, section 2; entry 10, section 4.4.2 (title only) | adapted: rounds and bound as in row 2a; classes in place of terminals (C15); syntactic, made equal to language FIRST by refusing nonproductive nodes (A3, A4) |
| 4 | FOLLOW | definition: entry 3, section 2; entry 10, section 4.4.2 (title only) | adapted: only reachable left-hand nodes contribute; end of input as a lookahead; rounds and bound as in row 2a (A5) |
| 5 | LL(1) check by disjoint predict sets | entry 3 ("an LL(1) parse table if such a table exists"); entry 10, section 4.4.3; entry 11, sections 8.2.2 and 8.2.3 (titles only) | adapted: conflicts reported in place of a table, each with its alternatives' identities, its kind and the full shared set; no claim rests on the equivalence of LL(1) formulations (6.6) |
| 6 | Left-recursion detection | entry 10, section 4.3.3 (title only) for the notion | invented: no checked entry gives a detection algorithm. heald computes the left-call closure by rounds and reports one shortest cycle per strongly connected group by breadth-first search (6.7). The standard alternative, Tarjan's strongly connected components algorithm, is not in the notes (unverified); it would cost one more cited source and give the same groups. |
| 7 | The predictive parser | entry 10, section 4.4.4 (title only); entry 3 (verified LL(1) parsers) | adapted: empty completions only after a viability scan with a target (7.3), in place of FOLLOW-driven prediction, because of the failure entry 11 records (Fischer et al., 1979); derivation trees built on a second stack; fuel `4 · L · n + 2` with the argument of 7.6, invented (entry 3's termination measure is not in the notes) |
| 8 | Expected-next | entry 4, section 8.2 (first set of the residual syntax for fixes); entry 12 (expected productions and labels) | adapted: the FIRST set of the remaining stack after prefix mode, with an exactness theorem (P5) that neither entry claims |
| 9 | Grammar translation to Mathlib | Mathlib note (the definitions); the note's own suggestion that each node becomes a nonterminal | adapted: class nodes expand to one rule per kind; values and alternative indices kept in trees (G1, G2) |
| 10 | Code point classes as sorted range lists | none in the notes | invented: interval lists with merge-based union and intersection. Standard alternative: a bit set over 1,112,064 scalar values, about 136 KiB per class; heald keeps ranges for size and tests them against a bit set (K2). |
| 11 | Code point decoder | entry 19 (`CodePointAt` and `[[IsUnpairedSurrogate]]`) | adapted: refuses where `CodePointAt` reports an unpaired surrogate; the combining formula is UTF-16's, which the notes do not quote, and F1 checks it against `codePointAt` exhaustively |
| 12 | Positions, line breaks | owner ruling 10 and C9 (the units; the three breaks) | invented: no checked source; a counting rule, tested by F2 with F3 |
| 13 | Labels in expected sets | entry 12 (`<?>` sets the expected productions when the parser fails without consuming input) | adapted: a label stands for its node's whole FIRST class while unexpanded (8.4, A7) |
| 14 | Empty trees for nullable nodes | none | invented: needed so that empty completion costs one step; computed by `L + 1` rounds in which each entry is one new node over the previous round's entries, so children are shared and `check` builds at most `L · (L + 1)` tree nodes (6.9). Standard alternative: expand nullable nodes step by step with the table, which costs time proportional to the empty tree's size per completion. |
| 15 | Factoring hints | entry 10, section 4.3.4, "Left Factoring" (title only) | adapted: hints offered only when both alternatives begin with the same class or rule and that symbol cannot match the empty input, which makes every hinted conflict first/first (H3, H3k); never applied |
| 16 | Evaluation by a work list | none | invented: a trampoline for stack safety in place of recursion; standard alternative: recursion, which overflows on deep input (7.5) |
| 17 | Bounded oracle | Mathlib's derivation relation (Mathlib note) evaluated on spans | invented: a least fixpoint over (node, start, end); the standard alternative, Earley's algorithm (entry 14), would also serve and is more code to trust |
| 18 | Bounded generator | skill `adversarial-procedure-review`, section 5 (fixed grammar and bounds) | invented: the families E and R of 11.5 |
| 19 | JSON grammar restated for LL(1) | JSON note (RFC 8259's grammar and its ambiguity in whitespace) | adapted: whitespace attached after each token and once at the start, with the equivalence argument of 14.6 |
## 14. Worked examples

Every example here is a hand trace (C16). Each becomes an entry of the
catalog of 11.6 in the tranche that can run it (section 17).

The traces of 14.3 to 14.8 work at the level of BNF rules, with one
row per expansion, match, empty completion or scan. The lowered form has
more nodes: a rule with a sequence of three symbols becomes two `seq`
nodes, and each `map` and `label` node adds one unary node. Each of
these nodes adds an expand step and a close step, with the same
lookahead and the same decision, and the parser pops the close markers
between the rows shown. The rows omit those steps; the catalog entry
for each trace lists them.

The Retrosheet grammars below are illustrations built from
`docs/use-cases.md`. They are test material in
`test/grammars/retrosheet.ts`, never part of the core, and they do not
cover all of Retrosheet. The pair `K` and `K+...` is a constructed
example: the use-case note gives the event shape but no such pair.

### 14.1 The Retrosheet `K` and `K+` conflict

The whole fixture is the event grammar of 14.3, in
`test/grammars/retrosheet.ts`. In the first draft an author might
write, its rule `play` has three alternatives; every other rule is as
in 14.3:

```ts
// Test material (illustration). The first draft of the rule `play`;
// `fielder` and the rule `kEvent` are those of 14.3.
play: oneOf(
  zipWith(char("S"), many(fielder), (_, fielders): Play => ({ _tag: "Single", fielders })),   // alternative 0
  as(char("K"), { _tag: "Strikeout" } as const satisfies Play),                                // alternative 1
  zipWith(char("K"), zipRight(char("+"), r.ref("kEvent")),                                     // alternative 2
    (_, event): Play => ({ _tag: "StrikeoutPlus", event })),
),
```

The rule `play` lowers to these nodes: `play` is `alt [play/0, play/1,
play/2]`; `play/0` is a `seq` whose first part `play/0/0` is the class
`{S}`; `play/1` is the `map` of `as`, over `play/1/0`, the class `{K}`;
`play/2` is `seq play/2/0 play/2/1`, with `play/2/0` the class `{K}`
and `play/2/1` the rest.

| Step | Fact |
| --- | --- |
| 1 | `first(play/0) = first(play/0/0) = {S}`; `first(play/1) = first(play/1/0) = {K}`; `first(play/2) = first(play/2/0) = {K}`, since `play/2/0` is not nullable |
| 2 | No alternative is nullable, so each predict set is its FIRST set |
| 3 | Pairs: (0, 1) share nothing; (0, 2) share nothing; (1, 2) share `{K}` |
| 4 | Conflict: node `play`, alternatives 1 and 2, first/first, shared `{K}`, witness `K` (6.6) |
| 5 | `factorHint(play, 1, 2)`: alternative 1 leads, through its `map`, with the class `{K}`; alternative 2 is a `seq` whose first part is the class `{K}`; equal, and a class never matches the empty input, so the hint is `{K}` (6.8) |

The message, as Format renders it:

```text
grammar refused: 1 conflict

conflict in rule "play" at its root choice, between alternatives 1 and 2
  both can begin with "K" (first/first)
  alternative 1, play/1: "K"
  alternative 2, play/2: "K", then more
  Both begin with "K". A left-factored form:
    zipWith(char("K"), optional(zipRight(char("+"), ref("kEvent"))), ...)
  heald does not change your grammar. Edit it and run check again.
```

The factored rule, as it stands in the fixture of 14.3:

```ts
// Test material (illustration).
play: oneOf(
  zipWith(char("S"), many(fielder), (_, fielders): Play => ({ _tag: "Single", fielders })),   // alternative 0
  zipWith(char("K"), optional(zipRight(char("+"), r.ref("kEvent"))),                           // alternative 1
    (_, tail): Play => Option.match(tail, {
      onNone: () => ({ _tag: "Strikeout" }),
      onSome: (event) => ({ _tag: "StrikeoutPlus", event }),
    })),
),
```

The factored rule keeps every value. Write `f` for the factored
function, so `f(k, none) = Strikeout` and `f(k, some(e)) =
StrikeoutPlus(e)`. By its definition in 5.1, `optional(x)` is
`oneOf(map(x, some), pure(none))`, so the factored alternative 1 is
`zipWith(char("K"), oneOf(map(x, some), pure(none)), f)` with `x =
zipRight(char("+"), kEvent)`. Law L11 (10.6) distributes the sequence
over the choice: the same strings with the same values as `oneOf(
zipWith(char("K"), map(x, some), f), zipWith(char("K"), pure(none),
f))`. Law L4 turns the second into `map(char("K"), (k) => f(k, none))`,
which yields `Strikeout` on `K`, the value of the original alternative
1. Law L16, the right-hand form of L6, turns the first into
`zipWith(char("K"), x, (k, e) => f(k, some(e)))`, which yields
`StrikeoutPlus(e)`, the value of the original alternative 2.
Alternative 0 is unchanged. So on every input the factored rule yields
the same value as the matching alternative of the first draft. In
particular the bare `K` still yields `Strikeout`; the action never
exposes the code point or the `Option`. Check T1 compares the two
drafts on the inputs `K`, `K+WP`, `K+SB2` and `S8` with the source
interpreter, which reads both drafts even though the first is
refused.

The check of the factored grammar:

| Step | Fact |
| --- | --- |
| 1 | `play` now has two alternatives: `first(play/0) = {S}`, `first(play/1) = {K}`; disjoint |
| 2 | The `optional` lowers to `alt [some branch, pure none]` at `play/1/1`: alternative 0 has FIRST `{+}` and is not nullable; alternative 1 is nullable with empty FIRST |
| 3 | `follow(play/1/1) = follow(play/1) = follow(play)`. In `event`, `play` is followed by the modifiers and then the advances, both nullable, then end: `follow(play) = {"/", ".", end of input}` |
| 4 | predict(alternative 0) = `{+}`; predict(alternative 1) = `{"/", ".", end of input}`; disjoint |
| 5 | Every other choice is the one 14.3 checks; `check` passes on the whole fixture |

### 14.2 Nullable, FIRST and FOLLOW for a small recursive grammar

Grammar: `S -> "(" L ")" | "x"`, `L -> S L | ε`, written as
`S = oneOf(zip(char("("), zip(ref("L"), char(")"))), char("x"))` and
`L = oneOf(zip(ref("S"), ref("L")), pure([]))`. Its twelve lowered
nodes and their productions:

| Node | Shape | Productions |
| --- | --- | --- |
| `S` | `alt` | 0: `S/0`; 1: `S/1` |
| `S/0` | `seq` | `S/0/0 S/0/1` |
| `S/0/0` | `term` | `"("` |
| `S/0/1` | `seq` | `S/0/1/0 S/0/1/1` |
| `S/0/1/0` | `ref L` | `L` |
| `S/0/1/1` | `term` | `")"` |
| `S/1` | `term` | `"x"` |
| `L` | `alt` | 0: `L/0`; 1: `L/1` |
| `L/0` | `seq` | `L/0/0 L/0/1` |
| `L/0/0` | `ref S` | `S` |
| `L/0/1` | `ref L` | `L` |
| `L/1` | `pure` | empty |

There are 12 lowered nodes, so each analysis may run at most 13 rounds.
Each round computes every set from the previous round's sets.

Nullable:

| Round | Added | Reason |
| --- | --- | --- |
| 1 | `L/1` | empty right-hand side |
| 2 | `L` | production 1 is `L/1`, nullable after round 1 |
| 3 | `S/0/1/0`, `L/0/1` | each is a reference to `L` |
| 4 | none | `S/0/1` needs `S/0/1/1`, a class; `L/0` needs `L/0/0`, which is not nullable; stop |

Productive (for `check`, stage 2):

| Round | Added |
| --- | --- |
| 1 | `S/0/0`, `S/0/1/1`, `S/1` (non-empty classes), `L/1` (empty right-hand side) |
| 2 | `S` (via `S/1`), `L` (via `L/1`) |
| 3 | `S/0/1/0`, `L/0/0`, `L/0/1` |
| 4 | `S/0/1`, `L/0` |
| 5 | `S/0` |
| 6 | none; all twelve nodes are productive |

Every node is reachable from `S`. The left calls are: `S` to `S/0` and `S/1`;
`S/0` to `S/0/0`; `S/0/1` to `S/0/1/0`, and to `S/0/1/1` since
`S/0/1/0` is nullable; `S/0/1/0` to `L`; `L` to `L/0` and `L/1`; `L/0`
to `L/0/0`; `L/0/0` to `S`; `L/0/1` to `L`. From `S` the left calls
reach only `S/0`, `S/0/0` and `S/1`, so no cycle passes through `S`.
None passes through `L` either, so the grammar has no left recursion.

FIRST, with the sets that change in each round (all start empty):

| Round | Changes | Reason |
| --- | --- | --- |
| 1 | `S/0/0 = {(}`, `S/0/1/1 = {)}`, `S/1 = {x}` | class symbols |
| 2 | `S = {x}`, `S/0 = {(}`, `S/0/1 = {)}` | `S` from `S/1`; `S/0` from `S/0/0`; `S/0/1` from `S/0/1/0` (empty) and, past it as it is nullable, `S/0/1/1` |
| 3 | `S = {(, x}`, `L/0/0 = {x}` | `S` from `S/0` and `S/1`; `L/0/0` from round-2 `S` |
| 4 | `L/0/0 = {(, x}`, `L/0 = {x}` | `L/0` from round-3 `L/0/0`; it is not nullable, so the scan stops there |
| 5 | `L/0 = {(, x}`, `L = {x}` | `L` from round-4 `L/0` |
| 6 | `L = {(, x}`, `S/0/1/0 = {x}`, `L/0/1 = {x}` | both from round-5 `L` |
| 7 | `S/0/1/0 = {(, x}`, `L/0/1 = {(, x}`, `S/0/1 = {x, )}` | `S/0/1` from round-6 `S/0/1/0` and `S/0/1/1` |
| 8 | `S/0/1 = {(, x, )}` | from round-7 `S/0/1/0` |
| 9 | none | stop |

FOLLOW, with end of input written `$`. The productions contribute
directly: `S` gets `$` as the start; `S/0/0` gets `first(S/0/1) =
{(, x, )}`; `S/0/1/0` gets `first(S/0/1/1) = {)}`; `L/0/0` gets
`first(L/0/1) = {(, x}`. Where the rest of a production is nullable,
sets are inherited: `S/0` and
`S/1` from `S`; `S/0/1` from `S/0`; `S/0/1/1` from `S/0/1`; `L` from
`S/0/1/0` and from `L/0/1`; `L/0` and `L/1` from `L`; `L/0/0` and
`L/0/1` from `L/0`; `S` from `L/0/0`.

| Round | Changes |
| --- | --- |
| 1 | `S = {$}`, `S/0/0 = {(, x, )}`, `S/0/1/0 = {)}`, `L/0/0 = {(, x}` |
| 2 | `S = {$, (, x}`, `S/0 = {$}`, `S/1 = {$}`, `L = {)}` |
| 3 | `S/0 = {$, (, x}`, `S/1 = {$, (, x}`, `S/0/1 = {$}`, `L/0 = {)}`, `L/1 = {)}` |
| 4 | `S/0/1 = {$, (, x}`, `S/0/1/1 = {$}`, `L/0/0 = {(, x, )}`, `L/0/1 = {)}` |
| 5 | `S = {$, (, x, )}`, `S/0/1/1 = {$, (, x}` |
| 6 | `S/0 = {$, (, x, )}`, `S/1 = {$, (, x, )}` |
| 7 | `S/0/1 = {$, (, x, )}` |
| 8 | `S/0/1/1 = {$, (, x, )}` |
| 9 | none; stop |

To check this against the meaning: `S` ends the input, or is followed
inside `L -> S L` by what starts `L`, `{(, x}`, or by what follows `L`,
`{)}`. The union is `{$, (, x, )}`, the value `S` holds from round 5 on.

LL(1) check: at `S`, predict(0) = `first(S/0) = {(}` and predict(1) =
`{x}`; at `L`, predict(0) = `first(L/0) = {(, x}` and predict(1) =
`first(L/1) ∪ follow(L) = {)}`. Both pairs are disjoint; `check` passes.

### 14.3 Parsing a Retrosheet event, and its first error

The fixture (test material, illustration), as written in
`test/grammars/retrosheet.ts`:

```ts
// Test material (illustration), outside the core. Code points are numbers.
type KEvent = { readonly _tag: "WildPitch" } | { readonly _tag: "StolenBase"; readonly base: number }
type Play =
  | { readonly _tag: "Single"; readonly fielders: ReadonlyArray<number> }
  | { readonly _tag: "Strikeout" }
  | { readonly _tag: "StrikeoutPlus"; readonly event: KEvent }
type Location = { readonly fielder: number; readonly suffixes: ReadonlyArray<number> }
type Modifier = { readonly trajectory: number; readonly location: Option.Option<Location> }
type Advance = { readonly from: number; readonly to: number }
type Event = {
  readonly play: Play
  readonly modifiers: ReadonlyArray<Modifier>
  readonly advances: ReadonlyArray<Advance>
}

const fielder = range("1", "9")
const aBase = (bases: string) => label(anyOf(bases), "a base number")
const advanceFrom = (from: string, to: Grammar<number, number>) =>
  zipWith(char(from), zipRight(char("-"), to), (f, t): Advance => ({ from: f, to: t }))

export const retrosheet = Rules.define<{
  event: Event; play: Play; kEvent: KEvent; modifier: Modifier; advance: Advance
}>()((r) => ({
  event: zipWith(
    r.ref("play"),
    zip(
      many(zipRight(char("/"), r.ref("modifier"))),
      map(optional(zipRight(char("."), sepBy1(r.ref("advance"), char(";")))),
        Option.getOrElse(() => [])),
    ),
    (play, [modifiers, advances]): Event => ({ play, modifiers, advances }),
  ),
  play: oneOf(
    zipWith(char("S"), many(fielder), (_, fielders): Play => ({ _tag: "Single", fielders })),
    zipWith(char("K"), optional(zipRight(char("+"), r.ref("kEvent"))),
      (_, tail): Play => Option.match(tail, {
        onNone: () => ({ _tag: "Strikeout" }),
        onSome: (event) => ({ _tag: "StrikeoutPlus", event }),
      })),
  ),
  kEvent: oneOf(
    as(string("WP"), { _tag: "WildPitch" } as const satisfies KEvent),
    zipWith(string("SB"), anyOf("123H"), (_, base): KEvent => ({ _tag: "StolenBase", base })),
  ),
  modifier: zipWith(
    anyOf("LGFP"),
    optional(zipWith(fielder, many(anyOf("LMDSF")),
      (f, suffixes): Location => ({ fielder: f, suffixes }))),
    (trajectory, location): Modifier => ({ trajectory, location }),
  ),
  advance: oneOf(
    advanceFrom("1", oneOf(aBase("23"), char("H"))),
    advanceFrom("2", oneOf(aBase("3"), char("H"))),
    advanceFrom("3", char("H")),
    advanceFrom("B", oneOf(aBase("123"), char("H"))),
  ),
}), "event")
```

The traces below use the same grammar at the level of BNF rules.
Classes are written in square brackets; `Base23`, `Base3` and `Base123`
are the `aBase` nodes with the label "a base number". Each BNF rule
stands for a node or a group of nodes of the fixture, under a name
chosen for reading; the fixture's own rule names are those of
`Rules.define`.

```text
Event    -> Play Mods Advs
Play     -> "S" Fielders | "K" KTail
KTail    -> "+" KEvent | ε
KEvent   -> "W" "P" | "S" "B" Base
Base     -> [123H]
Fielders -> Fielder Fielders | ε          (many)
Fielder  -> [1-9]
Mods     -> "/" Mod Mods | ε              (many)
Mod      -> Traj Loc
Traj     -> [LGFP]
Loc      -> Fielder Suffixes | ε          (optional)
Suffixes -> Suffix Suffixes | ε           (many)
Suffix   -> [LMDSF]
Advs     -> "." Adv More | ε              (optional)
More     -> ";" Adv More | ε              (many)
Adv      -> "1" "-" Dest1 | "2" "-" Dest2 | "3" "-" "H" | "B" "-" DestB
Dest1    -> Base23 | "H"
Base23   -> [23]                          label "a base number"
Dest2    -> Base3 | "H"
Base3    -> "3"                           label "a base number"
DestB    -> Base123 | "H"
Base123  -> [123]                         label "a base number"
```

The trace uses these facts. Nullable: `KTail`, `Fielders`, `Mods`, `Loc`,
`Suffixes`, `Advs`, `More`. FIRST: `Event`, `Play`: `{S, K}`;
`Fielders`, `Fielder`, `Loc`: `[1-9]`; `Mods`: `{/}`; `Mod`, `Traj`:
`[LGFP]`; `Suffixes`: `[LMDSF]`; `Advs`: `{.}`; `More`: `{;}`; `Adv`:
`{1, 2, 3, B}`; `Dest1`: `{2, 3, H}`; `Base23`: `{2, 3}`. FOLLOW:
`Play`, `Fielders`, `Mod`, `Loc`, `Suffixes`: `{/, ., $}`; `Mods`:
`{., $}`; `Advs`, `More`: `{$}`; `Adv`, `Dest1`: `{;, $}`. Every choice
has disjoint predict sets. For example, `Suffixes` predicts `[LMDSF]`
to repeat and `{/, ., $}` to stop; `Dest1` predicts `{2, 3}` and `{H}`.
`check` passes.

Input `S8/L8LM.1-2`, positions 0 to 10:

| # | Position, lookahead | Stack, top first | Step |
| --- | --- | --- | --- |
| 1 | 0, `S` | `Event` | expand `Event -> Play Mods Advs` |
| 2 | 0, `S` | `Play Mods Advs` | expand `Play -> "S" Fielders`: `S` is in predict(0) |
| 3 | 0, `S` | `"S" Fielders Mods Advs` | match `S` |
| 4 | 1, `8` | `Fielders Mods Advs` | expand `Fielders -> Fielder Fielders`: `8` in `[1-9]` |
| 5 | 1, `8` | `Fielder Fielders Mods Advs` | expand `Fielder -> [1-9]` |
| 6 | 1, `8` | `[1-9] Fielders Mods Advs` | match `8` |
| 7 | 2, `/` | `Fielders Mods Advs` | `/` not in `first(Fielders)`, which is nullable: scan finds `/` in `first(Mods)`; target `Mods`; complete `Fielders` with its empty tree |
| 8 | 2, `/` | `Mods Advs` | expand `Mods -> "/" Mod Mods` |
| 9 | 2, `/` | `"/" Mod Mods Advs` | match `/` |
| 10 | 3, `L` | `Mod Mods Advs` | expand `Mod -> Traj Loc` |
| 11 | 3, `L` | `Traj Loc Mods Advs` | expand `Traj -> [LGFP]` |
| 12 | 3, `L` | `[LGFP] Loc Mods Advs` | match `L` |
| 13 | 4, `8` | `Loc Mods Advs` | expand `Loc -> Fielder Suffixes`: `8` in `[1-9]` |
| 14 | 4, `8` | `Fielder Suffixes Mods Advs` | expand `Fielder -> [1-9]` |
| 15 | 4, `8` | `[1-9] Suffixes Mods Advs` | match `8` |
| 16 | 5, `L` | `Suffixes Mods Advs` | expand `Suffixes -> Suffix Suffixes`: `L` in `[LMDSF]` |
| 17 | 5, `L` | `Suffix Suffixes Mods Advs` | expand `Suffix -> [LMDSF]` |
| 18 | 5, `L` | `[LMDSF] Suffixes Mods Advs` | match `L` |
| 19 | 6, `M` | `Suffixes Mods Advs` | expand `Suffixes -> Suffix Suffixes` |
| 20 | 6, `M` | `Suffix Suffixes Mods Advs` | expand `Suffix -> [LMDSF]` |
| 21 | 6, `M` | `[LMDSF] Suffixes Mods Advs` | match `M` |
| 22 | 7, `.` | `Suffixes Mods Advs` | `.` is outside `first(Suffixes)`, which is nullable: scan passes `Mods` (nullable; `{/}` lacks `.`) and finds `.` in `first(Advs)`; target `Advs`; complete `Suffixes` |
| 23 | 7, `.` | `Mods Advs` | target set: complete `Mods` with no scan |
| 24 | 7, `.` | `Advs` | expand `Advs -> "." Adv More` |
| 25 | 7, `.` | `"." Adv More` | match `.` |
| 26 | 8, `1` | `Adv More` | expand `Adv -> "1" "-" Dest1` |
| 27 | 8, `1` | `"1" "-" Dest1 More` | match `1` |
| 28 | 9, `-` | `"-" Dest1 More` | match `-` |
| 29 | 10, `2` | `Dest1 More` | expand `Dest1 -> Base23`: `2` in `{2, 3}` |
| 30 | 10, `2` | `Base23 More` | expand the label node `Base23`, then its class `[23]` |
| 31 | 10, `2` | `[23] More` | match `2` |
| 32 | 11, `$` | `More` | `$` not in `first(More)`, nullable: scan reaches the bottom with `$`; target the bottom; complete `More` |
| 33 | 11, `$` | empty | accept |

The tree records alternative 0 at `Play`, one repetition at `Fielders`
(the empty completion at row 7 is the stop), one at `Mods`, two at
`Suffixes`, the advance alternative 0 at `Adv`, and alternative 0 at
`Dest1`. With the fixture's functions, and code points written as the
characters they encode, the value is `{ play: { _tag: "Single",
fielders: ["8"] }, modifiers: [{ trajectory: "L", location: some({
fielder: "8", suffixes: ["L", "M"] }) }], advances: [{ from: "1", to:
"2" }] }`.

The input `S8/L8LM.1-5` follows the same rows through row 28. Then:

| # | Position, lookahead | Stack, top first | Step |
| --- | --- | --- | --- |
| 29 | 10, `5` | `Dest1 More` | `5` not in `first(Dest1) = {2, 3, H}`, and `Dest1` is not nullable: error D1 |

The diagnostic gives position 10 and found `5`, and reads the
expected set from the stack as in 8.2. `Dest1` gives its items, the
label "a base number" (standing for `{2, 3}`) and the class `{H}`;
`Dest1` is not nullable, so the read-out stops. The exact class is
`{2, 3, H}`, without end of input. In the character instance, position
10 is line 1, column 11, offset 10, `utf16Offset` 10, which is the use
case's "position 11". The diagnostic is rendered as in 9.5.

### 14.4 Expected-next after `S8/L8LM.1-`

`expectedNext` runs rows 1 to 28 of 14.3 in prefix mode and stops after
matching `-`. The stack is `Dest1 More`. In the read-out, `Dest1`
adds the label "a base number" and the class `{H}`; it is not nullable,
so the read-out stops there. The answer is a base number (2 or 3) or
`H`, with class `{2, 3, H}`; end of input is not offered. `1` is not
offered either: a runner on first cannot advance to first, and `Dest1`
does not derive it. A fixture or an
implementation that offered `1` here would fail P5 and the oracle
comparison (check E1).

For the partial input `S8/L8`, prefix mode stops after row 15. The
stack is `Suffixes Mods Advs`. In the read-out, `Suffixes` adds `[LMDSF]` and
is nullable; `Mods` adds `/` and is nullable; `Advs` adds `.` and is
nullable; the bottom adds end of input. So `S8/L8` is a complete event
that may also continue, as the use case's "partial input is normal"
requires.

### 14.5 Where a FOLLOW-driven parser offers a wrong completion (C1)

Grammar: `S -> "x" A "b" | "y" A "c"`, `A -> "a" | ε`. Facts:
`first(A) = {a}`, `A` nullable, `follow(A) = {b, c}`; at `A`,
predict(0) = `{a}` and predict(1) = `{b, c}`; at `S`, `{x}` and `{y}`.
The grammar is LL(1), and `check` passes. The exact expected set after
`x` is `{a, b}`: the strings of the language that begin with `x` are
`xab` and `xb`.

Observation 1, the global prediction row for `A`: `a` predicts `A ->
"a"`; `b` and `c` predict `A -> ε`. The row holds `c`, which cannot
follow `A` after `x`.

Observation 2, the input `xc`. A strong-LL(1) parser uses that row:

| # | Position, lookahead | Stack | Step |
| --- | --- | --- | --- |
| 1 | 0, `x` | `S` | expand `S -> "x" A "b"` |
| 2 | 0, `x` | `"x" A "b"` | match `x` |
| 3 | 1, `c` | `A "b"` | the row says `A -> ε` on `c`: pop `A` |
| 4 | 1, `c` | `"b"` | `c` is not `b`: error at 1; expected read from the stack: `{b}` |

The error position is right; the expected set `{b}` misses `a`.

heald on the same input:

| # | Position, lookahead | Stack | Step |
| --- | --- | --- | --- |
| 1 | 0, `x` | `S` | expand `S -> "x" A "b"` |
| 2 | 0, `x` | `"x" A "b"` | match `x` |
| 3 | 1, `c` | `A "b"` | `c` not in `first(A)`; `A` nullable: scan; the next entry is the class `b`, which does not admit `c`: fail. Error D1 at 1, found `c`; stack unchanged |

The read-out from `A "b"`: `A` adds `{a}` and is nullable; `"b"` adds
`{b}` and stops the read-out. The expected set is `{a, b}`, the exact
set.

Observation 3, expected-next. After `x`, heald's prefix mode stops with
the stack `A "b"`, and the read-out is `{a, b}`. A completer that
offered the top symbol's FIRST and FOLLOW would offer `{a, b, c}`, and
the parser would reject `c`. After `xc`, heald answers with the
diagnostic of observation 2 in place of a set, since `xc` is an invalid
prefix.

### 14.6 JSON, with the core unchanged

The JSON grammar is test material in `test/grammars/json.ts`, written
with the public combinators and the character helpers; it needs no
change to `src/domain` or `src/features`. RFC 8259's grammar cannot be
used as written: whitespace appears on both sides of each structural
character, so two `ws` runs can meet and a space could start either,
which the LL(1) check reports as a conflict (JSON note). The grammar
below restates it so that whitespace follows each token, plus once at
the start:

```text
Text     -> WS Value
Value    -> Object | Array | String WS | Number WS
          | "t" "r" "u" "e" WS | "f" "a" "l" "s" "e" WS | "n" "u" "l" "l" WS   label "a value"
Object   -> "{" WS ObjBody
ObjBody  -> "}" WS | Member Members "}" WS
Members  -> "," WS Member Members | ε
Member   -> String WS ":" WS Value
Array    -> "[" WS ArrBody
ArrBody  -> "]" WS | Value Elems "]" WS
Elems    -> "," WS Value Elems | ε
Number   -> Minus Int Frac Exp
Minus    -> "-" | ε
Int      -> "0" | [1-9] Digits
Digits   -> [0-9] Digits | ε
Frac     -> "." [0-9] Digits | ε
Exp      -> [eE] Sign [0-9] Digits | ε
Sign     -> [+-] | ε
String   -> "\"" Chars "\""
Chars    -> Char Chars | ε
Char     -> [U+0020-U+0021 U+0023-U+005B U+005D-U+10FFFF] | "\\" Escape
Escape   -> ["\\/bfnrt] | "u" Hex Hex Hex Hex
Hex      -> [0-9A-Fa-f]
WS       -> [ \t\n\r] WS | ε                                             label "whitespace"
```

LL(1) facts (hand trace):

- `Value`'s alternatives begin with `{`, `[`, `"`, `-` or a digit, `t`,
  `f`, `n`: disjoint, and none is nullable.
- `follow(Value) = {$, ",", "}", "]"}`. `follow(Number)` adds the
  whitespace characters, so `follow(Digits)`, which also includes `.`,
  `e` and `E`, holds no digit: `Digits` predicts `[0-9]` to repeat and
  never on a digit to stop. This is how the grammar forbids `01`.
- `Frac` predicts `.` against `{e, E}` plus `follow(Number)`; `Exp`
  predicts `{e, E}` against `follow(Number)`; `Minus` predicts `-`
  against the digits; `Sign` predicts `{+, -}` against the digits.
- `ObjBody` predicts `}` against `"`; `Members` predicts `,` against
  `}`; `ArrBody` predicts `]` against `first(Value)`; `Elems` predicts
  `,` against `]`.
- `Chars` predicts the unescaped class plus `\` against `"`, and the
  unescaped class excludes U+0022 and U+005C.
- `WS` follows every token, so `follow(WS)` is everything that can
  begin or end a construct: `first(Value)`, `}`, `]`, `:`, `,`, `"` and
  `$`, and no whitespace character. `WS` predicts whitespace to repeat
  and `follow(WS)` to stop: disjoint.

Equivalence with RFC 8259 (argument, not yet checked). View a text as
tokens (structural characters, literals, numbers, strings) with runs of
whitespace between them, none inside a token outside strings. The
restated grammar's token-level rules are the RFC's: `object`, `array`,
`member` and `value` with the same parts, `number` with its optional
parts as `Minus`, `Frac`, `Exp` and `Sign`, `1*DIGIT` as `[0-9] Digits`,
`4HEXDIG` as four `Hex` with both cases (the JSON note's reading of
ABNF). So both grammars allow the same token sequences. As for
whitespace, in the RFC every two adjacent tokens include at least one structural
character (no two of number, string and literal are ever adjacent), and
each structural character has a `ws` on both sides; `JSON-text` adds
`ws` at both ends. So each gap and each end holds one or more `ws`
runs, and a concatenation of runs of `ws` is again a run. In the
restated grammar each gap and each end holds exactly one run. Both
therefore allow any run of whitespace in every gap and at both ends,
and none elsewhere. Check J2 compares the two grammars by the oracle,
which handles the ambiguous RFC grammar as written.

The trace of the input `[1,]` (positions 0 to 3):

| # | Position, lookahead | Stack, top first | Step |
| --- | --- | --- | --- |
| 1 | 0, `[` | `Text` | expand `Text -> WS Value` |
| 2 | 0, `[` | `WS Value` | `[` not in `first(WS)`, nullable: scan finds `[` in `first(Value)`; complete `WS` |
| 3 | 0, `[` | `Value` | expand `Value -> Array` |
| 4 | 0, `[` | `Array` | expand `Array -> "[" WS ArrBody` |
| 5 | 0, `[` | `"[" WS ArrBody` | match `[` |
| 6 | 1, `1` | `WS ArrBody` | scan finds `1` in `first(ArrBody)`; complete `WS` |
| 7 | 1, `1` | `ArrBody` | expand `ArrBody -> Value Elems "]" WS` |
| 8 | 1, `1` | `Value Elems "]" WS` | expand `Value -> Number WS` |
| 9 | 1, `1` | `Number WS Elems "]" WS` | expand `Number -> Minus Int Frac Exp` |
| 10 | 1, `1` | `Minus Int Frac Exp WS Elems "]" WS` | scan finds `1` in `first(Int)`; complete `Minus` |
| 11 | 1, `1` | `Int Frac Exp WS Elems "]" WS` | expand `Int -> [1-9] Digits` |
| 12 | 1, `1` | `[1-9] Digits Frac Exp WS Elems "]" WS` | match `1` |
| 13 | 2, `,` | `Digits Frac Exp WS Elems "]" WS` | scan passes `Frac`, `Exp`, `WS` (all nullable, none begins with `,`) and finds `,` in `first(Elems)`; target `Elems`; complete `Digits` |
| 14 to 16 | 2, `,` | `Frac ...`, `Exp ...`, `WS ...` | target set: complete `Frac`, `Exp`, `WS`, no scan |
| 17 | 2, `,` | `Elems "]" WS` | expand `Elems -> "," WS Value Elems` |
| 18 | 2, `,` | `"," WS Value Elems "]" WS` | match `,` |
| 19 | 3, `]` | `WS Value Elems "]" WS` | `]` not in `first(WS)`; scan: `Value` does not begin with `]` and is not nullable: fail. Error D1 at 3, found `]` |

In the read-out, `WS` adds the label "whitespace" and is nullable;
`Value` adds the label "a value" and stops the read-out. The rendered
message is `line 1, column 4: unexpected "]"; expected whitespace or a
value`. Expected-next after
`[1,` stops after row 18 and reads the same items from the same stack.

The text `"\uDEAD"`, eight code points (a quotation mark, the six
characters of the escape, a quotation mark), is accepted: `Char -> "\\"
Escape`, `Escape -> "u" Hex Hex Hex Hex`, and `D`, `E`, `A`, `D` are
hexadecimal digits. Its value is the one-unit JavaScript string
`"\uDEAD"`, as `JSON.parse` gives (check J3). A byte order mark at the
start is not skipped: RFC 8259 section 8.1 lets a parser ignore it, but
heald does not alter input (skill `exact-and-total`, rule 3); a caller
who wants to skip it does so explicitly. Agreement with `JSON.parse` is
required on well-formed UTF-16 input only (C9; 14.7).

### 14.7 An input with an unpaired surrogate

Input: the JavaScript string `'["a' + '\uD800' + '"]'`, against the JSON
grammar. UTF-16 units: `[` at 0, `"` at 1, `a` at 2, U+D800 at 3, `"` at
4, `]` at 5.

| # | Position, lookahead | Stack, top first | Step |
| --- | --- | --- | --- |
| 1 to 5 | 0, `[` | as in 14.6 | expand `Text`, complete `WS`, expand `Value`, `Array`, match `[` |
| 6 | 1, `"` | `WS ArrBody` | scan finds `"` in `first(ArrBody)`; complete `WS` |
| 7 to 9 | 1, `"` | `ArrBody ...` | expand `ArrBody -> Value Elems "]" WS`, `Value -> String WS`, `String -> "\"" Chars "\""` |
| 10 | 1, `"` | `"\"" Chars "\"" WS Elems "]" WS` | match `"` |
| 11 to 13 | 2, `a` | `Chars ...` | expand `Chars -> Char Chars`, `Char -> [unescaped]`, match `a` |
| 14 | 3, ? | `Chars "\"" WS Elems "]" WS` | the parser asks for the lookahead at offset 3; the decoder reads U+D800, a high surrogate, and the next unit is U+0022, not a low surrogate: D4 |

The result is `MalformedText` at offset 3, `utf16Offset` 3, line 1, column 4,
unit U+D800. Bun's `JSON.parse` accepts this string (JSON note); heald
refuses it, and check J4 tests the refusal on its own, apart from the
`JSON.parse` comparison.

Error precedence in both orders (owner ruling 13), with the same
grammar:

- `'[x' + '\uD800'`: row 6 asks for offset 1 and gets `x`; `WS` is
  nullable and the scan finds that `ArrBody` cannot begin with `x`: D1
  at offset 1. The surrogate at offset 2 is never decoded.
- `'[' + '\uD800' + 'x'`: row 6 asks for offset 1, and the decoder
  reports D4 at offset 1.

### 14.8 A growing nullable tail

Grammar: `S -> "a" S A | ε`, `A -> ε`. Facts: `first(S) = {a}`, `S` and
`A` nullable, `first(A)` empty, `follow(S) = follow(A) = {$}`; at `S`,
predict(0) = `{a}` and predict(1) = `{$}`. `check` passes.

Input `aaa`:

| # | Position, lookahead | Stack, top first | Step |
| --- | --- | --- | --- |
| 1 | 0, `a` | `S` | expand `S -> "a" S A` |
| 2 | 0, `a` | `"a" S A` | match |
| 3 | 1, `a` | `S A` | expand |
| 4 | 1, `a` | `"a" S A A` | match |
| 5 | 2, `a` | `S A A` | expand |
| 6 | 2, `a` | `"a" S A A A` | match |
| 7 | 3, `$` | `S A A A` | `S` is nullable and `first(S)` lacks `$`: scan passes three `A` (nullable, empty FIRST) and reaches the bottom with `$`; target the bottom; complete `S` |
| 8 to 10 | 3, `$` | `A A A`, `A A`, `A` | target set: complete each `A`, no scan |
| 11 | 3, `$` | empty | accept |

For `aⁿ` the scan visits `n` entries once and there are `n + 1`
completions, so the work is linear. A parser that scanned before each completion would
visit `n + (n - 1) + ... + 1` entries.
## 15. Claims and their checks

This section lists every claim the design makes about a procedure,
with the proof or test that would show it and an example that separates
it from its nearest weaker or stronger variant. The labels follow C10.
"run (hand trace)" means the check was worked by hand in this document.
"proposed (Tn)" means the named tranche of section 17 builds the check,
which then runs in `bun run verify`. "reviewer" means an independent
reviewer runs it once the design and the oracle's output exist. No
executable check has run.

### 15.1 Claims ledger

| # | Claim | Backing | Separating example | Label |
| --- | --- | --- | --- | --- |
| 1 | The lowering preserves derivations and values | G2; K10 | dropping the last alternative of `oneOf(a, b, c)` keeps every check that reads only the lowered form green, and fails K10 | proposed (T04, P-a) |
| 2 | Nullable, productive and reachable are exact | A1, A2, A2r; K4 | stopping after one round misses `L` in 14.2 (round 2) | run (hand trace 14.2); proposed (T04, P-b) |
| 3 | FIRST is complete, and sound on productive grammars | A3, A4, A3n; K5 | dropping terminals reached through a nullable prefix: `S -> A b`, `A -> ε \| a` loses `b` from `first(S)`; and `S -> a D`, `D -> b D` separates syntactic from language FIRST | run (14.2); proposed (T04, P-b) |
| 4 | FOLLOW meets its context specification on productive grammars | A5; K6 | omitting the inherited part loses `)` from `follow(L/0/0)` in 14.2 | run (14.2); proposed (T04, P-c) |
| 5 | The rounds stop within `L + 1` | 6.5; part of A1 to A7 | a loop with no bound fails review; a bound of `L - 1` rounds fails on a chain of references `N1 -> N2`, ..., `N(k-1) -> Nk`, `Nk -> "a"`, whose FIRST reaches `N1` only in the last round; K4 includes such a chain | proposed (T04) |
| 6 | Left recursion is found exactly, with real cycles | A6, A6s, A6c; K8 | a detector that looks only at the first symbol misses `S -> A S x \| y`, `A -> ε` | proposed (T04, P-d) |
| 7 | `check` accepts exactly the admissible grammars | H1; K7 | accepts `S -> a R`, `R -> ε \| b` (a check that refused it would be sound only by refusing too much); refuses `S -> a \| a b` | run (6.6, 8.3); proposed (T04, P-d) |
| 8 | Each refusal is true, and each stage reports completely | H2, H2c, H2n, H2l; K7, K9 | `oneOf(pure(1), pure(2))` must conflict on end of input with no shared terminal; a check comparing only FIRST sets misses it | proposed (T04, P-d) |
| 9 | The LL(1) check is decidable, sufficient for unambiguity and not necessary | 6.6; U1; K7 | `S -> a \| a b`: unambiguous and refused | run (6.6); proposed (P-e) |
| 10 | Factoring hints appear only for a first/first conflict whose alternatives both begin with one symbol that cannot match the empty input | H3, H3k; K15 | alternatives beginning with rules `a` and `b` that both start with `1`: no hint. With `A = pure(unit)`, `zipRight(ref(A), pure(1))` against `zipRight(ref(A), pure(2))`: both begin with `ref(A)`, the conflict is on end of input, and no hint is offered; a hint test of "same symbol" alone would offer `ref(A)` | run (14.1, 6.8); proposed (T04) |
| 11 | The parser is sound and complete, with the value of the unique derivation | P2, P3, U1; K11 | a recognizer yielding one value for every input passes membership tests and fails value checks | proposed (T06, P-f) |
| 12 | The parser never exhausts its fuel `4 · L · n + 2` | P1; K12, K17 | on a left-recursive grammar such as `S -> S a \| b`, a predictive parser would expand `S` forever; `check` refuses it (R6), and P1 assumes `check` passed | run (14.8); proposed (T06, P-f) |
| 13 | The first error is at the end of the longest viable prefix, with that prefix's exact expected set | P4, P4k; K16, E2 | on `xc` in 14.5, a strong-LL(1) parser reports position 1 with `{b}` | run (14.5); proposed (T06, P-g) |
| 14 | Unexpected end and trailing input are their own diagnostics with positions | P4k; K16 | `S -> a` on the empty input: D2 at 0 expecting `a`; on `aa`: D3 at 1 | proposed (T06) |
| 15 | Expected-next is exact | P5, P5v; E1 to E4 | after `x` in 14.5: `{a, b}`; FOLLOW of the top symbol offers `c` | run (14.4, 14.5); proposed (T07, P-g) |
| 16 | Expected-next offers end of input and continuations at a complete prefix | P5; E3 | `S -> a R`, `R -> ε \| b` after `a`: `{b}` and end | run (8.3); proposed (T07) |
| 17 | Items denote exactly the expected set; a label never stands for a terminal that cannot come next | P5i, A7; E5 | label "a base number" after `S8/L8LM.1-` stands for `{2, 3}` and not `1` | run (14.4); proposed (T07) |
| 18 | Branches with no finite string contribute nothing | 6.2 (refused), P5 on admissible grammars; E6 | `S -> a D \| a b`, `D -> b D` is refused; the oracle on it offers `b` after `a` from the productive branch alone | proposed (T04, T07) |
| 19 | The laws hold at the observation boundary | L1 to L16; K13 | L7: in a PEG, `oneOf(a, ab)` and `oneOf(ab, a)` differ on `ab`; comparing internal trees would wrongly fail L1, and comparing languages alone would miss a lost value | proposed (T09, P-h) |
| 20 | The core works on a non-character alphabet, and equal-but-distinct tokens behave as 5.3 says | K3; D1 (payloads) | a `map` that sees the representative `num1` on input `num2` | proposed (T03, T04, T06) |
| 21 | Parsing is linear for a fixed grammar, and stack safe | 7.6, 7.7; K12, J5 | `S -> a S A \| ε`, `A -> ε` on `aⁿ`; JSON nested 1,000,000 deep | run (14.8, argument); proposed (T06, T10) |
| 22 | Repetition always consumes input | 7.7; K8 | `many(optional(x))` is refused, as left recursion and as a conflict | run (6.7); proposed (T04) |
| 23 | Unpaired surrogates are refused with D4 at their position | 9.3; F1, F4 | a decoder that yields U+FFFD passes every test of well-formed input and fails F1 | run (14.7); proposed (T08) |
| 24 | Error precedence follows reading order | 9.3; F4 | `S -> a` on `x` then a lone surrogate gives D1; on the reverse, D4 | run (9.3, 14.7); proposed (T08) |
| 25 | Positions count as 9.2 says | F2, F3 | `\r\n` counted as two breaks puts `b` of 9.2 on line 3 | run (9.2); proposed (T08) |
| 26 | The restated JSON grammar is LL(1) and accepts what RFC 8259 accepts | 14.6 (argument); J1, J2, J3 | the RFC grammar as written conflicts on whitespace; a grammar that rejects `"\uDEAD"` fails J3 | run (14.6, argument); proposed (T10); reviewer |
| 27 | `JSON.parse` agreement holds on well-formed UTF-16 only | 14.6, 14.7; J3, J4 | a differential test expecting heald to accept a raw unpaired surrogate | proposed (T10) |
| 28 | The Retrosheet examples behave as section 14 says | T1 | a fixture that offers `1` after `S8/L8LM.1-` | run (14.1, 14.3, 14.4); proposed (T10) |
| 29 | The TypeScript agrees with Lean on families E and R | D1 | a TypeScript FIRST that drops a terminal reached through a nullable prefix (planted defect M3) | proposed (T05 onward) |
| 30 | The correspondence gate fails on a missing, extra, stale or empty inventory | Q1 | a table that omits `Heald.follow`, or keeps an old digest | proposed (T07) |
| 31 | The oracle loses no negative answer within its bound, and reaches continuations past it | 11.6; O1, O2, O3 | `S -> a b c` with inputs up to length 2; `label(many(a))` on `aaaaa`, which a search cut at depth 6 would miss | run (11.6, argument); proposed (T04) |
| 32 | Expected-next offers only kinds that real tokens have | P5t, G4; K3 | the unit-type grammar of 5.3, whose class `{b}` no token realizes | proposed (T03, P-g) |
| 33 | Typed references need no cast | 5.2; T03's compile check | a rule body of the wrong type fails to compile | proposed (T03) |
| 34 | Reachability and FOLLOW match their specifications on closed lowered forms. Every checked grammar's lowered form is closed | A2r, A5, G3c, H1c; K4c | the start `star f X` with no node `X`: well formed, productive, `X` reachable in Mathlib's sense with end of input after it, absent from both tables | proposed (T04, P-b, P-c, P-d) |
| 35 | A reference is resolved only against the rule set that built it | 5.2; H1, H2 with R8; K18 | a reference to `x` from a set where `x` is `pure(0)`, placed in a set where `x` matches `a`: refused with R8; without the refusal, `check` passes and `parse` on `a` ends in D5 (M50) | proposed (T03, T04) |
| 36 | `check` builds at most `L · (L + 1)` empty-tree nodes | 6.9; K14b | `A₀ -> ε`, `Aᵢ -> Aᵢ₋₁ Aᵢ₋₁` up to `A₂₀`: about four million tree nodes when each child is rebuilt (M16b), 61 when shared | proposed (T04) |
| 37 | For a grammar and input built through heald's public API, when no other code mutates heald's objects or the JavaScript built-ins it uses, D5 is never produced; P1 proves this for the model. Within that boundary, an alias the caller kept to the record or list it passed in cannot change a checked grammar's rules, lowered form or tables, because each builder keeps its own snapshot and heald never writes to its objects. In-process tampering (patched built-ins, `Proxy` wrapping, reflection on heald's objects) is a stated assumption, which heald does not guarantee against; the private field `#rules`, the freezing of heald's objects, and `makeChecked`'s deep freeze are defense in depth. User-supplied data stays under the purity assumption of 5.6 | 5.2 ("Rule snapshots"), 6, 7.4; P1, P1p; K17, K20 | the guarantee: `start = ref("x")`, `x = as(token(a), 1)`, then `x = pure(0)` through a kept alias after `check`; `parse` on `a` still yields 1, and a builder that keeps the returned record (M73) or the caller's pairs (M74) ends in D5. Defense in depth, outside the claim: `Reflect.set(ruleSet, "rules", …)`, or `Reflect.set` on the `Checked`'s `source`, its node list or its FIRST table, or on a cursor's `bound`; each assignment fails, and a public `rules` field (M76), a `Checked` frozen only at the top (M78) or an unfrozen cursor (M79) ends in D5 or a syntax error | proposed (T03, T04, T06) |
| 38 | No caller can supply a cursor or its `bound`: heald builds every cursor from the array or string passed to `parse`, `expectedNext`, `Text.parse` or `Text.expectedAfter`, with `bound ≥ n`, and exports no cursor constructor or type, so the fuel `4 · L · bound + 2` is at least `fuelFor` for every input and P1f applies | 7.4, 12; P1f; K17, K21 | a facade that re-exports `fromArray` (M80) or a public `parse` that takes a `Cursor` (M81) fails K21; under M81 a caller could pass a hand-built cursor with `bound = 0` over the input `a`, which would get fuel 2 and end in D5 | proposed (T03, T08, T09) |

### 15.2 Property-based, bounded exhaustive and differential tests

| Check | Kind | What it compares | Tranche |
| --- | --- | --- | --- |
| K1 | unit | each derived combinator against its definition in 5.1 | T03 |
| K2 | property | code point range algebra against a bit set over a reduced universe (U+0000 to U+012C, and U+D7F0 to U+E010 around the surrogates) | T08 |
| K3 | property | the laws of 5.3 for `kinds` and `representatives`, including `witness` and `kindOf(sample(k)) = k`; the three equal-but-distinct token facts of 5.3; a conflict's witness is a terminal both alternatives predict | T03, T04, T06 |
| K4 to K6 | bounded exhaustive | nullable, productive, reachable, FIRST against the oracle on families E and R; FOLLOW in one direction: every follower seen in an oracle derivation of a member up to length 5, end of input included, is in `follow(n)` (the other direction rests on A5 and D1) | T04 |
| K7 | bounded exhaustive | on every grammar of family E that `check` accepts, the source oracle finds at most one tree per enumerated input (U1, bounded); on every conflict reported, the oracle confirms each shared lookahead is predicted by both alternatives (the culprit check of the skill `adversarial-procedure-review`, section 7) | T04 |
| K8 | bounded exhaustive | every reported cycle is a chain of left calls, checked edge by edge with the oracle's nullable; accepted grammars never exhaust fuel | T04 |
| K4c | unit | closedness. The source grammar whose start rule is `many(ref("X"))` with no rule `X` is refused with exactly `[UndefinedRule("X", ⟨start, [0]⟩)]`, so stage 2 never sees a lowered form that is not closed. On every grammar of families E and R that passes `check`, every node named on a right-hand side, and the start, has a row in each table (H1c). The Lean side has the matching negative control in `Heald/Examples.lean` (10.8) | T04 |
| K9 | unit (catalog) | one grammar per refusal R1 to R8, with its rendered message | T04, T08 |
| K10 | bounded exhaustive | the source-level interpreter against the lowered pipeline: membership, then trees with their values | T04, T06 |
| K11 | bounded exhaustive | parse results and values against the source oracle | T06 |
| K12 | step and read count | on `S -> a S A \| ε`, `A -> ε` and on `S -> a A S B \| ε`, `A -> ε`, `B -> ε`, for `n` = 10, 100, ..., 100,000: steps stay within `4 · L · n + 2`, and the symbol stack's `uncons` calls, counted by a test-only `StackOps` (7.6), stay within `3 + 10 · L · n` | T06 |
| K13 | property | the laws L1 to L16 on TypeScript grammars, compared at the observation boundary of C12 whether or not either side passes `check`: for each law instance and each input of length at most 4 over its kinds, the set of successful values that the source-level interpreter (11.6, item 3) finds on each side must be equal. The interpreter enumerates every derivation tree, which is complete for grammars without left recursion, since a tree of such a grammar never repeats a pair (node, span) on a path and so has height at most `L · (m + 1)`; law instances whose grammar has left recursion are skipped and counted. Two derivations with different internal trees and the same value count once, so the map identity law passes; a rewrite that keeps the language and loses a value on a refused, ambiguous grammar fails. When a side passes `check`, its `parse` result must also be the one value in its set, or a failure when the set is empty | T09 |
| K14 | unit | empty completions build the unique empty tree, and `pure` values inside it reach the result | T06 |
| K14a | bounded exhaustive | the empty-tree table that `check` keeps: for every nullable node of every grammar of family E that passes `check`, and of the catalog, the entry is the one empty derivation that the source oracle finds for that node, and every other node's entry is `none` | T04 |
| K14b | allocation count | on `A₀ = pure(0)`, `Aᵢ = zip(ref(Aᵢ₋₁), ref(Aᵢ₋₁))` for `i` up to 20 (`L = 61`), the distinct tree objects reachable from the table that `check` keeps, counted by a walk that visits each object once by identity, number at most `L · (L + 1)`, and those reachable from `A₂₀`'s entry number exactly 61 | T04 |
| K15 | unit | factoring hints, each with its exact conflict and hint: 14.1 (hint `{K}`); a pair beginning with different rules (no hint); a follow/follow pair (no hint); with `A = pure(unit)`, the start choice `oneOf(zipRight(ref(A), pure(1)), zipRight(ref(A), pure(2)))`, a follow/follow conflict on end of input with no hint and the message that no left-factored form exists; `oneOf(zipRight(ref(A), char("c")), zipRight(ref(A), zip(char("c"), char("d"))))`, a first/first conflict on `c` whose shared lead `ref(A)` can match the empty input: no hint | T04 |
| K16 | unit | D1, D2, D3 with positions and their full expected records, including D3 for `S -> a R`, `R -> ε` on `ax` (7.2) and for `S -> a label(R, "tail")` on `ax`, whose items are `[end]` (8.4) | T06 |
| K17 | bounded exhaustive | step counts within the fuel on families E and R; no result is ever D5; the fuel computed from the `bound` of a cursor heald built over a string with surrogate pairs, larger than `n`, gives the same result (P1f) | T06 |
| K18 | unit, through the public API | reference ownership (5.2): a first rule set `{ x: pure(0), y: map(ref("x"), (v) => v + 1) }` and a second `{ start: <the first set's ref("x")>, x: as(char("a"), 1) }`, both of value type `number`. `check` on the second returns exactly `[ForeignReference("x", ⟨start, []⟩)]`. In the variant whose `start` is the first set's `y` body, `map(<the first set's ref("x")>, (v) => v + 1)`, the reference is the `map` node's child, and `check` returns exactly `[ForeignReference("x", ⟨start, [0]⟩)]`. No input gives D5 on any grammar that passes `check`, here or in families E and R | T03 (owners), T04 (`check`), T06 (the D5 half) |
| K19 | unit | each helper of the correspondence inventory (the Domain helpers and `src/features/support.ts`) on the lowered form of 14.2 and on `S -> a R`, `R -> ε \| b`, against results written by hand from its Lean definition in 10.5 and 10.7 | T04, T06 |
| K20 | unit, through the Domain builders | rule snapshots (5.2): the rule set `start = ref("x")`, `x = as(token(a), 1)` over the structured test alphabet, with an alias kept to what `build` returned. The guarantee: record case: assign `x = pure(0)` through the alias after `check`. List case: replace the element for `x` with `["x", pure(0)]`; in a second run, assign the grammar slot of the kept pair. Defense in depth, outside the claim (reflection is a stated assumption, 5.2): node case: `Reflect.set` on the held `as(token(a), 1)` node must return `false`. Cursor case: `Reflect.set(fromArray([a]), "bound", 0)` must return `false`. Rule-set case: `Reflect.set(ruleSet, "rules", { start: ref("x"), x: pure(0) })`, `Reflect.set` on `owner` and `start`, an own `lookup` defined on the instance, and `Reflect.set` on `lookup` of the class's prototype must each return `false`. Checked case, each attempt on a fresh `check`: `Reflect.set` on the `Checked`'s `source` (with the rule set where `x = pure(0)`), on `lowered`, on the node-list element for `x`'s root (shape `pure 0`), on the FIRST-table element for `x`'s root (the empty class) and on that pair's entry slot must each return `false`. After each attempt, `lookup("x")` returns the original node, `check` returns the same result as before, and `parse` on `a` (with the same `Checked` in the checked case) returns `Result.succeed(1)`, never D5 or a syntax error | T03 (snapshots, rule sets, cursors and `lookup`), T04 (`check`, and the checked case's `Reflect.set` results), T06 (`parse`) |
| K21 | unit and type-level, through the package entry points | cursors are internal (7.4): at runtime, no entry point exports `fromArray`, `fromString`, or a name for a cursor; at the type level (`expectTypeOf`), the input parameter of the public `parse` and `expectedNext` is exactly `ReadonlyArray<T>`, and that of `Text.parse` and `Text.expectedAfter` exactly `string` | T09 |
| E1 | bounded exhaustive | expected-next against oracle viability for every prefix of length at most 4, on families E and R | T07 |
| E2 to E6 | unit (catalog) | the cases of 15.1, rows 13, 15 to 18 | T07 |
| F1 | exhaustive | the decoder against `String.prototype.codePointAt` on all 65,536 single units and all 1,048,576 surrogate pairs, plus each lone surrogate at the start of a string, in its middle, at its end | T08 |
| F2, F3 | unit, property | the position table of 9.2; positions against a naive splitter on generated strings | T08 |
| F4 | unit | error precedence in both orders (9.3, 14.7) | T08 |
| F5, F6 | unit | rendering (9.5, 14.1); helpers and their descriptions | T08 |
| J1 | unit | the JSON grammar passes `check`; the tranche's diff leaves `src/domain` and `src/features` unchanged | T10 |
| J2 | bounded exhaustive | RFC 8259's grammar as written, decided by the oracle, against the restated grammar, on every string of length at most 6 over `[ ] { } , : " 0 1 - . e`, space and `a` | T10 |
| J3 | differential, property | heald against `JSON.parse` on generated well-formed UTF-16 texts and their one-character mutations: same accept or reject, deep-equal values; includes `"\uDEAD"` | T10 |
| J4 | unit | a raw unpaired surrogate in a string gives D4; no comparison with `JSON.parse` | T10 |
| J5 | unit | arrays nested 1,000,000 deep parse and evaluate with no stack overflow | T10 |
| T1 | unit (catalog) | every Retrosheet fact of 14.1, 14.3 and 14.4, on the whole fixture of 14.3; the first and factored drafts of `play` give equal values on `K`, `K+WP`, `K+SB2` and `S8`, read by the source interpreter | T10 |
| D1 | differential | Lean's runner against the TypeScript on families E and R: refusals, tables, parses, values, expected sets | T05 onward |
| O1 | bounded exhaustive | the span oracle against a brute-force top-down search over derivation trees, on grammars of family E with at most three constructors per rule and inputs of length at most 3. The search's height limit is `L · (m + 1)` for `L` lowered nodes and an input of length `m`, which makes its negatives conclusive: in a derivation of a span with the fewest nodes, no root-to-leaf path repeats a pair (node, span), since replacing the subtree at the upper occurrence by the one at the lower would give a smaller derivation of the same span; the spans along a path are nested, so at most `m + 1` of them are distinct, each with at most `L` nodes. So any span that has a derivation has one within the limit, and both answers of the search are exact (argument, checked by the search agreeing with the oracle on the hand catalog). For `label(many(a))` on `aaaaa` (`L = 3`, `m = 5`) the limit is 18, above the 7 levels that derivation needs | T04 |
| O2 | unit | the separating case of 11.6 | T04 |
| O3 | bounded exhaustive | the viability recurrence of 11.6, item 2. Each positive `Pre(start, 0)` must come with a witness: the oracle extends `p` by the shortest strings of the productive symbols the recurrence used, and the span oracle must accept the result. Each member up to length `m + 3` found by enumeration must make `Pre(start, 0)` true for every one of its prefixes. A negative for a member longer than that rests on the argument in 11.6 and is recorded as such | T04 |
| Q1 | must-fail fixtures | the correspondence gate on a missing, extra or stale row, an empty inventory, a required name missing from one side, a function whose annotations and row were removed together, and a Domain function in neither the helper table nor the exclusion list (11.2) | T07 |
| Q1b | must-fail fixtures | the planted-defect coverage test (15.3) on a required function with no mutant row, and on a mutant whose catching check passes | T07 |
| Q2 | gate | the axioms report, theorem list and function inventory regenerated and compared by `bun run proofs` | T02 |

### 15.3 Planted defects

For each function in the correspondence inventory, at least one defect
is planted in a copy of the function, and a test runs the named
comparison against that copy and requires it to fail (skill
`gate-integrity`). The mutants live in `test/mutants/`. The coverage
floor is the inventory itself, which is wider than the module map's
exports. `test/mutants/coverage.test.ts` reads from
`test/correspondence/required.json` the TypeScript homes of both tables
of section 10's introduction: the Features functions, the helpers of
`src/features/support.ts` and the Domain helpers alike. The test fails
if any of them has no row below, and Q1b tests that failure. Every
"caught by" check asserts the exact expected result (the exact refusal
list, diagnostic or set), never only "refused" or "failed", because a
defect can change why a grammar is refused without changing whether it
is refused (M6). The "Tranche" column gives the first tranche in which
both the function and its catching check exist; the mutant's test
arrives in that tranche.

| # | Function | Planted defect | Caught by | Tranche |
| --- | --- | --- | --- | --- |
| M29 | `lower` | lowers the first rule's root as the start, whatever the start name | K10 on the `numbers` rule set of 5.2, whose start `list` is its second rule: the source interpreter accepts `[1]`, the lowered pipeline does not | T04 |
| M30 | `lowerExpr` | gives a `seq` node the children `n/1 n/0` while still lowering `e₁` at `n/0` | K10 on `zip(char("a"), char("b"))`: `ab` is a member of the source grammar only | T04 |
| M1 | `lowerAlts` | drops the last alternative of every `oneOf` with three or more | K10 (the oracles on the lowered form agree with it) | T04 |
| M13 | `evaluate` | builds `many` lists in reverse | K11 values | T06 |
| M14 | `evaluate` | passes the grammar's representative token to `map` | K3 | T06 |
| M2 | `nullableTable` | runs one round | K4 on 14.2 (`L` needs round 2) | T04 |
| M31 | `nullable` | returns the entry of the node's first child `n/0` when it has one | K4 on `zip(pure(0), char("a"))`: the `seq` root reported nullable | T04 |
| M32 | `seqNullable` | treats a class symbol as nullable | K4 on `char("a")` | T04 |
| M33 | `productiveTable` | starts every node as productive | K4 on `S -> a D`, `D -> b D`; K9's R4 entry | T04 |
| M34 | `productive` | returns the entry of the rule's root for every node of the rule | K4 on `oneOf(char("a"), oneOf())`: the empty choice at `S/1` reported productive | T04 |
| M8 | `seqProductive` | treats an empty class as productive | K4 on `terminal(empty)` | T04 |
| M19 | `reachableTable` | ignores the production of a `ref` node, so a rule used only through references is unreachable | K4 (reachability against the oracle); K9 catalog: the grammar of 14.2 is wrongly refused with R5 on `L` | T04 |
| M35 | `reachable` | returns `false` at the start node | K4 on `pure(0)`; K9: every catalog grammar is refused with R5 on its start rule | T04 |
| M36 | `firstTable` | folds only each node's first production | K5 on `oneOf(char("a"), char("b"))`: `b` missing from `first(S)` | T04 |
| M37 | `first` | returns the entry of the node's first child `n/0` when it has one | K5 on `zip(pure(0), char("a"))`: `first(S)` reported empty | T04 |
| M3 | `firstSeq` | ignores symbols after a nullable prefix | K5 on `S -> A b`, `A -> ε \| a`; D1 | T04 |
| M5 | `followTable` | omits end of input at the start | K9: the start rule `oneOf(pure(1), pure(2))` no longer conflicts | T04 |
| M38 | `follow` | removes end of input from the result | K6 on `S -> a`: end of input follows `S` in the member `a`, and must be in `follow(S)` | T04 |
| M4 | `followOf` | omits the inherited part | K6 on 14.2; D1 | T04 |
| M6 | `leftHeads` | looks at first symbols only, never past a nullable node | K8 on `S -> A S x \| y`, `A -> ε`, which asserts that `check` returns exactly `[LeftRecursion([S, S/0, S/0/1, S/0/1/0])]`. Asserting only "refused" would not catch it: with the cycle missed, stage 2 passes and stage 3 refuses the grammar anyway, with a first/first conflict on `y` at `S`. | T04 |
| M39 | `leftCallsOf` | reads only each node's first production | K8 on `S -> y \| A S x`, `A -> ε`, the grammar of 6.7 with its alternatives swapped: exactly `[LeftRecursion([S, S/1, S/1/1, S/1/1/0])]` | T04 |
| M40 | `leftReach` | runs one round | K8 on the grammar of 6.7, whose cycle has four nodes: exact refusal list | T04 |
| M41 | `shortestCycle` | returns the path without reversing it | K8: the exact cycle `[S, S/0, S/0/1, S/0/1/0]`, and the edge-by-edge check of each reported cycle | T04 |
| M42 | `leftCycles` | makes every node of a cyclic group a leader | K8 on the grammar of 6.7: four cycles reported where the exact list has one | T04 |
| M9 | `itemsTable` | descends into label nodes | D1 (each node's items, on family E, which has labels over non-empty classes); E5 | T05 |
| M43 | `items` | returns the items of the node's first child `n/0` when it has one | D1 on `label(char("a"), "L")`: the label node shows `{a}` in place of `L` | T05 |
| M44 | `itemsSeq` | stops after a nullable node | D1 on `S -> A b`, `A -> ε \| a` (in family E): the items of `S` lose `{b}` | T05 |
| M45 | `leads` | does not look through `label` nodes | K15 on `oneOf(label(zip(char("K"), char("x")), "kx"), zip(char("K"), char("y")))`: hint `{K}` expected, none given | T04 |
| M10 | `factorHint` | hints with the first alternative's lead whenever both alternatives have one, without comparing them | K15 on the pair beginning with different rules | T04 |
| M10b | `factorHint` | ignores whether the shared symbol can match the empty input | K15 on the two `ref(A)` cases with `A = pure(unit)`: the defect offers `ref(A)` | T04 |
| M16 | `epsilonStep` | uses `unit` for every empty tree | K14a | T04 |
| M16b | `epsilonStep` | builds each entry by recursion on the children, as an earlier draft did, instead of reading the table | K14b: the count of distinct tree objects exceeds `L · (L + 1)` | T04 |
| M46 | `epsilonTable` | runs one round | K14a on `S = ref("R")`, `R = pure(0)`: the entry of `S` stays `none` | T04 |
| M47 | `predict` | leaves out FOLLOW for a nullable production | K9: `oneOf(pure(1), pure(2))` must be refused with exactly one follow/follow conflict | T04 |
| M48 | `conflictKind` | labels every mixed pair first/follow | K9 on `oneOf(char("a"), optional(char("a")))`, whose conflict must be first/first | T04 |
| M7 | `conflictsOf` | skips follow/follow conflicts | K9; K7 | T04 |
| M50 | `check` | skips the ownership test of stage 1 | K18: the exact list `[ForeignReference("x", ⟨start, []⟩)]` | T04 |
| M20 | `scan` | fails at a nullable node instead of passing it | K11 on family E, for example `S = zip(ref("R"), many(char("b")))`, `R = oneOf(pure(0), char("a"))` on the empty input, a member: at `R` the scan must pass the nullable repetition to reach the bottom; T1 on 14.3, where `S8/L8LM.1-2` must not be rejected at `.` | T06 |
| M25 | `expand` | pushes a repetition's two nodes in the wrong order | K11: `many(char("a"))` on `aa` fails | T06 |
| M28 | `build` | records alternative 0 in every `pick` tree, whatever index `i` the `close` entry holds | K11 values: for the choice between `char("a")` mapped to 1 and `char("b")` mapped to 2, input `b` must yield 2; with the defect `seval` reads the tree as alternative 0 and yields 1. D1 also compares the trees, which differ in the `pick` index | T06 |
| M26 | `fail` | classifies by the failing row, so every failed scan gives D1 | K16: `S -> a R`, `R -> ε` on `ax` must give D3 at 1 (7.2) | T06 |
| M12 | `step` | scans before every completion (no target) | K12 on `S -> a S A \| ε`, `A -> ε` | T06 |
| M12b | `step` | records the target as the length of the stack below the found entry, measured by walking it | K12 on `S -> a A S B \| ε`, `A -> ε`, `B -> ε`: `uncons` calls grow quadratically | T06 |
| M21 | `step` | builds a closed node's children newest first | K11 values: `zip(char("a"), char("b"))` on `ab` yields `[b, a]`; D1 trees | T06 |
| M11 | `step` | completes nullable nodes on FOLLOW with no scan | E2 on 14.5 | T07 |
| M51 | `run` | returns `.stuck` in place of an error result | K16: `S -> a` on `aa` must be D3 at 1 | T06 |
| M52 | `parse` | starts with the fuel of an empty input, `fuelFor c 0` | K17: `S -> a` on `a` ends in D5 | T06 |
| M27 | `runPrefix` | one terminal late: when no token of `p` is unread, it takes one more `step` with end of input as the lookahead before returning `.reached` | E3: after `a` in `S -> a R`, `R -> ε \| b`, the stack is `[node R, close S 0 2]`; the extra step completes `R` with its empty tree (the scan finds end of input below `close S`). The stack is then `[close S 0 2]`, whose read-out is `{end}` and not `{b, end}` | T07 |
| M22 | `parsePrefix` | passes `p.dropLast` to `runPrefix`, so the last terminal of the prefix is never read | E3: after `a` in `S -> a R`, `R -> ε \| b`, the answer is the read-out of the initial stack `[node S]`, which is `{a}`, and not `{b, end}` | T07 |
| M24 | `readOut` | omits end of input at the bottom of the stack | K16: `S -> a` on `aa` must be D3 with expected `[end]`; E3 | T06 |
| M15 | `readOut` | stops at the first nullable entry | E1 on `S -> a A B c`, `A -> ε \| x`, `B -> ε \| y`, after `a` | T07 |
| M53 | `expectedNext` | answers an invalid prefix with the read-out of the stack where parsing stopped, in place of the diagnostic | E2: after `xc` in 14.5 the answer must be the diagnostic D1 at 1 | T07 |
| M54 | `blank` | omits the last node of `g.nodes` | K19: `blank` on 14.2 must list twelve rows. The analyses cannot see this defect, since each round rebuilds every row from `g.nodes`, so the check compares `blank` with its definition directly | T04 |
| M55 | `rounds` | `L - 1` in place of `L + 1` | K5 on the reference chain of claim 5 (15.1), in K4's catalog: `first(N1)` is missing its terminal | T04 |
| M56 | `iterate` | returns after the first round whatever it finds | K4 on 14.2 | T04 |
| M57 | `repeatSteps` | returns its argument without applying the step | K14a: every nullable node's entry is `none` | T04 |
| M58 | `nodeOf` (`Sym.node?`) | returns `none` for every symbol | K4: only the start is reachable; K9: 14.2 refused with R5 on `L` | T04 |
| M59 | `initialState` | starts with an empty symbol stack | K11: `S -> a` on `a` must succeed | T06 |
| M60 | `admits` | admits end of input for every class | K11 on `S -> a R`, `R -> ε \| b` with input `a`, which must succeed: the defect expands `R` toward its `pure` alternative, which has no expansion, and the parse ends in D5 | T06 |
| M61 | `countDown` | always returns `none` | K12 on `S -> a S A \| ε`, `A -> ε`: `uncons` calls grow quadratically | T06 |
| M23 | `fuelFor` | fuel `4 · L · n`, without the `+ 2` | K17: `pure(0)` on the empty input needs two steps and ends in D5 | T06 |
| M62 | `lookup` | returns the first rule of the list whatever the name | K9: the R2 grammar (a reference to an undefined rule) is not refused | T04 |
| M63 | `ids` | lists the ids in reverse order | K8: in the grammar of 6.7 the leader of the cycle's group becomes `S/0/1/0`, and the reported cycle starts there | T04 |
| M64 | `shape` | returns `none` for `ref` nodes | K11 on 14.2: `(x)` must parse; the defect leaves reference nodes with no expansion, and the parse ends in D5 | T06 |
| M65 | `shapeProductions` | numbers an `alt` node's alternatives from 1 | K9: `oneOf(pure(1), pure(2))` must conflict between alternatives 0 and 1 | T04 |
| M66 | `productions` | leaves out the productions of `star` nodes | K4: in `many(char("a"))`, the child `S/0` must be reachable | T04 |
| M67 | `unionExpected` | keeps only the first argument's items | K16 on `S -> a label(R, "tail")`, `R -> ε`, input `ax`: the expected items must be `[end]`, and the defect gives `[]` | T06 |
| M68 | `valueAt` | returns the default for every node | K4 on 14.2 | T04 |
| M69 | `nullableOf` | always `false` | K11 on `S -> a R`, `R -> ε \| b` with input `a` | T06 |
| M70 | `firstOf` | always the empty class | K11: `S -> a` on `a` | T06 |
| M71 | `itemsOf` | always `[]` | K16: `S -> a` on `b` must be D1 with the expected items `[{a}]` | T06 |
| M72 | `epsilonOf` | always `none` | K17: `S -> a R`, `R -> ε \| b` on `a` ends in D5 | T06 |
| M17 | decoder | yields U+FFFD for a lone surrogate | F1 | T08 |
| M18 | positions | counts `\r\n` as two breaks | F2 | T08 |
| M73 | `Rules.define` (the `RecordRules` constructor) | keeps the record `build` returns in place of the frozen snapshot | K20 record case: after `x = pure(0)` through the alias, `lookup("x")` returns the `pure(0)` node, and `parse` on `a` ends in D5 where `Result.succeed(1)` is required | T03 (`lookup`), T06 (`parse`) |
| M74 | `Rules.fromList` | copies the outer list but keeps the caller's pairs | K20 list case, second run: after the kept pair's grammar slot is set to `pure(0)`, `lookup("x")` returns `pure(0)`, and `parse` on `a` ends in D5 | T03, T06 |
| M75 | the smart constructors of `src/domain/Grammar.ts` | return a node that is not frozen | K20 node case: `Reflect.set` on the held `as(token(a), 1)` node returns `true` | T03 |
| M76 | `RecordRules`; a second run plants it in `ListRules` | keeps the snapshot in a public field `rules`, with the instance left unfrozen | K20 rule-set case: `Reflect.set(ruleSet, "rules", { start: ref("x"), x: pure(0) })` returns `true`. Then `lookup("x")` returns `pure(0)`. `parse` on `a` ends in D5 where `Result.succeed(1)` is required | T03 (`lookup`), T06 (`parse`) |
| M77 | `makeChecked` | freezes nothing | K20 checked case at `source`: the assignment returns `true`, the parser builds `one(tok(a))` under the reference from the unchanged tables, evaluation reads `pure(0)` through the new source, and `parse` on `a` ends in D5 | T04 (`Reflect.set`), T06 (`parse`) |
| M78 | `makeChecked` | freezes the `Checked` object only; its lowered form and tables stay open | K20 checked case: `source` and `lowered` hold. The node-list assignment returns `true`; `parse` on `a` then ends in D5, since `expand` meets the shape `pure 0`. The FIRST-table assignment returns `true`; `parse` on `a` then ends in a syntax error | T04, T06 |
| M79 | `fromArray` | returns a cursor that is not frozen (defense in depth) | K20 cursor case: `Reflect.set(fromArray([a]), "bound", 0)` returns `true`; the internal Features `parse` on that cursor gets fuel `4 · L · 0 + 2` and ends in D5 | T03, T06 |
| M80 | `src/facade/index.ts` | re-exports `fromArray` | K21 runtime half: the export list names `fromArray` | T09 |
| M81 | the public `parse` | takes a `Cursor` in place of a `ReadonlyArray<T>` | K21 type half: the `expectTypeOf` assertion fails to compile | T09 |

The decoder and positions are Format code with no Lean counterpart, so
they are outside the inventory; their rows stay here as controls for F1
and F2. The builders, smart constructors, `makeChecked` and the
freezing functions are excluded from the inventory by name (section
10's introduction), so M73 to M79 are also controls, for K20. M80 and
M81 are controls for K21. They plant defects in the facade, which no
Lean function mirrors.

### 15.4 Hypotheses that can be met

Each theorem's hypotheses are met by a concrete grammar in
`Heald/Examples.lean` (10.8), and the TypeScript tests mirror them: the
admissible grammars of 14.1 (factored), 14.2, 14.3, 14.5, 14.6 and
14.8 pass `check`, and the theorems that assume `check G = .ok c` are
therefore about grammars that exist.

## 16. Adversarial review

This review follows the skill `adversarial-procedure-review`. The
author did it while writing the design; an independent reviewer repeats
it (16.8).

### 16.1 Claims ledger

The claims ledger is section 15.1. Every claim has a theorem, a check,
or both. The claims whose only run evidence today is an argument are
rows 21, 26 and 31, whose status reads "run (…, argument)", and the
representatives quotient of 5.3, labeled "argument, not yet checked"
where it appears.

### 16.2 Restrictions the representation adds

| Restriction | Why believed harmless | Challenge example |
| --- | --- | --- |
| LL(1) only | Owner ruling 2; the message shows a left-factored form when one exists | `S -> a \| a b`, unambiguous and refused |
| Nonproductive nodes refused | Such a branch can never be taken; it is almost always a missing base case | `S -> a \| D`, `D -> D b`: language `{a}`, refused for `D` |
| Unreachable rules refused | A rule nothing uses is dead code (open question Q1) | a helper rule defined for later use |
| Empty grammar as a whole refused | It derives nothing; a grammar for the empty language parses nothing | `oneOf()` as the start rule |
| Classes are finite sets of kinds or finite unions of ranges; the representatives instance has no complement | Kinds and code points cover the first users | "any identifier except a keyword" with the representatives instance: not expressible; with the kinds instance it is |
| Repetition is a primitive with a right-recursive lowering | `n -> ε \| m n` denotes Kleene star (L14) | `many(many(x))`: refused, since the inner `many` is nullable |
| Left recursion refused | Owner ruling 12; `chainLeft` covers operator chains | `expr -> expr "+" term \| term` must be written with `chainLeft` |
| One token of lookahead | Owner ruling 2 | `S -> "a" "b" \| "a" "c"` must be left-factored |
| Two alternatives with equal strings and different values conflict | Unambiguity is about trees (U1) | `oneOf(as(char("a"), 1), as(char("a"), 2))` |
| User functions assumed pure and total | Effect code is required to be | a `map` that throws: heald lets the exception through as a defect |
| Values of shared empty trees are recomputed | Keeps the evaluator free of casts | a contrived grammar with a large empty tree evaluates slowly (7.6, factor `E`) |
| Columns count code points | Owner ruling 10 (open question Q4 for editors) | an editor using UTF-16 columns must read `utf16Offset` |
| Input is a whole JavaScript string | Owner's non-goal: streaming | a 10 MB file is read whole |
| Fuel saturates at `Number.MAX_SAFE_INTEGER` in TypeScript | Unreachable in practice | none constructible within memory |
| A byte order mark is not skipped | No silent alteration of input | JSON text beginning with U+FEFF is refused at offset 0 |

### 16.3 Soundness pass

This pass starts from the rules and looks for a grammar or input that
passes the checks and breaks a claim. Each attempt was worked by hand.

| Attempt | Result |
| --- | --- |
| Hide left recursion behind a nullable prefix: `S -> A S x \| y`, `A -> ε` | `S`'s sequence node left-calls `S` past `A`: R6 |
| Repeat a nullable grammar: `many(optional(x))` | R6 (the star node left-calls itself) and R7 (follow/follow at the star) |
| Two `pure` values as alternatives | R7 on end of input; no shared terminal |
| Overlapping classes: `oneOf(range("0", "9"), char("5"))` | R7, first/first, shared `{5}` |
| Equal-but-distinct tokens in two alternatives | R7 on their kind (C15) |
| A label around one alternative to hide a conflict | Labels are unary nodes; the conflict is unchanged |
| A conflict reachable only through a nonproductive branch | R4 first; stage 3 never runs on it |
| A conflict in an unreachable rule | R5 first |
| An expected set after a prefix that ends inside a label | The label node is expanded; its remaining entries show their own items (8.4); E5 |
| Wrong empty completion before an error (14.5) | The scan refuses it; the stack is unchanged at the error |
| A long nullable tail (14.8) | one scan, linear |
| Trailing input after a complete parse | D3 with its position |
| An empty input for a grammar that needs input | D2 at position 0 |
| A grammar whose empty tree is large | Correct, slower evaluation; recorded as factor `E` (7.6). `check` itself builds the tree shared, at most `L · (L + 1)` nodes (6.9, K14b) |
| A reference built by one rule set, placed in another whose rule of that name differs | R8 at stage 1 (5.2, K18) |
| A lowered form with a node on a right-hand side that no rule defines | Never reaches stage 2: R2 or R3 first, and every kept lowering is closed (G3c, H1c, K4c) |
| Two alternatives that begin with the same reference to a rule matching only the empty input | Conflict reported with no factoring hint (6.8, H3, K15) |

No attempt broke a claim. The attempts that found something while the
design was written are in 16.7.

### 16.4 Completeness pass

This pass starts from valid constructions, built by hand from the
semantics, and checks that heald accepts them.

| Construction | Result |
| --- | --- |
| `S -> a R`, `R -> ε \| b` | passes: `{end}` against `{b}` |
| The C1 grammar of 14.5 | passes |
| The factored Retrosheet grammar of 14.1 and the event grammar of 14.3 | pass |
| The recursive grammar of 14.2 | passes |
| JSON restated (14.6) | passes |
| `chainLeft(term, oneOf(char("+"), char("-")))` | passes when nothing that may follow the chain begins with `+` or `-`: the repetition predicts `{+, -}` to repeat and its FOLLOW set to stop |
| `sepBy(item, char(","))` followed by `char(";")` | passes |
| An optional at the end of the start rule | passes: the empty alternative predicts end of input |
| Labels around a nullable grammar | passes; the label stands for the FIRST class, and end comes from the read-out past it |
| Arrays nested a million deep | parses (stack safety, 7.7) |
| The empty-language grammar `oneOf()` | refused (R4); recorded as a restriction in 16.2 |

### 16.5 Distinguishing examples

The distinguishing examples are the "separating example" column of
15.1. Each claim has one or more, and none of them is a motivating
example on which the variants agree.

### 16.6 The oracle

The oracle is defined in 11.6. Its grammar families and bounds are in
11.5, fixed before any run. It has no results yet, since T04 builds it.
Check O1 compares it with a brute-force enumeration of derivation trees
on inputs small enough for both, as the skill requires before a fast
search's "none found" can be trusted.

### 16.7 What was run, what it found and what changed

Nothing was executed (C16). The hand traces and the soundness pass,
worked while writing, found the following problems, and the design
changed for each:

1. FOLLOW-driven empty completion makes expected sets wrong at an error
   (14.5). Changed: the viability scan before every empty completion
   (7.3).
2. Scanning before every empty completion is quadratic on a nullable
   tail (14.8). Changed: the target, so that one scan serves every
   completion above it.
3. Syntactic FIRST differs from language FIRST on nonproductive
   grammars, and conflicts computed on it could be false statements
   about the language. Changed: staged `check`, with stage 3 run only
   on productive, reachable grammars free of left recursion (6.8).
4. U1's proof sketch needs `follow(n)` non-empty for every node, so
   that two nullable alternatives always conflict. Changed: reachability
   joined `Admissible`, and unreachable rules are refused (Q1).
5. Precomputing the values of empty trees would need a cast in the
   TypeScript (5.4). Changed: values are computed on every occurrence,
   and the cost model includes the factor `E` (7.6).
6. Code point classes and generic equality do not give Mathlib a finite
   rule set directly. Changed: the Lean model ranges over kinds, with
   the representatives quotient stated as a restriction (5.3).
7. An expected set read from a label that has already consumed input
   would offer terminals that cannot come next. Changed: a label stands
   for its node only while the node is unexpanded (8.4).

The first review of the design (`mxmhoyrj-kup0ki`) found these, each
checked by hand against the semantics before the design changed:

8. Kind-level exactness does not give token-level exactness when a
   class names a kind no token has (unit-type example, 5.3). Changed:
   the `witness` operation, the `Realized` hypothesis, G4 and P5t.
9. Classifying a failure by the step that failed gave D1 for `S -> a
   R`, `R -> ε` on `ax`, where P4k requires D3. Changed: one `fail`
   rule from the exact expected set (7.2), and label items only for a
   non-empty class (8.4).
10. A target recorded as a depth from the bottom costs a walk per scan,
    quadratic on `S -> a A S B | ε`. Changed: a count from the top
    (7.3), and K12 counts real stack reads (7.6).
11. A brute-force search cut at depth 6 cannot confirm a negative, and
    a planted defect can survive a check that asserts only "refused".
    Changed: O1's height limit with its argument, O3, and exact
    assertions for every planted defect (15.3).

The gate review `mxmj1yyp-fbjax1` found these, each checked by hand
against the definitions before the design changed:

12. A2r and A5 were false as written: a lowered form whose start is
    `star f X` with no node `X` is well formed and productive, `X` is
    reachable and followed by end of input in Mathlib's sense, and both
    tables lack a row for it. Changed: `Lowered.Closed` is a hypothesis
    of A2r and A5. Theorems G3c and H1c are new, as are the negative
    control of 10.8 and check K4c. The other Statement blocks were rechecked for the
    same hole, a hypothesis set that admits an undefined node. G1, G1L,
    G2, G4, A1, A2, A3, A4, A6, A6s, A6c, A7, H3 and H3k hold without
    closedness: an undefined node has no Mathlib rule and no table row,
    so both sides are false or empty there, and it contributes nothing
    to a defined node's entry. U1 and P1 to P6 assume `Admissible G`
    or `check G = .ok c`, which give closedness through G3c and H1c;
    H1, H1l and H1c are about `check` itself, whose stage 1 refuses
    every undefined reference and start. H2c, H2n and H2l assume `NamesSound G`, which now
    includes ownership, so that stage 1 passes. G3c itself needs
    distinct names, and says why.
13. The tranche order could not pass its own gates: `check` in T04
    called empty trees delivered in T06, and the correspondence gate in
    T05 required functions delivered in T06 and T07. Changed: empty
    trees in T04; the correspondence gate and the coverage test in T07;
    a tranche for every planted defect (17, 15.3).
14. A reference could be resolved against a rule set other than the one
    that built it, giving D5 after a successful `check`. Changed: owners
    and refusal R8 (5.2), in the Lean model as well, with K18 and M50.
15. The approved conflict procedure offered a factoring hint for two
    empty alternatives beginning with the same reference. Changed:
    `factorHint` requires a shared symbol that cannot match the empty
    input; H3 and the new H3k; K15 and M10b.
16. The approved empty-tree definition rebuilt each child, exponential
    in `L` during `check`, unlike the shared construction the cost
    model assumed. Changed: `epsilonStep` and `repeatSteps` (10.5), the
    cost in 6.9 and 7.6, K14b and M16b.
17. The planted-defect floor covered only the module map's exports.
    Changed: the floor is the correspondence inventory, with one or more
    mutants per function and the comparison that catches each (15.3),
    and K19 for helpers whose defects the analyses cannot see.
18. The offline Mathlib fetch needed files that T02 was to create, and
    the gate's `lake clean` was left as a stop condition. Changed: the
    coordinator stages the project files, and a `lake` shim keeps the
    dependencies through the clean, with a check of its effect (11.4).

### 16.8 For the independent reviewer

Hand the reviewer this document, the claims ledger (15.1), the
restrictions table (16.2) and, once T04 and T05 have run, the oracle's
and the differential tests' output. The reviewer's task is to find a
false statement or a missing case. Counterexamples are checked against the
semantics before anything changes, and each finding is closed by a
check that would catch it again, never by a document edit alone.

### 16.9 Open items and decision

The open items are the arguments named in 16.1, the unverified sources
listed at the start of section 19. The owner answered questions Q1,
Q2, Q4, Q5, Q6 and Q7 on 2026-12-13 (section 19). The decision: the
design is ready for the owner's review and approval.

## 17. Implementation tranches

Each tranche is small enough to converge in two corrections, passes
`bun run verify` on its own, and meets the gate demand it triggers
(C11). Proof tranches can run beside the TypeScript tranches once T02
has elaborated the statements.

| Tranche | Delivers | Gate demands met |
| --- | --- | --- |
| T02 Lean statements | `proofs/heald` from the files the coordinator staged (11.4, step 1): `lakefile.toml`, `lean-toolchain` and `lake-manifest.json`, committed unchanged, with Mathlib pinned at `v4.35.0` (commit `56a005855ea17e0b0958f73ec801ae140b0a1679`) and every package Lake resolved pinned; an intake record in `docs/dependency-intake.md` listing every manifest entry and the staging output; every Statement block of section 10 elaborated verbatim, the definitions with their bodies as written and each theorem as a named proposition (10, introduction), with any syntax-only change recorded in the dossier and any change of meaning returned to the owner; `functions.txt` listing the `@[heald_exec]` definitions; the negative controls of 10.8 that need no proof; the laws L7, L9 and L13, which need no algorithm, proved as the first theorems | Removes the proof bootstrap exception from `proofs/check.sh`; at least one theorem in `theorems.txt` and the axioms report. Before the session the coordinator stages the project and runs `lake update` and `lake exe cache get` outside the sandbox, and does not start T02 if either fails (11.4, step 1; C13, C17). The session adds the `lake` shim and its check with a must-fail fixture (11.4, steps 2 and 3), the CI step that fetches the cache (step 4), and the backlog entry for the skills repository. |
| T03 Domain | grammar data and smart constructors, rule sets with both entry points and their typed references (5.2, compiled with no cast), owners and their identity comparison (5.2, checked against the lint first), node ids, trees, refusals with all eight cases, diagnostics, internal frozen cursors with `bound` built by `fromArray` (7.4), `StackOps`, `kinds` and `representatives` with `witness`, K1, K3, and the owner half of K18 (each builder call makes a distinct owner, which every reference it builds holds); the frozen rule snapshots in the private field `#rules` of frozen `RecordRules` and `ListRules` instances, the frozen classes and prototypes, frozen nodes and owners, and `makeChecked` with its deep freeze (5.2), with the `lookup`, rule-set and cursor parts of K20 and controls M73 to M76 and M79 (`Object.freeze` and private fields checked against the lint first) | First code in `src/`: removes the TSDoc bootstrap exception from `tools/tsdoc/check.sh`, with at least one documented export; updates `docs/diagrams/layers.ts` (Domain no longer planned) and runs `bun run diagram` |
| T04 Analysis and oracle | `lower`, the nullable, productive, reachable, FIRST, FOLLOW, left-cycle and items functions, `leads`, `factorHint`, `epsilonStep`, `epsilonTable`, `predict`, `conflictKind`, `conflictsOf`, `check` (whose success branch calls `epsilonTable`), and the support helpers they use, transcribed from the approved Lean definitions; the oracle with its viability recurrence, the source interpreter, the catalog's analysis entries; K4 to K10, K4c, K14a, K14b, K15, the `check` half of K18, the `check` part of K20 with its checked case and controls M77 and M78, K19 on the analysis helpers, O1 to O3; every mutant whose tranche in 15.3 is T04 | First code in Features: `layers.ts` and the drawing |
| T05 Differential link | the wire format on both sides, with owners (11.3); the Lean runner; the generator for families E and R; the comparison in `bun run proofs`; D1 on the analysis, including each node's items; the mutants whose tranche in 15.3 is T05 | The runner builds in `proofs/heald` after the gate's clean build, against the kept dependencies (11.4) |
| T06 Parser | `parse`, `parsePrefix` and the rest of `parse.ts`, `readOut` (which `fail` calls), `evaluate`, and the support helpers they use, transcribed from the approved Lean definitions; K11, K12, K14, K16, K17, the D5 half of K18, the `parse` part of K20 with M73, M74 and M76 to M79 extended to it, K19 on the parser helpers; the mutants whose tranche in 15.3 is T06; D1 extended | none new |
| T07 Expected-next and the correspondence gate | `expectedNext`; E1 to E6; the mutants whose tranche in 15.3 is T07; D1 extended. With this tranche every function in section 10's two tables exists on both sides, so it adds the correspondence table, `required.json` (the two tables and the Domain exclusion list, whole), the gate of 11.2 with its fixtures Q1, and `test/mutants/coverage.test.ts` with its fixtures Q1b | The correspondence gate and the planted-defect coverage test start here, each with its full floor. Adding them earlier would fail them: in T04 to T06, `parse` or `expectedNext`, which the Lean inventory holds from T02, has no TypeScript side yet |
| T08 Format | decoder (`fromString`, an internal frozen cursor whose `bound` is the UTF-16 length, 7.4), positions, code point classes, helpers, rendering; F1 to F6, K2, K9's messages; M17, M18 | First code in Format: `layers.ts` and the drawing |
| T09 Facade | the public API with data-first and data-last forms, `parse` and `expectedNext` over `ReadonlyArray<T>` and `Text` over strings, each building its cursor inside and exporting none (7.4), `Testing.checkOrFail`; K13, K21 with controls M80 and M81 | First code in the facade: `layers.ts` and the drawing; package entry points |
| T10 Grammars | `test/grammars/json.ts` and `test/grammars/retrosheet.ts`; J1 to J5, T1 | none new |
| P-a to P-h, proofs | P-a: G1 to G3. P-b: A1 to A4, A3n, A2r. P-c: A5, A7. P-d: A6, H1 to H3. P-e: U1. P-f: P1 to P3. P-g: P4 to P6. P-h: L1 to L16 | each adds theorems to the inventory and the axioms report |
| T11 Dossier review | the finished proof dossier, with axioms, definitional choices and the gap, to the owner | the owner's review before any release relies on the proofs (owner ruling 14) |
| T12 Packaging | `package.json` exports, build, README; publishing needs the owner's separate OK | none new |

## 18. Later work

| Later work | What the design leaves in place |
| --- | --- |
| A separate lexer | The core is generic over `T` with a terminal algebra (5.3); a lexer produces an array of tokens, which the public `parse` takes as it takes any `ReadonlyArray<T>` (heald builds the cursor, 7.4), and the kinds instance gives their classes. No core change. A lexer that reads lazily, without first building the array, is streaming input, below. |
| Error recovery past the first error | The failure list is non-empty and holds one item in 1.0 (7.4). Panic mode on FOLLOW sets (entry 10, section 4.4.5; entry 11, sections 16.6.1 and 16.6.2, titles only) can add more; FOLLOW sets are already computed and kept. |
| An editor language-service plugin and a command-line check | `check` and its rendered refusals are the whole feedback path (guard 3); a plugin calls `Text.expectedAfter` and `check`. Reusing the parser state from the previous keystroke needs the state to be exported, which the persistent stacks make cheap. |
| Streaming input | The parser reads a cursor one terminal at a time and never looks back (7.4), so a streaming cursor fits the internal type. Cursors stay internal: a streaming entry point would be a new heald function that builds its cursor from a source the caller passes. Its length is not known in advance, so it cannot compute `bound` as `fromArray` and `fromString` do; that later work must give the fuel another sound source (for example, fuel granted per terminal read, with its own counterpart of P1f) before the no-D5 claim covers it. |
| Monadic bind | Out of scope by the vision. Grammars are data (5.4), so a bind node would be a new primitive with its own analysis; two-pass parsing is the recommended pattern. |
| Grammars beyond LL(1) | The lowered form is an ordinary context-free grammar and the trees are production-identified, so a general interpreter (Earley, entry 14) could be added beside the predictive parser without changing grammars users write (owner ruling 8). |
| Help text, syntax diagrams, test generation (`docs/use-cases.md`) | The grammar is inspectable data; the oracle's random derivation already generates members. |

## 19. Questions for the owner, answered

The design marks these sources unverified, and no decision rests on
them: Tarjan's algorithm (provenance row 6); the content of entry 10's
sections and of entry 11's sections 8.2.3, 8.2.4, 16.6.1 to 16.6.3
(titles only); the unambiguity wording attributed to entry 10, section
4.4.3 (NOT FOUND); the textbook theorem (Hopcroft et al., Theorem 9.20)
that entry 9 mentions and did not see; `docs/prior-art.md`'s from-memory entries
(uu-parsinglib, optparse-applicative, regex-applicative, parsec,
megaparsec, PureScript `parsing`, Hutton and Meijer 1998), mentioned
nowhere as evidence; Chevrotain's "content assist" (`docs/prior-art.md`
checked its version and none of its features); whether Effect 4.2.1 has
`Iterable.unfold` and a property-testing module; whether the vendored
lint rules allow `===` on owner objects (5.2); which packages a bare
`lake clean` cleans (since checked: all of them, 11.4); and how
`lake update` and `lake exe cache get` behave under Lean v4.35.0, which
the coordinator observes while staging (11.4).

The owner answered every question below on 2026-12-13, each with the
recommended option, so none is open:

| # | Owner's answer |
| --- | --- |
| Q1 | (a): `check` refuses unreachable rules with R5. |
| Q2 | (a): `many` is a primitive, lowered to `n -> ε \| m n`. |
| Q4 | (a): a column counts code points, with `utf16Offset` beside it. The owner asked how Vim counts; Vim's `charcol()` counts characters, the same unit, while `col()` counts UTF-8 bytes and `virtcol()` screen cells, which an editor derives from the offset. |
| Q5 | (a): `check` reports by stage. |
| Q6 | (a): the differential check runs at the end of `bun run proofs`. |
| Q7 | (a): the `proofs/bin/lake` shim keeps `.lake/packages` through the clean. A bare `lake clean` does delete dependency builds (11.4), so the shim is needed. The coordinator asked the skills repository for a root-only clean in `check-axioms.sh`; the shim comes out when that release is vendored. |

The questions as they were put, for the record:

| # | Question | Options | Recommendation |
| --- | --- | --- | --- |
| Q1 | Refuse unreachable rules? | (a) refuse with R5; (b) ignore them, analyzing only what the start reaches | (a): a rule nothing uses is a likely mistake. U1 and the FOLLOW convention are also simpler when every node is reachable. |
| Q2 | Make repetition a primitive? The input domain lists recursion through named references only. | (a) a `Many` primitive lowered to `n -> ε \| m n`; (b) no primitive: authors write a named rule for every repetition | (a): a combinator cannot invent a stable rule name, and the lowering brings in no new theory (5.1) |
| Q4 | What does a column count? | (a) code points, with `utf16Offset` beside it; (b) UTF-16 code units, which editors such as VS Code use | (a): owner ruling 10 makes characters code points, and editors get `utf16Offset` |
| Q5 | Report refusals by stage? | (a) stages: naming, then structure, then conflicts, each only after the last is clean; (b) everything at once, with conflicts computed on syntactic sets that may not be facts about the language | (a): every reported refusal is then a true statement (theorem H2); an author may need two rounds of fixes |
| Q6 | Where does the differential check run? | (a) at the end of `bun run proofs`; (b) a new `bun run differential` in `verify` only | (a): it needs the proof gate's build, and handoffs must pass `bun run proofs` |
| Q7 | How does the proof gate's clean build treat Mathlib? The vendored `check-axioms.sh` runs a bare `lake clean`, which may delete Mathlib's fetched build (11.4) | (a) a `proofs/bin/lake` shim, like the existing `mktemp` shim, that keeps `.lake/packages` through the clean. heald is rebuilt from source on every run. Mathlib is used as its own cache supplied it, as in a fresh CI checkout. (b) Let the clean delete Mathlib's build, so that every `bun run proofs` rebuilds Mathlib from source, which takes hours. (c) Wait for the skills repository to give `check-axioms.sh` a root-only clean. T02 waits until then | (a): heald's own build stays clean. The axioms report still lists every axiom that a Mathlib lemma heald uses depends on. The shim narrows what the vendored script cleans, so it needs the owner's yes; it comes out when (c) arrives by re-vendoring |

One question has been settled since the first draft: whether approving
section 10 covers the executable functions' bodies (the former Q3).
Coordinator ruling R4 (2026-12-13) took the stricter option: every
executable function a theorem or the TypeScript correspondence attaches
to appears with its complete definition in a Statement block (10.3,
10.5, 10.7), so the owner's approval covers the definitions too, and
the theorems are stated against them. The numbering of the remaining
questions is kept so that earlier references stay valid.

In two places the rulings seemed to conflict. The design follows them
as written:

- C10 asks for the commands and results of the author's scratch runs;
  C16 says T01 runs no executable checks. The design follows C16: its
  evidence is hand traces (16.7).
- The task calls `"\uDEAD"` a six-character string; as a JSON text with
  its quotation marks it is eight code points. Section 14.6 says both.
