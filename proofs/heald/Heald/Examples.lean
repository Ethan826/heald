import Heald.Theorems.Tables

-- The kernel controls of design 10.8 whose statements the owner approved:
-- fourteen on 2026-12-14 (task T02e), and `Admissible_aR` on 2026-12-27. A
-- change to any goes back to the owner. The refusals and the values are
-- evaluated in the kernel, and the facts about specifications are short
-- proofs. The last evaluates `check` and applies H1. None uses native code.
--
-- `dossier/controls-required.txt` names the fifteen, and
-- `proofs/controls.sh` pins each one by name, by the constants its type
-- and value reach, by its axioms, by a second kernel check and by the
-- digest of its statement (`controls.txt`). The comments here are line
-- comments, so Lean's parser reads this file as the namespace, then
-- declarations only, then its end.

namespace Heald.Examples

abbrev G := Grammar Char Char Nat
abbrev CheckResult := Except (List (Refusal Char)) (Checked Char Char Nat)

-- R1 to R8: `check` returns each refusal on its own small grammar. Each
-- projection matches the whole refusal list, so a second refusal, another
-- kind or a hint makes the statement false.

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

-- R6 separates the analysis from M6 (design 15.3): with the cycle missed,
-- `check` still refuses this grammar, with a first/first conflict.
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

-- R7 separates the analysis from M47 (design 15.3): one follow/follow
-- conflict on end of input.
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

-- The negative control for the hypothesis `Closed` of A2r and A5: the
-- lowered form whose only node is the start `S = star f X`, with no node
-- `X`.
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

-- P2 and P5 are not vacuous: two inputs of `S -> a R`, `R -> ε | b` whose
-- values differ, and a prefix whose expected set holds both end of input
-- and a terminal.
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

-- `Realized` holds with `T = K` and `kind` the identity, and fails for the
-- unit-type grammar of design 5.3.
theorem Realized_identity : (lower gAR).Realized id := fun _ _ _ _ k _ => ⟨k, rfl⟩

def gUnit : Grammar Unit Char Nat := { owner := 0, start := "S", rules := [("S", .term {'b'} (fun _ => 0))] }
theorem Realized_unit : ¬ (lower gUnit).Realized (fun _ => 'a') := by
  intro h
  obtain ⟨_, ht⟩ := h ⟨"S", []⟩ {'b'} (fun _ => 0) rfl 'b' (by decide)
  change 'a' = 'b' at ht
  exact absurd ht (by decide)

-- H1 and U1 are not vacuous: `check` accepts `S -> a R`, `R -> ε | b`, so by
-- H1 the grammar is admissible.
theorem Admissible_aR : Admissible gAR := by
  have h : (check gAR).isOk = true := by decide
  apply (H1_check_ok_holds gAR).mp
  cases hc : check gAR with
  | ok c => exact ⟨c, rfl⟩
  | error rs => rw [hc] at h; cases h

end Heald.Examples
