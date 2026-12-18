# T08a: code points, code point classes and the character helpers

## Task

Write the first three Format modules: Unicode scalar values with the
UTF-16 decoding step, code point classes with their terminal algebra,
and the character helpers that build grammars from text. They are the
first part of tranche T08 (design, section 17). The owner approved on
2026-12-18 splitting T08 in three: this task; T08b, the string cursor and
positions; and rendering diagnostics as text, after T06, since it renders
what `check` and the parser produce. This is the first code in Format, so
`docs/diagrams/layers.ts` marks Format as no longer planned, and `bun run
diagram` redraws `docs/diagrams/layers.svg`.

Read AGENTS.md; the design (`docs/plans/2026-12-13-heald-design.md`),
section 5.3 on terminal algebras, section 9 on the character instance,
the module map in section 12, provenance rows 10 and 11 in section 13,
and checks K2 and F1 with planted defect M17 in section 15;
`src/domain/TerminalAlgebra.ts`, `src/domain/Grammar.ts`,
`src/domain/Natural.ts` and `test/support/source.ts` as they stand; and
the skills `effect-v4`, `readable-functional-code`, `exact-and-total`,
`decision-core-architecture` and `test-first`.

### What the coordinator tried on 2026-12-18

A prototype of all three modules was written in a scratch copy. It
passed `tsc`, ESLint and the TSDoc gate with no cast, suppression or
allowlist entry, and a trial test passed. It showed:

- One module cannot hold the scalar values, the decoder and the classes
  within the 250-line limit, and each needs the one private constructor
  of the code point brand. The split that works keeps the constructor in
  `codePoint.ts`, which exports total `successor` and `predecessor`;
  `codePoints.ts` then only selects and steps existing code points.
- Measuring ranges in scalar order, where U+D7FF and U+E000 are
  neighbors, gives each set one representation without splitting at the
  surrogates.
- Every helper can return an Effect `Result`, and grammars compose with
  Effect's own `Result.all` and `Result.gen`. `pure(text)` has the type
  of a text grammar with no cast.
- The decoder agreed with `String.prototype.codePointAt` on all 65,536
  single units and all 1,048,576 surrogate pairs, and the whole trial
  ran in about one second.
- The algebra's laws held against sets over the reduced universe of
  check K2, on 2,000 random cases.

## Input domain

- Text arguments are any JavaScript strings, including empty strings,
  lone surrogates, a literal U+FFFD and text read at runtime. A helper
  refuses an argument it cannot read exactly with a `Result` failure. It
  never throws, never substitutes U+FFFD for a malformed unit, and never
  skips a unit. A literal U+FFFD is an ordinary scalar value.
- UTF-16 indices are `Natural`s (`src/domain/Natural.ts`), so a negative,
  fractional or `NaN` index does not compile.
- A predicate given to `satisfy` is the user's function, under the
  purity assumption of design 5.6.
- Numbers given to `toCodePoint` are any JavaScript numbers, including
  negatives, fractions, `NaN` and values above U+10FFFF.
- Code points and classes passed in were built by this code. A test may
  write object literals of the exported types, and must then not rely on
  them being frozen or canonical.
- Outside the domain: casts, patched built-ins, a `CodePoint` forged by a
  cast, and UTF-16 indices at or above 2^53.

## Rulings (coordinator, 2026-12-18; all settled except where marked owner)

### C1. Modules and contract

| Module | Exports |
| --- | --- |
| `src/format/codePoint.ts` | `CodePoint`, `toCodePoint`, `firstScalar`, `lastScalar`, `successor`, `predecessor`, `ascii`, `DecodeStep`, `decodeAt`, `UnpairedSurrogate`, `codePointsOf` |
| `src/format/codePoints.ts` | `CodePointRange`, `CodePointClass` (type only), `rangeClass`, `complement`, `satisfy`, `codePoints`, `asciiDigits`, `hexDigits`, `asciiLetters`, `allScalars` |
| `src/format/chars.ts` | `TextGrammar`, `CharProblem`, `char`, `string`, `range`, `anyOf`, `noneOf`, `asciiDigit`, `hexDigit`, `asciiLetter`, `anyCodePoint` |

None of these has a Lean counterpart (design 12: "none"). `codePoint.ts` is
not in the design's module map; the split is this task's, for the reason
given above, and the handoff lists it. The shapes, field names included:

```ts
type CodePoint = Brand.Branded<number, "CodePoint">
type DecodeStep =
  | { readonly _tag: "Scalar"; readonly value: CodePoint;
      readonly next: Natural }                  // the index after it
  | { readonly _tag: "Unpaired"; readonly unit: number }
  | { readonly _tag: "End" }
interface UnpairedSurrogate {
  readonly _tag: "UnpairedSurrogate"
  readonly unit: number                         // 0xD800 to 0xDFFF
  readonly index: Natural                       // its UTF-16 index
}
declare const decodeAt: (text: string, index: Natural) => DecodeStep
declare const codePointsOf: (text: string) =>
  Result.Result<ReadonlyArray<CodePoint>, UnpairedSurrogate>
interface CodePointRange {
  readonly first: CodePoint
  readonly last: CodePoint
}
// CodePointClass exposes its canonical list as `ranges`.
type TextGrammar<A> = Grammar<CodePoint, CodePointClass, A>
type Argument = "text" | "first" | "last"       // which argument failed
type CharProblem =
  | { readonly _tag: "MalformedArgument"; readonly helper: string;
      readonly argument: Argument; readonly text: string;
      readonly surrogate: UnpairedSurrogate }
  | { readonly _tag: "NotOneCodePoint"; readonly helper: "char" | "range";
      readonly argument: Argument; readonly text: string;
      readonly count: Natural }
  | { readonly _tag: "ReversedRange"; readonly first: CodePoint;
      readonly last: CodePoint }
  | { readonly _tag: "EmptySet"; readonly helper: "anyOf";
      readonly text: string }
```

`ascii` has the keys `digitZero`, `digitNine`, `upperA`, `upperF`,
`upperZ`, `lowerA`, `lowerF` and `lowerZ`. Each problem keeps the raw
argument as `text`, so a message can quote what the caller wrote.

### C2. Code points

`CodePoint` is `Brand.Branded<number, "CodePoint">`: a Unicode scalar
value, U+0000 to U+10FFFF without the surrogates U+D800 to U+DFFF
(design 9.1). The brand's constructor is private to `codePoint.ts`, as
`Natural`'s is to `Natural.ts`; nothing else makes a `CodePoint`.
`toCodePoint(n)` is some code point exactly when `n` is an integer in
that set. `successor` and `predecessor` step in scalar order: after
U+D7FF comes U+E000, before U+E000 comes U+D7FF, nothing follows
U+10FFFF and nothing precedes U+0000. `ascii` names the eight code points
the ASCII helpers use (`0`, `9`, `A`, `F`, `Z`, `a`, `f`, `z`).

### C3. Decoding (design 9.3; M17)

`decodeAt(text, index)` reads the UTF-16 unit at `index`:

- a unit outside the surrogates is a `Scalar` of that value, one unit;
- a high surrogate followed by a low one is a `Scalar` of
  `0x10000 + (high - 0xD800) * 0x400 + (low - 0xDC00)`, two units;
- a high surrogate followed by anything else or by the end, and a low
  surrogate, are `Unpaired`, with the unit;
- an index at or past the end is `End`.

`next` is the index after the code point, built from `index` by `succ`.
This is where ECMA-262's `CodePointAt` reports `[[IsUnpairedSurrogate]]`
(design 9.3, provenance row 11). A malformed unit is never read as
U+FFFD; a literal U+FFFD in the text decodes as itself.
`codePointsOf(text)` decodes from index 0 and returns every code point
in order, or `UnpairedSurrogate` with the unit and its UTF-16 index for
the first lone surrogate. T08b builds the lazy string cursor on
`decodeAt`, so there is one decoder.

### C4. Code point classes (design 9.4; provenance row 10)

A `CodePointClass` is a class with a private field, like
`RepresentativeClass` in `src/domain/TerminalAlgebra.ts`. Its ranges are
sorted by first value and pairwise disjoint. No two of them are neighbors
in scalar order. Each set of scalar values therefore has exactly one
representation, and `equivalence` compares range lists. A range is
measured in scalar order: `rangeClass(U+D7FF, U+E000)` is one range
holding two scalar values. `rangeClass(first, last)` is empty when
`first` comes after `last`. The design describes ranges "of scalar
values" without saying how they meet the surrogates; scalar order is
this task's reading, and the handoff lists it.

`codePoints` is the `TerminalAlgebra<CodePoint, CodePointClass>`:
`member` is a binary search, `union` merges two sorted lists in one pass
and then joins overlapping or neighboring ranges, `intersection` walks
both lists in one pass, `witness` is the lowest member, `only(t)` is the
one-point range, and `empty` has no ranges. `complement` takes the gaps
within all scalar values. `satisfy(holds)` evaluates `holds` once on each
of the 1,112,064 scalar values in scalar order and records the maximal
runs where it holds (design 5.3, as `satisfyKind` does for kinds); it may
be empty. The coordinator's prototype took about 90 ms per call. No
operation recurses to a depth that grows with the number of ranges or
values, except the binary search, whose depth is logarithmic. The handoff
gives each operation's cost and the measure that ends each loop.

### C5. The helpers return `Result` (owner, 2026-12-18)

The owner decided that a helper that can refuse its argument returns
`Result.Result<TextGrammar<A>, CharProblem>`, since that type is honest
about failure. Grammars that use several helpers compose them with
Effect's standard `Result.all` and `Result.gen`. Add no combinator,
overload or builder of heald's own for this. The owner's principle:
explicit over implicit, with ergonomics through well-known ADTs and their
instances. The TSDoc of `char` shows one example of each.

| Helper | Matches | Yields | Refuses |
| --- | --- | --- | --- |
| `char(text)` | the one code point of `text` | the code point | `MalformedArgument`, or `NotOneCodePoint` with the count of code points |
| `string(text)` | the code points of `text` in order; the empty text matches empty input, through a `pure` node | `text` | `MalformedArgument` |
| `range(first, last)` | any code point from `first` to `last`, in scalar order | the code point | each end as `char` does, with `argument` `"first"` or `"last"`; `ReversedRange` with both code points when `first` comes after `last` |
| `anyOf(text)` | any code point of `text`; repeats count once | the code point | `MalformedArgument`, or `EmptySet` for empty text |
| `noneOf(text)` | any scalar value not in `text`; `noneOf("")` matches any scalar value | the code point | `MalformedArgument` |

`asciiDigit`, `hexDigit`, `asciiLetter` and `anyCodePoint` take no
argument, cannot fail, and are plain `TextGrammar<CodePoint>` values.
Describing each helper's class in messages (design 9.4, last paragraph)
belongs to the rendering task.

### C6. What is frozen

Every record and array this code allocates is frozen before it is
returned: decode steps, problems (with the `UnpairedSurrogate` inside a
`MalformedArgument`), the arrays `codePointsOf` returns, each range, each
class instance and its range list, the `ascii` record and the
`codePoints` algebra. `CodePointClass` and its prototype are frozen when
the module loads. No exported function takes an array, so there is no
caller's array to keep writable. Grammar nodes come from
`src/domain/Grammar.ts`, which freezes them.

### C9. Which refusal comes first (coordinator, from owner ruling 13)

Owner ruling 13 (design 9.3) reports whichever problem comes first in
reading order. The helpers follow it. Each argument is decoded first, so
a lone surrogate is reported before a wrong count: `char("ab\uD800")` is
`MalformedArgument`, not `NotOneCodePoint`. `range` checks `first`
completely, then `last`, then their order, so `range("ab", "\uD800")`
reports `first`. `Result.all` and `Result.gen` keep the first failure of
those they combine.

### C7. Test first

All three modules are new, so a test that imports one fails first on the
missing module. After writing a test file, write the module's exports as
typed placeholders that compile, then show a failing assertion for each
behavior before writing the code that passes it. `bun run test` runs the
tests without checking types, and `bun run check` runs `tsc --noEmit`
over them, so a runtime fact fails first under `bun run test`, and a type
fact fails first as a diagnostic of `bun run check`. The handoff gives,
for each test file, those failing runs and what they reported.

### C8. Reading grammars in tests

There is no parser yet. To test what a helper's grammar matches, run it
with the source-level reader of `test/support/source.ts`, generalized so
that the class test is a parameter: the kind test for the existing
callers, and `codePoints.member` for text. Every existing test passes
unchanged. The reader is test support and is not part of `src/`.

## Tests

Tests go in `test/format/`.

| Fact | Counterexample that must not pass |
| --- | --- |
| `toCodePoint` gives some exactly for integers from 0 to 0x10FFFF outside 0xD800 to 0xDFFF, and the code point it gives has that value: tried at -1, 0, 0x41, 0xD7FF, 0xD800, 0xDBFF, 0xDC00, 0xDFFF, 0xE000, 0x10FFFF, 0x110000, 1.5, `NaN` and `Infinity`. | A surrogate accepted; 0x110000 accepted; a fraction rounded; every value mapped to 0. |
| `successor` and `predecessor` give the exact neighbors of C2. Around U+0042 they are U+0043 and U+0041. U+E000 follows U+D7FF, which precedes U+E000. Nothing follows U+10FFFF, and nothing precedes U+0000. Where both are defined, each undoes the other. | Stepping into the surrogates; a step past either end; a step of two. |
| F1, exhaustive at index 0: on every one-unit string, `decodeAt` agrees with `codePointAt` outside the surrogates, with `next` 1, and is `Unpaired` with the unit on each surrogate. On every high-low pair it is the `Scalar` `codePointAt` gives, with `next` 2. A literal U+FFFD decodes as itself. | M17 (U+FFFD for a lone surrogate); a pair read as two scalars; `next` 1 for a pair. |
| F1 in context: for every one of the 2,048 surrogate units, the unit alone at the start, in the middle and at the end of `"ab" + unit + "cd"` style text decodes as the design says: a high surrogate is `Unpaired` unless a low one follows it, a low surrogate always is. Separately: a one-unit code point and a two-unit one each decode at a nonzero index. A low then a high are two `Unpaired` steps. The last index of the text gives its last code point, the index past the end gives `End`, and empty text gives `End`. | A decoder that always reads index 0; a low-high sequence read as a pair; `End` one unit early. |
| `codePointsOf` returns the code points in order for text mixing one-unit and two-unit code points, and a frozen empty array for empty text. For `"𝄞\uD800a\uDC00"` it returns the first lone surrogate, U+D800 at UTF-16 index 2. | Code points reversed or skipped; the index counted in code points (1); the last lone surrogate reported (U+DC00). |
| K2, against an independent oracle. The generator uses a fixed seed, makes at least 2,000 cases, and puts up to five ranges in each operand. From one description it builds each operand twice: as a class, through the algebra's operations; and as a bit set over the reduced universe (U+0000 to U+012C, U+D7F0 to U+E010), without calling the class's `member`. The members of each result, probed over the universe, equal the bit set computed from the operands' bit sets. | Union dropping a range; intersection keeping the outside of a partial overlap; complement wrong at a range's edge; a `member` that is wrong the same way for every class. |
| Global cases outside the reduced universe: the witness of `complement(rangeClass(U+0000, U+012C))` is U+012D; `only(U+012D)` is not equivalent to `empty`; `complement(empty)` equals `allScalars` and `complement(allScalars)` equals `empty`; `allScalars` holds U+10FFFF and its witness is U+0000; `witness(empty)` is none. | A witness or equivalence that only works inside the universe; complement losing U+10FFFF. |
| The canonical form: every class built is sorted and disjoint, with no two ranges neighbors in scalar order. Equal sets built in different ways (overlapping, nested, given in reverse order, through complement twice) have equal range lists and are equivalent; unequal classes are not. Neighbors merge, also U+D7FF with U+E000; `rangeClass` reversed is empty. | Touching ranges left apart; a class split at the surrogates; equivalence by identity. |
| `member` is correct at both ends of every range and just outside them, in a class with many ranges. Stack safety: build a class of 100,000 alternating one-point ranges, unite it with another, intersect it, and take its complement, with no stack overflow; then check members at its ends. `codePointsOf` on 100,000 mixed one-unit and two-unit code points must not overflow either. | An off-by-one binary search; the first range only; an operation that recurses once per range. |
| `satisfy`: for "is an ASCII digit" it equals `asciiDigits`; for a predicate true at U+D7FF, U+E000 and U+10FFFF only, it is one range then one point; for a predicate true nowhere it is `empty`; a predicate counting its calls is called 1,112,064 times, once per scalar value. | A run split or merged wrongly; the surrogates passed to the predicate; a value skipped or seen twice. |
| Read by the generalized reader of C8, each helper's grammar matches exactly what C5's table says, yields its value, and leaves exactly the rest of the input. Try each on a matching input, a matching input with an unmatched suffix, and near misses: `char("a")`, `char("𝄞")`, `string("")`, `string("a𝄞b")`, `range("0", "9")`, `range("\uD7FF", "\uE000")`, `anyOf("ab𝄞")`, `anyOf("aab")`, `noneOf("ab")`, `noneOf("")`. For the four fixed helpers, try the edges of each ASCII range and just outside them (`/`, `:`, `@`, `[`, `` ` ``, `{`, `F` and `G`, `f` and `g`), and a non-ASCII digit and letter (U+0660, U+00E9). | `string` reversed or yielding the wrong text; the suffix consumed; `noneOf` matching a member; `hexDigit` missing `f` or matching `g`; `asciiDigit` matching U+0660; `anyCodePoint` matching nothing above the BMP. |
| Each refusal of C5 and C9, with its exact fields. `char("")` has count 0, and `char("ab")` and `char("a𝄞")` count 2. `char("ab\uD800")` is malformed, which C9 puts before its count. Also: `char("\uD800")`, `string("a\uDC00")`, `range("9", "0")`, `range("ab", "c")` and `range("a", "bc")` (each argument named), `range("a", "\uD800")`, `range("ab", "\uD800")` (`first` reported), `anyOf("")`, `anyOf("a\uD800")`, `noneOf("a\uD800")`. | A refusal of the wrong case, helper, argument, count, unit or index; the second problem reported where C9 says the first; `noneOf("")` refused. |
| Composition through Effect: `Result.all` over several helpers gives the grammars on success, and with two different refusals in it gives the first; a `Result.gen` block does the same. | (documents the owner's ruling; the second refusal reported) |
| Freezing, each on its own: every record and array of C6, plus the class instance, its prototype and the class itself. Each is checked with `Object.isFrozen` and with a write that returns `false`. The control for each is a fresh object with the same keys as writable data properties (`Object.fromEntries` of its own entries, or a spread array), on which the same write returns `true`. | Each `Object.freeze` removed one at a time. |
| The types: a plain `number` is not a `CodePoint`; a `CodePoint` is a `number`; each export's type is exactly as C1 and C5 give it, `CharProblem` and `DecodeStep` included. | `CodePoint` as `number`; a helper typed to return a bare grammar; a problem missing its argument. |
| The layer drawing: Format is no longer planned, and `docs/diagrams/layers.svg` matches `bun run diagram`'s output. | Format still drawn as planned. |

Type facts use `expectTypeOf`, with `.toEqualTypeOf` for an exact type
and `.not.toExtend` for a refusal, since the lint bans
`@ts-expect-error`. The coordinator plants every
counterexample in an isolated copy after the handoff. In the handoff,
name the test that should catch each.

## Not here

The lazy string cursor `fromString`, `MalformedText` and positions
(T08b); describing classes and rendering diagnostics as text (the
rendering task, after T06); the facade's re-exports (T09).

## Task review

Codex reviewed the first version at `ffe4002` (`mxtizwqv-c539g5`) and
asked for changes. The coordinator settled each without a product
decision:

- F01: C3 forbids reading a malformed unit as U+FFFD and decodes a
  literal U+FFFD.
- F02: indices are `Natural`s.
- F03: `satisfy`, which design 5.3 specifies, is in C4 and C1.
- F04: C1 gives every exported shape. `noneOf("")` now matches any
  scalar value, as design 9.4's meaning requires; `string("")` uses a
  `pure` node, which the handoff lists.
- F05 to F09: the table covers the cases the review listed, with an
  independent bit-set oracle for K2.
- F10: the freezing control uses fresh writable properties, and C6 drops
  the caller's-array case, since no export takes an array.
- F11: C9 settles precedence from owner ruling 13, and each problem keeps
  the helper, the argument and its raw text.

## Rules

- Files that change: the three new modules and their tests,
  `test/support/source.ts` (C8), `docs/diagrams/layers.ts` and
  `docs/diagrams/layers.svg`. Never edit `proofs/`, the vendored files,
  the lint configuration, the design or AGENTS.md.
- Write each test before the code it covers (`test-first`), and give the
  failing run for each test file in the handoff.
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.
- Every export has TSDoc that names the design section it implements.
  Lines stay within 80 columns, and no module passes 250 lines.
- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean
  dependency already built, and no network. `bun run proofs` rewrites
  `proofs/.tmp` and the `.lake/build` folders, which is expected. Never
  touch `proofs/heald/.lake/packages`. There is no `tl-test` here; run
  `bun run test`.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff names what catches each counterexample, and lists anything
  in the design that this code departs from: at least the helpers
  returning `Result`, ranges in scalar order, the module `codePoint.ts`,
  `string("")` as a `pure` node, F1 placed here and not with the cursor,
  and the class descriptions left to the rendering task.
