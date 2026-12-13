# T01: heald's design, as a design document

## Task

Write heald's design as one Markdown file,
`docs/plans/2026-12-13-heald-design.md`. This task produces a document
only. No code goes into `src/`, `test/` or `proofs/`. The owner approves
the design before any implementation tranche is written.

`src/` and `proofs/heald/` do not exist yet (AGENTS.md, "Status").
`vision.md` states what to build: an applicative parser library on
Effect v4 whose grammars can be analyzed before input arrives, so that
an editor can check a line as it is typed and say what may come next.
Read `vision.md`, AGENTS.md, `docs/use-cases.md`, `docs/lean.md`,
`docs/prior-art.md` and both notes under `docs/references/` in full.

The owner cannot judge parsing theory on its merits and said so. The
design is credible only if it rests on four anchors, which the owner
named on 2026-12-13:

1. established computer science, with its published proofs;
2. the choices of well-tested libraries;
3. proofs tied to the code that actually ships;
4. strong tests.

Every decision in the design names the anchor it rests on and the
source behind it.

Sources. The session has no network. The coordinator's notes record
what was checked on 2026-12-13:

- `docs/references/parsing-sources.md`: 19 numbered entries, each with
  a citation, what was read, what the work contains and whether the
  claim was verified. Cite every paper, book section and library from it
  by entry number. Use a source only for what its entry says it
  contains. Where an entry says CORRECTED or NOT FOUND, follow the
  entry: for example, entry 4 does not support "Scallion proves
  completions", and entry 10 does not support quoting the Dragon Book on
  LL(1) unambiguity.
- `docs/references/mathlib-cfg.md`: Mathlib's `ContextFreeGrammar`,
  `Symbol` and `Language` at tag `v4.35.0`, quoted.
- `docs/prior-art.md`: entries marked "from memory" that neither note
  confirms are marked "unverified" wherever the design uses them.

The owner settled the questions below with the coordinator on
2026-12-13. The design works them out in enough detail that a builder
new to parsing could plan the implementation tranches from it without
asking the owner.

## Input domain

The design covers:

- grammars built only from heald's combinators, over a terminal type
  `T` with decidable equality: terminals, pure values, map, sequence
  (applicative product), choice, the empty grammar, labels, and
  recursion through named references (ruling 8);
- the character instance: `T` is a Unicode code point, and input is a
  JavaScript string (ruling 10);
- any input sequence of terminals, including the empty one, and every
  prefix of every input (for expected-next);
- grammars of any size, but the analysis and the parser are expected
  to serve editor lines and configuration files, well under a megabyte
  (`vision.md`, "Non-goals").

Outside the domain, the design says what heald does, and gives each
case its own named refusal or diagnostic that reports where it applies.
heald never guesses. The cases:

- a grammar that is not LL(1): a conflict naming the rule, the two
  alternatives and the token they share (rulings 2 and 3);
- a left-recursive grammar: refused by name, with the cycle (ruling 12);
- a reference that is never defined, or defined twice;
- an alternative that can never be chosen because it derives no string
  (a useless rule), if the design decides to refuse it; say which;
- input that is not exact for the character instance, such as a string
  holding an unpaired UTF-16 surrogate (ruling C3);
- input that does not parse: the first error, with its position and
  the full set of expected terminals or labels (ruling 5).

Out of scope for 1.0, listed as later work with what the design leaves
in place for each: a separate lexer (ruling 4), error recovery past the
first error (ruling 5), an editor plugin (ruling 3), streaming input,
monadic bind, and grammars beyond LL(1).

## Rulings (owner, 2026-12-13; all settled)

1. **Context-free meaning, unordered choice.** A heald grammar denotes
   a context-free language. Choice is between alternatives, never
   "first match wins". Mathlib's `ContextFreeGrammar.language`
   (`docs/references/mathlib-cfg.md`) is the reference definition the
   proofs are stated against. Ordered choice (PEG; entry 13) was
   considered and declined, because a grammar author's mistake would be
   resolved silently and the analysis would be weaker.
2. **LL(1) only, checked when the grammar is built.** heald accepts a
   grammar only if, at every choice, the next single terminal decides
   the alternative, computed from FIRST and FOLLOW sets and nullability
   (entries 10 and 11). The design says plainly that ambiguity of an
   arbitrary context-free grammar is undecidable (entry 9), and that
   the LL(1) check is the decidable sufficient condition heald uses.
   A conflict reports the rule, the two alternatives and the terminal
   they share, and suggests the left-factored form; heald never
   rewrites a grammar on its own. A general parser (Earley, entry 14)
   was considered and declined, because ambiguity would then surface
   only at runtime.
3. **Feedback to grammar authors.** Building a grammar does not make it
   parseable. `check` returns a `Result` of a checked grammar or the
   list of conflicts, and only a checked grammar has `parse` (the smart
   constructor pattern; skill `exact-and-total`). A test helper fails a
   test with the full conflict message. A command-line check may
   follow; an editor language-service plugin is later work.
4. **Generic core, characters first, no lexer in 1.0.** The core is
   written over any terminal type `T`, as Mathlib's grammar is generic
   over its alphabet. The character instance and its helpers ship in
   1.0. Labels give named expectations ("a base number"), as Parsec's
   `<?>` does (entry 12). A lexer is later work and must not need a
   core change.
5. **Stop at the first error.** Parsing reports the first error with
   its position and the full expected set. The result type has a
   non-empty list of diagnostics, which holds one in 1.0, so that recovery
   (panic mode on FOLLOW sets; entries 10 and 11) can come later
   without an API change.
6. **Verification-guided development (entry 6).** The Lean model is
   executable: nullable, FIRST, FOLLOW, the LL(1) check, the parser
   and expected-next are Lean functions, and the theorems are about
   those functions, stated against Mathlib's `language`. The
   TypeScript transcribes the model function for function, with a
   correspondence table that a gate checks. Lean's compiled program and
   the TypeScript are run on the same generated grammars and inputs,
   randomly and exhaustively up to a small bound, and must agree; this
   runs in `bun run verify`. The design states the gap that remains.
   Writing the core in Dafny and compiling it to JavaScript was
   considered and declined (no Mathlib definition, no idiomatic Effect
   output, a runtime dependency).
7. **Mathlib.** `proofs/heald` depends on Mathlib at tag `v4.35.0`,
   commit `56a005855ea17e0b0958f73ec801ae140b0a1679`. The gate fixtures
   stay free of it. Lean's totality checking gives termination of the
   model's functions.
8. **Grammars are data.** A grammar is a value separate from how it is
   run (free structure; entry 7), so that a later interpreter can be
   added without changing grammars users write.
9. **Layers.** The decision-core layers in AGENTS.md: Domain (grammar
   data, smart constructors, positions, diagnostics, conflicts, checked
   grammars), Features (nullable, FIRST, FOLLOW, the LL(1) check, the
   parser, expected-next; each mirrors one Lean function), Format
   (strings to code points with positions; the character
   helpers; diagnostics as text), and the facade (public API). No
   Runtime or Program layer. `eslint.layers.json` is the table.
10. **Characters are Unicode code points.** Positions give line, column
    and offset. Entry 19 says what JavaScript string iteration yields.
11. **The four anchors** above. A provenance table covers every
    algorithmic component (skill `compose-published-primitives`).
12. **Left recursion is refused by name** (`vision.md`, "Non-goals").
    The combinators heald ships (optional, repetition, separated lists,
    and left-associative chains) cover the usual cases.

The owner also approved four guards against later rewiring: the core
is exercised on a non-character alphabet in its tests from the start;
the result type of ruling 5; editor feedback goes through `check`
alone; and grammars stay plain data (ruling 8).

## Rulings (coordinator, 2026-12-13; all settled)

These are coding decisions within the owner's rulings. Each takes the
stricter option.

### C1. Expected-next is exact

Grune and Jacobs record that a
strong-LL(1) parser, driven by FOLLOW sets, can make wrong
empty-string moves before it reports an error (entry 11, Fischer, Tai
and Milton 1979). An expected set read after such moves can offer a
terminal the parser then rejects, which `vision.md` names as an
anti-goal. The design says how heald computes the expected set so
that it is exact (a terminal is offered after prefix `p` exactly when
some `p t w` is in the language), whether by full LL(1) parsing
(entry 11, section 8.2.4), by reading the set before any empty move,
or another published method, and proves it in Lean.

### C2. LL(1) implies unambiguous, by proof

No checked
source states it (entry 10). The design states it as a theorem of the
Lean model, labeled derived, and cites Krishnaswami and Yallop
(entry 2) as the closest published result.

### C3. Exact input

A string with an unpaired surrogate is refused
with a named diagnostic at its offset, never parsed as a replacement
character (skill `exact-and-total`).

### C4. Values as well as membership

Beyond "the parser accepts
exactly the language", the design states what value a successful
parse returns (the value of the grammar's denotation along the unique
derivation) and whether the Lean model proves it. Recommend; the
stricter option is to prove it.

### C5. A concrete link from Lean to TypeScript

The design defines the shared serialization that the differential tests
exchange with Lean's compiled program (grammars, inputs, results), and
where that code lives (outside `src/`). It defines how the bounded
exhaustive generator enumerates grammars and inputs, with its bounds.
It says how the correspondence table is checked.

### C6. Prior verified LL(1) work

The design compares heald's proof
plan with Lasser et al.'s verified LL(1) generator (entry 3),
Krishnaswami and Yallop (entry 2) and Edelmann et al. (entry 4), and
says what heald takes from each (definitions, proof structure,
termination arguments) and what it does differently.

## What the design must contain

Use these sections, in this order.

1. **Intent.** What heald is for and why, in the owner's terms.
2. **Goals, non-goals and anti-goals.**
3. **Constraints.** From `vision.md`, AGENTS.md and the rulings, each
   with its source.
4. **Approaches.** Each decision the owner made (rulings 1, 2, 4 and
   6), the alternatives considered, what each trades off, and the
   choice.
5. **The grammar.** The combinators, the grammar data type, named
   references with recursion, labels, smart constructors. How a
   heald grammar translates to a Mathlib `ContextFreeGrammar`, stated as
   a definition for review.
6. **The analysis.** Nullability and the FIRST and FOLLOW sets as least fixpoints over
   the grammar, their termination argument, the LL(1) check, the
   left-recursion check, and every named conflict and refusal.
7. **The parser.** The predictive algorithm, its result type, the
   first-error diagnostic, and the values it returns (ruling C4).
   Linear time, with the argument.
8. **Expected-next.** How the expected set after a prefix is computed,
   and why it is exact (ruling C1). How labels appear in it.
9. **The character instance.** Code points, positions, unpaired
   surrogates, the character helpers, and diagnostics rendered as text
   with an example from the Retrosheet use case.
10. **The Lean model.** Its modules under `proofs/heald`, the
    definitions, and every theorem, each labeled published, derived,
    experimentally checked or unresolved (skill `proof-dossier`), with
    the Mathlib definitions it uses. Map each theorem to the claims in
    `docs/lean.md` (A1 to A7), revised for LL(1).
11. **The link between proof and code.** Ruling C5 in full, and the
    gap that remains.
12. **Module map.** Each TypeScript module, its layer, and what it
    exports, checked against `eslint.layers.json`, with the Lean
    function each one mirrors.
13. **Provenance.** A table with one row per algorithmic component
    (nullable, FIRST, FOLLOW, the LL(1) check, left-recursion
    detection, the parser, expected-next, the grammar translation, the
    code-point decoder, the bounded generator, and any others): its
    source by entry number and section, and its fidelity (faithful,
    adapted or invented). An adapted row says what changed. An invented
    row says why no published source fits and what the standard
    alternative would cost.
14. **Worked examples.** Each traced step by step:
    - the Retrosheet `K` / `K+…` conflict, its message, and the
      left-factored grammar passing the check;
    - nullability and the FIRST and FOLLOW sets for a small recursive grammar,
      iteration by iteration;
    - a parse of `S8/L8LM.1-2` against a Retrosheet-shaped event grammar,
      and the error and expected set for `S8/L8LM.1-5`;
    - expected-next after `S8/L8LM.1-` (`docs/use-cases.md`: a base
      number or `H`);
    - a case where a FOLLOW-driven parser would offer a wrong
      completion, and what heald does instead (ruling C1);
    - a JSON fragment, to show the core unchanged for a second grammar;
    - an input with an unpaired surrogate.
15. **Claims and their checks.** Every claim the design makes about a
    procedure, each with the proof or test that would show it, and for
    each one an example that separates it from its nearest weaker or
    stronger variant. Name the property-based tests, the bounded
    exhaustive tests and the differential tests the implementation will
    write.
16. **Adversarial review.** Follow the vendored skill
    `adversarial-procedure-review`: the claims table, the restrictions
    the representation adds beyond the intended meaning, separate
    soundness and completeness passes, examples that separate each
    claim from its neighbors, and the bounded oracle. Record what it found and what changed.
17. **Implementation tranches.** A proposed order, each small enough to
    converge in two corrections, with what each delivers and which
    bootstrap exception it removes.
18. **Later work.** Lexer, error recovery, editor plugin, grammars
    beyond LL(1), each with what the design leaves in place.
19. **Open questions for the owner.** Only questions whose answer would
    change what gets built, each with the options and a recommendation.

## Tests

The task changes no code, so its tests are checks on the document. The
reviewer checks each row.

| Fact | Counterexample that must not pass |
| --- | --- |
| Each ruling, owner's and coordinator's, is followed, checked one at a time. | A design that resolves a conflict by trying the alternatives in order, or rewrites a grammar on its own. |
| Every decision gives its anchor and a source entry. | "Standard practice", or an entry cited for something its (c) does not say. |
| The expected set is exact. | A FOLLOW-driven design whose expected set, read after an empty-string move, offers a terminal no continuation accepts. |
| Each named refusal or diagnostic has its own case and reports where it applies. | One error type for a conflict, left recursion, an undefined reference and an unpaired surrogate. |
| The LL(1) check is decidable and the design says it is sufficient for unambiguity but not necessary. | A claim that heald detects every ambiguous grammar. |
| Each theorem is about the Lean function the TypeScript mirrors, against Mathlib's `language`. | A theorem about an abstract relation with no executable counterpart, or stated against heald's own definition of a language. |
| The differential and bounded tests would catch a transcription error in each Features function. | A test plan in which a TypeScript FIRST that drops a terminal reached through a nullable prefix still passes. |
| The termination arguments name a structurally smaller argument or a decreasing measure (skill `exact-and-total`). | A fixpoint loop that stops "when nothing changes" with no bound on the number of rounds. |
| The generic core is exercised on a non-character alphabet. | A design whose only tests use characters. |
| Each worked example starts from a stated grammar and input and shows every step. | An expected set given without the parser state it came from. |
| Each provenance row gives an exact source entry and section, or says invented, with the reason and the standard alternative. | A published source cited for a rule it does not contain. |
| The Retrosheet grammar in the examples follows `docs/use-cases.md` and is marked as test material outside the core. | Baseball terms in a Domain or Features type. |

## Rules

- Edit only `docs/plans/2026-12-13-heald-design.md`. Do not edit
  `vision.md`, AGENTS.md, CLAUDE.md, this task, the backlog, the
  references, any config, any vendored file under `.claude/skills/` or
  `tools/`, or anything under `src/`, `test/` or `proofs/`.
- Write in American English, plainly, for a builder new to parsing.
  The prose gate (`bun run prose`, part of `bun run check`) must report
  no blocking finding in the new file; fix the wording, never add a
  keep entry.
- Use no emoji.
- Code in the design is illustration only: TypeScript sketches in
  Effect v4 style and Lean sketches are welcome, labeled as sketches.
- If a ruling looks wrong or two rulings conflict, say so in "Open
  questions for the owner" and follow the rulings as written.

## Done when

- The design file exists with every section above.
- `bun run check`, `bun run test` and `bun run proofs` pass, exactly as
  written.
- The handoff lists the open questions for the owner, every source the
  design marks unverified, and any place the design departs from
  `docs/prior-art.md` or `docs/lean.md`.
