/-
The witnesses of task P-f, checked in Lean on 2026-12-28. They are not part of
the Lean project. To check them, copy proofs/heald/Heald/Theorems/Tables.lean
without its last line, append this file, and run `lake env lean` on the copy
in proofs/heald. They use the module's private lemmas.
-/
/-! P-f's witnesses, in the module's own scope. -/

private abbrev G₀ := Grammar Char Char Nat
private def tm (c : Char) : Expr Char Char Nat := .term {c} fun _ => 1
/-- `S -> a R`, `R -> ε | b`. Its value counts the letters. -/
private def aR : G₀ := { owner := 0, start := "S", rules :=
  [("S", .seq (· + ·) (tm 'a') (.ref 0 "R")), ("R", .alt [.pure 0, tm 'b'])] }
private def abTree : Tree Char := .two (.tok 'a') (.one (.pick 1 (.tok 'b')))

/-- What `check` keeps for `aR`. -/
private def cR : Checked Char Char Nat := ⟨aR, lower aR, nullableTable (lower aR),
  firstTable (lower aR), itemsTable (lower aR), epsilonTable (lower aR)⟩
private def isOk : Except (List (Refusal Char)) (Checked Char Char Nat) → Bool
  | .ok _ => true
  | .error _ => false
private theorem ok_aR : check aR = .ok cR := by
  have h : isOk (check aR) = true := by decide
  cases hc : check aR with
  | ok c => rw [checked_eq hc]; rfl
  | error rs => rw [hc] at h; cases h

private def valueOf : ParseResult Char Char Nat → Option Nat
  | .ok _ v => some v
  | _ => none
private def isStuck : ParseResult Char Char Nat → Bool
  | .stuck => true
  | _ => false
private def errorAt : ParseResult Char Char Nat → Option Nat
  | .error d => some d.pos
  | _ => none

private theorem ab_valid : Valid (lower aR) id (lower aR).start abTree ['a', 'b'] :=
  .seq (w₁ := ['a']) rfl (.term rfl (by decide)) (.ref rfl (.alt rfl rfl (.term rfl (by decide))))

-- P3 is about something: this tree is valid, so the parser gives it. P2 gives its value.
example : ∃ v, parse cR id ['a', 'b'] = .ok abTree v :=
  P3_parse_complete_holds aR cR ok_aR id _ _ ab_valid
example : valueOf (parse cR id ['a', 'b']) = some 2 := by decide +kernel
example : valueOf (parse cR id ['a']) = some 1 := by decide +kernel
-- The parser refuses what the grammar does not derive: too soon, wrong, and too long.
example : errorAt (parse cR id []) = some 0 := by decide
example : errorAt (parse cR id ['b']) = some 0 := by decide
example : errorAt (parse cR id ['a', 'b', 'b']) = some 2 := by decide
-- So no tree of the start derives `b`, by P3.
example : ¬ ∃ d, Valid (lower aR) id (lower aR).start d ['b'] := fun ⟨d, h⟩ => by
  obtain ⟨v, hv⟩ := P3_parse_complete_holds aR cR ok_aR id _ _ h
  have : valueOf (parse cR id ['b']) = none := by decide
  rw [hv] at this; cases this

-- P1f needs its bound: with one step of fuel this run is stuck, and `parse` is not.
example : isStuck (run cR id ['a', 'b'] 1 (State.init cR)) = true ∧
    isStuck (parse cR id ['a', 'b']) = false := by decide +kernel

-- P1 needs `check`: this value is not one that `check` gives. Its FIRST table still admits `a`
-- at the start, its lowering has no node to expand there, and the first step is stuck.
private def noNodes : Checked Char Char Nat :=
  { cR with lowered := { (lower aR) with nodes := [] } }
example : check aR ≠ .ok noNodes := fun h => by
  have := checked_eq h
  have : noNodes.lowered.nodes = (lower aR).nodes := by rw [this]
  exact absurd (congrArg List.length this) (by decide)
example : isStuck (parse noNodes id ['a']) = true := by decide

-- The bound on fuel is tight here: `pure 0` on the empty input takes both of its 2 steps.
private def unit₀ : G₀ := { owner := 0, start := "S", rules := [("S", .pure 0)] }
private def cU : Checked Char Char Nat := ⟨unit₀, lower unit₀, nullableTable (lower unit₀),
  firstTable (lower unit₀), itemsTable (lower unit₀), epsilonTable (lower unit₀)⟩
example : isOk (check unit₀) = true ∧ fuelFor cU 0 = 2 := by decide
example : isStuck (run cU id [] 1 (State.init cU)) = true ∧
    valueOf (parse cU id []) = some 0 := by decide +kernel

-- P1p before any token, after a first one, and on a wrong token.
private def expectedOk : ExpectedResult Char Char → Option (List (Item Char))
  | .ok E => some E.items
  | _ => none
private def expectedError : ExpectedResult Char Char → Option Nat
  | .error d => some d.pos
  | _ => none
private def expectedStuck : ExpectedResult Char Char → Bool
  | .stuck => true
  | _ => false
example : expectedOk (expectedNext cR id []) = some [.cls {'a'}] := by decide
example : expectedOk (expectedNext cR id ['a']) = some [.cls {'b'}, .endOfInput] := by decide
example : expectedError (expectedNext cR id ['b']) = some 0 := by decide
-- It needs `check` too, for the same reason as P1.
example : expectedStuck (expectedNext noNodes id ['a', 'b']) = true := by decide

-- P1f is about the whole result. With more fuel than the bound the run gives the tree and
-- value that `parse` gives, and not only something other than stuck.
example : fuelFor cR 2 = 50 ∧ valueOf (run cR id ['a', 'b'] 100 (State.init cR)) = some 2 := by
  decide +kernel
example (f : Nat) (hf : fuelFor cR 2 ≤ f) :
    ∃ v, run cR id ['a', 'b'] f (State.init cR) = .ok abTree v := by
  obtain ⟨v, hv⟩ := P3_parse_complete_holds aR cR ok_aR id _ _ ab_valid
  exact ⟨v, (P1f_fuel_holds aR cR ok_aR id ['a', 'b'] f hf).trans hv⟩

-- P2 is about the whole input: the tree of `ab` is not one of `abb`. A parser that gave it
-- there, with its right value, would fail P2.
example : ¬ Valid (lower aR) id (lower aR).start abTree ['a', 'b', 'b'] := fun h => by
  obtain ⟨v, hv⟩ := P3_parse_complete_holds aR cR ok_aR id _ _ h
  have : valueOf (parse cR id ['a', 'b', 'b']) = none := by decide
  rw [hv] at this; cases this

-- P3 names the tree. A parser that refused `ab` could still be sound, and one that accepted
-- it with another tree would only recognize it. Both fail P3, since `parse` gives this tree.
private def otherTree : Tree Char := .two (.tok 'a') (.one (.pick 0 .unit))
example : ¬ ∃ v, parse cR id ['a', 'b'] = .ok otherTree v := fun ⟨v, hv⟩ => by
  obtain ⟨v', hv'⟩ := P3_parse_complete_holds aR cR ok_aR id _ _ ab_valid
  rw [hv'] at hv
  injection hv with ht
  simp [abTree, otherTree] at ht
