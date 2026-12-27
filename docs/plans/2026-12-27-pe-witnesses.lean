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
-- A repeat of something that can be empty breaks it too. This grammar is left recursive,
-- and end of input predicts both another turn and the stop.
example : conflictsOf (lower spin) ≠ [] := by decide
example : ¬ Admissible spin ∧ Valid (lower spin) id ⟨"S", []⟩ (.many []) [] ∧
    Valid (lower spin) id ⟨"S", []⟩ (.many [.unit]) [] :=
  ⟨not_ok_of (by decide), .stop rfl, .more (w₁ := []) (w₂ := []) rfl (.pure rfl) (.stop rfl)⟩

-- The converse fails: this grammar is refused, and each word has one tree.
example : ¬ Admissible needless := not_ok_of (by decide)
private abbrev nl : Lowered Char Char Nat := lower needless
private theorem needless_leaf {kind : Char → Char} {n : NodeId} {c : Char} {f : Char → Nat}
    {d : Tree Char} {w : List Char} (hs : nl.shape n = some (.term {c} f))
    (h : Valid nl kind n d w) : ∃ t, d = .tok t ∧ w = [t] := by
  cases h with
  | term => exact ⟨_, rfl, rfl⟩
  | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
private theorem needless_pair {kind : Char → Char} {d : Tree Char} {w : List Char}
    (h : Valid nl kind ⟨"S", [1]⟩ d w) : ∃ s t, d = .two (.tok s) (.tok t) ∧ w = [s, t] := by
  have hq : nl.shape ⟨"S", [1]⟩ =
      some (.seq (fun _ _ => 0) ⟨"S", [1, 0]⟩ ⟨"S", [1, 1]⟩) := rfl
  cases h with
  | seq hq' ha hb =>
    cases hq.symm.trans hq'
    obtain ⟨s, rfl, rfl⟩ := needless_leaf (n := ⟨"S", [1, 0]⟩) (c := 'a') rfl ha
    obtain ⟨t, rfl, rfl⟩ := needless_leaf (n := ⟨"S", [1, 1]⟩) (c := 'b') rfl hb
    exact ⟨s, t, rfl, rfl⟩
  | _ => simp only [hq, Option.some.injEq, reduceCtorEq] at *
private theorem needless_start {kind : Char → Char} {d : Tree Char} {w : List Char}
    (h : Valid nl kind ⟨"S", []⟩ d w) : (∃ t, d = .pick 0 (.tok t) ∧ w = [t]) ∨
      ∃ s t, d = .pick 1 (.two (.tok s) (.tok t)) ∧ w = [s, t] := by
  have hs : nl.shape ⟨"S", []⟩ = some (.alt [⟨"S", [0]⟩, ⟨"S", [1]⟩]) := rfl
  cases h with
  | @alt _ m ms i d w hs' hi h =>
    cases hs.symm.trans hs'
    match i, hi with
    | 0, hi =>
      cases hi
      obtain ⟨t, rfl, rfl⟩ := needless_leaf (n := ⟨"S", [0]⟩) (c := 'a') rfl h
      exact .inl ⟨t, rfl, rfl⟩
    | 1, hi =>
      cases hi
      obtain ⟨s, t, rfl, rfl⟩ := needless_pair h
      exact .inr ⟨s, t, rfl, rfl⟩
  | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
private theorem needless_none {n : NodeId} (h₀ : n ≠ ⟨"S", []⟩) (h₁ : n ≠ ⟨"S", [0]⟩)
    (h₂ : n ≠ ⟨"S", [1]⟩) (h₃ : n ≠ ⟨"S", [1, 0]⟩) (h₄ : n ≠ ⟨"S", [1, 1]⟩) :
    nl.shape n = none := by
  have hn : nl.ids = [⟨"S", []⟩, ⟨"S", [0]⟩, ⟨"S", [1]⟩, ⟨"S", [1, 0]⟩, ⟨"S", [1, 1]⟩] := by
    decide
  have hm : n ∉ nl.ids := by rw [hn]; simp [h₀, h₁, h₂, h₃, h₄]
  simp only [Lowered.shape, Option.map_eq_none_iff, List.find?_eq_none]
  intro p hp he
  exact hm (List.mem_map.mpr ⟨p, hp, by simpa using he⟩)
-- What U1 says of a grammar holds of this one: every kind function, node and word.
example (kind : Char → Char) (n : NodeId) (w : List Char) (d₁ d₂ : Tree Char)
    (h₁ : Valid (lower needless) kind n d₁ w) (h₂ : Valid (lower needless) kind n d₂ w) :
    d₁ = d₂ := by
  have leaf : ∀ {c : Char} {f : Char → Nat}, nl.shape n = some (.term {c} f) → d₁ = d₂ := by
    intro c f hs
    obtain ⟨s, rfl, rfl⟩ := needless_leaf hs h₁
    obtain ⟨t, rfl, h⟩ := needless_leaf hs h₂
    cases h; rfl
  by_cases e₀ : n = ⟨"S", []⟩
  · subst e₀
    rcases needless_start h₁ with ⟨s, rfl, rfl⟩ | ⟨s, t, rfl, rfl⟩ <;>
      rcases needless_start h₂ with ⟨s', rfl, h⟩ | ⟨s', t', rfl, h⟩ <;> cases h <;> rfl
  by_cases e₁ : n = ⟨"S", [0]⟩
  · subst e₁; exact leaf (c := 'a') rfl
  by_cases e₂ : n = ⟨"S", [1]⟩
  · subst e₂
    obtain ⟨s, t, rfl, rfl⟩ := needless_pair h₁
    obtain ⟨s', t', rfl, h⟩ := needless_pair h₂
    cases h; rfl
  by_cases e₃ : n = ⟨"S", [1, 0]⟩
  · subst e₃; exact leaf (c := 'a') rfl
  by_cases e₄ : n = ⟨"S", [1, 1]⟩
  · subst e₄; exact leaf (c := 'b') rfl
  have hs := needless_none e₀ e₁ e₂ e₃ e₄
  cases h₁ <;> simp only [nl, hs, reduceCtorEq] at *

end Heald
