# Expected-next in deployed tools

Checked on 2026-12-25 by the owner's review session, through web fetches
and the in-app browser. "Checked" means the named page was read that
day; a page that could not be read is reported as such. This note
supplements `parsing-sources.md` entries 4, 11 and 12 with what the
deployed tools themselves claim about expected-token sets, so that
heald's claims about P5 can be stated against them. Nothing here changes
an approved statement.

## 1. Chevrotain's content assist is undocumented

`docs/prior-art.md` calls Chevrotain's "content assist" the bar heald's
analysis must reach, from memory. The pages read on 2026-12-25 do not
document it:

- The guide page `chevrotain.io/docs/guide/syntactic_content_assist.html`
  returns 404, and the Guide sidebar lists no content-assist page.
- The API reference for 13.7.0 (`@chevrotain/types`) has no
  `computeContentAssist` or `ContentAssist` entry in its classes,
  interfaces, functions or the `BaseParser` page.
- Two likely markdown sources of the deleted guide page, and the
  example path `examples/parser/content_assist/`, return 404 on the
  GitHub `master` branch.
- The one related statement found is in the FAQ: "Autocomplete /
  Intellisense should work even if there is a syntax error prior to the
  requested suggestion position."

So as of 2026-12-25 the site states no input, output, cost or exactness
for the feature. The capability may still exist in the code; nothing
read documents it. When heald's positioning compares against Chevrotain,
it can say the comparison point is undocumented, and should cite the
FAQ sentence as the feature's only published claim.

## 2. antlr4-c3, the ANTLR completion engine

Read from the README of github.com/mike-lischke/antlr4-c3 (MIT; the
de facto code-completion library for ANTLR). What it says:

- On ANTLR's own facilities: the runtime's `LL1Analyzer` "helps with
  retrieving follow sets for a given ATN state, but is meant to be used
  in different contexts (usually errors)".
- Its method is a per-query automaton walk: "based on a walk over the
  internal ATN (Augmented Transition Network), but taking every path
  instead of using the prediction implementation". The parser "must
  have a fully set up token stream", though "It's not required that it
  parsed anything before calling the code completion engine".
- Cost: "Walking the ATN can at times be quite expensive", and the
  author has "seen millions of visited ATN states for complex input".
- Precision is traded for speed when scoped: "If a context is given the
  engine will never look outside of this rule", so candidates outside
  that rule are not returned.
- Predicates "work however only if written for the Javascript/Typescript
  target". The README states no completeness or correctness guarantee.

What heald takes: the contrast. The established completion engine for
the most-used parser generator answers each query by walking the
automaton, at a cost that can reach millions of states, with a
documented precision-for-speed tradeoff and no exactness claim. heald's
P5 claims an exact set from one linear prefix parse; once P5 is proved,
that is the comparison to state.

## 3. Menhir's error states

Read from the Menhir reference manual, version 20260209, at
gallium.inria.fr/~fpottier/menhir/manual.html, sections 2, 4.1.8, 11.1
to 11.3. What it says:

- `--list-errors` "computes all possible ways of causing an error" and
  "deduces a list of all error states"; the author then writes one
  message per state, and "a diagnostic message is associated with a
  state s, as opposed to a sentence".
- In the default noncanonical automaton, the LR(1) items' lookahead
  sets are inexact in both directions: "The lookahead sets can be
  over-approximated, so the automaton can perform one or more 'spurious
  reductions' before an error is detected", and the items "may be both
  incorrect" and "incomplete (that is, a terminal symbol that does not
  appear in any lookahead set may nevertheless be a valid
  continuation)".
- The manual's remedy is to change the wording rather than the
  computation: write messages that avoid enumerating continuations,
  such as "If this declaration is
  complete, then at this point, a semicolon is expected". The exact
  alternative, `--canonical`, "duplicates many states".

What heald takes: the sharpest published statement that state-derived
expected sets in a production LR tool are wrong in both directions, by
the tool's own manual, and that its advice is to stop enumerating
continuations. This is the published foil for P5's exactness and for
reading the stack after a prefix parse in place of a state.

## 4. Grune and Jacobs, section 16.6.3: still title only

The second edition's home page
(dickgrune.com/Books/PTAPG_2nd_Edition/, read 2026-12-25) lists the
chapter "Error Handling (FOLLOW-set, Continuation)", so continuation
methods are one of the chapter's two named families; the first
edition's page offers no text ("Out of print"), and the full
bibliography is a PDF (`CompleteList.pdf`) that was not read. The
content of section 16.6.3, "Acceptable-Sets Derived from
Continuations", remains unchecked: whether it claims exactness, and
whose method it presents, are unknown. The queued prior-art task reads
the section from the book itself; until then no heald claim may rest on
it beyond its title, as the design already holds (design 8.2).
