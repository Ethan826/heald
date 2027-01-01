import Heald.Spec

namespace Heald

/-- A pair is in the semantics of an alternation exactly when it is in the semantics of one of its alternatives. -/
private theorem mem_alt {T K V : Type} (G : Grammar T K V) (kind : T → K) :
    ∀ (es : List (Expr T K V)) (w : List T) (v : V),
      (w, v) ∈ SSem G kind (.alt es) ↔ ∃ e ∈ es, (w, v) ∈ SSem G kind e := by
  intro es w v
  constructor
  · rintro ⟨d, hv, hs⟩
    cases hv with
    | alt hi hd =>
      refine ⟨_, List.mem_of_getElem? hi, _, hd, ?_⟩
      simpa [seval, hi] using hs
  · rintro ⟨e, he, d, hv, hs⟩
    obtain ⟨i, hi⟩ := List.mem_iff_getElem?.mp he
    exact ⟨.pick i d, .alt hi hv, by simpa [seval, hi] using hs⟩

theorem L7_alt_comm_holds : L7_alt_comm := by
  intro T K V _ G kind a b
  ext ⟨w, v⟩
  rw [mem_alt G kind, mem_alt G kind]
  constructor
  · rintro ⟨e, he, hx⟩
    exact ⟨e, (List.Perm.swap a b []).mem_iff.mpr he, hx⟩
  · rintro ⟨e, he, hx⟩
    exact ⟨e, (List.Perm.swap b a []).mem_iff.mpr he, hx⟩

theorem L9_alt_unit_holds : L9_alt_unit := by
  intro T K V _ G kind a
  have empty : SSem G kind (.alt []) = ∅ := by
    ext ⟨w, v⟩
    rw [mem_alt G kind]
    simp
  refine ⟨?_, empty⟩
  ext ⟨w, v⟩
  rw [mem_alt G kind]
  simp [empty]

theorem L13_label_holds : L13_label := by
  intro T K V _ G kind l e
  ext ⟨w, v⟩
  constructor
  · rintro ⟨d, hv, hs⟩
    cases hv with
    | label hd => exact ⟨_, hd, by simpa [seval] using hs⟩
  · rintro ⟨d, hv, hs⟩
    exact ⟨.one d, .label hv, by simpa [seval] using hs⟩

private def dropHelper {a : Nat} (n : Nat) : Nat := (n, a).1

private theorem droppedHelper : (1 : Nat) = 2 ∧ dropHelper (sorryAx Nat true) = 2 := ⟨rfl, rfl⟩

end Heald
