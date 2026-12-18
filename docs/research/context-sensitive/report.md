# Context-sensitive parsing after heald 1.0

Research recommendation, December 18, 2026. Proposed for owner review.

## Decision

Keep the 1.0 grammar type and its exact analysis contract. Use two-pass validation now. If a consumer needs parsing that depends on data encountered earlier, add a separate `Dynamic` type with **checked, explicitly bounded stages** first. Support finite selection, exact-length regions and, when necessary, counted repetition of independently delimited elements. Check each ordinary static grammar before parsing its region. A new composition theorem must establish soundness, completeness, unique decomposition and progress for the restricted program. Provide exact expected-next only when its own theorem holds for the language being described.

Reject the unrestricted version of hypothesis 4. An LL(1) check of each returned grammar is insufficient to establish stage boundaries, whole-program ambiguity freedom, termination, or exact completion. The closest published implementation is [EverParse](sources/everparse.md), whose verified LowParse library has dependent sequencing, exact-length truncation, and a strong prefix property. [Vest](sources/vest.md) independently establishes prefix stability, productivity and disjointness for composable dependent formats. [Certified Parsing of Dependent Regular Grammars](sources/dependent-regular.md) gives a Coq specification and proof for bind and a length-dependent netstring. [Interval parsing grammars](sources/ipg.md) supply an independent argument for bounded regions and a decreasing measure. [CoStar++](sources/costar-plus.md) is especially close for validation of a static syntax with predicates. None of these establishes the proposed heald combination as a published theorem.

The current 1.0 owner-approved design says `check` is the only route to a checked grammar. Its model defines `parse` over a complete token list and `parsePrefix` as a parser *state* after consuming the prefix, before any further lookahead (§10.7). Its P5/P5t expected sets characterize existential continuations of the language, including end of input, and P4 ties errors to the longest viable prefix. I read `vision.md`, the relevant sections and statement blocks of `docs/plans/2026-12-13-heald-design.md`, `docs/prior-art.md`, and located the corresponding Lean definitions. I treat the approved statements as the intended contract. The research does not establish that all those statements have already been proved. No implementation, proof or build was run.

## 1. Requirements

Here context sensitivity includes value-dependent syntax even when a particular finite instance has a context-free language. The engineering question is whether a convenient, finite grammar representation knows enough to determine how to consume the rest. Bounded finite alternatives and a fixed count can often be expressed as static grammar data, even if expanding all alternatives is expensive.

| Format pattern | Concrete example | Two-pass solution and limits | Needed facility |
|---|---|---|---|
| Length before undelimited payload | Netstring `5:a,b:c,` (five payload characters, then comma) | First parse length and retain raw suffix; second take exactly five bytes and parse delimiter. A comma-separated payload parser would choose the wrong comma. | Bounded slice followed by literal delimiter, count in explicitly chosen token units. |
| Count of records | `3:ab;cd;ef;!` with three terminated records | Parse the entire list to `!` then compare count, if there is independent framing. Count can delimit a list whose following field also looks like an element. | Counted parsing only in the latter case. |
| Type-length-value | `01 03 AA BB CC 02 …` (hex bytes) | Framing may first read a fixed header, slice payload and decode by tag. This already uses dependent boundary logic in a separate layer. | Header selects a predeclared body grammar on a bounded slice. |
| Earlier header fixes later shape | `columns=2\n10,20\n30,40\n` | Parse comma-separated rows and compare widths, provided all row boundaries are clear. | Validation unless widths determine boundaries or changes to lexing. |
| Version-selected grammar | `v1: {x=1}` vs `v2: {x:1}` | Static left-factored choice if version precedes independent syntax. Parsing an enclosing header and applying version-specific grammar also works. | Finite selection when factoring is unwieldy. |
| Input-chosen delimiter | `<<END\nhello\nEND\n` with arbitrary delimiter word | Read lines and retain text; locate matching delimiter on second pass. If body contains apparent nested records, a static parse of the intended record structure may mis-segment it. | Restricted delimiter scanner or framed stage, with explicit escape/newline convention. |
| Lexical classification from earlier data | C-style `typedef T; T * x;` | A permissive syntax tree/forest plus name resolution may suffice; a deterministic static parser cannot universally choose the intended interpretation from token shape alone. | Separate lexer/parser state or dependent grammar with declared environment, deferred pending use. |
| Matching names and cross-record invariants | `<a></b>`, duplicate object keys, declare-before-use, Retrosheet events inconsistent with preceding game state | Parse ordinary structure and validate values/positions afterward. No need for syntax dependency if structure is available. | Validation on typed result with source locations. |
| Arbitrary offset or forward reference | ELF section table points into earlier bytes; PDF length stored elsewhere | Parse index/header first, then access specified regions or run a second decoder. | Random-access intervals, outside linear stage composition. |

For editor feedback there are distinct requirements. Syntax-valid next tokens must be exactly those with a syntactic continuation, as today. Full format-valid next tokens include value constraints and may be a much smaller set. A separate validation diagnostic can be reported as soon as sufficient data exists. Payload-sensitive next tokens may require token distinctions finer than the static `kind : T → K` partition. For example, all letters may share a kind, but a delimiter selected as `X` excludes `Y` at its final terminator position. The existing P5t class-realization premise does not solve this if distinct payloads of one class select different continuations.

Priority: preserve ordinary syntax analysis and two-pass results, then support predictive sequential formats, then consider arbitrary data-dependent constraints or seeking only against concrete use cases. Retrosheet has no identified requirement for the latter.

## 2. Prior-art comparison

The notes linked below record citations, access dates, artifact license evidence and verification limits. The table assesses fit to heald, instead of asserting that every paper addresses those metrics. `L/F/Fo/E` means an ahead-of-time LL(1) refusal, FIRST, FOLLOW, plus exact expected-next after any prefix. "None shown" means the consulted source supplied no such guarantee. "Local" means the existing heald analysis on a selected static grammar in isolation. Soundness/completeness in these papers refers to their own specifications. Lean cost is an estimate based on the approved model. Licenses refer to the inspected repository/package unless specified. Permissive code licenses generally allow reuse subject to notices and applicable terms, including Apache NOTICE/patent terms where relevant. For GPL compiler code or unknown licenses, use independently implemented ideas with citations; this report imports no code.

| Candidate | Expressivity | L/F/Fo/E retained | Mechanical verification and scope | Lean modeling cost and applicative composition | License |
|---|---|---|---|---|---|
| Static heald + validation | CFG syntax and arbitrary separately computed constraints | All four for syntax; none established for constrained language | Approved Lean P1-P6, U1 and G/A/H statements for core; validation theorem needed for new combined claim | Low, ordinary `map`/post-parse result; independent predicate proof | MIT |
| Finite compile-time `count(n,g)` | Exact fixed repetitions | All four after ordinary lowering/check, which may refuse | Existing CFG theorems if lowering uses existing nodes; equivalence of count definition needed | Low, zip chain; size O(n) | heald MIT |
| [Yakker](sources/yakker.md) | General data-dependent CFGs, parameters, predicates, blackboxes | None shown for full language; separate CFG skeleton may be analyzed | Mathematical transducer language equality and Earley/stack correspondence, mechanization unverified | High, environments, new semantics and generalized parser; applicative fragment embeds | Unknown artifact |
| [Selective functors](sources/selective.md) | Predetermined effects with runtime branch decision | Finite skeleton permits approximate F/Fo/E; L and exactness need guard reasoning | Coq laws for some instances reported by related repo; no parser theorem established | Medium, explicit guarded grammar nodes or static factoring; natural extension of applicative | MIT Haskell; Coq artifact unknown |
| [Parsley](sources/parsley.md) | Selective branching and registers with static AST | Compile-time structural analysis; L/F/Fo/exact E none shown | Type-preserving transformations, full mechanized parser correctness unverified | Medium/high; AST and selective interpreter; optimization staging differs from heald | BSD-3-Clause later Haskell artifact; paper CC BY 4.0 |
| [Danielsson](sources/danielsson.md) | Total monadic combinators, controlled recursive/infinite grammar | Empty-input information indexed; L/F/Fo/exact E none shown | Agda; termination and semantic correctness via derivatives | High, induction/coinduction and indices; applicative fragment supported | MIT current repo |
| [EverParse](sources/everparse.md) | Dependent binary tags and lengths, plus values | Length/kind specifications; L/F/Fo/E none shown | F*; safety and round-trip/unique encoding of LowParse, plus generated specification/code; DSL semantics not formalized | Medium/high; dependent region/spec with bounds; sequential combinators fit | Apache-2.0 current repo |
| [Narcissus](sources/narcissus.md) | Binary relational formats with value dependencies, invariants | L/F/Fo/E none shown | Coq, derivation of correct encoders/decoders relative to shared format and invariant | High for tactic synthesis; medium for specification approach; compositional formats | Fiat component license unverified |
| [Vermillion](sources/vermillion.md) | LL(1) CFG with typed actions | L/F/Fo verified table construction; E unverified | Coq generator and parser soundness and completeness, plus termination | Low for analogies to existing analysis; no dynamic structure | BSD-3-Clause |
| [CoStar](sources/costar.md) | Non-left-recursive CFGs, runtime ambiguity | L no, F/Fo/E as heald none shown | Coq soundness, completeness, ambiguity reporting, termination | High, replace LL with ALL(*) machinery; static syntax composable | BSD-3-Clause |
| [CoStar++](sources/costar-plus.md) | Predicates plus actions on production values | Base syntax analysis possible; L/F/Fo/exact constrained E none shown | Coq unique and ambiguous values, plus completeness and absence of internal Error | Low/medium for adapting predicate semantics to heald; high for ALL(*) | Main BSD-3-Clause, branch unverified |
| [Isabelle LL(1)](sources/isabelle-ll1.md) | CFGs | L/F/Fo verified; E unverified | Isabelle/HOL table/parser correctness and termination | Low as static reference; no bind extension | BSD (variant unverified) |
| [IPGs](sources/ipg.md) | Intervals, random access, dependent repeats, two-pass reads | Static interval termination check; L/F/Fo/E none shown | Mathematical theorem for termination if check passes (blackboxes assumed); SMT analysis, no mechanized parser equivalence found | High, seekable interval semantics and termination certificate; bounded subregions reusable alone | Artifact unknown |
| [Dependent regular grammars](sources/dependent-regular.md) | Regex + monadic bind; conditional parsing and count | Derivative residuals available; L/F/Fo/exact E not established | Coq derivative soundness/completeness, plus netstring spec; full recursive extension unverified | Medium/high, typed relational grammar with multiple results; good model for bind, would replace predictive algorithm for general case | MIT |
| [Vest](sources/vest.md) | Dependent variants, lengths, state-selected formats | Prefix stability, productivity, disjointness facts; L/F/Fo/E none shown | Verus, safety, inverse properties, source-level side-channel properties; prefix lemmas | Medium for borrowing proof structure without serializer; high for full framework, sequential compositional | MIT |
| [Iguana](sources/iguana.md) | Parameterized grammar, arbitrary data constraints, XML/dependent syntax | General GLL; L/F/Fo/E none shown | No mechanization verified; docs acknowledge possible nontermination | High, generalized parsing/environment | Unknown |
| [Morpheus](sources/morpheus.md) | Parser effects, semantic actions and global state | L/F/Fo/E none shown | Safety verification claims in abstract; theorem/prover details unverified | High for logic/automation, explicit contracts otherwise useful | Paper CC BY 4.0, artifact unknown |
| [Parsec](sources/parsec.md) | General monadic parser and effects | L/F/Fo/E none shown; runtime errors | None verified | High for totality/denotation, easy applicative lift | BSD-2-Clause |
| [Megaparsec](sources/megaparsec.md) | General monadic parsing, text/bytes | L/F/Fo/E none shown; runtime errors | None verified | Same as Parsec | BSD-2-Clause |
| [Attoparsec](sources/attoparsec.md) | Monadic network/binary parsing | L/F/Fo/E none shown | None verified | Same as Parsec | BSD-3-Clause |
| [cats-parse](sources/cats-parse.md) | Parsers with typed consumption distinction | Productivity distinguished; L/F/Fo/E none shown | Type-level design, no mechanized theorem verified | Low for analogous positive-consumption witness; composition propagates property | MIT |
| [Chevrotain](sources/chevrotain.md) | Recorded LL(k) grammar, gates depending on runtime state | LL(k) conflicts and syntactic E; exact constrained E and F/Fo unverified | No mechanized proof verified | Medium for guards over recorded alternatives; high for exact syntax/value analysis | Apache-2.0 |
| [Kaitai Struct](sources/kaitai.md) | Declarative binary sizes, switches, positions, substreams, repetitions | Layout calculations; L/F/Fo/E none shown | No proof verified | Medium for bounded substreams, high for arbitrary seek; compositional structures | GPLv3+ compiler, Apache-2.0 JS runtime |
| Proposed bounded stages | Dependent linear framed formats, selected checked grammar each region | Local L/F/Fo/E after selection and framing; finite families precheckable. Global four require new theorems | Proposed Lean 4 composition and progress, plus distinct APIs | Medium, reuse unchanged static machinery at explicit boundaries; dynamic type closed upward | New MIT implementation |
| Unrestricted staged bind | Arbitrary host-generated grammars including dependent recursion | Local checks only; no global guarantees | No such composition theorem established by sources surveyed | High/undecidable in full generality; breaks static data representation | New MIT implementation |

## 3. Why stage checking alone fails

These examples are hand traces against the approved semantics. They are counterexamples to implications from per-stage `check`; they claim no bugs in a currently shipped parser.

### 3.1 A stage needs an independently specified end

Let `A = optional('a')`, `B = 'a'`. Each is LL(1) as a standalone grammar. Bind the result of A to B, ignoring the value. The whole language is `{a, aa}`. At the first `a`, A's standalone predict set selects the consuming alternative. For input `a`, this leaves B at EOF and fails, though choosing the empty A would succeed. The whole CFG's FOLLOW for A includes `a`, which conflicts with FIRST of its nonempty alternative. A standalone check used EOF as A's follow. Checking the two grammar objects cannot distinguish the cases.

A stronger ambiguity example is two successive stages, both `optional('a')`. Input `a` has two decompositions, one assigning the token to the first and one to the second. Both stages are individually unambiguous. Greedy commitment makes the procedure deterministic but changes the unordered language/derivation interpretation. A stage could enumerate candidate splits with checked full parses, but that abandons the predictive guarantee and requires a new completeness and ambiguity algorithm.

Current `parsePrefix` cannot serve as "parse some grammar at the front": stopping right after consuming the provided prefix can leave nullable entries and close markers unprocessed. The public full parser demands EOF. A synthetic EOF is justified at an explicit region boundary only. Inventing one on demand when a nullable state is encountered would lose members as above.

A bounded slice of known size, or a verified prefix-free/self-delimiting stage, solves the boundary problem. EverParse §5.1 has essentially this region operator (`trunc n`) and a dependent variable-size combinator. Its Definition 2 and Vest's prefix lemma provide direct models for the self-delimiting case. heald does not require a serializer or injective semantic actions, so it needs the boundary and parser-language theorems without the binary round-trip claims. For a fixed-token grammar one can check its size, frame that many tokens, then call ordinary `parse`. Do not expose an unrestricted cursor or read ahead into subsequent regions just to find the slice boundary. A delimiter scanner needs its own correctness/progress theorem if it locates a boundary by inspecting input. Escaping and multi-character markers make a general delimiter scanner more complex than a length region.

### 3.2 Stage correctness does not establish termination

`pure(0).andThen(_ => pure(0))` is finite and succeeds on the empty input. Repeating it indefinitely makes no progress even though each `check` passes. `loop = andThen(pure(0), _ => loop)` can create infinitely many stages. A callback may itself diverge, throw, construct an unbounded grammar or depend on mutable state. Lean functions are total under their definitions. This alone cannot certify corresponding TypeScript callbacks. Even assuming callback totality, an unbounded chain of zero-width stages can loop.

Initially prohibit recursive dynamic programs and use a finite plan with a structurally decreasing remainder. Counted repetition needs a bounded natural count or an independently proved positive-consumption condition; a finite count decreases even if an element consumes nothing, but permits excessive empty work. Restrict variable counts to safe natural integers with explicit format/resource bound. Empty fixed regions can be permitted once, provided plan progress is measured even on empty input. A later recursive extension must justify strictly decreasing remaining input on every cycle or use a different well-founded measure. Danielsson, cats-parse, Vest and IPGs motivate the distinction.

### 3.3 Local completion differs from whole-program completion

A header parses `0` or `1`. The continuation for `0` is `'a'`; for `1` it produces a grammar refused by `check` (e.g. two identical terminal alternatives). Local FIRST of the header is `{0,1}`. In the language of successful dynamic programs, `1` has no completion at all. A selected stage can also be perfectly LL(1) and still lead to an empty future language. Consider a stage reading `a` or `b`, followed by a value-dependent constraint accepting only `a`. Static FIRST offers `b`; constrained expected-next must exclude it. In general determining whether some extension survives arbitrary guards entails solving arbitrary predicates over possible results. More precisely, consider an unbounded finite-input grammar for `a*`, with a total validator that simulates a fixed machine for at most `n` steps, where `n` is the number of `a` tokens, and accepts iff that machine has halted by then. Every validation call terminates. At the empty prefix, `a` belongs to the exact constrained expected set iff the machine eventually halts (choose any positive sufficiently large n). A total exact expected-next algorithm for all such validators would decide the halting problem. This argument concerns an unbounded mathematical input domain. With an explicit finite bound and finite alphabet, finite exhaustive search is possible, at potentially prohibitive cost.

There is a boundary-specific example even with total, statically checked stages. A one-token header stage expecting `a` returns local `{EOF}` after `a`; composed with body `'b'`, the whole expected set is `{b}`, without global EOF. Conversely a body frame of length two with grammar `a*` locally offers `a` and EOF after one `a`; only `a` can finish the fixed frame. With frame zero, premature offered `a` is impossible. Even "exact for the stage" needs to specify whether the region-length restriction is included. For a frame of length two and grammar `'a'`, no completion exists from the empty prefix despite stand-alone FIRST `{a}`.

Static kind-equivalence also fails under data dependence. Suppose the header is any ASCII letter (one class), and body is the same literal letter. After `x` the expected next token is `x`; after `y` it is `y`. If a single class represents all letters, P5 over class strings cannot distinguish these prefixes or represent exact choices. A finite classifier may be refined independently for each checked grammar, but global analysis must reason over actual tokens and value evaluation, and prove any represented set realizes exactly those tokens. This is a new theorem, distinct from the inherited P5.

### 3.4 Runtime checking is an outcome that gives no global proof

If an invalid continuation is generated, report a distinct grammar-definition failure at the boundary, before consuming any of that stage. A valid input may deliberately fail a guard, which is an input/validation error; a malformed generated grammar is a specification error. A count exceeding the accepted format bound is a separate result; explicit resource refusal must be distinguished if the semantic format would otherwise allow it. Neither error can be reported truthfully as P4's longest viable syntax prefix without a new proof. Caching helps recurring grammar identity, but an arbitrary closure that manufactures a new grammar object on each byte defeats the cache. An immutable grammar/check context with fixed terminal algebra is necessary for reuse. A cache must also account for class/partition identity, rule ownership and any check-affecting options. Stage-only EOF checking cannot be reused as a contextual check with different FOLLOW assumptions.

Stages may be constructed proportional to a malicious count before any more input is read. A size budget and safe-integer conversion avoid allocating enormous grammar expressions. Count with a runtime loop over remaining regions avoids expansion; it requires its own bounded-repetition theorem. Do not reuse the static fixed-grammar linear-time claim across unbounded dynamic generation. A candidate cost bound is the sum over stage check/build costs plus stage parse costs and framing cost, with each stage's grammar size and input length explicit.

### 3.5 Strongest and weakest conclusions

The hypothesis does hold under a precise restricted interpretation. Suppose A decodes exactly a known region, returns value `v`, `k(v)` is a total deterministic function returning a checked grammar and a region length determined from prior values, and B decodes exactly that subregion. If each static parse agrees with its semantics, the split uniquely exists by the framing rule and the entire sequence advances or decreases a finite plan. Soundness/completeness relative to the relational definition of those framed regions follow by composition (new theorem still required). An invalid dynamically generated grammar can be included as a refusal in a partial specification, or excluded by a construction invariant in a stronger theorem. This is narrower than unrestricted bind over language concatenation, which quantifies over all splits. The two semantics coincide if the stage language is self-delimiting and the entire sequence has a valid decomposition.

## 4. Recommended design and alternatives

### Rank 1: keep constraints as validation

Provide a documented two-pass recipe, with source locations for diagnostics. Parsing and validation together implement `∃ tree value, Valid G tree input ∧ Eval tree = value ∧ predicate value`. Syntax error reporting remains exact for the static language. An independent predicate specification, if the owner wants verified validation, should be checked against a pure validator. CoStar++ demonstrates the attraction of semantic predicates without changing grammar syntax; at heald's deterministic boundary a post-parse function is simpler.

Separating example: `<foo></bar>` has an ordinary tree with a name mismatch; a two-pass method catches it without needing syntax dependence. `5:a,b:c,` must consume the comma inside the payload. A first pass can retain the raw suffix and a second pass determine the boundary, but a static delimiter-based structured parse would have lost the correct segmentation. Change this ranking if a consumer needs value-dependent framing or precise body completion while typing.

### Rank 2: bounded and finite dynamic composition

Use a separate `Dynamic<T,C,A>` brand and separate interpreter namespace, with constructors that preserve the type boundary. For example, these are unapproved conceptual signatures:

```ts
// G is an ordinary static grammar, Checked is the current opaque output of check.
Dynamic.lift(checked: Checked<T,C,A>): Dynamic<T,C,A>
Dynamic.region(length: Nat, checked: Checked<T,C,A>): Dynamic<T,C,A>
Dynamic.select(header: Framed<T,C,Tag>, cases: TotalTable<Tag, Framed<T,C,A>>): Dynamic<T,C,A>
Dynamic.count(count: Nat, element: Framed<T,C,A>): Dynamic<T,C,ReadonlyArray<A>>
Dynamic.parse(program: Dynamic<T,C,A>, input: ReadonlyArray<T>): DynamicResult<T,C,A>
```

`Framed` denotes a proposed checked static parser plus a known region length (or an independently certified boundary). `Nat` and `TotalTable` are validated finite representations, never raw JavaScript numbers or arbitrary records. `lift` can be used as the final whole-remaining-input step only unless given a boundary. This distinction must be encoded in types or checked plan data; it cannot be an optional convention. `select` consumes one already framed header, then a predeclared, separately checked case. A dependent length is a validated projection from the header value, used to bound a fixed body grammar. For a raw payload of `n` tokens, use a body grammar known to accept any tokens in precisely that length region or use a new primitive with its explicit theorem. Do not use a grammar accepting `n` characters where format length is in bytes; use the byte token instance or specify conversion. Case/length projections are pure, total in the model, and validated at runtime. Prefer a finite declarative plan over unrestricted callbacks.

`check` accepts only `Grammar`. Dynamic constructors and `map`, `zipWith`, any future choice/repetition/label/rule combinator containing a dynamic argument must return Dynamic (or refuse that combination if unsupported). A static rule table cannot refer to a Dynamic rule. The brand, rule constructors and opaque checked handles must enforce closure transitively, including type inference and aliases. Dynamic `oneOf` is deferred unless a discriminant uniquely selects a branch; converting to unordered dynamic alternatives without proof imports the split ambiguity problem. Dynamic repetition of completed finite regions can be implemented when progress is established. No implicit backtracking or changes to static `oneOf` semantics. A basic bounded plan therefore supports fixed-width header TLV first. Decimal-length netstrings require a separately justified scan for the first colon. A header grammar `digit+ :` is itself prefix-free because the colon cannot be a digit, but this fact still needs a certificate or a small scanner proof to connect it to heald's whole-region parser.

For fixed-length stages, a proposed additional analysis is to compute which lengths a residual CFG stack can derive up to the region's remaining length, using bounded sets of natural numbers, union for alternatives, and bounded sum for sequences. The exact next classes are those whose residual has a derivation of exactly the remaining length minus one. EOF appears only when the remaining length is zero and the residual is nullable, and denotes the region boundary. This is a finite monotone fixed-point problem over a finite lowered CFG with a prescribed bound, but the algorithm and proof are new to heald. It can recover exact **region-local** completion. The global continuation may still filter those candidates by parsed value. For a finite token alphabet and a finite global length bound, exhaustive enumeration of all continuations gives an exact theoretical global oracle with exponential cost. For a finite-state value domain, a smaller declarative grammar expansion indexed by state may recover the existing check if the lowered result passes, but completeness of that transformation and its size must be evaluated. Without bounds or decidable value constraints there is no general exact global solver.

Whole-input consumption, region length validity, immutable stage check evidence, and absolute diagnostic offsets must survive composition. A local stage EOF is a boundary, so a short input can be distinguished from an incomplete frame and a token unexpectedly found inside the frame. Cursor operations stay internal; preserve reading-order precedence for malformed text by using a bounded cursor that decodes as needed. A binary token-array view is a simpler first implementation. Static grammar objects may be prechecked and shared across frames, using their snapshot and check context as cache key. Give dynamic refusals region/stage context and preserve static diagnostic positions locally. Exact stage expectations can be exposed with their region and length context only once that interpretation is proved, otherwise expose an explicitly local static diagnostic or an unknown result for global completion. Do not present a permissive union as P5-exact.

Separating examples:

- A static `count(3,'a')` can simply lower to three `zip` nodes. Runtime `3:aaa` reads a count before parsing a body and needs dynamic region logic if the count range is impractical to expand. Counted variable-length records need per-element boundaries; a byte-length slice alone cannot identify their splits. Change to a positive-consumption prefix-stable element interface if a genuine format needs those records.
- A finite version table is enough for `v1:a` / `v2:b`; return an error for an unsupported version. A guard computed by arbitrary host code can reject all bodies for one known tag, so claiming global exactness from the finite table alone fails. Compiling to a left-factored static grammar can preserve P5 and avoid Dynamic entirely for a finite discriminant with known lexical alternatives where all branches are productive, as long as `check` succeeds and the same semantics are proved. If the value arises from an arbitrary computation over a payload, its finite result range alone does not prove which branches are possible.
- A length region `3:a,b,` permits a bounded body and unambiguous trailing delimiter once its decimal header has been framed by a colon scanner. Fixed-width numeric prefixes need no such scanner. An arbitrary input-chosen terminator `<<TAG` needs a scanner and proof that the first legal unescaped matching line is the unique boundary. Add this only when length/finite selection is insufficient. A file whose second header refers backward into earlier bytes requires an interval model; no sequential stage contract handles it directly.

Change this recommendation if there is a reusable published total, deterministic dependent parser with a verified exact completion theorem covering heald's semantics and practical costs. The literature found here supplies parts of that proof, especially Vest's prefix lemma. It does not supply the needed combination directly.

### Rank 3: general dependent grammar semantics, only for a demanding consumer

Sarracino et al. give the clearest formal precedent for a bind primitive with declarative, value-producing semantics and unordered results. Yakker and Iguana extend parameterized grammars and use generalized parsing, while Danielsson provides a different totality mechanism. A fully general design would need a new parser, an explicit dependent language relation over values, ambiguity behavior, termination restrictions and separate editor completion. Do not expose raw `(a) => Grammar` with a claim that stage checking makes it safe. If allowing general callbacks becomes necessary, document host purity/totality as an explicit extra trust condition, and restrict recursive calls by a verified measure. Provide conditional per-stage soundness for accepted regions and communicate analysis unknown elsewhere. A general `andThen` can be introduced as an entry into Dynamic at that point; no need for it in the first extension.

Separating example: dependence of body grammar on arbitrary character sequence can enforce repetitions of that sequence (e.g. `word#word`), or compute a later format that was not present in a branch table. Known finite selection and region count may express some versions with validation, but unrestricted generation yields arbitrary grammar structure. This pays for expressivity with greatly enlarged proof and trust surface. If runtime-created graphs become central, evaluate a derivative-based interpreter (including exact residual nonemptiness, a separate problem) and generalized parsers, rather than silently redefining the predictive semantics.

## 5. Lean statements, proposed and awaiting the owner's approval

These are specification sketches, with pseudocode signatures in Lean notation. They are deliberately unimplemented and untypechecked. Owner approval of the concrete definitions and theorem statements must precede proofs. In existing `Grammar T K V`, `Checked T K V`, `Valid`, `eval`, `check`, `parse`, P1-P6 refer to the approved design. A heterogeneous plan could keep per-stage value types or lower into the existing semantic value universe, with an explicit mapping theorem. Start with a finite nonrecursive plan and fixed terminal algebra. Define `StaticSem` independently of the interpreter; it uses existing `Valid` and `eval`:

```lean
-- Fix a realized classifier kind : T → K and a grammar G.
StaticSem (G : Grammar T K V) (xs : List T) (v : V) : Prop :=
  ∃ d, Valid (lower G) kind (lower G).start d xs ∧
       eval (lower G) (lower G).start d = some v

-- Framed G uses exactly n tokens, and returns the unused suffix.
RegionSem (G : Grammar T K V) (n : Nat)
    (input rest : List T) (v : V) : Prop :=
  ∃ xs, input = xs ++ rest ∧ xs.length = n ∧ StaticSem G xs v

-- Schematic dependent sequencing relation, with explicit boundary.
-- PlanSem for a stage composes RegionSem with later PlanSem;
-- done has rest = input. FullSem requires empty final rest.
SeqSem p k input rest b :=
  ∃ a middle, PlanSem p input middle a ∧ PlanSem (k a) middle rest b
FullSem p input v := PlanSem p input [] v
```

`k` here is a total finite-plan selection/length function in the model. Merely using `∃ middle` without the independently established region split would recreate general ambiguous bind. Validation constraints belong in a separate declarative predicate and must be included if the claimed language includes them. Define well-formedness of plan by finite graph and bounded natural arithmetic, region rules, validated keys, grammar checks, guarantee that every plan-producing transition has a smaller remaining-plan measure, and total semantics for all computations. For runtime generation replace universal `check` success with a semantics admitting `RefusedGrammar` and a distinct theorem about checked successful stages. For predeclared plans require checks for every branch. Do not define well-formedness as "the interpreter succeeds" or include the desired proof as an assumption.

Proposed theorem obligations, in dependency order:

```lean
-- Adapt static whole-region parsing, including absolute positions.
theorem region_sound (hc : check G = .ok c)
    (h : runRegion c n input = .ok (v, rest)) :
    RegionSem G n input rest v

theorem region_complete (hc : check G = .ok c)
    (h : RegionSem G n input rest v) :
    runRegion c n input = .ok (v, rest)

theorem region_split_unique
    (h1 : RegionSem G n input rest1 v1)
    (h2 : RegionSem G n input rest2 v2) : rest1 = rest2

-- Stronger variant for a self-delimiting parser, only if later needed.
theorem stage_prefix_stable (hcert : PrefixCertified p)
    (h : runStage p input = .ok (v, rest)) :
    runStage p (input ++ suffix) = .ok (v, rest ++ suffix)

-- Decoder uses only its bounded region; no unintended consumption.
theorem region_noninterference (h : input = xs ++ tail)
    (hn : xs.length = n) :
    observeRegion (runRegion c n input) = observeRegion (runRegion c n (xs ++ otherTail))
-- observeRegion compares result/value/error and consumed length, excluding returned suffix.

theorem plan_sound (hwf : WellFormed p)
    (h : runFull p input = .ok v) : FullSem p input v

theorem plan_complete (hwf : WellFormed p)
    (h : FullSem p input v) : runFull p input = .ok v

theorem plan_unique (hwf : WellFormed p)
    (h1 : FullDerivation p input d1 v1)
    (h2 : FullDerivation p input d2 v2) : d1 = d2 ∧ v1 = v2

theorem transition_decreases (hwf : WellFormedState s)
    (h : transition s = .next s') : measure s' < measure s

theorem plan_no_internal_error (hwf : WellFormed p) :
    runFull p input ≠ .stuck

theorem runtime_refusal_before_region_read
    (h : check (nextGrammar s) = .error refusals) :
    transition s = .done (.grammarRefusal s.offset refusals)
```

The prefix theorem can only quantify over completed non-final stages with a certified stable boundary. A grammar matching an entire remaining input behaves differently when a suffix is appended. A fixed-region parser may inspect at most its slice, so this variant is straightforward. For positive-count parsing, state the semantic relation by induction on `n` and prove the decoder matches it, including `n = 0`. For a literal delimiter scanner, specify the first permitted occurrence of the delimiter with escape rules and prove both unique split and progress. `measure` for finite static regions is an ordered pair of plan work (including remaining count) and per-stage work, with a structural or lexicographic proof that each transition decreases. Dynamic recursion would require revisiting the measure. For finite prechecked plans an independent length-aware completion theorem can be stated against `∃ z v, prefix ++ z` of exactly the frame length with `StaticSem G (prefix ++ z) v`. It must distinguish synthetic region EOF from global EOF and prove the length fixed point exact. Separate external resource limits from `.stuck` and quantify completeness only on the selected bounded domain (or prove a resource bound always sufficient).

The expected-next contract must specify the language. If global dynamic completion is later advertised, require exactly the token-level P5 analogue below (sets over actual tokens, instead of an unqualified static class abstraction). Also require domain/viability agreement and diagnostic consistency. The optional unknown result is essential until a decision procedure for the supported fragment is provided.

```lean
theorem dynamic_expected_exact
    (hwf : WellFormed p) (h : expectedDynamic p prefix = .exact E) :
    (∀ t : T, some t ∈ E ↔ ∃ z v, FullSem p (prefix ++ t :: z) v) ∧
    (none ∈ E ↔ ∃ v, FullSem p prefix v)

theorem dynamic_expected_domain (hwf : WellFormed p)
    (hcap : CompletionSupported p) :
    (∃ E, expectedDynamic p prefix = .exact E) ↔
      ∃ z v, FullSem p (prefix ++ z) v

theorem dynamic_first_error (hwf : WellFormed p)
    (hcap : CompletionSupported p)
    (h : runFull p input = .syntaxError e) :
    e.pos ≤ input.length ∧
    (∃ z v, FullSem p (input.take e.pos ++ z) v) ∧
    (e.pos < input.length →
      ¬ ∃ z v, FullSem p (input.take (e.pos + 1) ++ z) v) ∧
    (e.pos = input.length → ¬ ∃ v, FullSem p input v) ∧
    expectedDynamic p (input.take e.pos) = .exact e.expected
```

For rank 1, the much smaller validation theorem is `parseThenValidate G pred input = .ok v ↔ StaticSem G input v ∧ pred v = true`, conditional on valid check and total validator. An application-level equivalence with its required invariant is separately needed. P5 about raw syntax remains useful, and a validation error can include semantic detail while the syntax expected set is unchanged in meaning.

Model-to-TypeScript correspondence should cover the new plan interpreter, region constructor, validation/length operations and result mapping function-by-function as §11 of the design prescribes. Where arbitrary TypeScript functions cannot be checked, explicitly narrow the correspondence claim to functions within a total declarative model or name the assumption. Tests should differentiate wrong split, incorrect early EOF, nullable loop, unreachable case, invalid generated grammar, huge count, selected delimiter and UTF-16/code-point/byte mismatches. Use differential instances over small enumerated region formats, with exact expected sets compared to all accepted completions when that claim is made. This is a proposed later gate and offers no executable evidence from this survey.

## 6. Questions for the owner

| Question | Recommendation and costs |
|---|---|
| Is there a consumer that needs value-dependent framing after 1.0? | Wait for a concrete example. Two passes suffice for current Retrosheet. That preserves core proof scope. Early Dynamic development incurs a new model without an identified requirement. |
| Should the first Dynamic version require explicit lengths or certified boundaries? | Yes, initially exact token lengths plus a terminal final region. This handles fixed-width-header TLV; netstrings also need a certified colon-terminated decimal header. Arbitrary self-delimiting stages need a boundary theorem. |
| Should finite selection be compiled to static syntax when possible? | Yes if the resulting grammar checks and equivalent semantics are established; otherwise use Dynamic case tables. Static lowering may duplicate grammar and reject unfactored cases. |
| Should Dynamic expose ordinary bind accepting arbitrary TypeScript callbacks? | Defer. A finite plan with declarative projections costs less to verify. Arbitrary closures increase trust assumptions and prevent general termination and editor analysis. |
| Should global exact expected-next be a release requirement for Dynamic? | Require the theorem whenever advertised. First version may offer local static diagnostics and explicit unknown global completion. Exact global analysis greatly narrows the supported fragment or requires a constraint solver. |
| Should counted repetition allow nullable elements? | Permit `count(0,g)` and fixed finite count lowering; for runtime repeats require bounded count and independently delimited elements, with explicit proof for any permitted zero-width cases. Arbitrarily nullable repeated stages increase resource costs. |
| Should unsupported tag and invalid generated grammar share the same error? | Separate them. Unsupported tag is an input/format error, invalid grammar a specification refusal. Additional result variants cost some API complexity and avoid misleading diagnostics. |
| Should random-access formats enter the first Dynamic release? | Defer. Seek and interval overlap need a new model beyond the current linear cursor. |
| Should grammar-object caching be a requirement at launch? | Make it an optimization after correctness. Precheck fixed tables; identity caching of immutable generated grammars is safe with full check context but gives no benefit if every object is new. |
| Should user validation return source spans? | Yes when consumers need semantic editor diagnostics. Value provenance or tree-derived spans require API design, but avoid adding syntax dependence for naming and state invariants. |

## 7. Invented elements and evidence limits

The proposed heald-specific `Dynamic`, `Framed`, terminal-only lift, finite plan/type propagation, result distinctions, natural count bounds policy, cache contract, and region-completion capability are design proposals. Several are motivated by existing systems but no cited source provides these exact APIs. The length-aware residual analysis, bounded-enumeration oracle, region/plan relational definitions, state measure and theorem bundle in §5 are proposed for heald. They combine established inductive semantics, framing, prefix stability and well-founded recursion. The specific counterexamples and hand traces are original to this report; they are arguments with no test output. The comparison's Lean cost estimates and ranking are judgments. No proof has been attempted or approved.

Every candidate in the brief was confirmed as an identifiable publication or library. The survey also found CoStar++, dependent regular grammars, Vest, Iguana, Morpheus and a separate Isabelle/HOL LL(1) formalization. The strongest evidence is read source passages, including actual theorem statements where accessible. Several paper/artifact licenses and fine-grained proof facts remain unverified, explicitly recorded in source notes and search log. The survey supports independent implementations of ideas, with no copied code or new dependency.
