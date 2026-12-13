# Sources for exact-and-total

Every quotation in `SKILL.md` and in this file is copied from one of the
four research reports written for this skill's design, 2026-12-12, and
each report copied it from the source it names. The skill cites only
sources a report marks as read first-hand ("Read myself", "fetched",
"Fetched as ..."); it cites none of the sources the reports mark as
unverified, second-hand or a lead. Where a source is a lead in one report
and first-hand in another (Allman, Shore), the entry cites the first-hand
report.

The reports, in this repository:

- Robustness: `docs/plans/research/2026-12-12-rigor-robustness.md`
- Types: `docs/plans/research/2026-12-12-rigor-types.md`
- Errors: `docs/plans/research/2026-12-12-rigor-errors.md`
- Totality: `docs/plans/research/2026-12-12-rigor-totality.md`

Each entry gives the author, the title, the year, the URL, the report and
its line, and where in the source each quotation sits. A living page
with no date of its own is cited with the date the report fetched it,
2026-12-12.

## Input and robustness

### Postel, RFC 760 and RFC 791

J. Postel, "DoD Standard Internet Protocol," RFC 760, January 1980,
https://www.rfc-editor.org/rfc/rfc760.txt. Robustness report, line 16.

- "where the meaning is still clear": section 3.2 "Discussion," page 21
  (Robustness, line 18).

J. Postel, "Internet Protocol," RFC 791, September 1981,
https://www.rfc-editor.org/rfc/rfc791.txt. Robustness report, line 24.
Section 3.2 holds the same passage with "should" made "must."

RFC 760 is the principle's earliest form, so its origin is 1980. Eric
Allman's article (below) dates it to 1981 and RFC 793; the robustness
report corrects that (line 92).

### Braden, RFC 1122

R. Braden (ed.), "Requirements for Internet Hosts -- Communication
Layers," RFC 1122, October 1989, https://www.rfc-editor.org/rfc/rfc1122.txt.
Robustness report, line 34. Braden edited the RFC; Postel did not write it.

- "An undefined code might be logged (see below), but it must not cause a failure.":
  section 1.2.2, pages 12 to 13 (Robustness, line 40).
- "always count abnormalities and make such counts accessible through the management protocol":
  section 1.2.3 "Error Logging" (Robustness, line 44).

### Thomson and Schinazi, RFC 9413

M. Thomson and D. Schinazi, "Maintaining Robust Protocols," RFC 9413,
IAB, Informational, June 2023, https://www.rfc-editor.org/rfc/rfc9413.txt.
Robustness report, line 54; also Types report, line 123.

- "processed according to the inferred intent of the sender": section 2
  (Robustness, line 60).
- "ignoring faulty or ambiguous input is almost always the incorrect solution to the problem":
  section 2.1 (Robustness, line 65; Types, line 125).
- "A notification for a fatal error is best sent as explicit error messages to the entity that made the error.":
  section 5.1 (Robustness, line 76; Types, line 127).
- "might need to silently discard these messages": section 5.1, on
  stateless endpoints and unauthenticated senders (Robustness, line 88).
- "only applicable where there is the possibility of improving deployments through timely updates":
  section 3 (Robustness, line 84).

### Allman

Eric Allman, "The Robustness Principle Reconsidered: Seeking a middle
ground," ACM Queue vol. 9 no. 6, June 22, 2011,
https://queue.acm.org/detail.cfm?id=1999945, read from the archived copy
https://web.archive.org/web/20220601/https://queue.acm.org/detail.cfm?id=1999945.
Robustness report, line 90 (first-hand from the archive; the Types report
lists it as a lead).

- "This sound principle can be summarized as 'be conservative in what you accept.'":
  section "A Liberality Too Far" (Robustness, line 102).

The article dates the principle to 1981; RFC 760 puts its origin in 1980.

### Bratus et al., "Curing the Vulnerable Parser"

S. Bratus, L. Hermerschmidt, S. Hallberg, M. Locasto, F. Momot,
M. L. Patterson, A. Shubina, "Curing the Vulnerable Parser: Design
Patterns for Secure Input Handling," ;login: vol. 42 no. 1, Spring 2017,
https://langsec.org/papers/curing-the-vulnerable-parser.pdf. Robustness
report, line 133.

- "it enforces the rule of full recognition before processing": the
  Recognizer Pattern (Robustness, line 135).

This paper, not "The Halting Problems of Network Stack Insecurity"
(2011), holds the rule of full recognition before processing.

### Momot et al., "The Seven Turrets of Babel"

F. Momot, S. Bratus, S. M. Hallberg, M. L. Patterson, "The Seven Turrets
of Babel: A Taxonomy of LangSec Errors and How to Expunge Them," IEEE
SecDev 2016, https://langsec.org/papers/langsec-cwes-secdev2016.pdf.
Robustness report, line 139.

- "one should not be liberal, but definite": antipattern g,
  "Permissive Processing of Invalid Input" (Robustness, line 142).
- "input handlers should reject input containing illegal entities, rather than discarding just the invalid portion of the input":
  remedy f, "Do not transparently correct for invalid input"
  (Robustness, line 145).

### Sassaman, Patterson and Bratus, "A Patch for Postel's Robustness Principle"

L. Sassaman, M. L. Patterson, S. Bratus, "A Patch for Postel's Robustness
Principle," IEEE Security & Privacy, March/April 2012, pp. 87 to 91,
https://langsec.org/papers/postel-patch.pdf. Robustness report, line 153.

- "Thus ambiguous input languages should be deemed dangerous and excluded from Postel's Robustness Principle requirements.":
  in the passage that states the paper's patch to the principle
  ("Be definite about what you accept"); the report gives no page within
  pp. 87 to 91 (Robustness, lines 155 to 158).

The paper cites the "must accept any datagram that it can interpret"
passage to RFC 761, which does not contain it; the passage is in RFC 791
section 3.2, and in RFC 760 with "should" (Robustness, line 164). This
skill cites RFC 760 and RFC 791 directly for it.

### WHATWG, HTML Living Standard

WHATWG, "HTML Living Standard," living, fetched 2026-12-12,
https://html.spec.whatwg.org/multipage/parsing.html and
https://html.spec.whatwg.org/multipage/introduction.html. Robustness
report, line 168.

- "The error handling for parse errors is well-defined": section 13.2.2
  "Parse errors" (Robustness, line 170).
- "user agents are permitted to fail whenever encountering a parse error":
  section 1.11.2 "Syntax errors" (Robustness, line 173).

The standard makes reporting parse errors a duty of conformance checkers
(Robustness, line 198).

### King, "Parse, don't validate"

Alexis King, "Parse, don't validate," 2019-11-05,
https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/.
Robustness report, line 215; Types report, line 27.

- "Get your data into the most precise representation you need as quickly as you can.":
  section "Parsing, not validating, in practice" (Robustness, line 223;
  Types, line 41).

### Anthropic, "Structured outputs"

Anthropic, "Structured outputs," Claude Platform docs, living, fetched
2026-12-12,
https://platform.claude.com/docs/en/build-with-claude/structured-outputs.
Robustness report, line 233.

- "Structured outputs don't guarantee the capitalization of string enum and const values":
  section "Invalid outputs" (Robustness, line 241).
- "Compare enum values case-insensitively": the same section
  (Robustness, line 241).

## Exact types and coercion

### Minsky

Yaron Minsky, "Effective ML: Lessons from 10 years of OCaml at work,"
Cornell CS3110 guest lecture slides, 2013,
https://www.cs.cornell.edu/courses/cs3110/2013fa/lectures/27/lecture27_Minsky_EffectiveML.pdf.
Types report, line 11.

- "Make illegal states unrepresentable": the "Lessons" slide (Types,
  line 13).

Yaron Minsky, "Effective ML Revisited," Jane Street Tech Blog,
2011-03-09, https://blog.janestreet.com/effective-ml-revisited/. Types
report, line 15. The same lesson is a section heading there, shown with a
`connection_info` record replaced by a variant whose cases hold only
their own fields.

### Wlaschin

Scott Wlaschin, "Designing with types: Making illegal states
unrepresentable," 2013-01-14,
https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/.
Types report, line 22.

- "A contact must have an email or a postal address.": the worked
  example (Types, line 24).

Scott Wlaschin, "Designing with types: Single case union types,"
2013-01-13,
https://fsharpforfunandprofit.com/posts/designing-with-types-single-case-dus/.
Types report, line 55.

- "it is critical that the caller uses the provided constructor rather than doing its own validation logic.":
  the post's discussion of validating at construction time, before the
  sentence "This ensures that 'bad' values can never enter the domain.";
  the report gives no section heading (Types, line 58).

Scott Wlaschin, "Designing with types: Constrained strings," 2013-01-17,
https://fsharpforfunandprofit.com/posts/designing-with-types-more-semantic-types/.
Types report, line 62.

- "create wrapper types which have the constraints built into the type":
  the post's answer to constraints the model leaves implicit, before its
  `String50` example; the report gives no section heading (Types,
  line 64). Its `String50` constructor returns an option.

### King, "Names are not type safety"

Alexis King, "Names are not type safety," 2020-11-01,
https://lexi-lambda.github.io/blog/2020/11/01/names-are-not-type-safety/.
Types report, line 47.

- "Newtypes are useful when carefully applied, but their safety is not intrinsic.":
  the post's argument that newtype safety comes from abstraction
  boundaries; the report gives no section heading (Types, line 49).

### HaskellWiki, "Smart constructors"

HaskellWiki, "Smart constructors," undated wiki page, fetched 2026-12-12,
https://wiki.haskell.org/Smart_constructor. Types report, line 70.

- "we need to hide the (unsafe) constructors, and only export the smart constructors":
  the `Resistor` example (Types, line 72). The page's example fails with
  `error`, a partial function (Types, line 73).

### MITRE CWE, types and normalization

MITRE, Common Weakness Enumeration, entries shown as CWE 5.0,
2026-10-28, fetched 2026-12-12.

- CWE-1024, "Comparison of Incompatible Types,"
  https://cwe.mitre.org/data/definitions/1024.html:
  "there may be implicit casting/conversion to a type that the programmer is unaware of":
  Modes of Introduction (Types, line 87).
- CWE-704, "Incorrect Type Conversion or Cast,"
  https://cwe.mitre.org/data/definitions/704.html (Types, line 78); cited
  without quotation.
- CWE-180, "Incorrect Behavior Order: Validate Before Canonicalize,"
  https://cwe.mitre.org/data/definitions/180.html:
  "The product validates input before it is canonicalized.": description
  (Types, line 143).
- CWE-178, "Improper Handling of Case Sensitivity,"
  https://cwe.mitre.org/data/definitions/178.html:
  "Reject any input that does not strictly conform to specifications, or transform it into something that does.":
  Mitigations (Types, line 149).
- CWE-182, "Collapse of Data into Unsafe Value,"
  https://cwe.mitre.org/data/definitions/182.html:
  "reduced or 'collapsed' into an unsafe value": description (Types,
  line 151).

### ECMAScript

Ecma TC39, "ECMAScript 2027 Language Specification," living draft,
fetched 2026-12-12, https://tc39.es/ecma262/. Types report, line 90.

- Section 7.2.13 IsLooselyEqual, section 7.1.2 ToBoolean and section
  13.15.3 ApplyStringOrNumericBinaryOperator give the coercions of `==`,
  of a condition and of `+` (Types, lines 91 to 97); cited without
  quotation.
- "that is empty or contains only white space is converted to +0𝔽":
  section 7.1.4.1 "ToNumber Applied to the String Type" (Types, line 98).

### Python documentation

Python Software Foundation, "Built-in Types" and "Built-in Functions,"
Python 3 documentation, living, fetched 2026-12-12,
https://docs.python.org/3/library/stdtypes.html and
https://docs.python.org/3/library/functions.html. Types report, lines 110
and 114.

- "relying on this is discouraged; explicitly convert using int() instead.":
  "Boolean Type - bool" (Types, line 111).
- "be surrounded by whitespace": `int()` (Types, line 115).
- "The values 0–9 can be represented by any Unicode decimal digit.":
  `int()` (Types, line 116).

### W3C, "Character Model for the World Wide Web: String Matching"

W3C, "Character Model for the World Wide Web: String Matching," First
Public Working Draft, 16 July 2026, editor Addison Phillips,
https://www.w3.org/TR/charmod-norm/. Types report, line 130. It is a work in
progress that the W3C has not endorsed.

- "Implementations MUST NOT alter the normalization form of syntactic content (including user-supplied values)":
  section 3.2.5 (Types, line 133).
- "except when required to do so as a side-effect of text transformation such as transcoding":
  section 3.2.5, the same sentence, which goes on to name case folding
  and other user-initiated change (Types, line 133).

### Saint-Andre and Blanchet, RFC 8264

P. Saint-Andre and M. Blanchet, "PRECIS Framework: Preparation,
Enforcement, and Comparison of Internationalized Strings in Application
Protocols," RFC 8264, October 2017,
https://www.rfc-editor.org/rfc/rfc8264.txt. Types report, line 136.

- "not necessarily an idempotent procedure": section 7 (Types, line 138).
- "SHOULD apply the rules repeatedly until the output string is stable":
  section 7 (Types, line 138).
- "three (3) additional times": section 7, the bound after which the
  RFC's procedure stops (Types, line 138).
- "SHOULD terminate application of the rules and reject the input string as invalid":
  section 7 (Types, line 138).

Section 3 defines preparation, enforcement and comparison as distinct
named operations (Types, line 137).

### Goldmann, Spotify

Mikael Goldmann, "Creative usernames and Spotify account hijacking,"
Spotify Engineering, 2013-06-18,
https://engineering.atspotify.com/2013/06/creative-usernames/. Types
report, line 154.

- "We were relying on nodeprep.prepare being idempotent, and it wasn't.":
  the post's account of the cause; the report gives no section heading
  (Types, line 157).

### Gracey, GitHub dotless i

John Gracey, "Hacking GitHub's Auth with Unicode's Turkish Dotless 'I',"
DEV, 2019-12-17,
https://dev.to/jagracey/hacking-github-s-auth-with-unicode-s-turkish-dotless-i-460n.
Types report, line 160. Fetched, but the report's tool paraphrased it, so
the skill quotes nothing from it. It is the source for what happened: the
forgot-password flow lowercased the typed address to match it against
the stored lowercased address, then sent the token to the address as
typed (Types, line 161).

### mypy

mypy documentation, command-line reference, living, fetched 2026-12-12,
https://mypy.readthedocs.io/en/stable/command_line.html. Types report,
line 197, which read it from the source file
`docs/source/command_line.rst` in the python/mypy repository.

- "as long as intentional methods like type ignore or casting were not used":
  `--strict` (Types, line 198).

## Errors

### Yuan et al., OSDI 2014

Ding Yuan, Yu Luo, Xin Zhuang, Guilherme Renna Rodrigues, Xu Zhao,
Yongle Zhang, Pranay U. Jain, Michael Stumm, "Simple Testing Can Prevent
Most Critical Failures: An Analysis of Production Failures in Distributed
Data-Intensive Systems," OSDI 2014, pp. 249 to 265,
https://www.usenix.org/system/files/conference/osdi14/osdi14-paper-yuan.pdf.
Errors report, line 12.

- The sample, which is the denominator for the percentages below: 198
  randomly sampled failures in five distributed data systems, 48 of them
  catastrophic; section 2 and Table 2 (Errors, line 14).
- "Almost all catastrophic failures (92%) are the result of incorrect handling of non-fatal errors explicitly signaled in software.":
  Finding 10, p. 256 (Errors, line 16).
- "an error handler that only logs the error is also considered as ignoring the error":
  section 4.1, p. 256 (Errors, line 18).
- "The safe practice is to catch the precise exception": p. 257 (Errors,
  line 20).
- "the incorrect error handling in these cases would be exposed by 100% statement coverage testing on the error handling logic":
  Finding 12, p. 257, which puts these cases at 23% of the catastrophic
  failures (Errors, line 22).

### Shore, "Fail Fast"

Jim Shore, "Fail Fast," IEEE Software 21(5), Sept./Oct. 2004, pp. 21 to
25, https://www.martinfowler.com/ieeeSoftware/failFast.pdf. Errors
report, line 31 (fetched, full text; the Totality report lists it as a
lead).

- "For the code that returns a default value, everything will seem fine.":
  p. 21 (Errors, line 33).
- "A batch-processing system might page a system administrator and continue with the next transaction.":
  p. 24 (Errors, line 35).
- "If you use a global exception handler, avoid catch-all exception handlers in the rest of your application.":
  p. 25 (Errors, line 36).

### MITRE CWE, errors

MITRE, Common Weakness Enumeration, fetched 2026-12-12 through the CWE
REST API (https://cwe-api.mitre.org/api/v1/cwe/weakness/ followed by the
entry's number). Errors report, line 40. Each entry's page is given
below.

- CWE-390, "Detection of Error Condition Without Action,"
  https://cwe.mitre.org/data/definitions/390.html:
  "The product detects a specific error, but takes no actions to handle the error.":
  description (Errors, line 42).
- CWE-390:
  "alert the user that an error has happened and let the program continue":
  Mitigations (Errors, line 42).
- CWE-252, "Unchecked Return Value,"
  https://cwe.mitre.org/data/definitions/252.html (Errors, line 44);
  cited without quotation.
- CWE-1069, "Empty Exception Block,"
  https://cwe.mitre.org/data/definitions/1069.html (Errors, line 48);
  cited without quotation.
- CWE-396, "Declaration of Catch for Generic Exception,"
  https://cwe.mitre.org/data/definitions/396.html:
  "essentially defeats the purpose of a language's typed exceptions":
  consequence note (Errors, line 49).
- CWE-636, "Not Failing Securely,"
  https://cwe.mitre.org/data/definitions/636.html:
  "fall back to a state that is less secure than other options that are available":
  description (Errors, line 52).

CWE-391 is deprecated and is not cited (Errors, line 43).

### Rust

S. Klabnik, C. Nichols, C. Krycho et al., "The Rust Programming
Language," living, fetched 2026-12-12, https://doc.rust-lang.org/book/.

- "when failure is expected, it's more appropriate to return a Result than to make a panic! call.":
  ch. 9.3, "To panic! or Not to panic!" (Errors, line 59; Totality,
  line 149).
- "document the reason you think you'll never have an Err variant in the argument text":
  ch. 9.3 (Errors, line 59; Totality, line 147).
- "In situations such as examples, prototype code, and tests, it's more appropriate to write code that panics":
  ch. 9.3 (Errors, line 59).
- "some assumption, guarantee, contract, or invariant has been broken":
  ch. 9.3, on a bad state (Totality, line 148).
- "Matches in Rust are exhaustive": ch. 6.2 (Totality, line 99).
- "main.rs handles running the program and lib.rs handles all the logic.":
  ch. 12.3 (Totality, line 155).

The Rust standard library, `std::result`, section
"Results must be used," living, fetched 2026-12-12,
https://doc.rust-lang.org/std/result/index.html. Errors report, line 60.

- "Result is annotated with the #[must_use] attribute, which will cause the compiler to issue a warning when a Result value is ignored."
  (Errors, line 60).

### Effective Go

The Go Authors, "Effective Go," section "The blank identifier in multiple
assignment," living, fetched 2026-12-12, https://go.dev/doc/effective_go.
Errors report, line 62.

- "Always check error returns; they're provided for a reason." (Errors,
  line 62).

### Effect

Effect documentation, v4, living, fetched 2026-12-12.

- "The type makes the possible failure visible to callers":
  "Two Types of Errors,"
  https://effect.website/docs/v4/error-management/two-error-types
  (Errors, line 67).
- "Defects normally should be reported and allowed to terminate the affected fiber.":
  "Unexpected Errors,"
  https://effect.website/docs/v4/error-management/unexpected-errors/
  (Errors, line 67; Totality, line 165).

### Ruff and Python's contextlib

Astral, Ruff rule documentation, living, fetched 2026-12-12,
https://docs.astral.sh/ruff/rules/. Errors report, line 81.

- "Instead, consider logging the exception.": S110 try-except-pass
  (Errors, line 83).
- BLE001 exempts exceptions "logged with exc_info enabled": the quotation
  in the report is
  "Exceptions that are logged with exc_info enabled will not be flagged"
  (Errors, line 82).

Python Software Foundation, `contextlib`, Python 3 documentation,
living, fetched 2026-12-12,
https://docs.python.org/3/library/contextlib.html. Errors report,
line 88.

- "this context manager should be used only to cover very specific errors where silently continuing with program execution is known to be the right thing to do.":
  `contextlib.suppress` (Errors, line 88).

### typescript-eslint and ESLint

typescript-eslint rule documentation, living, fetched 2026-12-12,
https://typescript-eslint.io/rules/. Errors report, line 90; Types
report, line 182; Totality report, lines 91 and 128.

- "Require Promise-like statements to be handled appropriately.":
  `no-floating-promises`, its summary (Errors, line 91).
- "Voiding a Promise doesn't handle it or change the runtime behavior.":
  `no-floating-promises`, option `ignoreVoid` (Errors, line 91).
- "certain types": `strict-boolean-expressions`, its summary "Disallow
  certain types in boolean expressions." (Types, line 184).
- "coalesces on any falsy value": `prefer-nullish-coalescing`, on the
  `||` operator (Types, line 189).

ESLint, `no-empty`, living, fetched 2026-12-12,
https://eslint.org/docs/latest/rules/no-empty. Errors report, line 95. It ignores a block that holds a comment, and its
`allowEmptyCatch` option exists.

## Totality

### Turner, "Total Functional Programming"

D. A. Turner, "Total Functional Programming," Journal of Universal
Computer Science 10(7), 2004, pp. 751 to 768,
https://www.jucs.org/jucs_10_7/total_functional_programming/jucs_10_07_0751_0768_turner.pdf.
Totality report, line 30.

- "In total functional programming if we have a well-typed expression e of type Int we know that evaluation of e will terminate with an integer result.":
  p. 753, section 2 (Totality, line 31).
- "we will have 0 / 0 = 0": p. 757, Rule 1 (Totality, line 34).
- "Supply an extra argument to hd, which is the value to be returned if the list is empty":
  pp. 757 to 758 (Totality, line 35).
- "Don't use hd. Instead always do a case analysis, using pattern matching and including a case for the empty list.":
  pp. 757 to 758 (Totality, line 35).
- "a more elegant solution": pp. 757 to 758, of subtypes such as a
  non-empty list (Totality, line 35).
- "Each recursive function call must be on a syntactic sub-component of its formal parameter.":
  p. 759, Rule 3 (Totality, line 36).

### Hoare

C. A. R. Hoare, "An Axiomatic Basis for Computer Programming,"
Communications of the ACM 12(10), 1969, pp. 576 to 583,
https://www.cs.cmu.edu/~crary/819-f09/Hoare69.pdf. Totality report,
line 19.

- "Failure to terminate may be due to an infinite loop; or it may be due to violation of an implementation-defined limit":
  p. 579, section 4 (Totality, line 20).

Wikipedia's "Divergence (computer science)" cites this passage at p. 377;
the paper runs pp. 576 to 583 and the passage is on p. 579 (Totality,
line 17).

### Haskell base library

GHC base library documentation, `Data.List` and `Data.Maybe`, living,
fetched 2026-12-12, https://hackage.haskell.org/package/base/docs/Data-List.html
and https://hackage.haskell.org/package/base/docs/Data-Maybe.html.
Totality report, lines 44 and 49.

- "This is a partial function, it throws an error on empty lists.":
  `head`, its WARNING text (Totality, line 45).
- "Using Maybe is a good way to deal with errors or exceptional cases without resorting to drastic measures such as error.":
  `Data.Maybe` (Totality, line 51).

### GHC User's Guide

GHC User's Guide, "Warnings and sanity-checking," living, fetched
2026-12-12,
https://downloads.haskell.org/ghc/latest/docs/users_guide/using-warnings.html.
Totality report, line 53.

- "it doesn't always indicate a bug in the program":
  `-Wincomplete-patterns` (Totality, line 55).

### Haskell Core Libraries Committee

Haskell Core Libraries Committee, "Warning for head and tail," migration
guide, undated, fetched 2026-12-12,
https://github.com/haskell/core-libraries-committee/blob/main/guides/warning-for-head-and-tail.md.
Totality report, line 58.

- "It is even better to enforce non-emptiness of the list in types, using Data.List.NonEmpty.":
  after the guide's suggested replacement for `head`; the report gives
  no section heading (Totality, line 60).

The guide's replacement for `head` is an explicit match whose empty
branch calls `error` with a message explaining why the case cannot occur
(Totality, line 59).

### HaskellWiki, "Avoiding partial functions"

HaskellWiki, "Avoiding partial functions," undated wiki page, fetched
2026-12-12, https://wiki.haskell.org/Avoiding_partial_functions.
Totality report, line 63.

- "we replace it by combination of check and computation of f.": the
  page's general rule, before its rewrites of `fromJust` and `!!`; the
  report gives no section heading (Totality, line 65).

### PureScript

PureScript, `purescript-partial` README, fetched 2026-12-12,
https://github.com/purescript/purescript-partial. Totality report,
line 71.

- "It's important that types tell the truth wherever possible.": the
  README's case for the `Partial` constraint; the report gives no
  section heading (Totality, line 72).

### Maranget

Luc Maranget, "Warnings for pattern matching," Journal of Functional
Programming 17(3):387 to 421, 2007, DOI 10.1017/S0956796807006223, read
from the author's preprint,
http://moscova.inria.fr/~maranget/papers/warn/warn.pdf. Totality report,
line 81. Page numbers are the preprint's.

- "we also believe useless clauses and non-exhaustive matches to be such errors.":
  pp. 31 to 32 (Totality, line 83).

### Real World OCaml

Yaron Minsky and Anil Madhavapeddy, "Real World OCaml," 2nd ed., chapter
"Variants," section "Catch-All Cases and Refactoring," living, fetched
2026-12-12, https://dev.realworldocaml.org/variants.html. Totality
report, line 112.

- "That's why you should beware of catch-all cases: they suppress exhaustiveness checking."
  (Totality, line 112).

## Enforcement settings

The enforcement table in `SKILL.md` names settings from these official
references as well as from the typescript-eslint, ESLint `no-empty`,
Ruff, mypy, GHC and Rust entries above. The table quotes none of them;
each entry gives the rows it supports.

### TypeScript TSConfig reference

Microsoft, TSConfig reference, living, fetched 2026-12-12,
https://www.typescriptlang.org/tsconfig/ (one page per option, such as
https://www.typescriptlang.org/tsconfig/noUncheckedIndexedAccess.html).
Types report, lines 173 to 179, which read it from the source files
under `packages/tsconfig-reference/copy/en/options/` in the
microsoft/TypeScript-Website repository; Totality report, line 119 (S22).

- `strict` and the options it turns on, among them `noImplicitAny`,
  `strictNullChecks` and `useUnknownInCatchVariables`; that its members
  may change; that it leaves out `exactOptionalPropertyTypes` and
  `noUncheckedIndexedAccess` (Types, lines 174 and 175).
- `exactOptionalPropertyTypes` (Types, line 176).
- `noUncheckedIndexedAccess` (Types, line 177; Totality, line 119).

### TypeScript 4.1 release notes

Microsoft, TypeScript 4.1 release notes, section "Checked Indexed
Accesses," living, fetched 2026-12-12,
https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-1.html.
Totality report, line 121 (S23).

- The non-null `!` as the escape from `noUncheckedIndexedAccess`, and
  the option's absence from `strict` (Totality, lines 125 and 126).

### ESLint `eqeqeq`

ESLint, `eqeqeq` rule documentation, living, fetched 2026-12-12,
https://eslint.org/docs/latest/rules/eqeqeq. Types report, line 105,
which read it from `docs/src/rules/eqeqeq.md` in the eslint/eslint
repository, and lines 192 to 195.

- The `"always"` option, its default; `"smart"`, which allows `==`
  against `null`; and `{"null": "ignore"}`, which exempts `null` (Types,
  lines 193 to 195).

### Clippy lint list

Rust project, Clippy lint list, living, fetched 2026-12-12,
https://rust-lang.github.io/rust-clippy/master/index.html. Errors
report, lines 99 to 105; Totality report, lines 114 (S21) and 137 to
140 (S26).

- `unwrap_used` and `expect_used`, restriction lints allowed by default
  (Errors, lines 100 and 101; Totality, lines 139 and 140).
- `let_underscore_must_use` (restriction) and `let_underscore_future`,
  which warns by default (Errors, lines 102 and 103).
- `map_err_ignore` and `unused_result_ok`, restriction lints (Errors,
  lines 104 and 105).
- "only silences the warning caused by #[must_use]": `unused_result_ok`
  (Errors, line 105).
- `wildcard_enum_match_arm`, a restriction lint (Totality, line 114).
- `indexing_slicing`, a restriction lint (Totality, line 138).

### Rust Reference and rustc lint listing

The Rust Reference, "The `non_exhaustive` attribute," living, fetched
2026-12-12, https://doc.rust-lang.org/reference/attributes/type_system.html.
Totality report, line 102 (S16).

- A foreign `#[non_exhaustive]` enum requires a wildcard arm (Totality,
  lines 103 to 105).

rustc lint listing, allowed-by-default lints, living, fetched
2026-12-12,
https://doc.rust-lang.org/rustc/lints/listing/allowed-by-default.html.
Totality report, line 107 (S17).

- `non_exhaustive_omitted_patterns`, which restores the check and needs
  an unstable feature gate (Totality, line 107).

### PureScript documentation

PureScript documentation, `language/Types.md` and `language/Modules.md`
in the purescript/documentation repository, living, fetched 2026-12-12,
https://github.com/purescript/documentation. Types report, line 209.

- An export list that names `T` rather than `T(..)` hides the
  constructors: `language/Modules.md`,
  https://github.com/purescript/documentation/blob/master/language/Modules.md
  (Types, line 212).
