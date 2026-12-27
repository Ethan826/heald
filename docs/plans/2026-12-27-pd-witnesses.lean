/-
The witnesses of task P-d, checked in Lean on 2026-12-27. They are not part of
the Lean project. To check them, copy proofs/heald/Heald/Theorems/Tables.lean
without its last line, append this file, and run `lake env lean` on the copy
in proofs/heald. They use the module's private lemmas.
-/
/-! P-d's witnesses, in the module's own scope. -/

private abbrev G₀ := Grammar Char Char Nat
private def tm (c : Char) : Expr Char Char Nat := .term {c} fun _ => 0
private def sq (a b : Expr Char Char Nat) : Expr Char Char Nat := .seq (fun _ _ => 0) a b
private def rl (r : Name) : Expr Char Char Nat := .ref 0 r
private def g₀ (rules : List (Name × Expr Char Char Nat)) : G₀ :=
  { owner := 0, start := "S", rules := rules }

/-- `S -> a R`, `R -> ε | b`. -/
private def aR : G₀ := g₀ [("S", sq (tm 'a') (rl "R")), ("R", .alt [.pure 0, tm 'b'])]
/-- `S -> S x | T | y`, `T -> T x | z`: two groups of left calls. -/
private def twoLoops : G₀ := g₀ [("S", .alt [sq (rl "S") (tm 'x'), rl "T", tm 'y']),
  ("T", .alt [sq (rl "T") (tm 'x'), tm 'z'])]
/-- `S -> A S x | y`, `A -> ε`. -/
private def viaEmpty : G₀ := g₀ [("S", .alt [sq (rl "A") (sq (rl "S") (tm 'x')), tm 'y']),
  ("A", .pure 0)]
/-- `S -> a | b | b | a`. -/
private def fourWays : G₀ := g₀ [("S", .alt [tm 'a', tm 'b', tm 'b', tm 'a'])]
/-- `S -> a | D`, where `D` is a sequence of two empty choices. -/
private def deadPair : G₀ := g₀ [("S", .alt [tm 'a', sq (.alt []) (.alt [])])]
/-- No rule at all, and the start `S`. -/
private def noRules : G₀ := g₀ []
/-- `S -> [ab] | [abc]`. -/
private def twoShared : G₀ := g₀ [("S", .alt [.term {'a', 'b'} fun _ => 0,
  .term {'a', 'b', 'c'} fun _ => 0])]

private def pairsOf : Except (List (Refusal Char)) (Checked Char Char Nat) → List (Nat × Nat)
  | .error rs => rs.filterMap fun r => match r with
    | .conflict _ i j _ _ _ => some (i, j)
    | _ => none
  | .ok _ => []
private def deadOf : Except (List (Refusal Char)) (Checked Char Char Nat) → List NodeId
  | .error rs => rs.filterMap fun r => match r with
    | .nonproductive n => some n
    | _ => none
  | .ok _ => []
private def loopsOf : Except (List (Refusal Char)) (Checked Char Char Nat) → List (List NodeId)
  | .error rs => rs.filterMap fun r => match r with
    | .leftRecursion c => some c
    | _ => none
  | .ok _ => []
private def isOk : Except (List (Refusal Char)) (Checked Char Char Nat) → Bool
  | .ok _ => true
  | .error _ => false

-- H1: what `check` accepts is not empty, and what it refuses is not admissible.
example : Admissible aR := (H1_check_ok_holds aR).mp (by
  have h : isOk (check aR) = true := by decide
  cases hc : check aR with
  | ok c => exact ⟨c, rfl⟩
  | error rs => rw [hc] at h; cases h)
example : ¬ Admissible fourWays := fun h => by
  obtain ⟨c, hc⟩ := (H1_check_ok_holds fourWays).mpr h
  have : isOk (check fourWays) = false := by decide
  rw [hc] at this; cases this

-- H1c: the later stages find nothing wrong here, and the lowering is not closed. So a
-- check without its first stage would keep it.
example : ¬ (lower noRules).Closed := fun h => by cases h.1
example : structureFaults noRules = [] ∧ conflictsOf (lower noRules) = [] := ⟨rfl, rfl⟩

-- A6c and H2l: both cycles are reported, so one that stops at the first misses a group.
example : leftCycles (lower twoLoops) = [[⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 0]⟩],
    [⟨"T", []⟩, ⟨"T", [0]⟩, ⟨"T", [0, 0]⟩]] := by decide
example : loopsOf (check twoLoops) = leftCycles (lower twoLoops) := by decide

-- A6s: the cycle read backwards covers the same nodes and is no cycle of left calls.
example : leftCycles (lower viaEmpty) =
    [[⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0, 1, 0]⟩]] := by decide
example : ¬ IsCycle (LeftCalls (lower viaEmpty))
    [⟨"S", [0, 1, 0]⟩, ⟨"S", [0, 1]⟩, ⟨"S", [0]⟩, ⟨"S", []⟩] := by
  have hwf : (lower viaEmpty).WF := by unfold Lowered.WF; decide
  rintro ⟨h, _⟩
  exact absurd ((mem_leftCallsOf hwf).mpr h) (by decide)

-- H2c: a check that stops at the first conflict still refuses, and misses the second.
example : pairsOf (check fourWays) = [(0, 3), (1, 2)] := by decide
-- One pair with two shared lookaheads, and both are in the set.
private def setsOf : Except (List (Refusal Char)) (Checked Char Char Nat) →
    List (Finset (Option Char))
  | .error rs => rs.filterMap fun r => match r with
    | .conflict _ _ _ _ s _ => some s
    | _ => none
  | .ok _ => []
example : setsOf (check twoShared) = [{some 'a', some 'b'}] := by decide

-- H2n: three nodes are dead and one is reported, the parent of the other two.
example : deadOf (check deadPair) = [⟨"S", [1]⟩] ∧
    productive (lower deadPair) ⟨"S", [1, 0]⟩ = false ∧
    productive (lower deadPair) ⟨"S", [1, 1]⟩ = false ∧
    productive (lower deadPair) ⟨"S", []⟩ = true := by decide

-- H3 and H3k: a hint for a shared symbol that is not nullable, and none for one that is.
private def shared (a : Expr Char Char Nat) : G₀ :=
  g₀ [("S", .alt [sq (rl "A") (tm 'c'), sq (rl "A") (tm 'd')]), ("A", a)]
private def hintAt (G : G₀) : Option (Sym Char) :=
  factorHint (lower G) (nullable (lower G)) ⟨"S", []⟩ 0 1
example : hintAt (shared (tm 'a')) = some (.nonterminal ⟨"A", []⟩) := by decide
example : hintAt (shared (.alt [.pure 0, tm 'a'])) = none := by decide
-- H3k: a reported conflict that has a hint.
private def hinted : Except (List (Refusal Char)) (Checked Char Char Nat) →
    List (Sym Char × Bool)
  | .error rs => rs.filterMap fun r => match r with
    | .conflict _ _ _ .firstFirst _ (some x) => some (x, true)
    | .conflict _ _ _ _ _ (some x) => some (x, false)
    | _ => none
  | .ok _ => []
example : hinted (check (shared (tm 'a'))) = [(.nonterminal ⟨"A", []⟩, true)] := by decide

end Heald
