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
`docs/prior-art.md` and all three notes under `docs/references/` in full.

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
- `docs/references/json-rfc8259.md`: JSON's grammar from RFC 8259,
  quoted, with what it means for heald.
- `docs/prior-art.md`: an entry marked "from memory" that no note
  confirms may be mentioned as background, marked "unverified", but no
  decision may rest on it.

The notes support a comparison with prior work at the level their
entries describe; they do not give each paper's proofs or algorithms in
full. Where the design needs an algorithm no entry gives, it states the
algorithm itself, labels it adapted or invented in the provenance table,
and says which entry it starts from. A decision that is not algorithmic
(a layer, a name, a file) cites the ruling or repository document that
settles it. The Retrosheet grammar fragments are illustrations built
from `docs/use-cases.md`, labeled as such; they need not cover all of
Retrosheet. The `K` / `K+…` pair is a constructed example (the use-case
note gives the event shape but no such pair).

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

13. **Error precedence.** When input holds a syntax error and, later,
    malformed text (an unpaired surrogate), heald reports whichever
    comes first in reading order. Decoding happens as parsing advances,
    and parsing stops at the first problem (owner, 2026-12-13, answering
    task review finding F11).
14. **Approval boundaries.** The owner's approval of the design is also
    the approval of its theorem statements (skill `proof-dossier`,
    "One approval, at the statements"), so the design states each
    theorem exactly, as Lean signatures with every definition they use.
    Proofs follow without a second approval of statements. The finished
    proof dossier comes back to the owner for review before heald relies
    on it (owner, 2026-12-13, answering F11).

The owner also approved four guards against later rewiring: the core
is exercised on a non-character alphabet in its tests from the start;
the result type of ruling 5; editor feedback goes through `check`
alone; and grammars stay plain data (ruling 8).

## Rulings (coordinator, 2026-12-13; all settled)

These are coding decisions within the owner's rulings. Each takes the
stricter option.

### C1. Expected-next is exact

The exact specification: after a prefix `p` of terminals, a terminal
`t` is offered exactly when some `w` makes `p t w` a member of the
grammar's language; end of input is offered exactly when `p` itself is
a member. If no continuation of `p` is a member, `p` is an invalid
prefix, and the answer is the first-error diagnostic in place of an
expected set. The query is over the language, so a branch that derives no finite
string (a nonproductive branch) contributes nothing.

Grune and Jacobs record that a parser driven by FOLLOW sets can make
wrong empty-string moves before it reports an error (entry 11, Fischer,
Tai and Milton 1979). An expected set read after such moves can be
wrong in either direction (task review F3). In `S → x A b | y A c`,
`A → a | ε`, the exact set after `x` is `{a, b}`; a global FOLLOW for
`A` includes `c`, and if `c` triggers the empty move for `A`, the
remaining stack is `b`, whose FIRST set lacks `a`. The trace shows
three observations apart: the global prediction row for `A`, which
holds the extra `c`; the syntax error at lookahead `c`, whose exact
expectations are `{a, b}`, against the `{b}` left after the wrong empty
move; and the answer for the invalid prefix `xc`, which is a diagnostic.
The design says how heald computes the set so that it meets the
exact specification, citing a published method where one exists (for
example full LL(1), entry 11, section 8.2.4) and proving it in Lean.

The design states its convention for FOLLOW: which nonterminals count
as reachable, and whether nonproductive alternatives are kept in FIRST
and FOLLOW. A grammar such as `S → a D`, `D → b D` (no finite string)
shows the difference between syntactic FIRST and the language-based
FIRST of `docs/lean.md` claim A2; the design says which heald uses
where, and whether it refuses nonproductive rules.

### C2. LL(1) implies unambiguous, by proof

No checked
source states it (entry 10). The design states it as a proposed theorem
of the Lean model, with derivations that record which alternative each
step takes (C4), and cites Krishnaswami and Yallop (entry 2) as the
closest published result. Skill `proof-dossier` reserves the label
derived for a statement with a kernel-checked proof, so every theorem
in the design is labeled proposed until its proof exists.

### C3. Exact input

A string with an unpaired surrogate is refused
with a named diagnostic at its offset, never parsed as a replacement
character (skill `exact-and-total`).

### C4. Values as well as membership

Mathlib's `language` is a set of terminal lists and its rules a
`Finset`, so membership cannot say that a derivation is unique or tell
apart two alternatives with the same strings and different values
(task review F5). The design defines derivations that name the
alternative taken at each choice (production-identified derivations),
the value a derivation denotes, and a bridge theorem: a string has such
a derivation exactly when it is in Mathlib's `language` of the
translated grammar. It then states, and the proof tranche proves, that
a successful parse returns the value of the unique derivation of its
input. Proving values is required (coordinator, as the stricter option;
the owner raised no objection on 2026-12-13).

The design says what it assumes about the functions a user passes to
`map` (pure and total, as Effect code is required to be) and what the
differential tests can and cannot represent of them: the wire format
holds grammar structure and values built from a fixed set of
constructors. Arbitrary TypeScript functions cannot cross it.

### C5. A concrete link from Lean to TypeScript

The design defines the shared serialization that the differential tests
exchange with Lean's compiled program (grammars, inputs, results), and
where that code lives (outside `src/`). It defines how the bounded
exhaustive generator enumerates grammars and inputs, with its bounds.
It says how the correspondence table is checked: a gate that fails on a
missing, extra or stale entry.

### C6. Prior verified LL(1) work

The design compares heald's proof
plan with Lasser et al.'s verified LL(1) generator (entry 3),
Krishnaswami and Yallop (entry 2) and Edelmann et al. (entry 4), and
says what heald takes from each and what it does differently, at the
level the notes describe. A termination measure or proof structure the
notes do not give is heald's own, labeled so.

### C7. Conflicts and refusals, precisely

A conflict's witness is a lookahead that may be end of input: two
alternatives that both derive the empty string, such as two different
`pure` values at the start, conflict on end of input and share no
terminal (task review F4). Each alternative has a stable identity that
the conflict reports. heald suggests a left-factored form only when the
facts support one; two empty alternatives with different values have no
such repair, and the message says so. `check` reports structural
refusals (left recursion, undefined or doubly defined references, and
any other the design adds) as well as prediction conflicts.

### C8. Cost, progress and stack safety

"Linear time" comes with its cost model (task review F6): the bound in
input length for a fixed checked grammar, its dependence on grammar
size, and how terminal comparison, the functions passed to `map`,
output construction and expected-set computation enter it. The design
shows the parser does not rescan a growing run of nullable symbols
after each terminal. It gives a progress measure for repetition and
every other path that consumes nothing, and a stack-safety argument for
the TypeScript parser on long input (no recursion depth proportional to
input length unless the design bounds it and says so).

### C9. Characters, positions and JSON

Positions state their units (task review F7): what a column counts
(code points or UTF-16 units) and what an offset counts, and how line
breaks are recognized (`\n`, `\r\n`, `\r`). Agreement with
`JSON.parse` is required on well-formed UTF-16 input only;
`docs/references/json-rfc8259.md` records that Bun's `JSON.parse`
accepts a raw unpaired surrogate, which heald refuses by ruling C3 and
tests separately. The position examples include at least one character
outside the Basic Multilingual Plane and one line break. The JSON
grammar is restated to be LL(1), with the argument that it accepts the
same strings as RFC 8259's.

### C10. Evidence and its timing

The design separates three kinds of evidence (task review F9): what
its author ran while writing it, in scratch files outside the
repository, with the commands and results; what the implementation
tranches will run in `bun run verify`; and what an independent reviewer
checks once a design and oracle output exist. Proposed checks are
labeled proposed. Agreement between Lean and TypeScript can expose a
transcription error but not an error both share, so the bounded oracle
is independent of both: it decides membership by searching
derivations of the translated grammar (Mathlib's relation, bounded),
with an argument that the bound loses no answer it reports as negative.
Expected-next answers near the bound say how they avoid missing a
continuation longer than the bound. Each Features function has a
planted defect that the plan shows its tests catch, and the plan checks
the values `map` produces and that each theorem's hypotheses can be met
(not vacuous).

### C11. Gates in the first tranches

The tranche plan puts each gate's new demand in the tranche that
triggers it (task review F10): the first code in a layer updates
`docs/diagrams/layers.ts` (the layer stops being drawn as planned) and
regenerates the drawing; the first tranche with `src/` has at least one
documented export and removes the TSDoc bootstrap exception; the first
`proofs/heald` tranche has at least one theorem in its inventory and
axioms report and removes the proof bootstrap exception; and the first
tranche that needs Mathlib fetches its cache into the supervisor
worktree before the session, since the sandbox has no network.

### C12. Departures and the vision's goals

The rulings depart from `docs/lean.md` (task review F8): its proposal
to ship 1.0 without proofs is superseded by rulings 6 and 7, and claim
A6 assumed backtracking. The handoff names each departure. The design
covers every goal in `vision.md`, "Goals", explicitly: pure, map, zip
and apply, choice, repetition, optional, separated lists, labels, lazy
recursion, and the character and string building blocks. Laws
(applicative and alternative) are stated at an observation boundary,
the language and the successful values, since two equal expressions can
differ in whether the LL(1) check admits them.

### C13. The sandbox

The third sandbox probe (2026-12-13) ran `bun run check`, `bun run
test` and `bun run proofs` in the editing profile, and all three passed
(task review F1). The proof gate writes only under `proofs/`. The
design session may run scratch experiments under its own temporary
directory and must not commit them.

A Codex reviewer runs with its own home directory, where elan's Lean
toolchain is not visible, so `bun run proofs` can fail in a review
sandbox when Lake tries to download Lean (second task review F1). That
is a property of the environment; the tree is not at fault. The coordinator runs the owner's
check, `bun run verify`, outside the sandbox after every step and
records the result as a session ruling; reviewers read that ruling.
T01 does without Mathlib: its Lean blocks need not elaborate during T01
(C14).

### C14. The approval text and its life

The Lean blocks in section 10 that are headed "Statement" are the
approval text of ruling 14: each a definition or a theorem signature,
complete, with no elided arguments. Other Lean is a sketch and says so.
They need not elaborate in T01, since T01 has no Mathlib. The first
proof tranche elaborates them verbatim against pinned Mathlib before
proving anything. A change needed for that, or later, that alters what
a statement means returns to the owner for approval; a change of syntax
only is recorded in the dossier. The finished dossier is reviewed by the
owner before any implementation relies on it (ruling 14). The design
tracks proof status (proposed, then proved) apart from provenance
(published, derived, experimentally checked, unresolved).

### C15. Terminals: equality, classes and payloads

Terminals reach the grammar two ways: a single terminal matched by the
supplied equality, and a class matched by a decidable predicate (such
as "any digit", which the character helpers need). The design says how
classes enter FIRST and FOLLOW sets (for code points, for example, as
finite unions of ranges), how the LL(1) check compares two classes, and
how both reach the Mathlib translation, whose rules form a finite set:
for a finite alphabet (code points are finite) by expansion or an
equivalent construction, and otherwise by a stated restriction. A
terminal parser yields the actual input token, never a representative,
so a `map` that reads a field the equality ignores sees the input's
value (second task review F6). The test alphabet has tokens that are
distinct but equal under the supplied equality, and they must change
observable results: competing alternatives on them conflict, one
alternative accepts either, and a `map` reading the ignored field
returns the input's value.

### C16. Independent evidence at the grammar boundary

The translation from heald's grammar to the lowered form that the
analysis, the parser and the oracle all read can drop an alternative
without any of them noticing (second task review F7). The design adds
evidence that does not go through that translation: hand-written
expected results for source-level grammars, or an interpretation of the
source grammar itself. The correspondence gate is tested on missing,
extra, stale and empty inventories. The oracle's bound has a separating
case: enumerating inputs only up to length two against `S → a b c` must
still offer `b` after `a`. T01 runs no executable checks; its evidence
is hand traces, labeled as such, and every executable check is
proposed for a named tranche.

### C17. Mathlib in CI and in the sandbox

The first tranche that needs Mathlib (second task review F8) brings its
intake record, pins Mathlib and every dependency Lake resolves, and
works in both places it runs: offline in the supervisor worktree, with
the cache fetched beforehand, and from a clean checkout in CI, where
`check-axioms.sh` starts with `lake clean`. The tranche that adds the
compiled Lean runner for the differential tests says where it builds and
how that build relates to the proof gate's clean build.

## What the design must contain

Use these sections, in this order.

1. **Intent.** What heald is for and why, in the owner's terms.
2. **Goals, non-goals and anti-goals.**
3. **Constraints.** From `vision.md`, AGENTS.md and the rulings, each
   with its source.
4. **Approaches.** Each decision the owner made (rulings 1, 2, 4 and
   6), the alternatives considered, what each trades off, and the
   choice.
5. **The grammar.** The combinators (C12), the grammar data type,
   named references with recursion, labels, smart constructors, and
   the stable identity of each alternative (C7). How a
   heald grammar translates to a Mathlib `ContextFreeGrammar`, stated as
   a definition for review.
6. **The analysis.** Nullability and the FIRST and FOLLOW sets as least fixpoints over
   the grammar, their termination argument, the LL(1) check, the
   left-recursion check, and every named conflict and refusal.
7. **The parser.** The predictive algorithm, its result type, the
   first-error diagnostic, and the values it returns (ruling C4).
   The cost model, progress measures and stack safety (C8).
8. **Expected-next.** How the expected set after a prefix is computed,
   and why it is exact (ruling C1). How labels appear in it.
9. **The character instance.** Code points, positions and their units,
   line breaks, unpaired surrogates and error precedence (ruling 13,
   C9), the character helpers, and diagnostics rendered as text with
   an example from the Retrosheet use case.
10. **The Lean model.** Its modules under `proofs/heald`, the
    definitions, and every theorem as an exact Lean signature (ruling
    14), each labeled published, proposed, experimentally checked or
    unresolved (skill `proof-dossier`; C2), with the Mathlib definitions
    it uses. The production-identified derivations, the value relation
    and the bridge to Mathlib's `language` (C4). A specification for
    FOLLOW in terms of the contexts a nonterminal occurs in. Map each
    theorem to the claims in `docs/lean.md` (A1 to A7), revised for
    LL(1), and name each departure (C12).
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
    write, and label each check run, proposed or for an independent
    reviewer (C10).
16. **Adversarial review.** Follow the vendored skill
    `adversarial-procedure-review`: the claims table, the restrictions
    the representation adds beyond the intended meaning, separate
    soundness and completeness passes, examples that separate each
    claim from its neighbors, and the independent bounded oracle (C10).
    Record what was run, what it found and what changed.
17. **Implementation tranches.** A proposed order, each small enough to
    converge in two corrections, with what each delivers, which
    bootstrap exception it removes and which gate demand it meets
    (C11).
18. **Later work.** Lexer, error recovery, editor plugin, streaming
    input, monadic bind, grammars beyond LL(1), each with what the
    design leaves in place.
19. **Open questions for the owner.** Only questions whose answer would
    change what gets built, each with the options and a recommendation.

## Tests

The task changes no code, so its tests are checks on the document. The
reviewer checks each row.

| Fact | Counterexample that must not pass |
| --- | --- |
| Each ruling, owner's and coordinator's, and each approved guard is followed, with a pointer to the section that does it. | A design that resolves a conflict by trying the alternatives in order, rewrites a grammar on its own, or omits the pointer for one ruling. |
| Every decision gives its anchor and a source entry, or the ruling or document that settles it. | "Standard practice"; an entry cited for something its (c) does not say; a verified section title used as evidence for an unchecked theorem or algorithm. |
| The expected set meets the exact specification of C1. | A design that offers an extra terminal, misses one (`S → x A b \| y A c`, `A → a \| ε` after `x`), answers an invalid prefix with a set, or stops offering at a complete prefix that has a longer continuation. |
| Each named refusal or diagnostic has its own case and reports its location, cycle or alternative identities. | One error for a conflict, left recursion, an undefined reference and an unpaired surrogate; a conflict without both alternatives; unexpected end of input or trailing input without a position. |
| The LL(1) check is decidable and the design says it is sufficient for unambiguity but not necessary. | A claim that heald detects every ambiguous grammar; a check that accepts the unambiguous `S → a \| a b`; a conflict on end of input or on FIRST against FOLLOW that goes unreported. |
| Each theorem is about the Lean function the TypeScript mirrors, against Mathlib's `language`, with values (C4). | A theorem about an abstract relation with no executable counterpart; a recognizer that returns the same value for every input; a translation that loses which alternative was taken. |
| The differential and bounded tests catch a transcription error in each Features function, and the correspondence gate fails on a missing or stale entry. | A plan in which a TypeScript FIRST that drops a terminal reached through a nullable prefix still passes, or a Features function with no planted-defect control. |
| The termination and progress arguments name a structurally smaller argument or a decreasing measure (skill `exact-and-total`). | A fixpoint loop that stops "when nothing changes" with no bound; repetition of a nullable grammar with no progress measure; a long valid input that overflows the stack. |
| The generic core is exercised on a non-character alphabet. | A design whose only tests use characters, or numeric stand-ins for code points; the test alphabet has structured tokens, including distinct values equal under the supplied equality. |
| Each worked example starts from a stated grammar and input and shows every step, with the transition, lookahead or fact added. | An expected set given without the parser state it came from; a plausible final answer over a wrong trace. |
| Each provenance row gives an exact source entry and section, or says adapted with the changed invariant, or invented with the reason and the standard alternative. | A published source cited for a rule it does not contain; an adapted algorithm labeled faithful. |
| The Retrosheet grammar in the examples follows `docs/use-cases.md` and is marked as test material outside the core. | Baseball terms in a Domain or Features type; a fixture that offers `1` after `S8/L8LM.1-`. |
| The JSON grammar is restated as LL(1) and shown equivalent to RFC 8259's, and `JSON.parse` agreement is scoped to well-formed UTF-16. | The RFC grammar used as written; a differential test that expects heald to accept what `JSON.parse` accepts with a raw unpaired surrogate. |
| Error precedence follows ruling 13 in both orders. | With grammar `S → a`, the input `x` then an unpaired surrogate reported as malformed text, or the reverse order reported as a syntax error. |
| The LL(1) check accepts what it should. | A check that refuses the LL(1) grammar `S → a R`, `R → ε \| b` (sound only by rejecting too much). |
| Expected-next ignores nonproductive branches and reaches past the oracle's bound. | An offer that only a nonproductive branch supports; an oracle bounded at length two that loses `b` after `a` in `S → a b c`. |
| Parsing stays linear with a growing nullable tail. | `S → a S A \| ε`, `A → ε` on `aⁿ` taking time quadratic in `n` from rescanning the tail. |
| JSON accepts well-formed text that RFC 8259 admits, over the character instance's input domain. | A grammar that rejects the six-character string `"\uDEAD"`. |
| Terminals equal under the supplied equality behave as C15 says. | A `map` that sees a representative token in place of the input's. |
| The diff is the design file alone. | Any other file changed. |

## Task review

Codex reviewed the first version of this task (`mxmfde9p-2xqw2p`) and
asked for changes. Each finding is answered here:

| Finding | Answer |
| --- | --- |
| F1 sandbox and tooling | C13; Mathlib offline in C11 |
| F2 source coverage | "Sources", and `docs/references/json-rfc8259.md` |
| F3 exact completions | C1, rewritten |
| F4 conflict witnesses and repair | C7 |
| F5 proof and value semantics | C2 and C4 |
| F6 cost and termination | C8 |
| F7 Unicode and JSON | C9, ruling 13 |
| F8 earlier proof plan and the vision | C12, section 18 |
| F9 oracle and evidence timing | C10, sections 15 and 16 |
| F10 gates for later tranches | C11, section 17 |
| F11 approval boundaries | rulings 13 and 14, C4 |

A second review (`mxmfz2rm-ykcto`) of the revised task asked for
further changes:

| Finding | Answer |
| --- | --- |
| F1 offline Lean | C13 |
| F2 prose review | the coordinator runs the humanized-prose-review skill on the design before the owner reads it; the session runs the prose gate |
| F3 approval text | C14 |
| F4 source claims | "Sources", C6 |
| F5 FOLLOW failure modes | C1 |
| F6 terminal equality | C15 |
| F7 independent evidence | C16 |
| F8 Mathlib in CI | C17 |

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
