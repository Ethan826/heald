import Heald.Theorems.Lowering

namespace Heald

/-- A rule of the Mathlib grammar comes from one lowered node. -/
private theorem mem_rules {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {r : ContextFreeRule K NodeId} :
    r ∈ (toCFG g).rules ↔ ∃ p ∈ g.nodes, r ∈ Shape.rules p.1 p.2 := by
  show r ∈ g.nodes.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅ ↔ _
  induction g.nodes with
  | nil => simp
  | cons p ps ih => simp [ih]

/-- The node a shape is found at is listed with that shape. -/
private theorem mem_of_shape {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {s : Shape T K V} (h : g.shape n = some s) : (n, s) ∈ g.nodes := by
  simp only [Lowered.shape, Option.map_eq_some_iff] at h
  obtain ⟨⟨m, t⟩, hf, rfl⟩ := h
  have hm := List.find?_some hf
  simp only [decide_eq_true_eq] at hm
  subst hm
  exact List.mem_of_find?_eq_some hf

/-- In a well-formed lowered form, a listed node has its listed shape. -/
private theorem shape_of_mem {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} {s : Shape T K V} (h : (n, s) ∈ g.nodes) : g.shape n = some s := by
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

/-- The rule of a node's shape is a rule of the Mathlib grammar. -/
private theorem rule_mem {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {s : Shape T K V} (h : g.shape n = some s)
    {r : ContextFreeRule K NodeId} (hr : r ∈ Shape.rules n s) : r ∈ (toCFG g).rules :=
  mem_rules.mpr ⟨(n, s), mem_of_shape h, hr⟩

/-- One step from a node to the output of one of its rules. -/
private theorem rule_step {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {s : Shape T K V} (h : g.shape n = some s) {out : List (Symbol K NodeId)}
    (hr : (⟨n, out⟩ : ContextFreeRule K NodeId) ∈ Shape.rules n s) :
    (toCFG g).Derives [Symbol.nonterminal n] out :=
  ContextFreeGrammar.Produces.single ⟨_, rule_mem h hr, ContextFreeRule.Rewrites.input_output⟩

/-- Two derivations side by side. -/
private theorem derives_append {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {a b c d : List (Symbol K NodeId)}
    (h₁ : (toCFG g).Derives a b) (h₂ : (toCFG g).Derives c d) :
    (toCFG g).Derives (a ++ c) (b ++ d) :=
  (h₁.append_right c).trans (h₂.append_left b)

/-- The forward direction of G1: a tree gives a Mathlib derivation. -/
private theorem derives_of_valid {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {kind : T → K} {n : NodeId} {d : Tree T} {w : List T} (h : Valid g kind n d w) :
    DerivesK g n (w.map kind) := by
  unfold DerivesK
  induction h with
  | term hs hk => exact rule_step hs (Finset.mem_image.mpr ⟨_, hk, rfl⟩)
  | pure hs => exact rule_step hs (Finset.mem_singleton_self _)
  | map hs _ ih => exact (rule_step hs (Finset.mem_singleton_self _)).trans ih
  | label hs _ ih => exact (rule_step hs (Finset.mem_singleton_self _)).trans ih
  | ref hs _ ih => exact (rule_step hs (Finset.mem_singleton_self _)).trans ih
  | seq hs _ _ ih₁ ih₂ =>
    refine (rule_step hs (Finset.mem_singleton_self _)).trans ?_
    rw [List.map_append, List.map_append]
    exact derives_append ih₁ ih₂
  | alt hs hi _ ih =>
    exact (rule_step hs (List.mem_toFinset.mpr
      (List.mem_map.mpr ⟨_, List.mem_of_getElem? hi, rfl⟩))).trans ih
  | stop hs => exact rule_step hs (Finset.mem_insert_self _ _)
  | more hs _ _ ih₁ ih₂ =>
    refine (rule_step hs (Finset.mem_insert_of_mem (Finset.mem_singleton_self _))).trans ?_
    rw [List.map_append, List.map_append]
    exact derives_append ih₁ ih₂

/-- Trees for a list of Mathlib symbols, side by side. -/
private inductive Forest {T K V : Type} [DecidableEq K] (g : Lowered T K V) (kind : T → K) :
    List (Symbol K NodeId) → List T → Prop
  | nil : Forest g kind [] []
  | tok {k : K} {t : T} {α : List (Symbol K NodeId)} {w : List T} :
      kind t = k → Forest g kind α w → Forest g kind (.terminal k :: α) (t :: w)
  | node {n : NodeId} {α : List (Symbol K NodeId)} {d : Tree T} {w₁ w₂ : List T} :
      Valid g kind n d w₁ → Forest g kind α w₂ →
        Forest g kind (.nonterminal n :: α) (w₁ ++ w₂)

/-- Trees for two lists side by side are trees for each list. -/
private theorem forest_append {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {kind : T → K} :
    ∀ (α β : List (Symbol K NodeId)) (w : List T),
      Forest g kind (α ++ β) w ↔
        ∃ w₁ w₂, w = w₁ ++ w₂ ∧ Forest g kind α w₁ ∧ Forest g kind β w₂ := by
  intro α
  induction α with
  | nil =>
    intro β w
    exact ⟨fun h => ⟨[], w, rfl, .nil, h⟩, by rintro ⟨_, _, rfl, ⟨⟩, h⟩; exact h⟩
  | cons x α ih =>
    intro β w
    constructor
    · intro h
      cases h with
      | tok hk hf =>
        obtain ⟨w₁, w₂, rfl, h₁, h₂⟩ := (ih _ _).mp hf
        exact ⟨_ :: w₁, w₂, rfl, .tok hk h₁, h₂⟩
      | node hv hf =>
        obtain ⟨w₁, w₂, rfl, h₁, h₂⟩ := (ih _ _).mp hf
        exact ⟨_ ++ w₁, w₂, by simp, .node hv h₁, h₂⟩
    · rintro ⟨w₁, w₂, rfl, h₁, h₂⟩
      cases h₁ with
      | tok hk hf => exact .tok hk ((ih _ _).mpr ⟨_, _, rfl, hf, h₂⟩)
      | node hv hf => simpa using Forest.node hv ((ih _ _).mpr ⟨_, _, rfl, hf, h₂⟩)

/-- The kinds of the tokens have the tokens themselves as trees. -/
private theorem forest_tokens {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {kind : T → K} : ∀ w : List T, Forest g kind ((w.map kind).map Symbol.terminal) w
  | [] => .nil
  | _ :: w => .tok rfl (forest_tokens w)

/-- Trees for one node are a tree at that node. -/
private theorem forest_one {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {kind : T → K} {m : NodeId} {w : List T}
    (h : Forest g kind [Symbol.nonterminal m] w) : ∃ d, Valid g kind m d w := by
  cases h with
  | node hv hf => cases hf; exact ⟨_, by simpa using hv⟩

/-- Trees for two nodes are a tree at each. -/
private theorem forest_two {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {kind : T → K} {a b : NodeId} {w : List T}
    (h : Forest g kind [Symbol.nonterminal a, Symbol.nonterminal b] w) :
    ∃ d₁ d₂ w₁ w₂,
      w = w₁ ++ w₂ ∧ Valid g kind a d₁ w₁ ∧ Valid g kind b d₂ w₂ := by
  cases h with
  | node hv hf =>
    obtain ⟨d₂, hv₂⟩ := forest_one hf
    exact ⟨_, _, _, _, rfl, hv, hv₂⟩

/-- A tree at a repetition node is a list of iterations. -/
private theorem valid_star {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {kind : T → K} {n m : NodeId} {f : List V → V} (hs : g.shape n = some (.star f m))
    {d : Tree T} {w : List T} (h : Valid g kind n d w) : ∃ ds, d = .many ds := by
  cases h <;> simp_all

/-- A rule's output with trees gives a tree at the rule's node. -/
private theorem valid_of_rule {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {kind : T → K} {r : ContextFreeRule K NodeId} (hr : r ∈ (toCFG g).rules)
    {w : List T} (h : Forest g kind r.output w) : ∃ d, Valid g kind r.input d w := by
  obtain ⟨⟨n, s⟩, hp, hrs⟩ := mem_rules.mp hr
  have hs := shape_of_mem hwf hp
  cases s with
  | term c f =>
    obtain ⟨k, hk, rfl⟩ := Finset.mem_image.mp hrs
    cases h with
    | tok hk' hf => cases hf; subst hk'; exact ⟨_, .term hs hk⟩
  | pure v =>
    simp only [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    cases h; exact ⟨_, .pure hs⟩
  | map f m =>
    simp only [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    obtain ⟨d, hv⟩ := forest_one h; exact ⟨_, .map hs hv⟩
  | label l m =>
    simp only [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    obtain ⟨d, hv⟩ := forest_one h; exact ⟨_, .label hs hv⟩
  | ref o m =>
    simp only [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    obtain ⟨d, hv⟩ := forest_one h; exact ⟨_, .ref hs hv⟩
  | seq f a b =>
    simp only [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    obtain ⟨d₁, d₂, w₁, w₂, rfl, h₁, h₂⟩ := forest_two h
    exact ⟨_, .seq hs h₁ h₂⟩
  | alt ms =>
    simp only [Shape.rules, List.mem_toFinset, List.mem_map] at hrs
    obtain ⟨m, hm, rfl⟩ := hrs
    obtain ⟨i, hi⟩ := List.mem_iff_getElem?.mp hm
    obtain ⟨d, hv⟩ := forest_one h
    exact ⟨_, .alt hs hi hv⟩
  | star f m =>
    simp only [Shape.rules, Finset.mem_insert, Finset.mem_singleton] at hrs
    rcases hrs with rfl | rfl
    · cases h; exact ⟨_, .stop hs⟩
    · obtain ⟨d₁, d₂, w₁, w₂, rfl, h₁, h₂⟩ := forest_two h
      obtain ⟨ds, rfl⟩ := valid_star hs h₂
      exact ⟨_, .more hs h₁ h₂⟩

/-- One step back: trees for the result of a step give trees before it. -/
private theorem forest_back {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {kind : T → K} {α β : List (Symbol K NodeId)} (hp : (toCFG g).Produces α β)
    {w : List T} (h : Forest g kind β w) : Forest g kind α w := by
  obtain ⟨r, hr, hrw⟩ := hp
  obtain ⟨p, q, rfl, rfl⟩ := hrw.exists_parts
  obtain ⟨w₁, w₂, rfl, h₁, h₂⟩ := (forest_append _ _ _).mp h
  obtain ⟨w₃, w₄, rfl, h₃, h₄⟩ := (forest_append _ _ _).mp h₁
  obtain ⟨d, hv⟩ := valid_of_rule hwf hr h₄
  have h₅ : Forest g kind [Symbol.nonterminal r.input] w₄ := by
    have := Forest.node (α := []) hv Forest.nil
    rwa [List.append_nil] at this
  have h₆ := (forest_append _ _ _).mpr ⟨_, _, rfl, h₃, h₅⟩
  exact (forest_append _ _ _).mpr ⟨_, _, rfl, h₆, h₂⟩

/-- Trees for every sentential form that derives the tokens' kinds. -/
private theorem forest_of_derives {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {kind : T → K} {w : List T} :
    ∀ α : List (Symbol K NodeId),
      (toCFG g).Derives α ((w.map kind).map Symbol.terminal) → Forest g kind α w := by
  intro α h
  induction h using Relation.ReflTransGen.head_induction_on with
  | refl => exact forest_tokens w
  | head hp _ ih => exact forest_back hwf hp ih

/-- The backward direction of G1: a Mathlib derivation gives a tree. -/
private theorem valid_of_derives {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {kind : T → K} {n : NodeId} {w : List T}
    (h : DerivesK g n (w.map kind)) : ∃ d, Valid g kind n d w := by
  exact forest_one (forest_of_derives hwf _ h)

theorem G1_bridge_holds : G1_bridge := by
  intro T K V _ g hwf kind n w
  exact ⟨fun ⟨_, hv⟩ => derives_of_valid hv, valid_of_derives hwf⟩

theorem G1_language_holds : G1_language := by
  intro T K V _ g hwf kind w
  rw [ContextFreeGrammar.mem_language_iff]
  exact G1_bridge_holds g hwf kind g.start w

/-- Every kind in a sentential form is the kind of a token, when every class is realized. -/
private def Realizable {T K : Type} (kind : T → K) (α : List (Symbol K NodeId)) : Prop :=
  ∀ k, Symbol.terminal k ∈ α → ∃ t : T, kind t = k

/-- A kind in a rule's output is in the class of a term node. -/
private theorem output_realized {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {kind : T → K} (hr : g.Realized kind) {r : ContextFreeRule K NodeId}
    (hrm : r ∈ (toCFG g).rules) {k : K} (hk : Symbol.terminal k ∈ r.output) :
    ∃ t : T, kind t = k := by
  obtain ⟨⟨n, s⟩, hpm, hrs⟩ := mem_rules.mp hrm
  have hs := shape_of_mem hwf hpm
  cases s with
  | term c f =>
    obtain ⟨k', hk', rfl⟩ := Finset.mem_image.mp hrs
    have := List.mem_singleton.mp hk
    cases this
    exact hr _ _ _ hs _ hk'
  | pure v =>
    rw [Shape.rules, Finset.mem_singleton] at hrs; subst hrs; cases hk
  | map f m =>
    rw [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    cases List.mem_singleton.mp hk
  | label l m =>
    rw [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    cases List.mem_singleton.mp hk
  | ref o m =>
    rw [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    cases List.mem_singleton.mp hk
  | seq f a b =>
    rw [Shape.rules, Finset.mem_singleton] at hrs; subst hrs
    rcases List.mem_cons.mp hk with h | h
    · cases h
    · cases List.mem_singleton.mp h
  | alt ms =>
    rw [Shape.rules, List.mem_toFinset, List.mem_map] at hrs
    obtain ⟨m, _, rfl⟩ := hrs
    cases List.mem_singleton.mp hk
  | star f m =>
    rw [Shape.rules, Finset.mem_insert, Finset.mem_singleton] at hrs
    rcases hrs with rfl | rfl
    · cases hk
    · rcases List.mem_cons.mp hk with h | h
      · cases h
      · cases List.mem_singleton.mp h

/-- One step keeps every kind of a sentential form realized. -/
private theorem realizable_step {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {kind : T → K} (hr : g.Realized kind) {α β : List (Symbol K NodeId)}
    (hp : (toCFG g).Produces α β) (ha : Realizable kind α) : Realizable kind β := by
  obtain ⟨r, hrm, hrw⟩ := hp
  obtain ⟨p, q, rfl, rfl⟩ := hrw.exists_parts
  intro k hk
  rcases List.mem_append.mp hk with hk | hk
  · rcases List.mem_append.mp hk with hk | hk
    · exact ha k (List.mem_append_left _ (List.mem_append_left _ hk))
    · exact output_realized hwf hr hrm hk
  · exact ha k (List.mem_append_right _ hk)

/-- A string of realized kinds is the kinds of some tokens. -/
private theorem tokens_of {T K : Type} {kind : T → K} :
    ∀ u : List K, (∀ k ∈ u, ∃ t : T, kind t = k) → ∃ w : List T, w.map kind = u
  | [], _ => ⟨[], rfl⟩
  | k :: u, h => by
    obtain ⟨t, ht⟩ := h k (by simp)
    obtain ⟨w, hw⟩ := tokens_of u (fun k' hk' => h k' (by simp [hk']))
    exact ⟨t :: w, by simp [ht, hw]⟩

/-- Every kind a node derives is realized. -/
private theorem realizable_of_derives {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {kind : T → K} (hr : g.Realized kind) {n : NodeId} :
    ∀ β : List (Symbol K NodeId),
      (toCFG g).Derives [Symbol.nonterminal n] β → Realizable kind β := by
  intro β h
  induction h with
  | refl => intro k hk; cases List.mem_singleton.mp hk
  | tail _ hp ih => exact realizable_step hwf hr hp ih

theorem G4_lift_holds : G4_lift := by
  intro T K V _ g hwf kind hr n u h
  have hreal := realizable_of_derives hwf hr _ h
  obtain ⟨w, rfl⟩ := tokens_of u (fun k hk => hreal k (List.mem_map.mpr ⟨k, hk, rfl⟩))
  exact ⟨w, rfl, valid_of_derives hwf h⟩

end Heald
