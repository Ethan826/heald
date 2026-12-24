---
name: exact-and-total
description: "Code that refuses what it cannot read exactly. Input is parsed once, at the boundary, into types that admit only legal values; ambiguous or malformed input is rejected with an error sent to whoever made it; there is no implicit coercion and no silent trimming, case folding, defaulting or deduplication; no error is swallowed or only logged; every case analysis is exhaustive; and the core has no partial functions and does not diverge. Each rule cites a published source, with a table of the compiler and lint settings that enforce the rules and what each setting misses, the checks left to review, and where leniency is right. Use when writing, reviewing or planning code in any language that parses input, converts or compares values, handles errors, matches on a closed type or calls an operation that can fail; when choosing compiler or lint settings for these rules; and when deciding whether a lenient reading, a default or a catch-all is justified. Language-neutral: the language skills keep their own detail and point here."
license: MIT
---

# Exact and total

Every value has exactly one meaning, and every path is visible. When
code cannot tell what something means, it refuses and says why; it does
not guess, convert quietly or carry on. Allman (2011) put the input side
of this as "be conservative in what you accept".

The five rule groups below put that principle into practice. Each rule
quotes its source briefly. [references/sources.md](references/sources.md)
gives every source in full: author, title, year, URL, and where in the
source each quotation sits. Where a rule goes further than its source,
the rule says it is this project's policy and cites the source only for
what the source says.

Related skills keep the language detail and point here.
effect-v4 covers Schema decoding, `Match` and typed errors in Effect.
purescript-rows-and-newtypes covers smart constructors in PureScript.
decision-core-architecture covers the total core and decoding at the
boundary. gate-integrity covers why a check holds only when a gate runs
it and fails closed. readable-functional-code covers how the resulting
code should read.

## 1. Input: recognize fully, then act; never pick a reading

- Parse input once, at the boundary, into a type that holds only valid
  values, before any of it is acted on. A check that returns a boolean
  throws away what it learned. King (2019): "Get your data into the most
  precise representation you need as quickly as you can." Bratus et al.
  (2017) describe a recognizer that "enforces the rule of full
  recognition before processing".
- Input with more than one reading is an error, whatever the readings
  hold. Do not choose the first reading or the last. Postel's RFC 760
  allowed tolerance only "where the meaning is still clear", and RFC 791
  says the same. RFC 9413 rejects the reading in which a faulty message
  is "processed according to the inferred intent of the sender".
  Momot et al. (2016): "one should not be liberal, but definite".
  Sassaman et al. (2012): ambiguous input languages "should be deemed
  dangerous and excluded from Postel's Robustness Principle
  requirements."
- Reject malformed input with an error that says what was wrong, and
  send it to whoever made the input. Do not repair it, and do not drop
  the bad part and keep the rest. RFC 9413 (section 5.1): "A
  notification for a fatal error is best sent as explicit error messages
  to the entity that made the error." Momot et al. (remedy f): "input
  handlers should reject input containing illegal entities, rather than
  discarding just the invalid portion of the input". CWE-182 shows how a
  filter that strips leaves data "reduced or 'collapsed' into an unsafe
  value".
- Keep the raw input when refusing it, so nothing is lost. This is this
  project's policy; no source requires it. RFC 1122 (section 1.2.3)
  supports counting what was refused: "always count abnormalities and
  make such counts accessible through the management protocol".

RFC 9413 has limits of its own, and the skill keeps them. Its case is
"only applicable where there is the possibility of improving deployments
through timely updates" (section 3). A stateless endpoint facing
unauthenticated senders "might need to silently discard these messages"
so as not to amplify a denial-of-service attack (section 5.1).

## 2. Exact types

- Give each domain value a type that admits only its legal values. Model
  data that depends on state as a tagged union in which each case holds
  only its own fields, in place of one record of independent optional
  fields. Minsky's lesson (2011, 2013): "Make illegal states
  unrepresentable". Wlaschin's example (2013): "A contact must have an
  email or a postal address."
- Where a constraint is not structural, wrap the primitive in a type
  whose raw constructor is hidden and whose public constructor returns
  failure as a value. Wlaschin: "create wrapper types which have the
  constraints built into the type". The HaskellWiki: "we need to hide the
  (unsafe) constructors, and only export the smart constructors". King
  (2020): "Newtypes are useful when carefully applied, but their safety
  is not intrinsic." The HaskellWiki's own example fails with `error`;
  return the failure as a value, as Wlaschin's constructor does.
- Do not use a type that switches the checker off. Take an unknown value
  and narrow it with a parser or a type guard, and never with a cast or
  an assertion. A cast skips the constructor, and Wlaschin says "it is
  critical that the caller uses the provided constructor rather than
  doing its own validation logic."

## 3. No implicit coercion and no silent normalization

- This project's policy, which the sources below support without
  requiring as a whole: compare with strict equality only, a condition
  takes a boolean only, the operands of `+` or of string interpolation
  share one primitive type, and a boolean is never used as a number.
  Convert explicitly where a conversion is meant. CWE-1024 warns that
  "there may be implicit casting/conversion to a type that the
  programmer is unaware of". Python's documentation discourages relying
  on a `bool` behaving as an integer: "relying on this is discouraged;
  explicitly convert using int() instead." ECMAScript sections 7.2.13,
  7.1.2 and 13.15.3 define the coercions, and CWE-704 describes the
  weakness of an incorrect conversion.
- Do not trim, case-fold, Unicode-normalize, strip, default or
  deduplicate input unless a stated rule requires it. When one does, this
  project's policy, which no source prescribes as a whole, is:
  - it happens in one named function whose output has its own type;
  - the verbatim value is kept beside the output;
  - the function is idempotent, and a test shows it;
  - validation, comparison and action all use that same output.

  The sources support parts of this and no more. The W3C String Matching
  draft (section 3.2.5) says "Implementations MUST NOT alter the
  normalization form of syntactic content (including user-supplied
  values)", and makes one exception:
  "except when required to do so as a side-effect of text transformation such as transcoding",
  case folding or another user-initiated change. RFC 8264 (section 7)
  warns that applying a PRECIS profile is
  "not necessarily an idempotent procedure". It says an implementation
  "SHOULD apply the rules repeatedly until the output string is stable",
  and that if the output does not stabilize after reapplying them
  "three (3) additional times", it
  "SHOULD terminate application of the rules and reject the input string as invalid".
  That bound belongs to the RFC's own procedure; it is not a retry rule
  for this project. Spotify (2013), after an account hijack:
  "We were relying on nodeprep.prepare being idempotent, and it wasn't."
  CWE-180 is the
  ordering mistake: "The product validates input before it is
  canonicalized." Gracey's write-up of GitHub's 2019 dotless-i incident
  is the source for what happened there: the password-reset flow
  lowercased the typed address to match it against the stored one, then
  sent the reset token to the address as typed.
- Defaulting and deduplication fall under the same rule. No source
  addresses them directly; they are covered by extension of RFC 9413 and
  the W3C draft.
- Do not rely on a standard parser's leniency. Python's `int()` accepts
  a string that may "be surrounded by whitespace", and "The values 0–9
  can be represented by any Unicode decimal digit." In ECMAScript
  (section 7.1.4.1), a numeric string "that is empty or contains only
  white space is converted to +0𝔽", so `Number("")` is 0. Check the
  input's shape before calling such a parser.

## 4. No swallowed errors

- Every error a call can signal is handled, propagated or turned into a
  defect where it arrives. Nothing discards it, and an explicit discard
  (assigning to a blank name, marking a promise `void`) does not count as
  handling. CWE-390: "The product detects a specific error, but takes no
  actions to handle the error." Effective Go: "Always check error
  returns; they're provided for a reason." CWE-252 and Rust's `Result`
  say the same.
- A handler that is empty, or only logs and continues, counts as
  ignoring the error. Yuan et al. (2014) studied 198 sampled failures in
  five distributed data systems, 48 of them catastrophic; of those 48:
  "Almost all catastrophic
  failures (92%) are the result of incorrect handling of non-fatal errors
  explicitly signaled in software." In their count, "an error handler
  that only logs the error is also considered as ignoring the error".
  CWE-1069 covers the empty block.
- Catch the most specific error the code can recover from. A catch-all
  belongs only in one top-level handler, which reports. Yuan: "The safe
  practice is to catch the precise exception". Shore (2004): "If you use
  a global exception handler, avoid catch-all exception handlers in the
  rest of your application." CWE-396: a broad catch "essentially defeats
  the purpose of a language's typed exceptions".
- Never substitute a default, a null or a weaker setting when an
  operation or a required input fails. Shore, on a lookup that returns a
  default: "For the code that returns a default value, everything will
  seem fine." CWE-636 is the design that falls back "to a state that is
  less secure than other options that are available".
- Keep the cause when wrapping an error. Expected failures are typed
  values; panics and defects are for broken invariants. The Rust book
  (9.3): "when failure is expected, it's more appropriate to return a
  Result than to make a panic! call." Effect's documentation: "The type
  makes the possible failure visible to callers". An `expect` or a
  branch that cannot happen says why, as the Rust book asks: "document
  the reason you think you'll never have an Err variant in the argument
  text".
- Every error handler in shipped code is reached by a test. This is the
  project's policy; Yuan supports it without requiring it, finding that
  in 23% of the 48 catastrophic failures in the same sample "the incorrect error handling in
  these cases would be exposed by 100% statement coverage testing on the
  error handling logic".

## 5. Total code: no partial functions, no divergence in the core, no unhandled cases

- Core functions return a value of their declared type for every input
  of their declared type, and every way they can fail is in that type.
  Turner (2004): "In total functional programming if we have a well-typed
  expression e of type Int we know that evaluation of e will terminate
  with an integer result." Divergence includes abnormal termination.
  Hoare (1969, p. 579):
  "Failure to terminate may be due to an infinite loop; or it may be due to violation of an implementation-defined limit".
- This program's policy, set by the owner, requires core computations
  to have a call-stack depth bounded independently of input size.
  Recursion whose depth grows with the input can exhaust the call stack,
  a form of the abnormal termination forbidden above.
- Every case analysis over a closed type covers each case by name, and
  the compiler or a linter checks it. No catch-all arm stands in for named
  cases. The one exception is an arm that proves the value impossible.
  Maranget (2007): "we also believe useless clauses and non-exhaustive
  matches to be such errors." Real World OCaml: "That's why you should
  beware of catch-all cases: they suppress exhaustiveness checking."
- Core code calls no partial operation: the head of a list that may be
  empty, an unwrap of an optional or a result, an unchecked index, a
  non-null assertion. It uses a match, a total variant or a type that
  rules the bad case out, such as a non-empty list. Do not check and then
  call the partial accessor; fuse the two. The Haskell Core Libraries
  Committee:
  "It is even better to enforce non-emptiness of the list in types, using Data.List.NonEmpty."
  Where that is out of reach, its guide uses an explicit match whose
  impossible branch says why it cannot happen. The base library on `Maybe`: "Using Maybe is a good way to deal
  with errors or exceptional cases without resorting to drastic measures
  such as error." The HaskellWiki replaces check-then-call: "we replace
  it by combination of check and computation of f."
- Divergence (process exit, a panic, a defect) happens only at the
  program's edge or for a broken invariant, and never for an expected
  failure. The Rust book (9.3) defines a bad state as one where "some
  assumption, guarantee, contract, or invariant has been broken"; its
  chapter 12.3 keeps the process exit in `main`: "main.rs handles running
  the program and lib.rs handles all the logic." Effect: "Defects
  normally should be reported and allowed to terminate the affected
  fiber."

## Where leniency is right

Each case comes from the sources.

- Many independent senders who cannot be asked again. HTML specifies its
  recovery, so "The error handling for parse errors is well-defined", and
  it still treats errors as errors: conformance checkers must report
  them, and user agents "are permitted to fail whenever encountering a
  parse error".
- An unknown value in a field the format says to ignore. RFC 1122: "An
  undefined code might be logged (see below), but it must not cause a
  failure."
- Display-only paths, where the result never flows back into a
  comparison, storage or an authorization check.
- Tests, examples and prototypes. The Rust book: "In situations such as
  examples, prototype code, and tests, it's more appropriate to write
  code that panics".
- A named suppression where continuing is known to be correct. Python's
  `contextlib` documentation: "this context manager should be used only
  to cover very specific errors where silently continuing with program
  execution is known to be the right thing to do."
- One top-level handler that reports and moves on to the next unit of
  work. Shore: "A batch-processing system might page a system
  administrator and continue with the next transaction."
- A stateless endpoint facing unauthenticated senders, under RFC 9413
  section 5.1 (rule 1).
- A normalization that is a stated product decision, done as rule 3
  says.

## Enforcement, by language

The rules stay language-neutral; the settings that check them are here.
A setting holds only when a gate runs it and fails the build
(gate-integrity). effect-v4's reference lint config, `lint/eslint.rules.js`,
is the model for how a project adopts the TypeScript rows. The Misses
column gives the limit a setting's documentation states, or, where the
documentation states none, the limit of the scope it documents: what
lies outside that scope passes. Probe each setting with a must-fail case
before trusting it.

| Rule | Setting | Checks | Misses |
|---|---|---|---|
| 2, 5 | TypeScript `strict` | The strict family, among them `noImplicitAny`, `strictNullChecks` and `useUnknownInCatchVariables` | Leaves out the next two rows; its members may change; a type assertion bypasses type checking, which only the lint rows below catch |
| 2 | TypeScript `exactOptionalPropertyTypes` | An optional property set to `undefined` differs from one that is absent | Optional properties only; a property whose declared type includes `undefined` still accepts it |
| 5 | TypeScript `noUncheckedIndexedAccess` | Adds `undefined` to the type of a field the type does not declare, read by index or by name (an index signature, an array element) | A declared field keeps its type; the non-null `!`, which TypeScript's notes offer as the escape, gets past it; pair it with `no-non-null-assertion` |
| 2 | typescript-eslint `no-explicit-any`, `no-unsafe-*` | A written `any`; an `any` value assigned, passed, called, returned or read | A type assertion from a non-`any` type; pair them with `no-unsafe-type-assertion` |
| 2 | typescript-eslint `no-unsafe-type-assertion` | An assertion that narrows a type | An assertion that widens; the non-null `!`, which `no-non-null-assertion` covers |
| 3 | ESLint `eqeqeq` with `"always"` | Every `==` and `!=` | Under `"smart"` or `{"null": "ignore"}` it allows `== null`; keep `"always"` with no exemption |
| 3 | typescript-eslint `strict-boolean-expressions` | A non-boolean where a boolean is expected, for each type its options forbid | Its summary says it disallows "certain types"; which ones depends on its options, which the reports do not list, so set them from the rule's documentation, add a must-fail case for each, and review whatever is still allowed (review check 10); only positions that expect a boolean; a value chosen by `\|\|`, which "coalesces on any falsy value", is `prefer-nullish-coalescing`'s |
| 3 | typescript-eslint `restrict-plus-operands`, `restrict-template-expressions` | A `+` whose operands differ in type or are not `bigint`, `number` or `string`; a template expression whose type is not `string`; each for the types its options forbid | What each checks depends on its options, which the reports do not list; as in the previous row, set them from the rule's documentation, add a must-fail case for each, and review whatever is still allowed (review check 10); coercion outside `+` and template literals; `==` and conditions have their own rows |
| 4 | typescript-eslint `no-floating-promises` | A statement whose promise has nothing to handle its rejection; its summary: "Require Promise-like statements to be handled appropriately." | It checks statements only, so a promise stored in a variable and then abandoned passes (review check 11); a promise marked `void`, unless `ignoreVoid` is off; its default is on |
| 4 | ESLint `no-empty` | An empty block, an empty `catch` among them | A block holding only a comment; `allowEmptyCatch` turns the `catch` check off |
| 4 | typescript-eslint `only-throw-error` | Throwing a value that is not an `Error` | Only the `throw`; a `catch` that then drops the error passes it |
| 4 | (none in TypeScript) | | A `catch` that only logs and continues |
| 5 | typescript-eslint `switch-exhaustiveness-check`, `considerDefaultExhaustiveForUnions` off | A `switch` over a union or enum that leaves a member out | Only `switch` statements; with that option on, a `default` hides a new member; keep `allowDefaultCaseForExhaustiveSwitch` at its default so a `never` check in `default` passes |
| 5 | typescript-eslint `no-non-null-assertion` | The non-null `!` | Only `!`; an `as` assertion to a non-null type is `no-unsafe-type-assertion`'s |
| 5 | `rigor/no-unbounded-recursion` | Resolved same-module callable cycles in the supported grammar. Admission requires an owner-reviewed `boundedRecursions` record with a proof of fixed `maxDepth` from 1 to 64. Run the mandatory audit in effect-v4's [lint README](../effect-v4/lint/README.md). | Review the limit sites listed by the audit, including external calls and unresolved runtime dispatch. Prove termination separately with a progress argument. |
| 2, 3 | mypy `--strict` | A defined subset of the optional checks | A cast or a `type: ignore`; `--warn-unreachable`, which it leaves out; its list may change |
| 2 | mypy `--disallow-any-explicit`, `--disallow-any-expr` | An explicit `Any` in a type position; any expression of type `Any` | `--disallow-any-explicit` sees only a written `Any`; neither stops a `cast`, which `--strict` also lets through |
| 3 | mypy `--strict-equality` | A comparison of types that do not overlap, such as `42 == 'no'` | It checks only that the operand types overlap, so a comparison between distinct types that overlap passes |
| 4 | Ruff BLE001 | `except Exception` and `except BaseException` | A handler that re-raises, and one that logs with `exc_info` and continues |
| 4 | Ruff S110, S112 | `try`, `except` and `pass` or `continue` | A handler that does anything else and continues; its suggested fix, logging, still ignores the error by Yuan's count |
| 4 | Ruff E722 | A bare `except` | Only the bare form; `except Exception` and `except BaseException` written out are BLE001's |
| 4 | Ruff B904 | A `raise` inside `except` with no `from` | Only a `raise` inside `except`; a handler that drops the cause without raising passes |
| 4 | Ruff SIM105 | Rewrites `try`, `except`, `pass` as `contextlib.suppress` | It keeps the suppression; use it only for a named suppression |
| 2, 3 | Ruff ANN401, PGH003, E721 | `Any` in a signature; a blanket `type: ignore`; comparing types with `==` | ANN401 sees signatures only; PGH003 passes an ignore with an error code, which still suppresses; E721 sees type comparisons only |
| 5 | GHC `-Wall`, `-Wincomplete-patterns` | A match that may fail at run time, with incomplete uni-patterns, record updates and selectors | Off by default, and only warnings; a gate must fail on them |
| 5 | GHC `-Wx-partial` | Uses of a function whose warning pragma is in the `x-partial` category, such as `head` | Functions without the pragma; `-Wno-x-partial` silences it |
| 5 | PureScript compiler | A `case` that may not cover every input is an error | A `Partial` constraint or `unsafePartial` lets it through; keep those at the edge |
| 2 | PureScript export list | Exporting `T`, never `T(..)`, hides the constructor | Nothing flags `T(..)`; check it in review |
| 4 | Rust `#[must_use]` on `Result` | An ignored `Result` warns | A warning only; silent for `Result<(), E>` when `E` is uninhabited; `let _ =` silences it (next row) |
| 4 | Clippy `let_underscore_must_use`, `let_underscore_future`, `unused_result_ok` | `let _ =` on a must-use value or a future; an `.ok()` that only silences | Only `let _ =` and `.ok()`; all but `let_underscore_future` are restriction lints, allowed by default, so a project must turn them on |
| 4, 5 | Clippy `unwrap_used`, `expect_used` | `unwrap` and `expect` on `Option` and `Result` | Only those two types' methods: a project's own partial accessor, even one named `unwrap`, passes, so review it under rule 5; other panics, such as indexing (next row); restriction lints, allowed by default |
| 5 | Clippy `indexing_slicing` | Indexing and slicing that can panic | Only indexing syntax; `.get(i).unwrap()` is `unwrap_used`'s; a restriction lint, allowed by default |
| 5 | Clippy `wildcard_enum_match_arm` | A `_` arm on an enum | A foreign `#[non_exhaustive]` enum requires the wildcard; the rustc lint that restores the check is unstable; a restriction lint, allowed by default |
| 4 | Clippy `map_err_ignore` | A `map_err` that drops the original error | Only `map_err`; `unused_result_ok` flags an `.ok()` that "only silences the warning caused by #[must_use]", so an `.ok()` whose `Option` the code then uses drops the error and passes both lints (review check 12); a restriction lint, allowed by default |

## Review checks

The settings above cover only parts of these obligations. Review each
change for them and list each as a review convention in the project,
as gate-integrity says.

1. Termination. Every loop and every recursive call in the core has a
   finite progress argument. Either each recursive call is on a
   structurally smaller part of a finite argument (Turner's rule 3:
   "Each recursive function call must be on a syntactic sub-component of
   its formal parameter."), or the loop or recursion has a stated measure
   that is a natural number and falls by at least one on every iteration
   or call, and the code exits no later than when the measure reaches
   zero. Also establish an input-independent call-stack bound and review
   the audit's limit sites for recursion that the lint cannot resolve.
   In TypeScript, replace recursion with a stack-safe combinator or obtain
   owner approval under the fixed-bound policy for `rigor/no-unbounded-recursion`.
   Termination and adequate stack depth each require evidence. A loop that
   waits for a condition with no such measure fails this check. A loop
   meant to run without end, such as a server's, belongs at the program's
   edge (rule 5).
2. Idempotence. Each normalizing function has a test that applies it
   twice and gets the same output, and input on which it does not settle
   is rejected.
3. Every handler reached. A test drives each error handler in shipped
   code.
4. Log-only handlers. No handler outside the one top-level handler logs
   and continues.
5. One value throughout. The action uses the same canonical value that
   validation and comparison used, and the verbatim value is kept.
6. No defaults on failure. No fallback value stands in for a failed
   operation or a missing required input.
7. Ambiguity. A parser that finds two readings, or two blocks where one
   is expected, refuses; it picks neither.
8. Reasons. Every `expect`, `error` or impossible branch says why the
   case cannot occur.
9. Leniency. Each lenient reading, catch-all or suppression matches a
   case under "Where leniency is right", and the code says which.
10. Coercion a lint option admits. Whatever a project's options for the
    coercion settings in the table still allow, each such use converts
    explicitly, as rule 3 says.
11. Stored promises. A promise kept in a variable or a field is, on
    every path, awaited, given a rejection handler, or returned to the
    caller, whose error contract then handles it (rule 4). A path that
    abandons it fails this check.
12. Errors dropped through an optional. No `.ok()` or other conversion
    to an optional discards an error the code should handle, even where
    the optional is then used.
13. Enum casing. No two values of an enum or a closed vocabulary differ
    only by case, and input whose casing differs from the declared value
    is rejected (known disagreement 2).

## Known disagreements

The sources disagree on these points. On each, this skill takes the
position given; point 7 follows from rule 5.

1. Log and continue. Yuan counts a log-only handler as ignoring the
   error. CWE-390 accepts the choice to "alert the user that an error has
   happened and let the program continue", and Ruff's S110 suggests
   "Instead, consider logging the exception." This skill follows Yuan:
   one top-level handler is the only place that may report and continue.
2. Enum casing. Anthropic's structured-outputs documentation says
   "Structured outputs don't guarantee the capitalization of string enum
   and const values" and advises "Compare enum values case-insensitively".
   This skill says instead to choose enum values that do not differ only
   by case, and to reject a casing mismatch.
3. Reject or repair. CWE-178 allows either: "Reject any input that does
   not strictly conform to specifications, or transform it into something
   that does." RFC 9413 favors rejecting: a fatal error sent to whoever
   made it (section 5.1). The W3C draft forbids altering the
   normalization form of user-supplied values, except as a side effect of
   text transformation, but does not say whether to reject them. This skill rejects, with rule 3's named normalization as
   the one exception.
4. Defaulting and deduplication. No source addresses them directly.
   Rule 3 covers them by extension of RFC 9413 and the W3C draft.
5. Retry limits. No source requires a stated limit, so this skill sets
   none.
6. Totality by an invented value. Turner makes built-in operations total
   with values such as "we will have 0 / 0 = 0", and offers a `hd` whose
   caller supplies the default: "Supply an extra argument to hd, which is
   the value to be returned if the list is empty". He also endorses a
   case analysis that covers the empty list, and calls subtypes such as a
   non-empty list "a more elegant solution". The disagreement is only
   about the invented default. This skill follows the Haskell Core
   Libraries Committee, which prefers `NonEmpty` or an explicit match
   whose impossible branch says why, and the base library's advice to
   use `Maybe`.
7. Whether a missing case is a bug. Maranget calls non-exhaustive
   matches errors; the GHC User's Guide says the warning "doesn't always
   indicate a bug in the program" and leaves it off by default. This
   skill follows Maranget.
