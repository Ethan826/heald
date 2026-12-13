# heddle

Status: a draft. The coordinator of fourth-out wrote it on 2026-12-13
from a conversation with the owner. The owner edits it and approves it
before any design work starts. Once approved, this file is the owner's
statement of what to build, and it wins over every other document here
on what is being built.

## What it is

heddle is a parser library for TypeScript on Effect v4, in the
applicative style of Haskell and PureScript. A grammar is a value. It is
built from a small set of combinators, and nothing about its structure
depends on the input. Because the whole grammar is known before any
input arrives, heddle can do two things with it:

1. parse input, reporting where a failure happened and which tokens
   would have been accepted there;
2. analyze the grammar without input: which rules can match nothing,
   what each rule can start with, and, given the start of an input,
   what may come next.

The second is what most TypeScript parsers cannot do. It is what an
editor needs to check a line as it is typed, offer completions, and say
"expected a base number or `H` here" while the line is still half
written.

On a loom, the heddles are threaded before any weft goes in, and at
each pass they decide which threads can lift. The name is that idea.

## Why

- The first user is fourth-out, a baseball scorekeeper. Its raw editor
  checks Retrosheet event lines as they are typed, and Chadwick, the
  established Retrosheet parser, reports only pass or fail. See
  `docs/use-cases.md`.
- The Effect ecosystem has no maintained parser for text. parser-ts,
  the closest in spirit, had its last release in April 2023, and it is
  built on fp-ts, whose author has since moved his work to Effect. See
  `docs/prior-art.md`.
- The owner wants it as a general-purpose project of its own. It is no
  part of fourth-out, and nothing in it knows baseball (owner,
  2026-12-13).

## What success looks like

- fourth-out's Retrosheet pitch-string and event-field grammars are
  written in heddle and give live errors with positions and expected
  tokens.
- A second grammar of a different shape (proposed: JSON, or a
  configuration language) is written in heddle with no change to its
  core, to show the library is general.
- The claims heddle makes about its analysis hold, and the ones that
  are hard to test are proved (see `docs/lean.md`).
- It reads like idiomatic Effect v4 code: data-first and data-last
  forms, `Result` for outcomes, TSDoc on every export.

## Goals

- Applicative and alternative combinators: pure value, map, zip and
  apply, choice, repetition, optional, separated lists, labels, and
  explicit recursion through a lazy reference.
- A parse interpreter with positions and merged expected-token sets on
  failure.
- An analysis interpreter: nullability, first sets, and the expected
  next tokens after a prefix.
- Character and string building blocks.
- Laws stated and tested: the applicative and alternative laws, and the
  agreement between the parse interpreter and the analysis.

## Non-goals, at least for 1.0

- Monadic bind. A grammar whose shape depends on parsed values cannot be
  analyzed ahead of time. If a user needs context sensitivity, they
  parse in two passes.
- Left recursion. heddle detects a left-recursive grammar and refuses
  it by name.
- Speed competitive with a generated LR parser. Grammars are expected to
  be small, such as editor lines and configuration.
- Streaming input.

## Anti-goals

- An analysis that disagrees with the parser. If the analysis says a
  token may come next, some input that continues with it must parse,
  and the reverse. A completion that the parser then rejects is a
  failure even if every test of the parser passes.
- Baseball, or any one grammar, in the core.
- A second functional-programming library beside Effect.

## Open for the owner

- License (fourth-out is MIT).
- Whether to publish to npm, and the name: `heddle` is taken on npm
  (checked 2026-12-13), so a scoped name such as `@<owner-scope>/heddle`,
  or `heddles`, which was free that day.
- Whether the Lean work in `docs/lean.md` is in scope for 1.0.
