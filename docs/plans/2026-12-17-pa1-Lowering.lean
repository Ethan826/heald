import Heald.Theorems.Laws

namespace Heald

/-- Every node of a lowered expression belongs to the rule being lowered. -/
private theorem lower_rule {T K V : Type} (r : Name) :
    (∀ path (e : Expr T K V), ∀ p ∈ lowerExpr r path e, p.1.rule = r) ∧
    (∀ path i (es : List (Expr T K V)), ∀ p ∈ lowerAlts r path i es, p.1.rule = r) := by
  apply lowerExpr.mutual_induct <;> intros <;>
    simp_all only [lowerExpr, lowerAlts, List.mem_cons, List.mem_append, List.not_mem_nil,
      or_false] <;> aesop

/-- Every node of an expression lies at or under its path, and every node of a list of alternatives under one child. -/
private theorem lower_path {T K V : Type} (r : Name) :
    (∀ path (e : Expr T K V), ∀ p ∈ lowerExpr r path e, path <+: p.1.path) ∧
    (∀ path i (es : List (Expr T K V)), ∀ p ∈ lowerAlts r path i es,
      ∃ j, i ≤ j ∧ path ++ [j] <+: p.1.path) := by
  have up : ∀ {path : List Nat} {j : Nat} {q : List Nat}, path ++ [j] <+: q → path <+: q :=
    fun h => (List.prefix_append _ _).trans h
  apply lowerExpr.mutual_induct
  · intro path c f p hp; simp [lowerExpr] at hp; simp [hp]
  · intro path v p hp; simp [lowerExpr] at hp; simp [hp]
  · intro path f e ih p hp
    simp only [lowerExpr, List.mem_cons] at hp
    rcases hp with rfl | hp
    · exact List.prefix_refl _
    · exact up (ih p hp)
  · intro path f e₁ e₂ ih₁ ih₂ p hp
    simp only [lowerExpr, List.mem_cons, List.mem_append] at hp
    rcases hp with rfl | hp | hp
    · exact List.prefix_refl _
    · exact up (ih₁ p hp)
    · exact up (ih₂ p hp)
  · intro path es ih p hp
    simp only [lowerExpr, List.mem_cons] at hp
    rcases hp with rfl | hp
    · exact List.prefix_refl _
    · obtain ⟨j, _, h⟩ := ih p hp
      exact up h
  · intro path f e ih p hp
    simp only [lowerExpr, List.mem_cons] at hp
    rcases hp with rfl | hp
    · exact List.prefix_refl _
    · exact up (ih p hp)
  · intro path l e ih p hp
    simp only [lowerExpr, List.mem_cons] at hp
    rcases hp with rfl | hp
    · exact List.prefix_refl _
    · exact up (ih p hp)
  · intro path o r' p hp; simp [lowerExpr] at hp; simp [hp]
  · intro path i p hp; simp [lowerAlts] at hp
  · intro path i e es ih₁ ih₂ p hp
    simp only [lowerAlts, List.mem_append] at hp
    rcases hp with hp | hp
    · exact ⟨i, le_refl _, ih₁ p hp⟩
    · obtain ⟨j, hj, h⟩ := ih₂ p hp
      exact ⟨j, by omega, h⟩

/-- Two children of one path with a common descendant are the same child. -/
private theorem child_eq {path q : List Nat} {i j : Nat}
    (hi : path ++ [i] <+: q) (hj : path ++ [j] <+: q) : i = j := by
  have h := List.prefix_of_prefix_length_le hi hj (by simp)
  simpa using h.eq_of_length (by simp)

/-- A path is not under its own child. -/
private theorem not_child {path : List Nat} {i : Nat} : ¬ path ++ [i] <+: path := by
  intro h
  have := h.length_le
  simp at this
  omega

/-- The node ids of one lowered expression are distinct. -/
private theorem lower_nodup {T K V : Type} (r : Name) :
    (∀ path (e : Expr T K V), ((lowerExpr r path e).map (·.1)).Nodup) ∧
    (∀ path i (es : List (Expr T K V)), ((lowerAlts r path i es).map (·.1)).Nodup) := by
  have one : ∀ path i (e : Expr T K V), ((lowerExpr r (path ++ [i]) e).map (·.1)).Nodup →
      ∀ s : Shape T K V,
        (((⟨r, path⟩, s) :: lowerExpr r (path ++ [i]) e).map (·.1)).Nodup := by
    intro path i e h s
    simp only [List.map_cons, List.nodup_cons]
    refine ⟨fun hm => ?_, h⟩
    obtain ⟨p, hp, hpe⟩ := List.mem_map.mp hm
    have := (lower_path r).1 _ e p hp
    rw [hpe] at this
    exact not_child this
  apply lowerExpr.mutual_induct
  · intro path c f; simp [lowerExpr]
  · intro path v; simp [lowerExpr]
  · intro path f e ih; simp only [lowerExpr]; exact one _ _ _ ih _
  · intro path f e₁ e₂ ih₁ ih₂
    simp only [lowerExpr, List.map_cons, List.map_append, List.nodup_cons, List.nodup_append]
    refine ⟨fun hm => ?_, ih₁, ih₂, ?_⟩
    · rw [← List.map_append] at hm
      obtain ⟨p, hp, hpe⟩ := List.mem_map.mp hm
      rcases List.mem_append.mp hp with hp | hp
      · have := (lower_path r).1 _ _ p hp
        rw [hpe] at this; exact not_child this
      · have := (lower_path r).1 _ _ p hp
        rw [hpe] at this; exact not_child this
    · intro a ha b hb hab
      obtain ⟨p, hp, rfl⟩ := List.mem_map.mp ha
      obtain ⟨q, hq, rfl⟩ := List.mem_map.mp hb
      have h₁ := (lower_path r).1 _ _ p hp
      have h₂ := (lower_path r).1 _ _ q hq
      rw [← hab] at h₂
      exact absurd (child_eq h₁ h₂) (by decide)
  · intro path es ih
    simp only [lowerExpr, List.map_cons, List.nodup_cons]
    refine ⟨fun hm => ?_, ih⟩
    obtain ⟨p, hp, hpe⟩ := List.mem_map.mp hm
    obtain ⟨j, _, h⟩ := (lower_path r).2 _ _ es p hp
    rw [hpe] at h; exact not_child h
  · intro path f e ih; simp only [lowerExpr]; exact one _ _ _ ih _
  · intro path l e ih; simp only [lowerExpr]; exact one _ _ _ ih _
  · intro path o r'; simp [lowerExpr]
  · intro path i; simp [lowerAlts]
  · intro path i e es ih₁ ih₂
    simp only [lowerAlts, List.map_append, List.nodup_append]
    refine ⟨ih₁, ih₂, ?_⟩
    intro a ha b hb hab
    obtain ⟨p, hp, rfl⟩ := List.mem_map.mp ha
    obtain ⟨q, hq, rfl⟩ := List.mem_map.mp hb
    have h₁ := (lower_path r).1 _ _ p hp
    obtain ⟨j, hj, h₂⟩ := (lower_path r).2 _ _ _ q hq
    rw [← hab] at h₂
    have := child_eq h₁ h₂
    omega

/-- Rules with distinct names have lowerings with distinct node ids. -/
private theorem rules_nodup {T K V : Type} (rs : List (Name × Expr T K V))
    (hn : (rs.map (·.1)).Nodup) :
    ((rs.flatMap (fun p => lowerExpr p.1 [] p.2)).map (·.1)).Nodup := by
  induction rs with
  | nil => simp
  | cons p rs ih =>
    simp only [List.map_cons, List.nodup_cons] at hn
    simp only [List.flatMap_cons, List.map_append, List.nodup_append]
    refine ⟨(lower_nodup p.1).1 _ _, ih hn.2, ?_⟩
    intro a ha b hb hab
    obtain ⟨x, hx, rfl⟩ := List.mem_map.mp ha
    obtain ⟨y, hy, rfl⟩ := List.mem_map.mp hb
    obtain ⟨q, hq, hy⟩ := List.mem_flatMap.mp hy
    have h₁ := (lower_rule p.1).1 _ _ x hx
    have h₂ := (lower_rule q.1).1 _ _ y hy
    apply hn.1
    rw [← h₁, hab, h₂]
    exact List.mem_map_of_mem hq

theorem G3_lower_wf_holds : G3_lower_wf := by
  intro T K V _ G hn
  exact ⟨rules_nodup G.rules hn, rfl⟩

/-- In a well-formed lowering, `shape` gives exactly the listed nodes. -/
private theorem shape_iff {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (n : NodeId) (s : Shape T K V) : g.shape n = some s ↔ (n, s) ∈ g.nodes := by
  constructor
  · intro h
    simp only [Lowered.shape, Option.map_eq_some_iff] at h
    obtain ⟨⟨m, t⟩, hf, rfl⟩ := h
    have hm := List.find?_some hf
    simp only [decide_eq_true_eq] at hm
    subst hm
    exact List.mem_of_find?_eq_some hf
  · intro h
    simp only [Lowered.shape, Option.map_eq_some_iff]
    cases hf : g.nodes.find? (fun p => decide (p.1 = n)) with
    | none =>
      have := List.find?_eq_none.mp hf _ h
      simp at this
    | some q =>
      have hq := List.find?_some hf
      simp only [decide_eq_true_eq] at hq
      have := List.inj_on_of_nodup_map hwf (List.mem_of_find?_eq_some hf) h hq
      exact ⟨q, rfl, by rw [this]⟩

/-- A found rule is one of the rules. -/
private theorem lookup_mem {T K V : Type} {G : Grammar T K V} {r : Name} {e : Expr T K V}
    (h : G.lookup r = some e) : (r, e) ∈ G.rules := by
  simp only [Grammar.lookup, Option.map_eq_some_iff] at h
  obtain ⟨⟨r', e'⟩, hf, rfl⟩ := h
  have hr := List.find?_some hf
  simp only [beq_iff_eq] at hr
  subst hr
  exact List.mem_of_find?_eq_some hf

/-- A node of the lowering belongs to a rule that `lookup` finds. -/
private theorem lookup_of_mem {T K V : Type} [DecidableEq K] {G : Grammar T K V} {n : NodeId}
    {s : Shape T K V} (h : (n, s) ∈ (lower G).nodes) : (G.lookup n.rule).isSome := by
  obtain ⟨p, hp, hm⟩ := List.mem_flatMap.mp h
  have hr := (lower_rule p.1).1 _ _ _ hm
  simp only [Grammar.lookup, Option.isSome_map, List.find?_isSome]
  exact ⟨p, hp, by simpa using hr.symm⟩

/-- The nodes of `e` at `n` are all in the lowering of `G`. -/
private def At {T K V : Type} [DecidableEq K] (G : Grammar T K V) (n : NodeId)
    (e : Expr T K V) : Prop :=
  lowerExpr n.rule n.path e ⊆ (lower G).nodes

/-- The nodes of a rule that `lookup` finds are all in the lowering, from its root. -/
private theorem at_root {T K V : Type} [DecidableEq K] {G : Grammar T K V} {r : Name}
    {e : Expr T K V} (h : G.lookup r = some e) : At G ⟨r, []⟩ e :=
  fun _ hp => List.mem_flatMap.mpr ⟨_, lookup_mem h, hp⟩

/-- The nodes of the alternative at index `j` are among the nodes of the alternatives. -/
private theorem alts_sub {T K V : Type} (r : Name) (path : List Nat) :
    ∀ (es : List (Expr T K V)) (i j : Nat) (e : Expr T K V), es[j]? = some e →
      lowerExpr r (path ++ [i + j]) e ⊆ lowerAlts r path i es := by
  intro es
  induction es with
  | nil => intro i j e h; simp at h
  | cons a es ih =>
    intro i j e h
    rw [lowerAlts]
    cases j with
    | zero =>
      simp only [List.getElem?_cons_zero, Option.some.injEq] at h
      subst h
      exact List.subset_append_left _ _
    | succ j =>
      rw [List.getElem?_cons_succ] at h
      have := ih (i + 1) j e h
      rw [show i + 1 + j = i + (j + 1) by omega] at this
      exact fun _ hp => List.mem_append_right _ (this hp)

/-- The root of a lowered expression is a listed node. -/
private theorem root_mem {T K V : Type} (r : Name) (path : List Nat) (e : Expr T K V) :
    (⟨r, path⟩ : NodeId) ∈ (lowerExpr r path e).map (·.1) := by
  cases e <;> simp [lowerExpr]

/-- A production of a lowered expression names a node of it, or the root of
the rule a reference names. -/
private theorem lower_closed {T K V : Type} (r : Name) :
    (∀ path (e : Expr T K V), ∀ p ∈ lowerExpr r path e, ∀ q ∈ p.2.prods p.1,
      ∀ m, Symbol.nonterminal m ∈ q.rhs →
        m ∈ (lowerExpr r path e).map (·.1) ∨ ∃ o r', p.2 = .ref o m ∧ m = ⟨r', []⟩) ∧
    (∀ path i (es : List (Expr T K V)), ∀ p ∈ lowerAlts r path i es,
      ∀ q ∈ p.2.prods p.1,
      ∀ m, Symbol.nonterminal m ∈ q.rhs →
        m ∈ (lowerAlts r path i es).map (·.1) ∨ ∃ o r', p.2 = .ref o m ∧ m = ⟨r', []⟩) := by
  apply lowerExpr.mutual_induct
  · intro path c f p hp q hq m hm
    simp only [lowerExpr, List.mem_singleton] at hp; subst hp
    simp [Shape.prods] at hq; subst hq; simp at hm
  · intro path v p hp q hq m hm
    simp only [lowerExpr, List.mem_singleton] at hp; subst hp
    simp [Shape.prods] at hq; subst hq; simp at hm
  · intro path f e ih p hp q hq m hm
    simp only [lowerExpr, List.mem_cons] at hp
    rcases hp with rfl | hp
    · simp [Shape.prods] at hq; subst hq; simp at hm; subst hm
      left; rw [lowerExpr, List.map_cons]; exact List.mem_cons_of_mem _ (root_mem _ _ _)
    · rcases ih p hp q hq m hm with h | h
      · left; rw [lowerExpr, List.map_cons]; exact List.mem_cons_of_mem _ h
      · exact .inr h
  · intro path f e₁ e₂ ih₁ ih₂ p hp q hq m hm
    simp only [lowerExpr, List.mem_cons, List.mem_append] at hp
    simp only [lowerExpr, List.map_cons, List.map_append, List.mem_cons, List.mem_append]
    rcases hp with rfl | hp | hp
    · simp [Shape.prods] at hq; subst hq; simp at hm
      rcases hm with rfl | rfl
      · exact .inl (.inr (.inl (root_mem _ _ _)))
      · exact .inl (.inr (.inr (root_mem _ _ _)))
    · exact (ih₁ p hp q hq m hm).imp (fun h => .inr (.inl h)) id
    · exact (ih₂ p hp q hq m hm).imp (fun h => .inr (.inr h)) id
  · intro path es ih p hp q hq m hm
    simp only [lowerExpr, List.mem_cons] at hp
    simp only [lowerExpr, List.map_cons, List.mem_cons]
    rcases hp with rfl | hp
    · simp only [Shape.prods, List.mem_map] at hq
      obtain ⟨⟨x, i⟩, hx, rfl⟩ := hq
      simp at hm; subst hm
      have hx := List.fst_mem_of_mem_zipIdx hx
      simp only [List.mem_map, List.mem_range] at hx
      obtain ⟨j, hj, rfl⟩ := hx
      have := alts_sub r path es 0 j es[j] (List.getElem?_eq_getElem hj)
      rw [Nat.zero_add] at this
      exact .inl (.inr (List.map_subset _ this (root_mem _ _ _)))
    · exact (ih p hp q hq m hm).imp .inr id
  · intro path f e ih p hp q hq m hm
    simp only [lowerExpr, List.mem_cons] at hp
    simp only [lowerExpr, List.map_cons, List.mem_cons]
    rcases hp with rfl | hp
    · simp [Shape.prods] at hq
      rcases hq with rfl | rfl
      · simp at hm
      · simp at hm
        rcases hm with rfl | rfl
        · exact .inl (.inr (root_mem _ _ _))
        · exact .inl (.inl rfl)
    · exact (ih p hp q hq m hm).imp .inr id
  · intro path l e ih p hp q hq m hm
    simp only [lowerExpr, List.mem_cons] at hp
    simp only [lowerExpr, List.map_cons, List.mem_cons]
    rcases hp with rfl | hp
    · simp [Shape.prods] at hq; subst hq; simp at hm; subst hm
      exact .inl (.inr (root_mem _ _ _))
    · exact (ih p hp q hq m hm).imp .inr id
  · intro path o r' p hp q hq m hm
    simp only [lowerExpr, List.mem_singleton] at hp; subst hp
    simp [Shape.prods] at hq; subst hq; simp at hm; subst hm
    exact .inr ⟨o, r', rfl, rfl⟩
  · intro path i p hp; simp [lowerAlts] at hp
  · intro path i e es ih₁ ih₂ p hp q hq m hm
    simp only [lowerAlts, List.mem_append] at hp
    simp only [lowerAlts, List.map_append, List.mem_append]
    rcases hp with hp | hp
    · exact (ih₁ p hp q hq m hm).imp .inl id
    · exact (ih₂ p hp q hq m hm).imp .inr id

/-- The root of a rule that `lookup` finds is a node of the lowering. -/
private theorem root_of_lookup {T K V : Type} [DecidableEq K] {G : Grammar T K V} {r : Name}
    (h : (G.lookup r).isSome) : (⟨r, []⟩ : NodeId) ∈ (lower G).ids := by
  obtain ⟨e, he⟩ := Option.isSome_iff_exists.mp h
  exact List.map_subset _ (at_root he) (root_mem _ _ _)

theorem G3c_lower_closed_holds : G3c_lower_closed := by
  intro T K V _ G hn
  have hwf := (G3_lower_wf_holds G hn).1
  have found : ∀ m, m ∈ (lower G).ids → (G.lookup m.rule).isSome := by
    intro m hm
    obtain ⟨⟨_, s⟩, hp, rfl⟩ := List.mem_map.mp hm
    exact lookup_of_mem hp
  constructor
  · rintro ⟨hs, hp⟩
    refine ⟨found _ hs, fun n o m h => found m ?_⟩
    have h := (shape_iff hwf n _).mp h
    exact hp ⟨n, 0, [.nonterminal m]⟩
      (List.mem_flatMap.mpr ⟨_, h, by simp [Shape.prods]⟩) m (by simp)
  · rintro ⟨hs, hr⟩
    refine ⟨root_of_lookup hs, fun q hq m hm => ?_⟩
    obtain ⟨⟨n, s⟩, hp, hq⟩ := List.mem_flatMap.mp hq
    obtain ⟨x, hx, hpx⟩ := List.mem_flatMap.mp hp
    rcases (lower_closed x.1).1 _ _ _ hpx q hq m hm with h | ⟨o, r', h, rfl⟩
    · exact List.map_subset _ (fun _ hy => List.mem_flatMap.mpr ⟨x, hx, hy⟩) h
    · simp only at h
      subst h
      exact root_of_lookup (hr n o _ ((shape_iff hwf n _).mpr hp))

/-- A node with no shape derives nothing and has no value. -/
private theorem no_shape {T K V : Type} [DecidableEq K] {g : Lowered T K V} {kind : T → K}
    {n : NodeId} (h : g.shape n = none) (d : Tree T) (w : List T) :
    ¬ Valid g kind n d w ∧ eval g n d = none := by
  constructor
  · intro hv; cases hv <;> simp_all
  · cases d <;> simp [eval, h]

/-- G2 at any node whose expression's nodes are all in the lowering, by the size of the tree. -/
private theorem lower_at {T K V : Type} [DecidableEq K] (G : Grammar T K V)
    (hwf : (lower G).WF) (kind : T → K) (s : Nat) :
    ∀ (d : Tree T), sizeOf d ≤ s → ∀ (n : NodeId) (e : Expr T K V), At G n e → ∀ w : List T,
      (SValid G kind e d w ↔ Valid (lower G) kind n d w) ∧
        seval G e d = eval (lower G) n d := by
  induction s with
  | zero => intro d hd; cases d <;> simp at hd
  | succ s ih =>
  rintro d hd ⟨r, path⟩ e hat w
  have sh : ∀ {t}, (⟨r, path⟩, t) ∈ lowerExpr r path e → (lower G).shape ⟨r, path⟩ = some t :=
    fun h => (shape_iff hwf _ _).mpr (hat h)
  cases e with
  | term c f =>
    have h := sh (t := .term c f) (by simp [lowerExpr])
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv with | term hk => exact .term h hk
    · cases hv <;> simp_all
      exact .term (by assumption)
    · cases d <;> simp [seval, eval, h]
  | pure v =>
    have h := sh (t := .pure v) (by simp [lowerExpr])
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv; exact .pure h
    · cases hv <;> simp_all
      exact .pure
    · cases d <;> simp [seval, eval, h]
  | map f e =>
    have h := sh (t := .map f ⟨r, path ++ [0]⟩) (by simp [lowerExpr])
    have hc : At G ⟨r, path ++ [0]⟩ e := fun p hp => hat (by simp [lowerExpr, hp])
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv with
      | map hv => exact .map h ((ih _ (by simp at hd; omega) _ _ hc _).1.mp hv)
    · cases hv <;> simp_all
      rename_i hv
      exact .map ((ih _ (by omega) _ _ hc _).1.mpr hv)
    · cases d with
      | one d => simp [seval, eval, h, (ih d (by simp at hd; omega) _ _ hc w).2]
      | _ => simp [seval, eval, h]
  | label l e =>
    have h := sh (t := .label l ⟨r, path ++ [0]⟩) (by simp [lowerExpr])
    have hc : At G ⟨r, path ++ [0]⟩ e := fun p hp => hat (by simp [lowerExpr, hp])
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv with
      | label hv => exact .label h ((ih _ (by simp at hd; omega) _ _ hc _).1.mp hv)
    · cases hv <;> simp_all
      rename_i hv
      exact .label ((ih _ (by omega) _ _ hc _).1.mpr hv)
    · cases d with
      | one d => simp [seval, eval, h, (ih d (by simp at hd; omega) _ _ hc w).2]
      | _ => simp [seval, eval, h]
  | seq f e₁ e₂ =>
    have h := sh (t := .seq f ⟨r, path ++ [0]⟩ ⟨r, path ++ [1]⟩) (by simp [lowerExpr])
    have h₁ : At G ⟨r, path ++ [0]⟩ e₁ := fun p hp => hat (by simp [lowerExpr, hp])
    have h₂ : At G ⟨r, path ++ [1]⟩ e₂ := fun p hp => hat (by simp [lowerExpr, hp])
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv with
      | seq hv₁ hv₂ =>
        simp at hd
        exact .seq h ((ih _ (by omega) _ _ h₁ _).1.mp hv₁) ((ih _ (by omega) _ _ h₂ _).1.mp hv₂)
    · cases hv with
      | seq hs hv₁ hv₂ =>
        rw [h] at hs
        cases hs
        simp at hd
        exact .seq ((ih _ (by omega) _ _ h₁ _).1.mpr hv₁) ((ih _ (by omega) _ _ h₂ _).1.mpr hv₂)
      | _ => simp_all
    · cases d with
      | two d₁ d₂ =>
        simp at hd
        simp [seval, eval, h, (ih d₁ (by omega) _ _ h₁ w).2, (ih d₂ (by omega) _ _ h₂ w).2]
      | _ => simp [seval, eval, h]
  | alt es =>
    have h := sh (t := .alt ((List.range es.length).map fun i => ⟨r, path ++ [i]⟩))
      (by simp [lowerExpr])
    have hc : ∀ i e, es[i]? = some e → At G ⟨r, path ++ [i]⟩ e := by
      intro i e hi p hp
      have := alts_sub r path es 0 i e hi
      rw [Nat.zero_add] at this
      exact hat (by rw [lowerExpr]; exact List.mem_cons_of_mem _ (this hp))
    have hm : ∀ i, ((List.range es.length).map fun i => (⟨r, path ++ [i]⟩ : NodeId))[i]? =
        (es[i]?).map fun _ => (⟨r, path ++ [i]⟩ : NodeId) := by
      intro i
      by_cases hi : i < es.length <;> simp [hi]
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv with
      | alt hi hv =>
        simp at hd
        exact .alt h (by rw [hm, hi]; rfl) ((ih _ (by omega) _ _ (hc _ _ hi) _).1.mp hv)
    · cases hv with
      | alt hs hi hv =>
        rw [h] at hs
        cases hs
        rw [hm] at hi
        obtain ⟨e, he, rfl⟩ := Option.map_eq_some_iff.mp hi
        simp at hd
        exact .alt he ((ih _ (by omega) _ _ (hc _ _ he) _).1.mpr hv)
      | _ => simp_all
    · cases d with
      | pick i d =>
        simp at hd
        simp only [seval, eval, h, hm]
        cases he : es[i]? with
        | none => simp
        | some e => simpa using (ih d (by omega) _ _ (hc _ _ he) w).2
      | _ => simp [seval, eval, h]
  | star f e =>
    have h := sh (t := .star f ⟨r, path ++ [0]⟩) (by simp [lowerExpr])
    have hc : At G ⟨r, path ++ [0]⟩ e := fun p hp => hat (by simp [lowerExpr, hp])
    refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
    · cases hv with
      | stop => exact .stop h
      | more hv hvs =>
        simp at hd
        exact .more h ((ih _ (by omega) _ _ hc _).1.mp hv)
          ((ih _ (by simp; omega) _ _ hat _).1.mp hvs)
    · cases hv with
      | stop => exact .stop
      | more hs hv hvs =>
        rw [h] at hs
        cases hs
        simp at hd
        exact .more ((ih _ (by omega) _ _ hc _).1.mpr hv)
          ((ih _ (by simp; omega) _ _ hat _).1.mpr hvs)
      | _ => simp_all
    · cases d with
      | many ds =>
        have : ∀ x : {x // x ∈ ds}, seval G e x.1 = eval (lower G) ⟨r, path ++ [0]⟩ x.1 := by
          intro x
          have := List.sizeOf_lt_of_mem x.2
          simp at hd
          exact (ih _ (by omega) _ _ hc w).2
        simp [seval, eval, h, this]
      | _ => simp [seval, eval, h]
  | ref o r' =>
    have h := sh (t := .ref o ⟨r', []⟩) (by simp [lowerExpr])
    cases he : G.lookup r' with
    | none =>
      have hn : (lower G).shape ⟨r', []⟩ = none := by
        by_contra hne
        obtain ⟨t, ht⟩ := Option.ne_none_iff_exists'.mp hne
        have := lookup_of_mem ((shape_iff hwf _ _).mp ht)
        simp [he] at this
      refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
      · cases hv; simp_all
      · cases hv <;> simp_all
        exact absurd (by assumption) (no_shape hn _ _).1
      · cases d with
        | one d => simp [seval, eval, h, he, (no_shape (kind := kind) hn d []).2]
        | _ => simp [seval, eval, h]
    | some e =>
      have hc := at_root he
      refine ⟨⟨fun hv => ?_, fun hv => ?_⟩, ?_⟩
      · cases hv with
        | ref hl hv =>
          rw [he] at hl
          cases hl
          exact .ref h ((ih _ (by simp at hd; omega) _ _ hc _).1.mp hv)
      · cases hv <;> simp_all
        exact .ref he ((ih _ (by omega) _ _ hc _).1.mpr (by assumption))
      · cases d with
        | one d => simp [seval, eval, h, he, (ih d (by simp at hd; omega) _ _ hc w).2]
        | _ => simp [seval, eval, h]

theorem G2_lower_holds : G2_lower := by
  intro T K V _ G hn kind r e he d w
  exact lower_at G (G3_lower_wf_holds G hn).1 kind _ d (le_refl _) _ _ (at_root he) w

end Heald
