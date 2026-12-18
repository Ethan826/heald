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
  lone surrogates and text read at runtime. A helper refuses an argument
  it cannot read exactly with a `Result` failure; it never throws, never
  substitutes U+FFFD and never skips a unit.
- Numbers given to `toCodePoint` are any JavaScript numbers, including
  negatives, fractions, `NaN` and values above U+10FFFF.
- Code points and classes passed in were built by this code. A test may
  write object literals of the exported types, and must then not rely on
  them being frozen or canonical.
- Outside the domain: casts, patched built-ins, and UTF-16 indices at or
  above 2^53.

## Rulings (coordinator, 2026-12-18; all settled except where marked owner)

### C1. Modules and contract

| Module | Exports |
| --- | --- |
| `src/format/codePoint.ts` | `CodePoint`, `toCodePoint`, `firstScalar`, `lastScalar`, `successor`, `predecessor`, `ascii`, `DecodeStep`, `decodeAt`, `UnpairedSurrogate`, `codePointsOf` |
| `src/format/codePoints.ts` | `CodePointRange`, `CodePointClass` (type only), `rangeClass`, `complement`, `codePoints`, `asciiDigits`, `hexDigits`, `asciiLetters`, `allScalars` |
| `src/format/chars.ts` | `TextGrammar`, `CharProblem`, `char`, `string`, `range`, `anyOf`, `noneOf`, `asciiDigit`, `hexDigit`, `asciiLetter`, `anyCodePoint` |

None of these has a Lean counterpart (design 12: "none").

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

This is where ECMA-262's `CodePointAt` reports `[[IsUnpairedSurrogate]]`
(design 9.3, provenance row 11). Nothing here ever yields U+FFFD.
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
within all scalar values. No operation recurses to a depth that grows
with the number of ranges, except the binary search, whose depth is
logarithmic.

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
| `char(text)` | the one code point of `text` | the code point | `NotOneCodePoint` with the text and its count of code points, or `UnpairedSurrogate` |
| `string(text)` | the code points of `text` in order; the empty text matches empty input | `text` | `UnpairedSurrogate` |
| `range(first, last)` | any code point from `first` to `last`, in scalar order | the code point | each end as `char` does; `ReversedRange` with both code points when `first` comes after `last` |
| `anyOf(text)` | any code point of `text` | the code point | `NoCodePoints` for empty text, or `UnpairedSurrogate` |
| `noneOf(text)` | any scalar value not in `text` | the code point | as `anyOf` |

`asciiDigit`, `hexDigit`, `asciiLetter` and `anyCodePoint` take no
argument, cannot fail, and are plain `TextGrammar<CodePoint>` values.
Describing each helper's class in messages (design 9.4, last paragraph)
belongs to the rendering task.

### C6. What is frozen

Every record and array this code allocates is frozen before it is
returned: decode steps, problems, the arrays `codePointsOf` returns,
each range, each class's range list, the `ascii` record and the
`codePoints` algebra. `CodePointClass` and its prototype are frozen when
the module loads. An array passed in is copied before the copy is frozen.
Grammar nodes come from `src/domain/Grammar.ts`, which freezes them.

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
| `toCodePoint` gives some exactly for integers from 0 to 0x10FFFF outside 0xD800 to 0xDFFF: tried at -1, 0, 0xD7FF, 0xD800, 0xDBFF, 0xDC00, 0xDFFF, 0xE000, 0x10FFFF, 0x110000, 1.5, `NaN` and `Infinity`. | A surrogate accepted; 0x110000 accepted; a fraction rounded. |
| `successor` and `predecessor` give the scalar order of C2 at U+0000, U+D7FF, U+E000, U+10FFFF and one ordinary value. Where both are defined, each undoes the other. | Stepping into the surrogates; a step past either end. |
| F1, exhaustive: `decodeAt` on every one-unit string agrees with `codePointAt` outside the surrogates and is `Unpaired` on each surrogate; on every high-low pair it is the `Scalar` `codePointAt` gives, two units long. Each of these is `Unpaired` with the unit: a lone high surrogate before a non-surrogate, before a high surrogate, or at the end; a lone low surrogate at the start, in the middle, or at the end. Past the end is `End`. | M17 (U+FFFD for a lone surrogate); a pair read as two scalars; a low then high read as a pair; one unit reported for a pair. |
| `codePointsOf` returns the code points in order for text mixing one-unit and two-unit code points. It returns nothing for empty text. For `"a\uD800b"` and `"ab\uDC00"` it returns the first lone surrogate with its unit and UTF-16 index. | Code points reversed or skipped; the index counted in code points; the last lone surrogate reported. |
| K2, over the reduced universe (U+0000 to U+012C, U+D7F0 to U+E010). Generated classes come from `rangeClass` and `only`, combined by the operations. On them, a value is in `union(a, b)` exactly when it is in `a` or `b`. It is in `intersection(a, b)` exactly when it is in both. It is in `complement(a)` exactly when it is outside `a`. `witness` is the least member or none, and `only(t)` holds exactly `t`. | Union dropping a range; intersection keeping a partial overlap's outside; complement including a surrogate or excluding U+10FFFF; witness the highest. |
| The canonical form: every class built is sorted and disjoint, with no two ranges neighbors in scalar order. So `equivalence` holds exactly when the member sets are equal, and equal sets have equal range lists. Neighbors merge, also U+D7FF with U+E000; `rangeClass` reversed is empty. | Touching ranges left apart; a class split at the surrogates; equivalence by identity. |
| `member` is correct at both ends of every range and just outside them, in a class with many ranges. | An off-by-one binary search; the first range only. |
| Read by the generalized reader of C8, each helper's grammar matches exactly what C5's table says and yields its value. Try each on a matching input and on near misses: `char("a")`, `char("𝄞")`, `string("")`, `string("a𝄞b")`, `range("0", "9")`, `range("\uD7FF", "\uE000")`, `anyOf("ab𝄞")`, `noneOf("ab")`, and the four fixed helpers. | `string` reversed or yielding the wrong text; `noneOf` matching a member; `hexDigit` missing `f` or matching `g`; `anyCodePoint` matching nothing above the BMP. |
| Each refusal of C5, with its exact fields: `char("")`, `char("ab")`, `char("\uD800")`, `string("a\uDC00")`, `range("9", "0")`, `range("ab", "c")`, `anyOf("")`, `noneOf("")`. | A refusal of the wrong case or with the wrong count, unit or index; a helper that accepts and matches nothing. |
| Composition through Effect: `Result.all` over several helpers gives the grammars on success and the first refusal on failure; a `Result.gen` block does the same. | (documents the owner's ruling; a heald-specific combinator would not be needed) |
| Freezing, each on its own: every record and array of C6, the class and its prototype; an array passed in stays writable. | Each `Object.freeze` removed one at a time. |
| The types: a plain `number` is not a `CodePoint`; each helper's result type is exactly as C5 states; `CharProblem` is exactly the union of C5's four cases. | `CodePoint` as `number`; a helper typed to return a bare grammar. |
| The layer drawing: Format is no longer planned, and `docs/diagrams/layers.svg` matches `bun run diagram`'s output. | Format still drawn as planned. |

Type facts use `expectTypeOf`, with `.toEqualTypeOf` for an exact type
and `.not.toExtend` for a refusal, since the lint bans
`@ts-expect-error`. A test of freezing tries a write that would succeed
on an unfrozen copy of the same object, made by copying its own property
descriptors onto its prototype. The coordinator plants every
counterexample in an isolated copy after the handoff. In the handoff,
name the test that should catch each.

## Not here

The lazy string cursor `fromString`, `MalformedText` and positions
(T08b); describing classes and rendering diagnostics as text (the
rendering task, after T06); the facade's re-exports (T09).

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
  returning `Result`, ranges in scalar order, F1 placed here and not with
  the cursor, and the class descriptions left to the rendering task.
