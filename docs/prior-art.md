# Prior art

Gathered on 2026-12-13 by fourth-out's coordinator. Each entry says how
it was checked. The papers and books were checked later the same day:
The checked citations are in `docs/references/parsing-sources.md`, which
supersedes the "from memory" entries below wherever the two differ. "Checked" means read or measured that day. "From
memory" means it was not checked, and the first design session verifies
it before relying on it. Nothing here is copied code; licenses decide
what may be taken (skill `dependency-intake`).

## TypeScript libraries

Versions and dates from `npm view`, checked 2026-12-13.

| Library | Version, date, license | Style | What heald takes |
| --- | --- | --- | --- |
| parser-ts (gcanti) | 0.7.0, April 2023, MIT | Monadic (`chain`) with Applicative and Alt instances; needs fp-ts | Its module split and its error shape. See below. |
| parsimmon | 1.18.1, June 2022, MIT | Monadic combinators | Little. |
| arcsecond | 5.0.0, September 2022, MIT | Monadic combinators | Little. |
| typescript-parsec (Microsoft) | 0.3.4, March 2023, MIT | Combinators over a separate lexer | The lexer and parser split, to consider. |
| Chevrotain | 13.3.0, December 2026, Apache-2.0 | LL(k), grammar written as code it can inspect | Error recovery and "content assist" (expected tokens) for editors: the main competitor, and the bar heald's analysis must reach. Update, 2026-12-25: its site no longer documents content assist; what the deployed tools claim is in `docs/references/expected-next-prior-art.md`. |
| Peggy | 5.1.1, October 2026, MIT | PEG parser generator | The PEG reading of ordered choice, to contrast with heald's. |

Effect 4.1.4 (checked in fourth-out's `node_modules`) has no module for
parsing text. Its `SchemaParser` decodes Schema values. There is no
`@effect/parser` on npm.

### parser-ts in detail

Checked by cloning github.com/gcanti/parser-ts at its 0.7.0 commit
(2023-04-26):

| File | Lines |
| --- | --- |
| `Parser.ts` | 796 |
| `char.ts` | 225 |
| `string.ts` | 196 |
| `ParseResult.ts` | 116 |
| `Stream.ts` | 72 |
| `code-frame.ts` | 58 |
| `index.ts` | 31 |
| Source total | 1,494 |
| Tests | 509 |

Much of the source is doc comments. About 90 exports, 48 from `Parser`.
On failure it reports a position and the expected tokens merged from
the alternatives that failed there. It cannot analyze a grammar before
parsing, because its grammars are built with `chain`. heald should
expect a similar size plus one interpreter: roughly 1,000 to 1,500
source lines and as many test lines (coordinator's estimate).

Update, 2026-12-25: that estimate is stale. `src/` passed 2,300 lines
with the parser, expected-next, rendering and the facade still to
come; the gates and the proof link cost lines the estimate never
counted. Treat it as history, and rest nothing on it.

## Haskell and PureScript

All from memory; verify each before citing it in a design.

- `Earley` (Haskell, Olle Fredriksson): grammars as applicative values
  run by an Earley parser, which also reports expected tokens. Closest
  to heald's aim in another language.
- `uu-parsinglib` (Utrecht): applicative parsers with error correction,
  from Swierstra's work.
- `optparse-applicative`: the standard example of an applicative whose
  structure is inspected without input (to generate help text).
- `regex-applicative`: applicative regular expressions.
- `parsec` and `megaparsec`: monadic, the reference for error messages
  that merge expected tokens.
- PureScript `parsing`: monadic, Parsec-style.

## Papers

From memory; the first design session confirms each citation (authors,
title, venue, year) before relying on it.

- S. D. Swierstra and L. Duponcheel, "Deterministic, Error-Correcting
  Combinator Parsers", Advanced Functional Programming, 1996. Applicative
  parsers analyzed ahead of time to build lookahead tables. The source
  of heald's central idea.
- C. McBride and R. Paterson, "Applicative Programming with Effects",
  Journal of Functional Programming, 2008. The applicative interface and
  its laws.
- P. Capriotti and A. Kaposi, "Free Applicative Functors", MSFP 2014. A
  grammar as a free structure with several interpreters.
- G. Hutton and E. Meijer, "Monadic Parsing in Haskell", Journal of
  Functional Programming, 1998. A parser as state over the input plus
  failure; the textbook construction for the parse interpreter.
- D. Leijen and E. Meijer, "Parsec: Direct Style Monadic Parser
  Combinators for the Real World", 2001. Error messages from merged
  expected sets.
- B. Ford, "Parsing Expression Grammars", POPL 2004. Ordered choice; the
  semantics heald must decide for or against.
- Aho, Lam, Sethi and Ullman, "Compilers: Principles, Techniques, and
  Tools", 2nd edition, 2006. Nullable and FIRST sets as fixpoints, and
  left-recursion detection.
- N. A. Danielsson, "Total Parser Combinators", ICFP 2010. Parser
  combinators in Agda with a termination guarantee: prior art for the
  Lean work.
- S. Lasser et al., "CoStar: A Verified ALL(*) Parser", PLDI 2021, and
  J.-H. Jourdan, F. Pottier and X. Leroy, "Validating LR(1) Parsers",
  ESOP 2012: verified parsers in Coq, prior art for `docs/lean.md`.

## Decisions this prior art points to

Proposals for the design session; none is decided.

- Choice: the applicative literature takes unordered choice, so the
  analysis can reason about both branches, while PEG takes ordered
  choice. heald has to pick one and say why; the analysis is simplest
  for unordered choice with a determinism check.
- Lexing: one level (characters) or two (tokens, then grammar). The
  expected-token report reads better over tokens.
- Recursion: an explicit `lazy` reference, so the analysis can find
  cycles and compute fixpoints over them.
