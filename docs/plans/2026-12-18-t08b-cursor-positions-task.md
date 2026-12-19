# T08b: the string cursor and positions

## Task

Write two Format modules: the lazy cursor that reads a JavaScript string
as Unicode scalar values, refusing malformed text where it is reached,
and positions in text. They are the second part of tranche T08 (design,
section 17), as the owner split it on 2026-12-18; T08a landed the
decoding step they build on, `decodeAt` in `src/format/codePoint.ts`.
Rendering diagnostics as text comes after T06.

Read AGENTS.md; the design (`docs/plans/2026-12-13-heald-design.md`),
sections 7.4 and 7.7 on cursors and fuel, section 9 on the character
instance (9.2 and 9.3 above all), worked example 14.7, the module map in
section 12, and checks F2, F3 and F4 with planted defect M18 in section
15; `src/domain/Cursor.ts`, `src/domain/Natural.ts` and
`src/format/codePoint.ts` as they stand; and the skills `effect-v4`,
`readable-functional-code`, `exact-and-total`,
`decision-core-architecture` and `test-first`.

### What the coordinator tried on 2026-12-18

A prototype of both modules was written in a scratch copy. It passed
`tsc`, ESLint and the TSDoc gate with no cast, suppression or allowlist
entry, and a trial test passed. It showed:

- Every cursor can hold an exact `bound` with no `Natural` made outside
  `Natural.ts`: `fromString` builds one cursor shell per UTF-16 unit from
  the end of the string, each `bound` the `succ` of the next shell's, and
  decodes nothing until `next` is called. This mirrors `fromArray`.
- Effect's `Array.makeBy` returns at least one element, so it gives an
  empty string a phantom shell; `Array.unfold` over the unit indices does
  not.
- Positions need one unit of lookahead: after a `\r`, the next position is
  on the same line when a `\n` follows and on the next line otherwise.
- The cursor and positions matched design 9.2's table and 9.3's two
  precedence cases, and handled 100,000 code points without trouble.

## Input domain

- Text is any JavaScript string: empty, with lone surrogates anywhere,
  with literal U+FFFD, `\r`, `\n`, U+2028, U+2029 and U+0085.
- Offsets given to `positionAt` are `Natural`s, any of them, including
  ones past the end of the text.
- Outside the domain: casts, patched built-ins, and strings of 2^53 or
  more UTF-16 units.

## Rulings (coordinator, 2026-12-18; all settled)

### C1. Modules and contract

| Module | Exports |
| --- | --- |
| `src/format/decode.ts` | `MalformedText`, `fromString` |
| `src/format/position.ts` | `Position`, `positionAt` |

Neither has a Lean counterpart (design 12: "none"). The shapes:

```ts
interface MalformedText {
  readonly _tag: "MalformedText"
  readonly unit: number            // the lone surrogate, 0xD800 to 0xDFFF
  readonly utf16Offset: Natural    // its UTF-16 index in the text
}
declare const fromString: (text: string) =>
  Cursor<CodePoint, MalformedText>
interface Position {
  readonly offset: Natural         // code points before it
  readonly utf16Offset: Natural    // UTF-16 units before it
  readonly line: Natural           // line breaks before it, plus one
  readonly column: Natural         // code points since the line began, plus one
}
declare const positionAt: (text: string, offset: Natural) =>
  Option.Option<Position>
```

`Cursor` and `CursorStep` are those of `src/domain/Cursor.ts`.

### C2. The cursor (design 7.4 and 9.3)

`fromString(text)` returns a frozen cursor at UTF-16 index 0. A cursor at
index `i` has `bound` equal to the number of UTF-16 units from `i` to the
end, which is at least the number of code points left, as design 7.4
requires. Its `next()` calls `decodeAt(text, i)` and returns:

- for a `Scalar`, a `Token` step with the code point and, as `rest`, the
  cursor at the index after it (one unit on, or two for a pair);
- for an `Unpaired` unit, an `Error` step holding `MalformedText` with
  that unit and `i` as `utf16Offset`;
- for `End`, the `End` step.

Nothing is decoded before `next` is called, and each call decodes only
the code point at its own index, so a problem later in the text is never
reported before an earlier token (owner ruling 13). `next` may decode
again on each call; the steps it returns are equal each time. Every
cursor, step and `MalformedText` is frozen. A `Natural` is made only by
`zero` and `succ`. Decoding uses `decodeAt`, so there is one decoder.

### C3. Positions (design 9.2; M18)

`positionAt(text, offset)` walks the text from the start and returns the
position of the code point at `offset`, or of the end of the text when
`offset` equals the number of code points. A line ends after `\n`, after
the pair `\r\n` (one break), and after a `\r` that no `\n` follows; a
break's own characters belong to the line they end. U+2028, U+2029 and
U+0085 are ordinary characters. Columns count code points. The result is
none when `offset` is past the end, or when a lone surrogate comes before
`offset`. At the offset of the first lone surrogate itself the result is
that position, which a malformed-text diagnostic needs (worked example
14.7); `positionAt` never decodes the code point at `offset`, only those
before it, and reads one unit past a `\r` to see whether a `\n`
follows. The walk is linear in `offset` and does not recurse; it is not
cached. The design gives positions four fields without saying what a
position past the end is; returning none is this task's reading, and the
handoff lists it.

### C4. What is frozen

Every record this code allocates is frozen before it is returned: each
cursor, each step, each `MalformedText` and each `Position`, and the
`Some` that `positionAt` returns, as `src/domain/Stack.ts` freezes the
`Some` it builds. Effect's shared `Option.none()` is never frozen. No exported
function takes an array or an object, so no caller's value is kept or
changed.

### C5. Test first

Both modules are new, so a test that imports one fails first on the
missing module. After writing a test file, write the module's exports as
typed placeholders that compile, then show a failing assertion for each
behavior before writing the code that passes it. A runtime fact fails
first under `bun run test`. A type fact fails first as a diagnostic of
`bun run check`, so the first placeholders give the exports deliberately
wrong types (an offset typed as `number`, say), which the assertions
refuse, before the correct types go in. Facts that existing code already
guarantees, such as `Natural` refusing a plain number, are named as
existing guards and need no failing run. The handoff gives, for each test file, those failing runs and
what they reported.

### C6. Not here

The parser-level half of check F4, which needs the parser, moved to T06
by the owner's split. This task tests the cursor's half: what one cursor
reads, in what order. `Text.parse` and `Text.expectedAfter`, which attach
positions to diagnostics, are T09's.

## Tests

Tests go in `test/format/`.

| Fact | Counterexample that must not pass |
| --- | --- |
| Walking `fromString("a𝄞b")` gives the tokens U+0061, U+1D11E and U+0062, then `End`, with `bound` 4, 3, 1 and 0 at each cursor. Empty text gives `End` with `bound` 0. `fromString("a\uFFFDb")` gives U+FFFD as an ordinary token. Calling `next` twice on a cursor gives equal steps, for a `Token`, an `Error` and an `End` step alike. | `bound` counting code points, or left at the full length; a pair split into two tokens; a phantom cursor for empty text; U+FFFD refused. |
| Laziness, observed: with `decodeAt` wrapped in a spy (`vi.mock` of `src/format/codePoint.ts` that counts calls and calls through), `fromString` on a 1,000-unit text calls it zero times, each `next` calls it exactly once, at its own index, and reading the first token of `"x\uD800"` never decodes index 1. | A cursor that decodes every unit when built and hands back stored steps in order; a `next` that decodes ahead. |
| F4, the cursor's half (design 9.3): `fromString("x\uD800")` gives the token `x`, then `Error` with unit U+D800 at `utf16Offset` 1; `fromString("\uD800x")` gives `Error` at 0 first. A lone low surrogate, a high surrogate before a non-surrogate, a high one at the end, and two low surrogates in a row each give `Error` with the right unit and offset, after every token before them. | An error reported before `x`; the offset counted in code points; a low-low sequence read as a pair. |
| `rest` of a token is the cursor at the next index: after a pair, two units on, so `fromString("𝄞\uD800")` gives U+1D11E, then `Error` at offset 2. | `rest` one unit on after a pair (a spurious error at offset 1). |
| F2: design 9.2's table for `"a\u{1D11E}\r\nb"`, all six rows with all four fields, and `"a\rb"` with `b` at line 2, column 1, offset 2. A lone `\r` at the end gives the end at line 2, column 1. U+2028, U+2029 and U+0085 each leave the line unchanged; U+FFFD is an ordinary column. | M18 (`\r\n` counted as two breaks); `\r` not a break when alone; the break placed on the next line; a column counted in UTF-16 units. |
| The boundaries of `positionAt`, as (offset, UTF-16 offset, line, column): `""` at 0 is (0, 0, 1, 1) and at 1 none; `"\uD800"` at 0 is (0, 0, 1, 1); `"𝄞\uD800"` at 1 is (1, 2, 1, 2) and at 2 none; `"\r\uD800"` at 1 is (1, 1, 2, 1). Past the end of well-formed text it gives none, and at the number of code points the end. | A clamped or invented position past the end; malformed text skipped; no position at the first lone surrogate itself. |
| Bounded work: with the same spy, `positionAt` at offset 3 in a text of 100,000 code points calls `decodeAt` exactly 3 times. | A scan of the whole text for every request, or a cache built from one. |
| F3, against an independent oracle: with a fixed seed and at least 2,000 well-formed strings of up to 40 code points over `a`, `𝄞`, `\r`, `\n`, U+2028 and U+0085, every offset from 0 to the end has the position an oracle computes from `Array.from(text)` by its own scan of breaks, without calling `positionAt` or `decodeAt`. The oracle decides whether a `\r` ends a line by looking at the following code point, also when that code point lies past the requested offset. | Any position rule that differs from 9.2 on some generated string. |
| Stack safety: one `expect(...).not.toThrow()` holds building and walking to `End` a `fromString` cursor over 100,000 code points, mixing one-unit and two-unit ones. Another holds `positionAt` reaching the end of a text of 100,000 lines. Each result is then checked. | A builder or walk that recurses once per unit. |
| Freezing, each on its own: the first cursor, a rest cursor, the cursor of empty text, one step of each kind, a `MalformedText`, a `Position` and the `Some` around it. Each is checked with `Object.isFrozen` and with a write that returns `false`. `Option.none()` stays unfrozen. The control for each is a fresh object with the same keys as writable data properties (`Object.fromEntries` of its own entries), on which the same write returns `true`. | Each `Object.freeze` removed one at a time; Effect's `None` frozen. |
| The types: `fromString` is exactly `(text: string) => Cursor<CodePoint, MalformedText>`, and `positionAt` exactly `(text: string, offset: Natural) => Option.Option<Position>`; `number` is not assignable to `positionAt`'s offset parameter; `MalformedText` and `Position` are exactly as C1 gives them. | An offset or field typed as `number`; the error type widened to `unknown`. |

Type facts use `expectTypeOf`, with `.toEqualTypeOf` for an exact type
and `.not.toExtend` for a refusal, since the lint bans
`@ts-expect-error`. The coordinator plants every counterexample in an
isolated copy after the handoff. In the handoff, name the test that
should catch each.

## Task review

Codex reviewed the first version at `8363064` (`mxtotbcl-we6pkl`) and
asked for changes. The coordinator settled each without a product
decision:

- F1: C3 gives the position at the first lone surrogate, and the table
  has the review's boundary fixtures.
- F2: C4 freezes the `Some` that `positionAt` returns.
- F3 and F7: the table counts calls to `decodeAt` through a spy, for the
  cursor's laziness and for `positionAt`'s work up to the offset.
- F4: the table accepts a literal U+FFFD through both modules.
- F5: the table repeats reads and checks freezing on every kind of
  cursor and step.
- F6: the table asserts both functions' exact signatures.
- F8: C5 says how a type fact fails first.

## Rules

- Files that change: the two new modules and their tests. Never edit
  `proofs/`, the vendored files, the lint configuration, the design,
  AGENTS.md, or any existing module.
- Write each test before the code it covers (`test-first`), and give the
  failing run for each test file in the handoff.
- No suppressions, casts, skipped tests or allowlist entries. If a rule
  blocks you, report the line and the rule, and stop.
- Every export has TSDoc that names the design section it implements and
  states its edge cases. Lines stay within 80 columns, and no module
  passes 250 lines.
- The worktree has Bun, `node_modules`, the Lean toolchain and every Lean
  dependency already built, and no network. `bun run proofs` rewrites
  `proofs/.tmp` and the `.lake/build` folders, which is expected. Never
  touch `proofs/heald/.lake/packages`. There is no `tl-test` here; run
  `bun run test`.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass.
- The handoff names what catches each counterexample, gives each
  function's cost and the measure that ends each loop, and lists anything
  in the design that this code departs from: at least each rest cursor's
  exact bound, `positionAt`'s none past the end, and F4's parser half
  left to T06.
