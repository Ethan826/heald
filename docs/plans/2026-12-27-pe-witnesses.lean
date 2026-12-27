/-
The witnesses of task P-e, checked in Lean on 2026-12-27. They are not part of
the Lean project. To check them, copy proofs/heald/Heald/Theorems/Tables.lean
without its last line, append this file, and run `lake env lean` on the copy
in proofs/heald. They use the module's private lemmas.
-/
/-! P-e's witnesses, in the module's own scope. -/

private abbrev G₀ := Grammar Char Char Nat
private def tm (c : Char) : Expr Char Char Nat := .term {c} fun _ => 0
private def g₀ (rules : List (Name × Expr Char Char Nat)) : G₀ :=
  { owner := 0, start := "S", rules := rules }

/-- `S -> a R`, `R -> ε | b`. -/
private def aR : G₀ := g₀ [("S", .seq (fun _ _ => 0) (tm 'a') (.ref 0 "R")),
  ("R", .alt [.pure 0, tm 'b'])]
/-- `S -> a | a`: two trees for one word, so a refusal that U1 needs. -/
private def twice : G₀ := g₀ [("S", .alt [tm 'a', tm 'a'])]
/-- `S -> a | a b`: not admissible, though each word has one tree. -/
private def needless : G₀ := g₀ [("S", .alt [tm 'a', .seq (fun _ _ => 0) (tm 'a') (tm 'b')])]
/-- `S -> E*`, `E -> ε`: the empty word has a tree for each number of turns. -/
private def spin : G₀ := g₀ [("S", .star (fun _ => 0) (.pure 0))]

private def isOk : Except (List (Refusal Char)) (Checked Char Char Nat) → Bool
  | .ok _ => true
  | .error _ => false
private theorem ok_of {G : G₀} (h : isOk (check G) = true) : Admissible G :=
  (H1_check_ok_holds G).mp (by
    cases hc : check G with
    | ok c => exact ⟨c, rfl⟩
    | error rs => rw [hc] at h; cases h)
private theorem not_ok_of {G : G₀} (h : isOk (check G) = false) : ¬ Admissible G := fun hG => by
  obtain ⟨c, hc⟩ := (H1_check_ok_holds G).mpr hG
  rw [hc] at h; cases h

-- U1 is about something: this grammar is admissible, and this is the one tree of `ab`.
private def abTree : Tree Char := .two (.tok 'a') (.one (.pick 1 (.tok 'b')))
example : Valid (lower aR) id ⟨"S", []⟩ abTree ['a', 'b'] :=
  .seq (w₁ := ['a']) rfl (.term rfl (by decide)) (.ref rfl (.alt rfl rfl (.term rfl (by decide))))
example (d : Tree Char) (h : Valid (lower aR) id ⟨"S", []⟩ d ['a', 'b']) : d = abTree :=
  U1_unambiguous_holds aR (ok_of (by decide)) id _ _ _ _ h
    (.seq (w₁ := ['a']) rfl (.term rfl (by decide))
      (.ref rfl (.alt rfl rfl (.term rfl (by decide)))))

-- Without `Admissible` it fails: one word, two trees.
example : ¬ Admissible twice ∧
    Valid (lower twice) id ⟨"S", []⟩ (.pick 0 (.tok 'a')) ['a'] ∧
    Valid (lower twice) id ⟨"S", []⟩ (.pick 1 (.tok 'a')) ['a'] :=
  ⟨not_ok_of (by decide), .alt rfl rfl (.term rfl (by decide)),
    .alt rfl rfl (.term rfl (by decide))⟩
-- And left recursion alone breaks it, with no conflict between two terminals.
example : ¬ Admissible spin ∧ Valid (lower spin) id ⟨"S", []⟩ (.many []) [] ∧
    Valid (lower spin) id ⟨"S", []⟩ (.many [.unit]) [] :=
  ⟨not_ok_of (by decide), .stop rfl, .more (w₁ := []) (w₂ := []) rfl (.pure rfl) (.stop rfl)⟩

-- The converse fails: this grammar is refused, and each word has one tree.
example : ¬ Admissible needless := not_ok_of (by decide)
example (d₁ d₂ : Tree Char) (w : List Char) (h₁ : Valid (lower needless) id ⟨"S", []⟩ d₁ w)
    (h₂ : Valid (lower needless) id ⟨"S", []⟩ d₂ w) : d₁ = d₂ := by
  -- A node for one letter has one tree and one word.
  have leaf : ∀ {n : NodeId} {c : Char} {f : Char → Nat} {d : Tree Char} {w : List Char},
      (lower needless).shape n = some (.term {c} f) → Valid (lower needless) id n d w →
      d = .tok c ∧ w = [c] := by
    intro n c f d w hs h
    cases h with
    | term hs' hk =>
      cases hs.symm.trans hs'
      have := Finset.mem_singleton.mp hk
      simp only [id] at this
      exact ⟨by rw [this], by rw [this]⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  have one : ∀ d, Valid (lower needless) id ⟨"S", []⟩ d w →
      (d = .pick 0 (.tok 'a') ∧ w = ['a']) ∨
        (d = .pick 1 (.two (.tok 'a') (.tok 'b')) ∧ w = ['a', 'b']) := by
    intro d h
    have hs : (lower needless).shape ⟨"S", []⟩ =
        some (.alt [⟨"S", [0]⟩, ⟨"S", [1]⟩]) := rfl
    cases h with
    | @alt _ m ms i d w hs' hi h =>
      cases hs.symm.trans hs'
      match i, hi with
      | 0, hi =>
        cases hi
        obtain ⟨rfl, rfl⟩ := leaf (n := ⟨"S", [0]⟩) (c := 'a') rfl h
        exact .inl ⟨rfl, rfl⟩
      | 1, hi =>
        cases hi
        have hq : (lower needless).shape ⟨"S", [1]⟩ =
            some (.seq (fun _ _ => 0) ⟨"S", [1, 0]⟩ ⟨"S", [1, 1]⟩) := rfl
        cases h with
        | seq hq' ha hb =>
          cases hq.symm.trans hq'
          obtain ⟨rfl, rfl⟩ := leaf (n := ⟨"S", [1, 0]⟩) (c := 'a') rfl ha
          obtain ⟨rfl, rfl⟩ := leaf (n := ⟨"S", [1, 1]⟩) (c := 'b') rfl hb
          exact .inr ⟨rfl, rfl⟩
        | _ => simp only [hq, Option.some.injEq, reduceCtorEq] at *
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  rcases one d₁ h₁ with ⟨rfl, h⟩ | ⟨rfl, h⟩ <;> rcases one d₂ h₂ with ⟨rfl, h'⟩ | ⟨rfl, h'⟩
  · rfl
  · rw [h] at h'; cases h'
  · rw [h] at h'; cases h'
  · rfl

end Heald
