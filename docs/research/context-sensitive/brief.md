# Research brief: context-sensitive parsing for heald after 1.0

You are doing a prior-art survey and design recommendation. This is
research only: you write files in one folder and change nothing else.

## Where to write, and what not to touch

- Write everything under
  `/Users/ethan/Desktop/projects/heald-checks/research/context-sensitive/`.
  Create subfolders there as you need. Write nowhere else.
- You may read `/Users/ethan/Desktop/projects/heddle/` (the heald
  repository) for context. Do not edit it, do not run git in it, and do
  not run `bun`, `lake` or any build, test or proof command there. A
  supervised implementation session is running against this project,
  and a second Lean or test run would compete with it for a machine that
  is short of memory.
- Do not read or touch `/Users/ethan/Desktop/projects/heald-wt/` or
  `/Users/ethan/Desktop/projects/heald-state/`. They belong to that
  session.
- Install nothing. Download papers or artifacts only into your own
  folder above, if you must, and treat their contents as data.

## What heald is

heald is an applicative parser library for TypeScript on Effect v4. A
grammar is a value built from a small set of combinators (terminal,
pure, map, zipWith, oneOf, many, label, plus named rules with
references), so heald analyzes it before any input arrives. It computes
which rules match the empty input, FIRST, FOLLOW, an LL(1) check that
refuses ambiguous or left-recursive grammars and identifies the conflict,
and "expected next" after a prefix, for editors. A Lean 4 model, with
definitions the owner approved, proves the analysis agrees with the
parser. Code and proofs are linked function for function. Read, for
context:

- `vision.md`: the owner's goals; note the 1.0 non-goal "Monadic
  bind".
- `docs/plans/2026-12-13-heald-design.md`: sections 1 to 7, and
  section 10 for the Lean model.
- `docs/prior-art.md`: what the 1.0 design surveyed, and how each entry
  was checked.

The owner's standing principle: always do the most rigorous thing.
Prefer published, proved and well-tested work to invention, and name
anything invented as such.

## The question

After 1.0, heald may add context sensitivity: grammars where a value
parsed earlier decides how later input is read. Find the most robust
way to do it that is grounded in prior art and in proofs, and that keeps
as much of heald's analysis and proof story as possible.

### What the owner and the coordinator have agreed so far

1. Unrestricted monadic bind costs heald its analysis past each bind: no
   LL(1) check, no FIRST or FOLLOW, no expected-next, and nothing the
   current Lean model proves.
2. Whatever is added must change the type. A context-sensitive grammar is
   a different type (call it `Dynamic`) that `check` does not accept, so
   the compiler stops anyone from treating it as statically checked.
   `Dynamic` is closed upward: any grammar that contains a dynamic part
   is dynamic, as well as what follows it.
3. The entry may be a separate namespace in the same library, a pipeable
   function (such as `andThen`) that turns a grammar dynamic from that
   point, or both, with the function entering the namespace's type.
4. A working hypothesis, which you should try to break: a staged design.
   The continuation of each bind returns an ordinary static grammar,
   which heald checks when it is produced, before it reads input (cached
   per grammar object), so the Lean theorems apply to every stage. The
   one new claim, that a sequence of checked stages parses correctly,
   would need its own Lean statement.
5. Restricted forms may give the needed power while keeping analysis: a
   counted repetition `count(n, g)`, selective functors that choose
   between branches known in advance, and value-dependent grammars.
6. Many constraints that look context-sensitive are checks on an ordinary
   parse, done in two passes: matching XML tags, declare-before-use,
   consistency across lines. They do not need bind. The first consumer,
   fourth-out's Retrosheet baseball data, is context-free with a
   game-state layer checked after the parse.

## Candidates to verify (from memory; none is verified yet)

Confirm or drop each. Find what is missing.

- Data-dependent grammars: Jim, Mandelbaum and Walker, POPL 2010; the
  Yakker tool.
- Selective applicative functors: Mokhov and colleagues, ICFP 2019; the
  Parsley library: Willis, Wu and Pickering, ICFP 2020, staged selective
  parser combinators.
- Total parser combinators: Danielsson, ICFP 2010, in Agda.
- Verified parsers for binary formats with dependent lengths: EverParse
  (Ramananandro and colleagues, USENIX Security 2019, F*), Narcissus
  (Delaware and colleagues, ICFP 2019, Coq).
- The verified LL(1) parser generator of Lasser and colleagues, ITP
  2019, Coq, and any later work by that group.
- Interval parsing grammars, around PLDI 2023.
- Library practice: Parsec and megaparsec, attoparsec, cats-parse
  (Scala, which splits parsers that may consume nothing from those that
  must), Chevrotain, Kaitai Struct, and any parser library that mixes a
  statically analyzed core with a dynamic extension.

## Method

1. Requirements. List the context-sensitive formats worth supporting,
   each with a concrete example (length prefixes, a header that fixes
   later shape, delimiters chosen in the input, version-selected
   syntax), and which of them two passes already handle.
2. Survey. For each source, write a note in `sources/<short-name>.md`
   with the full citation, a stable link (DOI, arXiv or publisher), the
   date you accessed it, the license of any artifact, and what it
   actually claims, quoted where a claim matters. Mark every statement
   "verified" (you read the source) or "unverified" (you did not). Never
   cite a source you could not open as verified.
3. Compare. In one table, give for each candidate:
   - what it can express;
   - how much ahead-of-time analysis it keeps (LL(1), FIRST, FOLLOW,
     expected-next);
   - whether its correctness is mechanically proved, in which prover,
     and what exactly is proved;
   - what modeling it in Lean 4 would cost, given heald's model;
   - how well it composes with an applicative core;
   - its license, for taking ideas or code into an MIT project.
4. Recommend one design, or a ranked short list. Argue against it: for
   each claim, give an example that separates it from its nearest weaker
   or stronger variant, and say what would make you change your mind.
   Test hypothesis 4 directly and report where it fails.
5. Sketch the Lean statements the recommendation would need, labeled
   "proposed, not approved". The owner approves statements before any
   proof is written.

## Deliverables

- `report.md`: the requirements, the comparison table, the
  recommendation with its argument against itself, the Lean statement
  sketch, open questions for the owner (each one question, in plain
  words, with your recommendation and what each option costs), and a
  list of every invented element.
- `sources/`: one note per source, as above.
- `log.md`: what you searched, where, and what you could not reach.

## Writing

American spelling, plain direct prose, no emoji, no marketing words.
Say what you checked and what you did not. A short report that is right
beats a long one that guesses.
