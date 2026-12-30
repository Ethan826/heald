---
name: proof-dossier
description: Derives and machine-checks new theory with agents without losing track of what is actually known. It exhausts prior art first and cites what is already published, writes every definition and theorem statement down before any proof and labels each one published, derived, experimentally checked or unresolved, gets the statements approved, mechanizes the proofs with no sorry or admit, reports each theorem's axioms with the prover's own command, shows the theorems are not vacuous, gates the axioms report, keeps bounded oracles in their place, states the gap between the proved model and the shipped code, and runs parallel proof agents against one owner's statements-only interface. Use it whenever a design needs a correctness claim proved or rests on a published proof, whenever someone proposes proving a solver, checker or protocol in Lean, Coq, Isabelle or Agda, whenever proof work is about to be split across agents, and before adopting any machinery whose correctness rests on a new proof.
license: MIT
---

# Proof dossier

Sometimes a design needs a claim that no paper, textbook or library
covers. Then you have to derive it. An agent can produce a convincing
derivation quickly, and your human partner may be unable to judge the
reasoning inside it. They can judge a precisely stated claim, though,
and a proof checker can judge the proof. Arrange the work so that each
party judges what it can:

- your human partner judges the statements;
- the prover's kernel judges the proofs;
- an adversarial reviewer looks for statements that are false or
  missing.

The dossier is the document that contains the definitions,
statements, labels, citations, proof status, axioms, and the gap
between the proved model and the code that ships.

Iron law:

```
NO STATEMENT IS ADOPTED UNTIL IT IS CITED OR KERNEL-CHECKED, WITH ITS AXIOMS REPORTED
```

The iron law covers every statement that needs a proof. The
pyramid-of-proof skill says which ones do.

Section 2 says what evidence each statement needs, and what it means when
your human partner accepts a claim without its proof.

## When it applies

First decide whether the claim needs a proof, with the pyramid-of-proof
skill. If the claim does not need one, do not start a dossier. Get the
other evidence that pyramid-of-proof requires or, if it requires none,
write ordinary tests.

If the claim needs a proof, look for one in print and, if your project
uses a prover, in the libraries of that prover, as
compose-published-primitives describes. Take the first of these routes
that is open:

1. A library of your prover has the theorem. Use this skill to import it
   (section 1).
2. There is a published proof. Judge it as
   [published-proofs.md](published-proofs.md) describes. If it is sound for
   your claim, the claim does not need a dossier. If you have to prove your
   claim from the published theorem, for example because the theorem is
   about a variant, use this skill for that proof.
3. There is neither. Use this skill to write a proof and check it.

A proof is about its own definitions. Whichever route you take, test that
your code behaves as the definitions in the proof say (section 6). If the
claim has no dossier, write what section 6 asks for in the design document.

## The order

1. Exhaust prior art.
2. Write the dossier's definitions and statements, labeled.
3. Approval of the statements.
4. Mechanize, separately from the production build.
5. Review and approval of the completed dossier.
6. Plan the implementation.

Steps 3 and 5 are the default approvals. Section 3 says how a project
can change them.

Do not decide the scope in advance. "Soundness is routine" or "two
theorems are left" are guesses about proofs nobody has written yet.
Write the statements, and let them set the scope.

## 1. Exhaust prior art first

Do not prove again what a published proof already shows, if you have
judged that proof sound, unless your human partner chose a machine-checked
proof of it.

A result that is already mechanized in a library of your prover is
imported, and the import goes through dependency-intake like any other
dependency. State your claim as a theorem in your own sources, and prove
it from the library's theorem. The kernel checks both proofs, so you do
not have to read the library's.

Search with a target: the papers on the problem, the textbook treatment,
and the prover libraries for your system. Record in the dossier what you
searched and where, so that "prior art is exhausted" is a claim a reader
can check. A source that covers a nearby variant (a different semantics,
an extra assumption) does not prove your claim by itself. Cite it as a
variant, and write the difference as a statement of its own. Section 2 says
how to label a claim that you prove from the variant.

## 2. Statements first, each labeled

Write every definition, and the exact statement of every theorem, before
proving any of them. Give each statement an identifier (S1, S2, ...) and
one label. This table is the only place that says what evidence a label
needs:

| Label | When it applies | What to write down | What closes a review finding about the evidence |
|---|---|---|---|
| published | There is a published proof, and you judged it sound for your claim ([published-proofs.md](published-proofs.md)), or you proved the claim from a published theorem, as described below the table. If the label derived applies too, use derived | A citation precise enough to find the result, and your judgment | A better citation or a corrected judgment, if the proof is still sound for your claim. Otherwise, the evidence for another label |
| derived | A theorem in your sources states the claim, and the prover's kernel has checked the whole proof, with no escape hatch (section 4) | The theorem's name, and the axioms that it uses | A theorem, a fixture, or an oracle property that would catch the fault again |
| experimentally checked | Neither label above applies, and a bounded search found no counterexample (section 6) | The name of the oracle run, with its grammar and bounds | The same as for derived |
| unresolved | No other label applies. A statement that you plan to prove starts here | The argument for it or, if there is none, that there is none | The same as for derived |

Write these things in the dossier or, for a published claim that has no
dossier, in the design document.

If a review finding says that a statement is false, or that the evidence
does not support it, an edit alone can close the finding in two cases only:

- The claim is labeled published, and the edit is one that its row
  describes.
- You give up what the finding disputes: you remove an argument, mark
  a statement as refuted, or give a claim a label whose row the remaining
  evidence satisfies. Then correct everything that relied on what you gave
  up.

An edit can close any other finding, such as one about an unclear
definition or a search that nobody wrote down. If the edit changes a
definition or a statement, get it approved again (section 3).

If you prove a claim from a published theorem that your prover has not
checked, write three statements, each with its own identifier: the
published theorem, labeled published; "if that theorem holds, so does the
claim," labeled derived; and the claim itself, labeled published, which
cites the other two.

Proof status is tracked apart from provenance: not started, in progress,
proved, refuted or blocked. A statement found false stays in the dossier
as refuted, with its counterexample (mechanized, where you can). Do not
delete it, because the next reader may otherwise propose it again.

Only published and derived statements count as proved. Do not call a
claim established because it is proved: pyramid-of-proof says when a claim
is established. Wherever you build on an experimentally checked or
unresolved statement, say that you do. If that statement needs a proof,
your human partner must also accept it, as described next.

Your human partner may accept a claim without the proof that it needs. That
is the only exception to the iron law:

- The claim keeps its label, and you do not call it established.
- Record who accepted it, when, and which evidence is missing, in the
  dossier or, if there is none, in the design document.
- You may use the claim in your design once the other evidence that
  pyramid-of-proof requires is there.
- A claim whose theorem depends on an escape hatch (section 4) needs this
  acceptance too. When you ask your human partner to approve the escape
  hatch, name each claim that depends on it, and ask whether they accept
  that claim. If another claim comes to depend on it later, ask about that
  one then. The proof's status stays "in progress", even if the proof is
  otherwise finished.
- Only your human partner can accept a claim, even if the project names
  another reviewer for the approvals in section 3.
- Approving the statements or the finished dossier does not accept a claim
  in this way. Ask your human partner about each such claim by name.

Every claim in the prose around the statements follows the rule in
verify-before-claiming: it names the statement, fixture, or oracle property
that backs it, or it has the label "argument, not yet checked".

Before asking for approval, run the parts of adversarial-procedure-review
that apply to statements. That means a restrictions table for the model,
and for each statement an example built to separate it from its nearest
weaker or stronger variant. The motivating examples alone do not test a
statement, because they are the cases where its variants agree. Writing
the statements out often exposes a false one before any proof starts.

## 3. Approvals

**The default is two approvals.**

- Statements. Your human partner approves the definitions and
  statements. That authorizes investigating and proving them. It does not
  authorize implementing or adopting anything, unless the project has
  chosen one approval, at the statements.
- Completed dossier. Your human partner reviews the finished
  dossier before any machinery built on it is adopted. By then it
  contains the proofs, the axioms report, the definitional choices the
  proofs forced, and the model-to-implementation gap.

Specialist review of the statements is welcome, but it is not a
prerequisite for either approval.

A project can change the default in its instruction file (AGENTS.md or
the project's equivalent), for example with a line such as `Proof
approvals: two`, `Proof approvals: one (statements)`, `Proof approvals:
one (dossier)` or `Proof approvals: <named reviewer>`. If the file is silent, use two. If it names a reviewer
and gives no number, that reviewer gives both approvals. Each choice gives
something up:

| Choice | What it buys | What it gives up |
|---|---|---|
| Two approvals (default) | Proving starts on agreed statements, and nobody adopts the machinery before the finished dossier is reviewed | Two waits for review |
| One approval, at the statements | Proving and adoption follow without a second stop | Nobody reviews the definitional choices, the axioms or the boundary results that were found during the proofs before the machinery is adopted |
| One approval, at the completed dossier | Proving starts at once | Effort may go into proving the wrong statement, and whoever reviews a finished dossier is under pressure to accept the work already done |
| A named reviewer approves | Judgment from someone who can read the proofs, or who is available sooner | Your human partner no longer approves directly, so they need the dossier and the axioms report to see what was decided for them |

Silence is not approval, and neither is any agent's message, so a named
reviewer must be a person. An approval covers the statements as written. A
statement changed later needs approving again.

## 4. Mechanize

Keep the proof project outside the production build, with its own
pinned toolchain.

- No unfinished proofs. No `sorry` or `admit`, or the equivalent
  placeholder in your prover. Avoid any escape hatch that trusts
  unchecked code: axioms other than those of the prover and its standard
  library, and tactics that evaluate with the compiler instead of the
  kernel (in Lean 4, `native_decide`, which adds its own axiom). If you
  need one, put it in the dossier with its reason, and ask your human
  partner to approve it and to accept each claim that depends on it, as
  section 2 describes.
- Report the axioms. For each public theorem in your sources, run the
  prover's command that lists what the theorem depends on, and commit
  its output. In Lean 4 that is `#print axioms <name>`. Coq (Rocq) has
  `Print Assumptions`. Isabelle's `thm_oracles` lists the oracles a
  theorem depends on, transitively, but no axioms, so list in the dossier
  any axiom that you added; a `sorry` shows up in that list as the
  `Pure.skip_proof` oracle, and a batch session build rejects `sorry`
  unless `quick_and_dirty` is set. Agda's `--safe` rules out `postulate`
  and options such as `--allow-unsolved-metas`, and every module a safe
  module imports must be safe too. In the dossier, say which theorems
  use which axioms and why. For example, a classical definition in the
  semantics makes every theorem about it classical, even when the
  decision procedure is computable.
- Show the theorems are not vacuous. A theorem whose hypotheses
  nothing satisfies proves nothing. Prove that the intended cases
  inhabit the model: construct witnesses for the hypotheses, state the
  motivating examples as instances, and add negative controls that the
  model rejects. Where the prover can evaluate, check executable
  examples in the proof project itself. If a hypothesis is itself a
  statement in the dossier, such as a published theorem, a witness for
  that hypothesis would be a proof of the statement, so you do not need
  such a witness. Until that statement
  counts as proved, write in the dossier that the theorem may be vacuous.
  Give witnesses for the other hypotheses.
- Define what each result guarantees. If the mechanized procedure
  can give up, its results are `solved`, `contradiction` or `unresolved`, as
  adversarial-procedure-review describes. A contradiction needs a proof
  of impossibility. An incomplete procedure that gives up answers
  unresolved.
- Record the definitional choices. Some choices shape what the
  theorems mean: whether a structure is assumed finite, which side wins
  a tie, a function defined classically instead of computably. List
  each one for the dossier review.

Illustration only, Lean 4. The axioms file names every public theorem in
your sources, and its output is the committed report:

```lean
-- Resolver/Axioms.lean
import Resolver.Main
#print axioms Resolver.sound
#print axioms Resolver.conflict_means_none
#print axioms Resolver.complete
```

## 5. Gate the axioms report

A committed axioms report that nothing regenerates goes stale, and a
rule checked by a manual grep holds only while someone remembers to run
it. Add a check that:

1. rebuilds the proof project's own modules from scratch and keeps the
   builds of its dependencies;
2. fails on any `sorry` or `admit` in any source file under the project
   root, outside the build tool's own directory. A `sorry` in a
   dependency is caught when a reported theorem relies on it, through
   the placeholder's axiom in the axioms report (check 3), and also by
   this search when the dependency lies under the project root outside
   that directory. A dependency elsewhere is caught only through the
   report, so a local dependency the project writes itself and keeps
   outside the project root needs its own gate;
3. regenerates the axioms report, and fails if the new report contains
   the placeholder's axiom, even when the committed report contains that
   axiom too, or if the two reports differ;
4. fails unless the theorem list matches the theorems actually written
   in the sources, read back from the prover rather than from a list
   someone keeps, and every listed theorem is in the axioms report. The
   check then also fails for a theorem that is missing from both the list
   and the report.

The diff catches a proof that has started to depend on an extra axiom,
including the placeholder's own axiom. It also catches a report left
stale after a proof changed.

Proof builds can be slow. If this one is too slow for every commit, make
it opt-in, with triggers written down: any change to the proof sources
or the toolchain, before the dossier is approved, and before an
implementation built on it lands. gate-integrity covers how to make an
opt-in gate that still runs when it matters.

For Lean 4, [check-axioms.sh](check-axioms.sh) in this directory
implements all four checks. Run it from the proof project root:

```bash
./check-axioms.sh Resolver Resolver/Axioms.lean axioms-report.txt theorems.txt
```

`theorems.txt` lists every public theorem in the proof sources, one per
line, and the dossier names the ones it relies on. The script builds
every module under the source directory, including files nothing
imports, and reads the theorems back from the built environment: those
written in the source (generated lemmas such as `eq_1` and `injEq` are
left out) that are not private. It reads only the source directory (here
`Resolver.lean` and the files under `Resolver/`), so keep every public
theorem there. A private theorem cannot appear in an
axioms report; the placeholder checks still cover it, and its axioms
show up in every public theorem that uses it. The script exits non-zero
on a failed build, a `sorry` or `admit` in the sources, a failed axioms
command, `sorryAx` in the regenerated report, a theorem in the sources but not
the list or in the list but not the sources, a listed theorem missing
from the regenerated report, or any difference from the committed
report. The inventory step uses Lean's metaprogramming API and was
checked on Lean 4.35.0; if a later toolchain changes that API, the gate
fails. The source scan is one recursive `grep` over
every `.lean` file under the project root outside `.lake/`, with no list
of paths, so the number of sources cannot overflow an argument list. It
covers the root package's other default targets as well as the source
directory, and skips every directory named `.lake`, so keep no source
under one. It is crude: it also
matches comments and files nothing builds, which errs on the safe side. The script does
not scan the build log for the prover's `sorry` warning: the log contains
the dependencies' warnings too, about declarations no reported theorem
uses. Each check tests
its own exit status. Do not shorten the script to a list of bare commands: a
pipeline into `tee` takes `tee`'s status unless `pipefail` is set, and
`set -e` never stops on a `! grep` line, so a gate written that way can
pass after a failed build.

Before it builds, the script deletes the root package's build
directory, `.lake/build`, and keeps every dependency's build. A bare
`lake clean` would delete those too, so a project that requires Mathlib
would rebuild Mathlib on every run. If the root `lakefile.toml` or
`lakefile.lean` mentions `buildDir` at all, even to set the default, the
script fails before it deletes anything, with a message that gives the
file: from the lakefile alone it cannot tell where the build goes.

The script refuses symbolic links. Before it
deletes or searches anything, it fails if `.lake` in the project root is
a symbolic link: the clean would delete the build that the link points
to. It also
fails if any symbolic link exists under the project root outside
`.lake/`, and names the first one: the source search skips a linked
source.

`test-clean.sh` in this directory runs the script on fixture projects
with one path dependency. It tests which builds the script deletes, the
`sorry` checks (with more sources than fit in one argument list, and with
a nested source), and the refusal of symbolic links. It needs Lean on `PATH`, so it is
not in CI: run it by hand after you change the script.

## 6. Bounded oracles and the implementation gap

**A bounded search tells you only about the cases it tried.**
Checking every input up to some size is evidence. It is not a proof. It
becomes part of a proof only if the prover's kernel checks both the search and
a finite reduction, which is a theorem that a counterexample of any size
implies one within the bound. Domains
with unbounded parts (lists of any length, arbitrarily nested values)
rarely have a finite reduction. Fix the oracle's grammar and bounds in the
dossier before running it, as adversarial-procedure-review describes.

**Proving the model does not prove the implementation.** The theorems
are about the definitions in the proof project. The code that ships is
a separate artifact, often in a different language. The dossier states
which link connects the two:

- Translation: the implementation is extracted or generated from
  the proved definitions.
- Refinement: a proof that the implementation implements the model.
- Differential checks: the implementation and an executable model
  run on the same generated inputs, and their answers are compared.
  Alternatively, the implementation's test cases are exported into the
  proof project and checked there by a verified checker.

Differential checking is bounded evidence, labeled as such. Whatever
link is chosen, the dossier names the test that exercises it, and says
what a mismatch would mean.

## 7. Parallel proofs against one interface

Agents proving in parallel, each with its own copy of the definitions,
will prove results about models that do not fit together. Keep one
model:

1. **One owner writes the interface.** It is a file of shared
   definitions and exact statements, written as named propositions with
   no proofs. In Lean, `def Sound : Prop := ...`. It does not use `sorry`,
   because it states propositions without proving them.
2. **Agents work in separate worktrees** (isolated-workspaces). Each
   one checks its worktree's base first: a new worktree may start from
   the default branch instead of the working branch.
3. **Agents do not edit the interface.** An agent that finds a
   statement false or missing an assumption stops. It reports the
   counterexample or the missing hypothesis. It does not weaken the
   statement, add a hypothesis or prove a neighboring result instead.
   Only the owner changes the interface, and the change needs the same
   approval as any other changed statement (section 3).
4. **Dependent results are proved from hypotheses.** A result that
   needs another agent's theorem takes that theorem's statement as a
   hypothesis, and is instantiated at integration:

   ```lean
   -- illustration only: proved by one agent, before `sound` exists
   theorem complete_of (h : Sound) (t : Terminates) : Complete := ...
   -- at integration, by the owner
   theorem complete : Complete := complete_of sound terminates
   ```

5. **The owner integrates.** Merge everything through one build, expect
   helper names to clash (rename them in one file), regenerate the
   axioms report, and run the gate.
6. **Adversarial review of the whole.** Review the combined statements
   and assumptions together, with the task "find a false statement or a
   missing case" (adversarial-procedure-review). Check the reviewer's
   counterexamples yourself.

After integration, remove the worktrees and keep the branches. Each
agent's brief includes everything dispatching-agents requires, including
the denial rule, plus the interface path, the statements it owns and the
instruction to report a false statement and never work around it.

## Dossier template

Copy [dossier-template.md](dossier-template.md) when you start a dossier,
and fill in every section.

## Review checklist

- [ ] Prior-art searches are recorded.
- [ ] Every statement was written and labeled before its proof, and each
      label now has everything that its row in section 2 asks for.
- [ ] Each claim that your human partner accepted without its proof is
      recorded as section 2 says.
- [ ] The approvals the project's rule requires are on record, and no
      statement changed after its approval without a new one.
- [ ] The sources contain no `sorry`, `admit` or unapproved escape hatch,
      and a clean build gives no warning about one in the project's own
      modules.
- [ ] The axioms report is regenerated, matches the committed file, and
      lists every public theorem in the sources, as read back from the
      prover. Each axiom that appears is explained.
- [ ] Every theorem that states a claim in the dossier has the witnesses
      and negative controls that section 4 asks for.
- [ ] The grammar and bounds of every bounded oracle were stated before
      the run.
- [ ] The model-to-implementation gap is stated, with the test that
      covers it.
- [ ] Refuted statements are kept, with their counterexamples.
- [ ] In parallel work, nobody but the owner edited the interface,
      dependent results were instantiated at integration, and the
      combined statements had an adversarial review.
- [ ] Every review finding is closed as section 2 says.
