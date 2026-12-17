---
name: compose-published-primitives
description: Finds the prior art for every part of a design before inventing anything, and treats prior art as broader than algorithms. It covers notations, diagrams, typography, page and screen layout, document and file formats, protocols, domain procedures and interface conventions, as well as published algorithms, data structures and libraries. It maps each part to a source someone has actually looked at, flags anything without one as invented, offers the established alternative with its cost, and requires a need, an argument, evidence and explicit approval for any departure. Use it whenever designing or planning a solver, scheduler, merge rule, cache policy, protocol or concurrency scheme; whenever output should look or read like an established form (a chart, score, map, legal form, citation, sentence diagram); whenever you are about to pick a proportion, angle, spacing, threshold or rule yourself; and whenever a design proposes its own answer to something people already do well, even if it is well tested.
license: MIT
---

# Compose published primitives

Put a system's inventiveness in how its features combine and in the
problems the combination solves. Build each part from something well
understood: a published algorithm, a textbook data structure, a library
in wide use, or the established practice of the people who already do
this work. Then every part can be explained by pointing at its source,
and the people responsible for the system can account for what it does.

The rule is most needed when an agent writes much of the code. An agent can
produce plausible new machinery quickly, test it extensively, and still
leave nobody able to say why it is correct, where it breaks, or what it
was meant to be. Extensive tests of an invented rule show that it passes
the cases someone thought of. A published algorithm also comes with the
analysis, the known failure modes and the years of use behind it.

## Prior art is wider than algorithms

If people have done the thing well before, what they did is prior art,
whether or not anyone published it as an algorithm. Typesetters,
cartographers, engravers, accountants and clerks settled most of the
questions a program in their field will meet, and settled them by long
use.

| Kind of part | Where its prior art is |
|---|---|
| Algorithm, data structure, protocol | Papers, textbooks, standards, widely used libraries |
| Notation or diagram (music, chemistry, maps, sentence diagrams) | The printed works that set the notation; engraving and drafting manuals |
| Typography and page layout | Style and typography manuals; well-made books of the same kind |
| Document or file format | The specification, and real files from the programs people use |
| Domain procedure (a ledger close, a citation, a triage form) | The field's standards, official forms, practitioners' handbooks |
| Interface convention | Platform guidelines, and the tools the same people already use |

The surface of a system (its syntax, its interface, its product rules)
may be original only where no established form governs it. When the
purpose is to produce something in an established form, the form is the
requirement. Every proportion, angle, weight, gap, position and order in
it is a part with a source, and choosing one for convenience, such as a
slope that keeps the arithmetic simple, is inventing.

## When it applies

Apply it to two kinds of new or materially changed part:

- Machinery, which is anything that decides, solves, searches, merges,
  schedules, resolves, orders or guarantees.
- Form, which is anything whose look, layout, wording, format or sequence
  people in the field would recognize as right or wrong.

A routine edit to an existing part does not need it, and neither does a
refactor or a new message for an existing failure.

Watch for these signs that a design has started inventing:

- "A small custom rule handles this case", followed by a second rule for
  the case the first one missed.
- Special handling that accumulates per case: per-item bounds, quiet
  exceptions, a bespoke drain or retry policy.
- A component that is well tested but that nobody can name a source for.
- A design document that explains the mechanism only in its own terms.
- A constant with no citation: a ratio, an angle, a height or a gap that
  "looks about right" or makes the code simpler.
- A rule extended from a case the source shows to one it does not.
- Options shown to your human partner beside each other, with no original
  beside them.

## The process

### 1. Map each component to its source before planning

Write a provenance table in the design document, before any
implementation plan exists:

| Component | Source | Fidelity |
|---|---|---|
| Version selection | Backtracking search over a constraint problem (standard CSP formulation) | Faithful |
| Conflict detection | Interval overlap via a sorted sweep (textbook) | Faithful |
| Merge of concurrent edits | None found | Invented |
| Slope of a modifier line in a sentence diagram | Reed and Kellogg's 1889 *Key*, pp. 3 to 114, measured | Faithful |

- Source is something a reader can look up: a paper with its authors
  and title, a textbook section, a library in wide use, or a page of a
  work in the established form.
- Fidelity says how closely the component follows that source:
  *faithful*, *adapted* (state each change), or *invented* (no source).

Anything marked invented is a finding. Report it to your human partner
before planning goes further, because the cheapest time to replace an
invented part is before anything depends on it. The label records a
problem and gives no permission: a comment that says "no published
source" leaves the part exactly as unapproved as it was.

**Look at the source itself.** For a form, open the pages or the files
and study the instances.

- Measure what can be measured, over enough instances to see the normal
  value and its spread. One example can be an exception.
- Cite the page or instance behind each rule.
- Do not settle for a description or a summary of it, your own earlier
  notes included. Those tend to keep the structure and lose the proportions.
- A text search does not cover pictures. Before you say that no example
  exists, say which pages or files you looked at.

### 2. Offer the standard alternative and its cost

For each invented component, find the closest standard mechanism and say
what it would cost to use it instead. Typical costs:

- the user writes an extra annotation or makes an explicit choice;
- the result is less general, or rejects some inputs the custom rule
  would have accepted;
- it runs slower, or takes more memory;
- it needs a dependency the project does not have yet.

Accepting such a cost to stay with the standard mechanism is the default.
A little more work for the user is usually a better trade than a part
that nobody can explain.

### 3. Departures need a case, and approval

A departure from the source can be justified, but only with all of the
following, gathered before approval:

- A demonstrated need. Show that the published mechanism, modeled
  faithfully, fails a real requirement. "It might not handle X" is a
  hypothesis; build the case and run it.
- A clear argument for why the departure is correct: what it
  preserves, what it gives up, and why it terminates.
- Reproducible evidence: tests against an independent reference,
  exhaustive checks over small domains, executable examples. Run the
  adversarial-procedure-review skill on the departure.
- Explicit approval from your human partner, given after they have
  seen the standard alternative and its cost. For a form, put the
  original beside the proposal, the same instance in both where you can.
  Approval of a drawing shown alone does not approve its departures,
  because nobody could see them.

Where the source shows nothing for a case, show the nearest instances and
ask: refuse the case, or approve a named extension.

A departure approved this way gets its own entry in the provenance table,
marked *adapted*, with a link to the argument and the evidence.

### 4. Black boxes must be ones used elsewhere

Some components will not be explained from first principles: a SAT
solver, a database's query planner, a compression library. That is fine
when the box is widely used, because its behavior is known from that use.
A black box that exists only in this project is not acceptable, because
nobody else has found its failures.

### 5. Assurance and explanation

- Assurance is a proof, or very robust testing: an oracle that does
  not share the implementation's logic, exhaustive enumeration of small
  domains, and executable fixtures for every worked example. The
  verify-before-claiming and test-first skills cover what counts as
  evidence. For a form, the oracle is the original: reproduce real
  instances and compare them with numbers taken from the source. A test
  that compares output with the program's own earlier output shows that
  it is consistent, and cannot show that it is faithful.
- Explanation: the documentation explains each component in terms of
  its source, so that someone who knows the source can follow the code,
  and someone who does not knows what to read.

### 6. Record influence, and do not copy code

Keep a provenance record of what was read and what it contributed: the
paper, the documentation page, the other project's design. Implement from
the published description. Do not copy another project's code. Reusing
code is a licensing decision, separate from this skill, and it needs the
source's license to allow it.

## Worked example

A note-taking app needs to merge edits made offline on two devices. The
first design proposes a custom rule set: "newer timestamp wins per field,
except list fields, which concatenate and then drop duplicates, except
when one side deleted an item, in which case the deletion wins unless the
other side edited it."

The provenance map flags the rule set as invented. The review then
proceeds:

1. **Standard alternative.** Conflict-free replicated data types: a
   last-writer-wins register for scalar fields and an observed-remove set
   for lists. Both are published and widely implemented, with known
   convergence guarantees.
2. **Cost.** The observed-remove set keeps metadata for removed items,
   and "edit wins over delete" becomes an explicit choice between the
   set's add-wins and remove-wins variants, instead of a side effect of
   rule order.
3. **Decision.** The cost is small and the guarantees are known, so the
   design adopts the CRDTs. The edit-versus-delete behavior goes to your
   human partner as a product decision, with both options shown.

Had the team wanted to keep part of the custom rule, step 3 above would
apply: show a case the CRDTs get wrong for a real requirement, argue the
replacement converges, test it against an independent model, and get
approval.

### A second example, of form

A program draws sentence diagrams in a notation that a pair of textbook
authors printed for decades. Its team read the books for which lines a
diagram has. They then chose the rest: a 53-degree slant because a
3-4-5 triangle keeps the arithmetic exact, dividers taller than the
letters, connectors joined at the end of a line. Each rule was tested
thoroughly, and several had the comment "no published source".

The project's owner saw by eye that the drawings were wrong. Measured on
the scans, the printed slant is 60 degrees in nearly 3,000 instances, the
dividers stop partway up the letters, and the connectors join elsewhere.
None of the published drawings matched the print, and the fix reaches
down to the arithmetic.

A provenance table with a row for each visible choice would have raised
all of it at the start, when the cost was an afternoon with the books.
The exact arithmetic was a real need, and the way to meet it was to find
an exact representation of the printed angle.

## Reviewing a design against this skill

1. Does the design have a provenance table, and does every algorithmic
   component, and every visible or domain-defined choice, appear in it?
2. Is anything marked invented? Was the standard alternative offered, with
   its cost?
3. Does any adapted component state exactly what changed from its source?
4. For each departure, was the need demonstrated with a faithful model of
   the standard mechanism, before approval?
5. Is every black box one in wide use?
6. Does the documentation explain each component by its source?
7. Was any code copied from a source whose license has not been checked?
8. Does the design name the established form its output belongs to, if
   there is one, and cite the instances someone looked at?
9. Was every approval of something visible given with the original beside
   it?
