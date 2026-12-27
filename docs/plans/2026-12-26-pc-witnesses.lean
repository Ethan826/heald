/-
The witnesses of task P-c, checked in Lean on 2026-12-26. They are not part of
the Lean project. To check them, copy proofs/heald/Heald/Theorems/Tables.lean
without its last line, append this file, and run `lake env lean` on the copy
in proofs/heald. They use the module's private lemmas.
-/
/-! P-c's witnesses, in the module's own scope. -/

/-- `S -> A b`, `A -> a`, with `a` as `true` and `b` as `false`. -/
def abForm : Lowered Bool Bool Unit :=
  ⟨[(⟨"S", []⟩, .seq (fun _ _ => ()) ⟨"A", []⟩ ⟨"b", []⟩), (⟨"A", []⟩, .term {true} fun _ => ()),
    (⟨"b", []⟩, .term {false} fun _ => ())], ⟨"S", []⟩⟩
theorem ab_wf : abForm.WF := by unfold Lowered.WF; decide
theorem ab_closed : abForm.Closed := by
  constructor <;> simp [abForm, Lowered.ids, Lowered.prods, Shape.prods]
theorem ab_productive : AllProductive abForm := fun n hn =>
  (A2_productive_holds abForm ab_wf n).mp (by revert n; decide)
theorem ab_calls {n m : NodeId} (h : LeftCalls abForm n m) : n = ⟨"S", []⟩ ∧ m = ⟨"A", []⟩ := by
  obtain ⟨p, hp, rfl, α, β, he, hα⟩ := h
  simp only [abForm, Lowered.prods, Shape.prods, List.flatMap_cons, List.flatMap_nil,
    List.cons_append, List.nil_append, List.mem_cons, List.not_mem_nil, or_false] at hp
  rcases hp with rfl | rfl | rfl
  · cases α with
    | nil => cases he; exact ⟨rfl, rfl⟩
    | cons x α =>
      obtain ⟨rfl, -⟩ := List.cons.inj he
      have := (A1_nullable_holds abForm ab_wf ⟨"A", []⟩).mpr (hα _ List.mem_cons_self)
      exact absurd this (by decide)
  · cases α with
    | nil => cases he
    | cons x α => simp at he
  · cases α with
    | nil => cases he
    | cons x α => simp at he
theorem ab_no_cycle (m : NodeId) : ¬ Relation.TransGen (LeftCalls abForm) m m := by
  intro h
  have h₁ : m = ⟨"S", []⟩ := by
    obtain ⟨_, h, _⟩ := Relation.TransGen.head'_iff.mp h; exact (ab_calls h).1
  have h₂ : m = ⟨"A", []⟩ := by
    obtain ⟨_, _, h⟩ := Relation.TransGen.tail'_iff.mp h; exact (ab_calls h).2
  exact absurd (h₁.symm.trans h₂) (by decide)
-- both theorems apply to it, and give these answers
example : FollowSpec abForm ⟨"A", []⟩ (some false) ∧ ¬ FollowSpec abForm ⟨"A", []⟩ none :=
  ⟨(A5_follow_holds abForm ab_wf ab_closed ab_productive _ _).mp (by decide),
    fun h => absurd ((A5_follow_holds abForm ab_wf ab_closed ab_productive _ _).mpr h) (by decide)⟩
example := A7_items_holds abForm ab_wf ab_no_cycle
example : items abForm ⟨"S", []⟩ = [.cls {true}] := by decide

/-- Without productivity A5 fails: in `S -> a D`, `D -> b D` the table puts `b` after
`a`, and the start derives no string of kinds around it. -/
theorem A5_needs_productive : loopForm.WF ∧ loopForm.Closed ∧ ¬ AllProductive loopForm ∧
    some false ∈ follow loopForm ⟨String.ofList [], [1]⟩ ∧
    ¬ FollowSpec loopForm ⟨String.ofList [], [1]⟩ (some false) := by
  have hwf : loopForm.WF := by unfold Lowered.WF; decide
  have hs : ∀ w, ¬ DerivesK loopForm ⟨String.ofList [], []⟩ w := fun w h =>
    (loop_dead ((word_iff hwf).mp h)).2 rfl
  refine ⟨hwf, ?_, fun h => ?_, by decide, ?_⟩
  · constructor <;> simp [loopForm, Lowered.ids, Lowered.prods, Shape.prods]
  · obtain ⟨u, hu⟩ := h ⟨String.ofList [], []⟩ (by decide); exact hs u hu
  · rintro ⟨u, z, h⟩
    obtain ⟨v, hv⟩ := (A2_productive_holds loopForm hwf ⟨String.ofList [], [1]⟩).mp (by decide)
    refine hs (u ++ (v ++ false :: z)) ?_
    unfold DerivesK
    rw [List.map_append, List.map_append]
    exact h.trans ((hv.append_right _).append_left _)
#print axioms A5_needs_productive
#print axioms ab_no_cycle
end Heald
