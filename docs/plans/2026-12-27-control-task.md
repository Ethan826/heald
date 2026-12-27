# The control `Admissible_aR`

## Task

Add one kernel control to `proofs/heald/Heald/Examples.lean` and to every list that
names the controls:

`theorem Admissible_aR : Admissible gAR`

`gAR` is the grammar `S -> a R`, `R -> ε | b`, which the file already has. The
owner approved this statement on 2026-12-27. Design 10.8 asks for it: H1 and U1
speak of admissible grammars, and the control shows in the project itself that
there is one. It waited for H1, which P-d proved. The approved controls go from
fourteen to fifteen.

Read AGENTS.md; `Examples.lean`, `Spec.lean` and the end of `Theorems/Tables.lean`
in `proofs/heald/Heald`; `proofs/controls.sh`; `test/support/controls.ts`; the
dossier's README; task T02e (`docs/plans/2026-12-14-t02e-controls-task.md`), which
made the controls; and the skills `proof-dossier` and `gate-integrity`.

### What the coordinator tried on 2026-12-27

The coordinator made every change but the dossier's text and saved it as
`docs/plans/2026-12-27-control.patch`. In a copy of the repository with the patch
applied, `bun run proofs`, `bun run check` and the tests under `test/docs` passed.
Two findings shaped it:

- The proof needs H1, so `Examples.lean` has to import `Heald.Theorems.Tables` in
  place of `Heald.Parser`. Several gates pin that import and the approved text.
- A first proof used the tactic `split`. Lean then left two equation lemmas in the
  module that no control reaches, and the controls stage refused them. The proof
  here uses `Except.isOk`, and the module gains exactly one constant.

## Input domain

- No approved statement or definition changes, and none of the first fourteen
  controls does. Their digests in `controls.txt` stay byte for byte.
- The worktree has Bun, `node_modules`, the Lean toolchain and every
  Lean dependency already built, and no network. The coordinator sets
  `ELAN_HOME` and confirms before the launch that Lean answers there. If
  Lean does not start, report its message and stop. Never touch
  `proofs/heald/.lake/packages`.
- Never start two runs of `bun run proofs` at once.
- In Codex's sandbox `bun run test` exits 1 with exactly five failures, all
  in `test/ci-workflow.test.ts` with `ReferenceError: Bun is not defined`, and
  never reaches the Node phase (`docs/backlog.md`). The sandbox keeps those
  tests from working. Do not work around them, change no script or test for
  them, list them in the handoff as not verified, and do not mark the work
  incomplete for them. CI decides on the whole suite. Any other failure is a
  real one.

## Rulings (coordinator, 2026-12-27; all settled)

### C1. The patch is applied as it is

From the worktree's root, run `git apply docs/plans/2026-12-27-control.patch`. If
git refuses, quote its message and stop. Then read every changed file against this
task. A different style is not a finding. A false statement in a comment, a count
that no longer holds, a check that has become weaker, or a change this task does
not name is one.

### C2. What the patch holds

| File | Change |
| --- | --- |
| `Heald/Examples.lean` | the import, the opening comment, and the control at the end |
| `theorems.txt`, `Axioms.lean`, `axioms-report.txt`, `controls-required.txt`, `controls.txt`, `axioms.test.ts`, `modules.ts` | the control, last |
| `proofs/check.sh` | 56 theorems in place of 55 and 15 controls in place of 14, each twice, and the word in two comments |
| `axioms.ts`, `axioms.test.ts`, `controls.test.ts`, `functions.test.ts` | the count or the word |
| `controls.ts` | the approved text is read from this task's appendix, C4, and the probe that parses the sources imports what `Examples.lean` does |
| `controls.test.ts`, `boundary-review.test.ts`, `examples.test.ts` | C4's argument, one new test, the length of the new header, this task's path, and what the opening comment says of the appendix |
| `parsed/` | Lean's parses of `Examples.lean` and `Axioms.lean` |

### C3. The approved text

The controls stage compares `Examples.lean` with the appendix of a task, which holds
what the owner approved. This task's appendix takes that place. It is T02e's
appendix byte for byte, but for the import and the new control at the end. T02e's
task does not change.

### C4. The header is an argument

`placementOf` and `placementFromJson` take the header they must find. The stage
gives them `examplesHeader`, the new import. The tests that use small stand-in
texts and stored parses give them the old one, so those inputs stay as they were
reviewed. The check is as strict as before: one exact header for each call. A new
test refuses a text that has the other one. In `boundary-review.test.ts` a case says
which header it expects by the file it uses, and never by reading its text.

### C5. The dossier

In `proofs/heald/dossier/README.md`:

- The opening section gives the owner's approval of the fifteenth control and its
  date. The controls are on lines 42 to 56 of the report.
- The section "Controls" speaks of fifteen. Its sentence that each is evaluated by
  `decide`, `decide +kernel` or `rfl` was never right for all of them. Say that the
  refusals and the values are evaluated so, that the facts about specifications
  (`Closed_A2r`, `Closed_A5`, `Realized_identity`, `Realized_unit`) are short proofs,
  and that
  `Admissible_aR` evaluates `check` by `decide` and applies H1. The table gains a row for `Admissible_aR`, for the bullet of
  10.8 that asks for `Admissible`. The fixture that adds a theorem adds a sixteenth.
- In "The controls that wait, and why", the bullet on `S -> a R`, `R -> ε | b` goes.
  In the paragraph on P-c's examples, "the fourteen approved controls" becomes "the
  approved controls".
- Under "What the gate leaves to review", the bullet on a change to `Examples.lean`
  says that the pin compares with the appendix in T02e's task. It is now the one in
  this task, `docs/plans/2026-12-27-control-task.md`.
- The table of files gives the new count, and this task's appendix as the approved
  text.

Change no other row. If the prose gate stops on a row that this task does not
name, report its message and leave the row.

The skill `humanized-prose-review`, which AGENTS.md asks for on a README, is not
in the worktree. The coordinator runs that review after the handoff, so it is not
the implementer's.

## Not here

- The other three `Admissible` controls of 10.8, which wait for Lean definitions
  of their grammars.
- Any change to `Spec.lean`, the proof modules, `src/`, the design, AGENTS.md,
  `docs/backlog.md`, vendored files or lint configuration. The coordinator updates
  the records at the landing.

## Checks

| Fact | What shows it |
| --- | --- |
| The control is the statement the owner approved. | The controls stage's pin, against this task's appendix, and the digest in `controls.txt`. |
| The first fourteen are as approved. | The same pin, and their unchanged digests. |
| The control rests on no other axiom. | The controls stage, whose `native` fixture shows it refusing one, and `test/support/axioms.ts`, whose test adds one to a control's entry. |
| The proof is a proof. | Lean's kernel, in the build and again in the controls stage. The pin stops before the proof, so a reviewer reads that it uses `check` and H1. |
| The module holds nothing that no control reaches. | The controls stage, by reachability. |
| Every list names the control. | The gate that reads that list. |
| A file with another header is refused. | The new test in `controls.test.ts`, and the pin. |

After the handoff the coordinator plants these faults in copies, and requires the
stated check to fail:

| Fault | Caught by |
| --- | --- |
| the control left out of one list at a time: `theorems.txt`, `Axioms.lean`, the report, `controls-required.txt`, `controls.txt`, `modules.ts`, the list in `axioms.test.ts` | the check that reads that list |
| the control stated as `True`, with the proof `trivial`; or for the grammar `S -> ε`, with the same proof | the pin, which says that the file differs from the appendix |
| the proof by `split` on a `match` over `check gAR` | the controls stage, by its message on a declaration that no control reaches |
| R3's equation turned round, with the same proof, in the file and the appendix alike | the digest of R3 |
| `import Heald.Theorems.Bridge` added above the import | the stage's header check |
| `examplesHeader` set to the old import | the stage's header check, and the boundary tests |
| the comparison with the expected header left out of `placementOf` | the new test |

Each Lean fault here builds, as the coordinator tried, so what refuses it is the gate.

A missing run of these is not a finding against the implementer.

## Rules

- No `sorry`, `admit`, new axiom, attribute, suppression, skipped test or
  allowlist entry. If a rule blocks you, report the line and the rule, and
  stop.
- No test is loosened. The test edits are the ones in the patch.
- Put the evidence into the handoff itself. A file in a scratch folder is
  deleted when the session step ends.

## Done when

- After the last edit to the dossier, `bun run check`, `bun run proofs`,
  `bun --bun vitest run test/docs` and `bun run test` run as written. The first
  three pass. The last passes but for the five tests named above.
- The handoff lists every file changed, says that the patch applied as it
  is, and reports anything in C2 to C5 that did not hold as written.

## Task review

Codex reviewed the first version at `d0e2cad` (`my679bg7-czeu5a`) and had five
findings. All are taken:

- F1: C5 covers the paragraph on which appendix the pin reads.
- F2: the comments no longer say that all fourteen first proofs are evaluations, and
  the literal test names the right appendix.
- F3: the probe that parses the sources imports what `Examples.lean` imports.
- F4: each fault is an exact edit that builds, with the message that must refuse it.
- F5: a boundary test took the header it expected from the text under test, so it
  would have passed with either import. The header is now fixed for each file, and
  two faults reach the check on the stage's own path.

## Appendix: the controls as probed

The fourteen approved texts as they were, with the import and the new control.

```lean
import Heald.Theorems.Tables

namespace Heald.Examples

abbrev G := Grammar Char Char Nat
abbrev CheckResult := Except (List (Refusal Char)) (Checked Char Char Nat)

def gR1 : G := { owner := 0, start := "S", rules := [("S", .pure 0), ("S", .pure 1)] }
def duplicatesOf : CheckResult → Option (List Name)
  | .error rs => rs.mapM fun | .duplicateRule r => some r | _ => none
  | .ok _ => none
theorem R1_duplicateRule : duplicatesOf (check gR1) = some ["S"] := by decide

def gR2 : G := { owner := 0, start := "S", rules := [("S", .ref 0 "X")] }
def undefinedOf : CheckResult → Option (Name × NodeId)
  | .error [.undefinedRule r n] => some (r, n)
  | _ => none
theorem R2_undefinedRule : undefinedOf (check gR2) = some ("X", ⟨"S", []⟩) := by decide

def gR3 : G := { owner := 0, start := "T", rules := [("S", .pure 0)] }
def startOf : CheckResult → Option Name
  | .error [.undefinedStart r] => some r
  | _ => none
theorem R3_undefinedStart : startOf (check gR3) = some "T" := by decide

def gR4 : G := { owner := 0, start := "S", rules := [("S", .alt [.term {'a'} (fun _ => 0), .alt []])] }
def nonproductiveOf : CheckResult → Option NodeId
  | .error [.nonproductive n] => some n
  | _ => none
theorem R4_nonproductive : nonproductiveOf (check gR4) = some ⟨"S", [1]⟩ := by decide

def gR5 : G := { owner := 0, start := "S", rules := [("S", .pure 0), ("U", .pure 1)] }
def unreachableOf : CheckResult → Option Name
  | .error [.unreachableRule r] => some r
  | _ => none
theorem R5_unreachableRule : unreachableOf (check gR5) = some "U" := by decide

def gR6 : G :=
  { owner := 0, start := "S",
    rules := [("S", .alt [.seq (fun _ _ => 0) (.ref 0 "A") (.seq (fun _ _ => 0) (.ref 0 "S") (.term {'x'} (fun _ => 0))),
                          .term {'y'} (fun _ => 0)]),
              ("A", .pure 0)] }
def cycleOf : CheckResult → Option (List NodeId)
  | .error [.leftRecursion c] => some c
  | _ => none
theorem R6_leftRecursion :
    cycleOf (check gR6) = some [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩] := by decide

def gR7 : G := { owner := 0, start := "S", rules := [("S", .alt [.pure 1, .pure 2])] }
def followConflictOf : CheckResult → Option (NodeId × Nat × Nat × Finset (Option Char))
  | .error [.conflict n i j .followFollow shared none] => some (n, i, j, shared)
  | _ => none
theorem R7_conflict : followConflictOf (check gR7) = some (⟨"S", []⟩, 0, 1, {none}) := by decide

def gR8 : G := { owner := 0, start := "S", rules := [("S", .alt [.ref 1 "S", .pure 0])] }
def foreignOf : CheckResult → Option (Name × NodeId)
  | .error [.foreignReference r n] => some (r, n)
  | _ => none
theorem R8_foreignReference : foreignOf (check gR8) = some ("S", ⟨"S", [0]⟩) := by decide

def gX : Lowered Char Char Nat := ⟨[(⟨"S", []⟩, .star (fun _ => 0) ⟨"X", []⟩)], ⟨"S", []⟩⟩

theorem Closed_A2r :
    gX.WF ∧ ¬ gX.Closed ∧ reachable gX ⟨"X", []⟩ = false ∧ ReachableSpec gX ⟨"X", []⟩ := by
  refine ⟨by change gX.ids.Nodup; decide, ?_, by decide, ?_⟩
  · rintro ⟨_, h⟩
    exact absurd (h ⟨⟨"S", []⟩, 1, [.nonterminal ⟨"X", []⟩, .nonterminal ⟨"S", []⟩]⟩
      (List.mem_cons_of_mem _ List.mem_cons_self) ⟨"X", []⟩ List.mem_cons_self)
      (by change ¬ (⟨"X", []⟩ : NodeId) ∈ [⟨"S", []⟩]; decide)
  · have r1 : (⟨⟨"S", []⟩, [Symbol.nonterminal ⟨"X", []⟩, Symbol.nonterminal ⟨"S", []⟩]⟩ :
        ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
      apply Finset.mem_union_left; apply Finset.mem_insert_of_mem; apply Finset.mem_singleton_self
    exact ⟨[], [Symbol.nonterminal ⟨"S", []⟩],
      Relation.ReflTransGen.single ⟨_, r1, ContextFreeRule.Rewrites.input_output⟩⟩

theorem Closed_A5 :
    gX.WF ∧ ¬ gX.Closed ∧ AllProductive gX ∧ follow gX ⟨"X", []⟩ = ∅ ∧
      FollowSpec gX ⟨"X", []⟩ none := by
  have r0 : (⟨⟨"S", []⟩, []⟩ : ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
    apply Finset.mem_union_left; apply Finset.mem_insert_self
  have r1 : (⟨⟨"S", []⟩, [Symbol.nonterminal ⟨"X", []⟩, Symbol.nonterminal ⟨"S", []⟩]⟩ :
      ContextFreeRule Char NodeId) ∈ (toCFG gX).rules := by
    apply Finset.mem_union_left; apply Finset.mem_insert_of_mem; apply Finset.mem_singleton_self
  refine ⟨by change gX.ids.Nodup; decide, ?_, ?_, by decide, ?_⟩
  · rintro ⟨_, h⟩
    exact absurd (h ⟨⟨"S", []⟩, 1, [.nonterminal ⟨"X", []⟩, .nonterminal ⟨"S", []⟩]⟩
      (List.mem_cons_of_mem _ List.mem_cons_self) ⟨"X", []⟩ List.mem_cons_self)
      (by change ¬ (⟨"X", []⟩ : NodeId) ∈ [⟨"S", []⟩]; decide)
  · intro n hn
    change n ∈ [⟨"S", []⟩] at hn
    rcases List.mem_singleton.mp hn with rfl
    exact ⟨[], Relation.ReflTransGen.single ⟨_, r0, ContextFreeRule.Rewrites.input_output⟩⟩
  · refine ⟨[], Relation.ReflTransGen.tail
      (Relation.ReflTransGen.single ⟨_, r1, ContextFreeRule.Rewrites.input_output⟩) ⟨_, r0, ?_⟩⟩
    exact @ContextFreeRule.Rewrites.append_left _ _ _ _ _
      (ContextFreeRule.Rewrites.input_output (r := (⟨⟨"S", []⟩, []⟩ : ContextFreeRule Char NodeId)))
      [Symbol.nonterminal ⟨"X", []⟩]

def gAR : G :=
  { owner := 0, start := "S",
    rules := [("S", .seq (fun _ r => r) (.term {'a'} (fun _ => 0)) (.ref 0 "R")),
              ("R", .alt [.pure 1, .term {'b'} (fun _ => 2)])] }
def valueOf (g : G) (w : List Char) : Option Nat :=
  match check g with
  | .ok c => match parse c id w with
    | .ok _ v => some v
    | _ => none
  | .error _ => none
theorem P2_values_differ : valueOf gAR ['a'] = some 1 ∧ valueOf gAR ['a', 'b'] = some 2 := by
  decide +kernel
def expectedSetOf (g : G) (p : List Char) : Option (Finset (Option Char)) :=
  match check g with
  | .ok c => match expectedNext c id p with
    | .ok E => some E.set
    | _ => none
  | .error _ => none
theorem P5_end_and_terminal : expectedSetOf gAR ['a'] = some {none, some 'b'} := by decide +kernel

theorem Realized_identity : (lower gAR).Realized id := fun _ _ _ _ k _ => ⟨k, rfl⟩

def gUnit : Grammar Unit Char Nat := { owner := 0, start := "S", rules := [("S", .term {'b'} (fun _ => 0))] }
theorem Realized_unit : ¬ (lower gUnit).Realized (fun _ => 'a') := by
  intro h
  obtain ⟨_, ht⟩ := h ⟨"S", []⟩ {'b'} (fun _ => 0) rfl 'b' (by decide)
  change 'a' = 'b' at ht
  exact absurd ht (by decide)

theorem Admissible_aR : Admissible gAR := by
  have h : (check gAR).isOk = true := by decide
  apply (H1_check_ok_holds gAR).mp
  cases hc : check gAR with
  | ok c => exact ⟨c, rfl⟩
  | error rs => rw [hc] at h; cases h

end Heald.Examples
```
