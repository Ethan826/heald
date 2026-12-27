import Heald.Theorems.Bridge

namespace Heald

/-- Stopping early changes nothing: a fixed point stays fixed. -/
private theorem iterate_eq {α : Type} [DecidableEq α] (step : α → α) :
    ∀ (k : Nat) (a : α), iterate step k a = step^[k] a
  | 0, _ => rfl
  | k + 1, a => by
    show (if step a = a then a else iterate step k (step a)) = step^[k] (step a)
    split
    · next h => rw [h, Function.iterate_fixed h]
    · exact iterate_eq step k (step a)

/-- A growing chain of sets of rows, each fixed by the one before, stops
within as many steps as there are rows. -/
private theorem chain_stops {U : Finset NodeId} (S : Nat → Finset NodeId)
    (hU : ∀ j, S j ⊆ U) (hmono : ∀ j, S j ⊆ S (j + 1))
    (hdet : ∀ i j, S i = S j → S (i + 1) = S (j + 1)) :
    S (U.card + 1) = S U.card := by
  by_contra hne
  have hstep : ∀ j ≤ U.card, S j ≠ S (j + 1) := by
    intro j hj he
    have : ∀ i, S (j + i) = S j := by
      intro i
      induction i with
      | zero => rfl
      | succ i ih => rw [← Nat.add_assoc, hdet _ _ ih, ← he]
    apply hne
    have h1 := this (U.card - j)
    have h2 := this (U.card + 1 - j)
    rw [Nat.add_sub_cancel' hj] at h1
    rw [Nat.add_sub_cancel' (Nat.le_succ_of_le hj)] at h2
    rw [h1, h2]
  have hcard : ∀ j ≤ U.card + 1, j ≤ (S j).card := by
    intro j
    induction j with
    | zero => intro _; exact Nat.zero_le _
    | succ j ih =>
      intro hj
      have hlt := Finset.card_lt_card ((hmono j).ssubset_of_ne (hstep j (by omega)))
      have := ih (by omega)
      omega
  have := hcard (U.card + 1) (Nat.le_refl _)
  have := Finset.card_le_card (hU (U.card + 1))
  omega

/-- With distinct ids, a table built row by row gives each row its value. -/
private theorem valueAt_map {T K V α : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (d : α) (f : NodeId × Shape T K V → α) {p : NodeId × Shape T K V} (hp : p ∈ g.nodes) :
    Table.valueAt d (g.nodes.map fun p => (p.1, f p)) p.1 = f p := by
  unfold Table.valueAt
  rw [List.find?_map]
  cases hf : g.nodes.find? ((fun q : NodeId × α => decide (q.1 = p.1)) ∘ fun p => (p.1, f p)) with
  | none =>
    have := List.find?_eq_none.mp hf p hp
    simp at this
  | some q =>
    have hq := List.find?_some hf
    simp only [Function.comp, decide_eq_true_eq] at hq
    have := List.inj_on_of_nodup_map hwf (List.mem_of_find?_eq_some hf) hp hq
    simp [this]

/-- A node with no row reads as the default. -/
private theorem valueAt_absent {T K V α : Type} [DecidableEq K] {g : Lowered T K V}
    (d : α) (f : NodeId × Shape T K V → α) {n : NodeId} (hn : n ∉ g.ids) :
    Table.valueAt d (g.nodes.map fun p => (p.1, f p)) n = d := by
  unfold Table.valueAt
  rw [List.find?_map]
  have : g.nodes.find? ((fun q : NodeId × α => decide (q.1 = n)) ∘ fun p => (p.1, f p)) = none := by
    rw [List.find?_eq_none]
    intro p hp h
    simp only [Function.comp, decide_eq_true_eq] at h
    exact hn (h ▸ List.mem_map_of_mem hp)
  simp [this]

/-- What every table of the analysis satisfies. A round rebuilds each row from
the values the round before gave, and `d` is the value where all start.
`Has b a` reads one fact `b` off an entry `a`: `d` has none, the facts fix an
entry, and a round decides each fact from the same fact alone, and keeps it
when more nodes have it. -/
private def Grows {T K V α β : Type} (d : α) (Has : β → α → Prop)
    (row : (NodeId → α) → NodeId × Shape T K V → α) : Prop :=
  (∀ b, ¬ Has b d) ∧ (∀ x y, (∀ b, Has b x ↔ Has b y) → x = y) ∧
    ∀ b (f f' : NodeId → α), (∀ n, Has b (f n) → Has b (f' n)) →
      ∀ p, Has b (row f p) → Has b (row f' p)

/-- One round. -/
private def roundOf {T K V α : Type} (g : Lowered T K V) (d : α)
    (row : (NodeId → α) → NodeId × Shape T K V → α) (tb : Table α) : Table α :=
  g.nodes.map fun p => (p.1, row (tb.valueAt d) p)

/-- The finished table. -/
private def tableOf {T K V α : Type} [DecidableEq α] (g : Lowered T K V) (d : α)
    (row : (NodeId → α) → NodeId × Shape T K V → α) : Table α :=
  iterate (roundOf g d row) g.rounds (g.blank d)

/-- Before the first round every node reads as the default. -/
private theorem blank_valueAt {T K V α : Type} {g : Lowered T K V} (d : α) (n : NodeId) :
    (g.blank d).valueAt d n = d := by
  unfold Lowered.blank Table.valueAt
  cases h : List.find? (fun p => decide (p.1 = n)) (g.nodes.map fun p => (p.1, d)) with
  | none => rfl
  | some q =>
    obtain ⟨p, _, rfl⟩ := List.mem_map.mp (List.mem_of_find?_eq_some h)
    rfl

/-- After `L` rounds nothing changes. -/
private theorem fixed {T K V α β : Type} [DecidableEq K] [DecidableEq α] {g : Lowered T K V} {d : α}
    {Has : β → α → Prop} {row : (NodeId → α) → NodeId × Shape T K V → α}
    (R : Grows d Has row) (hwf : g.WF) :
    roundOf g d row ((roundOf g d row)^[g.nodes.length] (g.blank d)) =
      (roundOf g d row)^[g.nodes.length] (g.blank d) := by
  classical
  set t : Nat → Table α := fun j => (roundOf g d row)^[j] (g.blank d) with ht
  have hsucc : ∀ j, t (j + 1) = roundOf g d row (t j) := fun j => Function.iterate_succ_apply' _ _ _
  have hval : ∀ j, ∀ p ∈ g.nodes, (t (j + 1)).valueAt d p.1 = row ((t j).valueAt d) p := by
    intro j p hp; rw [hsucc]; exact valueAt_map hwf _ _ hp
  have habs : ∀ j n, n ∉ g.ids → (t j).valueAt d n = d := by
    intro j n hn
    cases j with
    | zero => exact blank_valueAt _ _
    | succ j => rw [hsucc]; exact valueAt_absent _ _ hn
  have hgrow : ∀ b j n, Has b ((t j).valueAt d n) → Has b ((t (j + 1)).valueAt d n) := by
    intro b j
    induction j with
    | zero =>
      intro n h
      rw [show t 0 = g.blank d from rfl, blank_valueAt] at h
      exact absurd h (R.1 b)
    | succ j ih =>
      intro n h
      by_cases hn : n ∈ g.ids
      · obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
        rw [hval _ p hp] at h ⊢
        exact R.2.2 b _ _ ih p h
      · rw [habs _ n hn] at h; exact absurd h (R.1 b)
  have hfix : ∀ b n, Has b ((t (g.nodes.length + 1)).valueAt d n) ↔
      Has b ((t g.nodes.length).valueAt d n) := by
    intro b n
    let S : Nat → Finset NodeId := fun j => g.ids.toFinset.filter fun n => Has b ((t j).valueAt d n)
    have hin : ∀ j n, n ∈ S j ↔ Has b ((t j).valueAt d n) := by
      intro j n
      simp only [S, Finset.mem_filter, List.mem_toFinset, and_iff_right_iff_imp]
      intro h; by_contra hn; rw [habs _ n hn] at h; exact R.1 b h
    have hc : g.ids.toFinset.card = g.nodes.length := by
      rw [List.toFinset_card_of_nodup hwf]; simp [Lowered.ids]
    have := chain_stops (U := g.ids.toFinset) S
      (fun j => Finset.filter_subset _ _)
      (fun j n h => (hin _ _).mpr (hgrow b j n ((hin _ _).mp h)))
      (by
        intro i j hij
        have key : ∀ i j, S i = S j → ∀ n, n ∈ S (i + 1) → n ∈ S (j + 1) := by
          intro i j hij n h
          have hn : n ∈ g.ids := List.mem_toFinset.mp (Finset.mem_filter.mp h).1
          obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
          rw [hin, hval _ p hp] at h ⊢
          exact R.2.2 b _ _ (fun m hm => (hin _ _).mp (hij ▸ (hin _ _).mpr hm)) p h
        exact Finset.Subset.antisymm (key i j hij) (key j i hij.symm))
    rw [hc] at this
    rw [← hin, ← hin, this]
  show roundOf g d row (t g.nodes.length) = t g.nodes.length
  cases hl : g.nodes.length with
  | zero =>
    have : g.nodes = [] := List.length_eq_zero_iff.mp hl
    simp [ht, roundOf, Lowered.blank, this]
  | succ l =>
    rw [hsucc l]
    unfold roundOf
    apply List.map_congr_left
    intro p hp
    have e1 := hval (l + 1) p hp
    have e2 := hval l p hp
    show (p.1, row ((roundOf g d row (t l)).valueAt d) p) = _
    rw [← hsucc l, ← e1, ← e2]
    congr 1
    apply R.2.1
    intro b
    have := hfix b p.1
    rwa [hl] at this

/-- The finished table is the one after `L` rounds. -/
private theorem table_eq {T K V α β : Type} [DecidableEq K] [DecidableEq α] {g : Lowered T K V} {d : α}
    {Has : β → α → Prop} {row : (NodeId → α) → NodeId × Shape T K V → α}
    (R : Grows d Has row) (hwf : g.WF) :
    (tableOf g d row) = (roundOf g d row)^[g.nodes.length] (g.blank d) := by
  unfold tableOf Lowered.rounds
  rw [iterate_eq, Function.iterate_succ_apply', fixed R hwf]

/-- Each row of the finished table is rebuilt from the table itself. -/
private theorem row_eq {T K V α β : Type} [DecidableEq K] [DecidableEq α] {g : Lowered T K V} {d : α}
    {Has : β → α → Prop} {row : (NodeId → α) → NodeId × Shape T K V → α}
    (R : Grows d Has row) (hwf : g.WF) {p : NodeId × Shape T K V} (hp : p ∈ g.nodes) :
    (tableOf g d row).valueAt d p.1 = row ((tableOf g d row).valueAt d) p := by
  conv_lhs => rw [table_eq R hwf, ← fixed R hwf, ← table_eq R hwf]
  exact valueAt_map hwf _ _ hp

/-- The finished table holds no more than any reading that the rows preserve. -/
private theorem least {T K V α β : Type} [DecidableEq K] [DecidableEq α] {g : Lowered T K V} {d : α}
    {Has : β → α → Prop} {row : (NodeId → α) → NodeId × Shape T K V → α}
    (R : Grows d Has row) (hwf : g.WF) (b : β) (Q : NodeId → Prop)
    (hQ : ∀ f : NodeId → α, (∀ n, Has b (f n) → Q n) →
      ∀ p ∈ g.nodes, Has b (row f p) → Q p.1) :
    ∀ n, Has b ((tableOf g d row).valueAt d n) → Q n := by
  rw [table_eq R hwf]
  generalize g.nodes.length = j
  induction j with
  | zero =>
    intro n h
    rw [Function.iterate_zero, id, blank_valueAt] at h
    exact absurd h (R.1 b)
  | succ j ih =>
    intro n h
    rw [Function.iterate_succ_apply'] at h
    by_cases hn : n ∈ g.ids
    · obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
      rw [roundOf, valueAt_map hwf _ _ hp] at h
      exact hQ _ ih p hp h
    · rw [roundOf, valueAt_absent _ _ hn] at h; exact absurd h (R.1 b)

/-- A shape with each kind as its own token, and no values. -/
private def kindShape {T K V : Type} : Shape T K V → Shape K K Unit
  | .term c _ => .term c fun _ => ()
  | .pure _ => .pure ()
  | .map _ m => .map id m
  | .seq _ a b => .seq (fun _ _ => ()) a b
  | .alt ms => .alt ms
  | .star _ m => .star (fun _ => ()) m
  | .label l m => .label l m
  | .ref o m => .ref o m

/-- The same lowered form with each kind as its own token. -/
private def kindForm {T K V : Type} (g : Lowered T K V) : Lowered K K Unit :=
  ⟨g.nodes.map fun p => (p.1, kindShape p.2), g.start⟩

/-- Mathlib's rules do not change with the tokens and values. -/
private theorem rules_kindForm {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    (toCFG (kindForm g)).rules = (toCFG g).rules := by
  have key : ∀ l : List (NodeId × Shape T K V),
      (l.map fun p => (p.1, kindShape p.2)).foldr
        (fun p acc => Shape.rules p.1 p.2 ∪ acc) (∅ : Finset (ContextFreeRule K NodeId)) =
      l.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅ := by
    intro l
    induction l with
    | nil => rfl
    | cons p ps ih =>
      rw [List.map_cons, List.foldr_cons, List.foldr_cons, ih]
      congr 1
      cases p.2 <;> rfl
  exact key g.nodes

/-- A production comes from one lowered node. -/
private theorem mem_prods {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K} :
    q ∈ g.prods ↔ ∃ p ∈ g.nodes, q ∈ p.2.prods p.1 := by
  simp [Lowered.prods, List.mem_flatMap]

/-- A node's productions start at that node. -/
private theorem lhs_of_mem {T K V : Type} [DecidableEq K] {n : NodeId} {s : Shape T K V}
    {q : Prod K} (h : q ∈ s.prods n) : q.lhs = n := by
  cases s <;> simp only [Shape.prods, List.mem_cons, List.not_mem_nil, or_false,
    List.mem_map] at h
  case alt => obtain ⟨_, _, rfl⟩ := h; rfl
  case star => rcases h with rfl | rfl <;> rfl
  all_goals subst h; rfl

/-- A right-hand side of a lowered form: a class, nothing, one node or two. -/
private inductive Form (K : Type) : List (Sym K) → Prop
  | cls (c : Finset K) : Form K [.terminal c]
  | nil : Form K []
  | one (m : NodeId) : Form K [.nonterminal m]
  | two (a b : NodeId) : Form K [.nonterminal a, .nonterminal b]

/-- Every production has one of the four forms. -/
private theorem form_of_mem {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (h : q ∈ g.prods) : Form K q.rhs := by
  obtain ⟨⟨n, s⟩, _, h⟩ := mem_prods.mp h
  cases s <;> simp only [Shape.prods, List.mem_cons, List.not_mem_nil, or_false,
    List.mem_map] at h
  case alt => obtain ⟨_, _, rfl⟩ := h; exact .one _
  case star => rcases h with rfl | rfl; exacts [.nil, .two _ _]
  case term => subst h; exact .cls _
  case pure => subst h; exact .nil
  case seq => subst h; exact .two _ _
  all_goals subst h; exact .one _

/-- The strings of kinds a node derives, by productions. -/
private inductive Word {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    NodeId → List K → Prop
  | cls {q : Prod K} {c : Finset K} {k : K} :
      q ∈ g.prods → q.rhs = [.terminal c] → k ∈ c → Word g q.lhs [k]
  | nil {q : Prod K} : q ∈ g.prods → q.rhs = [] → Word g q.lhs []
  | one {q : Prod K} {m : NodeId} {u : List K} :
      q ∈ g.prods → q.rhs = [.nonterminal m] → Word g m u → Word g q.lhs u
  | two {q : Prod K} {a b : NodeId} {u v : List K} :
      q ∈ g.prods → q.rhs = [.nonterminal a, .nonterminal b] →
      Word g a u → Word g b v → Word g q.lhs (u ++ v)

/-- A production without a class is a rule, and a class gives one rule a kind. -/
private theorem rule_of_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (hq : q ∈ g.prods) {out : List (Symbol K NodeId)}
    (h : (∃ c, ∃ k ∈ c, q.rhs = [.terminal c] ∧ out = [.terminal k]) ∨
      (q.rhs = [] ∧ out = []) ∨
      (∃ m, q.rhs = [.nonterminal m] ∧ out = [.nonterminal m]) ∨
      ∃ a b, q.rhs = [.nonterminal a, .nonterminal b] ∧ out = [.nonterminal a, .nonterminal b]) :
    (⟨q.lhs, out⟩ : ContextFreeRule K NodeId) ∈ (toCFG g).rules := by
  have key : ∀ l : List (NodeId × Shape T K V), (∃ p ∈ l, q ∈ p.2.prods p.1) →
      (⟨q.lhs, out⟩ : ContextFreeRule K NodeId) ∈
        l.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅ := by
    intro l
    induction l with
    | nil => rintro ⟨_, h, _⟩; cases h
    | cons p ps ih =>
      rintro ⟨p', hp', hq'⟩
      simp only [List.foldr_cons, Finset.mem_union]
      rcases List.mem_cons.mp hp' with rfl | hp'
      · left
        obtain ⟨n, s⟩ := p'
        cases s <;> simp only [Shape.prods, List.mem_cons, List.not_mem_nil, or_false,
          List.mem_map] at hq'
        case alt =>
          obtain ⟨⟨m, i⟩, hm, rfl⟩ := hq'
          simp at h; subst h
          simp only [Shape.rules, List.mem_toFinset, List.mem_map]
          exact ⟨m, (List.mem_zipIdx' hm).2 ▸ List.getElem_mem _, rfl⟩
        case star => rcases hq' with rfl | rfl <;> simp at h <;> subst h <;> simp [Shape.rules]
        case term =>
          subst hq'; simp at h; obtain ⟨k, hk, rfl⟩ := h
          simp only [Shape.rules, Finset.mem_image]; exact ⟨k, hk, rfl⟩
        all_goals subst hq'; simp at h; subst h; simp [Shape.rules]
      · right; exact ih ⟨p', hp', hq'⟩
  exact key g.nodes (mem_prods.mp hq)

/-- One step by one rule. -/
private theorem step_of_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {out : List (Symbol K NodeId)}
    (h : (⟨n, out⟩ : ContextFreeRule K NodeId) ∈ (toCFG g).rules) :
    (toCFG g).Derives [Symbol.nonterminal n] out :=
  ContextFreeGrammar.Produces.single ⟨_, h, ContextFreeRule.Rewrites.input_output⟩

/-- A string derived by productions is derived in Mathlib's sense. -/
private theorem derives_of_word {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {u : List K} (h : Word g n u) : DerivesK g n u := by
  unfold DerivesK
  induction h with
  | cls hq hr hk => exact step_of_prod (rule_of_prod hq (.inl ⟨_, _, hk, hr, rfl⟩))
  | nil hq hr => exact step_of_prod (rule_of_prod hq (.inr (.inl ⟨hr, rfl⟩)))
  | one hq hr _ ih =>
    exact (step_of_prod (rule_of_prod hq (.inr (.inr (.inl ⟨_, hr, rfl⟩))))).trans ih
  | @two q a b u v hq hr _ _ ih₁ ih₂ =>
    refine (step_of_prod (rule_of_prod hq (.inr (.inr (.inr ⟨_, _, hr, rfl⟩))))).trans ?_
    rw [List.map_append]
    exact (ih₁.append_right [.nonterminal b]).trans (ih₂.append_left _)

/-- A shape found in the kind form is that of a listed node. -/
private theorem prod_of_shape {T K V : Type} [DecidableEq K] {g : Lowered T K V} {n : NodeId}
    {s : Shape K K Unit} (h : (kindForm g).shape n = some s) :
    ∃ s' : Shape T K V, kindShape s' = s ∧ (n, s') ∈ g.nodes := by
  simp only [Lowered.shape, kindForm, List.find?_map, Option.map_map,
    Option.map_eq_some_iff] at h
  obtain ⟨⟨m, s'⟩, hf, rfl⟩ := h
  have hm := List.find?_some hf
  simp only [Function.comp, decide_eq_true_eq] at hm
  subst hm
  exact ⟨s', rfl, List.mem_of_find?_eq_some hf⟩

/-- A tree of the kind form gives a derivation by productions. -/
private theorem word_of_valid {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {d : Tree K} {w : List K} (h : Valid (kindForm g) id n d w) : Word g n w := by
  induction h with
  | term hs hk =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    obtain rfl := he
    exact Word.cls (q := ⟨_, 0, _⟩) (mem_prods.mpr ⟨_, hm, by simp [Shape.prods]⟩) rfl hk
  | pure hs =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    exact Word.nil (q := ⟨_, 0, _⟩) (mem_prods.mpr ⟨_, hm, by simp [Shape.prods]⟩) rfl
  | seq hs _ _ ih₁ ih₂ =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    obtain ⟨rfl, rfl⟩ := he
    exact Word.two (q := ⟨_, 0, _⟩) (mem_prods.mpr ⟨_, hm, by simp [Shape.prods]⟩) rfl ih₁ ih₂
  | alt hs hi _ ih =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    subst he
    exact Word.one (q := ⟨_, _, _⟩) (mem_prods.mpr ⟨_, hm, by
      simp only [Shape.prods, List.mem_map]
      exact ⟨(_, _), List.mk_mem_zipIdx_iff_getElem?.mpr hi, rfl⟩⟩) rfl ih
  | stop hs =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    exact Word.nil (q := ⟨_, 0, _⟩) (mem_prods.mpr ⟨_, hm, by simp [Shape.prods]⟩) rfl
  | more hs _ _ ih₁ ih₂ =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    subst he
    exact Word.two (q := ⟨_, 1, _⟩) (mem_prods.mpr ⟨_, hm, by simp [Shape.prods]⟩) rfl ih₁ ih₂
  | map hs _ ih | label hs _ ih | ref hs _ ih =>
    obtain ⟨s, he, hm⟩ := prod_of_shape hs
    cases s <;> simp [kindShape] at he
    obtain ⟨_, rfl⟩ := he
    exact Word.one (q := ⟨_, 0, _⟩) (mem_prods.mpr ⟨_, hm, by simp [Shape.prods]⟩) rfl ih

/-- In a well-formed form the two ways to derive a string agree. -/
private theorem word_iff {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} {u : List K} : DerivesK g n u ↔ Word g n u := by
  refine ⟨fun h => ?_, derives_of_word⟩
  have hwf' : (kindForm g).WF := by
    simpa [Lowered.WF, Lowered.ids, kindForm, Function.comp_def] using hwf
  have h' : DerivesK (kindForm g) n (u.map id) := by
    rw [List.map_id]
    show (⟨NodeId, g.start, (toCFG (kindForm g)).rules⟩ : ContextFreeGrammar K).Derives _ _
    rw [rules_kindForm]
    exact h
  obtain ⟨d, hd⟩ := (G1_bridge_holds (kindForm g) hwf' id n u).mpr h'
  exact word_of_valid hd

/-- A yes-or-no table grows when a round keeps every yes. -/
private theorem grows_bool {T K V : Type}
    {row : (NodeId → Bool) → NodeId × Shape T K V → Bool}
    (hm : ∀ f f' : NodeId → Bool, (∀ n, f n = true → f' n = true) →
      ∀ p, row f p = true → row f' p = true) :
    Grows false (fun (_ : Unit) a => a = true) row :=
  ⟨fun _ => by simp, fun x y h => by have := h (); cases x <;> cases y <;> simp_all,
    fun _ => hm⟩

/-- A right-hand side passes when each symbol is a node that passes. -/
private theorem seqNullable_iff {K : Type} {N : NodeId → Bool} {α : List (Sym K)} :
    seqNullable N α = true ↔ ∀ x ∈ α, ∃ m, x = .nonterminal m ∧ N m = true := by
  induction α with
  | nil => simp [seqNullable]
  | cons x α ih => cases x <;> simp [seqNullable, ih]

/-- A right-hand side passes when each class has a member and each node passes. -/
private theorem seqProductive_iff {K : Type} [DecidableEq K] {P : NodeId → Bool}
    {α : List (Sym K)} : seqProductive P α = true ↔
      ∀ x ∈ α, (∃ c : Finset K, x = .terminal c ∧ c.Nonempty) ∨
        ∃ m, x = .nonterminal m ∧ P m = true := by
  induction α with
  | nil => simp [seqProductive]
  | cons x α ih => cases x <;> simp [seqProductive, ih]

/-- One row of the nullable table. -/
private def nullableRow {T K V : Type} [DecidableEq K]
    (f : NodeId → Bool) (p : NodeId × Shape T K V) : Bool :=
  (p.2.prods p.1).any fun q => seqNullable f q.rhs

/-- The nullable rows grow. -/
private theorem nullable_grows {T K V : Type} [DecidableEq K] :
    Grows false (fun (_ : Unit) a => a = true) (nullableRow (T := T) (K := K) (V := V)) :=
  grows_bool (by
    unfold nullableRow
    intro f f' h p
    simp only [List.any_eq_true]
    rintro ⟨q, hq, hs⟩
    refine ⟨q, hq, seqNullable_iff.mpr fun x hx => ?_⟩
    obtain ⟨m, rfl, hm⟩ := seqNullable_iff.mp hs x hx
    exact ⟨m, rfl, h m hm⟩)

/-- One row of the productive table. -/
private def productiveRow {T K V : Type} [DecidableEq K]
    (f : NodeId → Bool) (p : NodeId × Shape T K V) : Bool :=
  (p.2.prods p.1).any fun q => seqProductive f q.rhs

/-- The productive rows grow. -/
private theorem productive_grows {T K V : Type} [DecidableEq K] :
    Grows false (fun (_ : Unit) a => a = true) (productiveRow (T := T) (K := K) (V := V)) :=
  grows_bool (by
    unfold productiveRow
    intro f f' h p
    simp only [List.any_eq_true]
    rintro ⟨q, hq, hs⟩
    refine ⟨q, hq, seqProductive_iff.mpr fun x hx => ?_⟩
    rcases seqProductive_iff.mp hs x hx with hc | ⟨m, rfl, hm⟩
    exacts [.inl hc, .inr ⟨m, rfl, h m hm⟩])

/-- `nullable` reads the finished table of these rows. -/
private theorem nullable_eq {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    nullable g n = (tableOf g false (nullableRow (T := T) (V := V))).valueAt false n := rfl

/-- `productive` reads the finished table of these rows. -/
private theorem productive_eq {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    productive g n = (tableOf g false (productiveRow (T := T) (V := V))).valueAt false n := rfl

/-- One production with a nullable right-hand side makes its node nullable. -/
private theorem nullable_of_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {q : Prod K} (hq : q ∈ g.prods)
    (h : seqNullable (nullable g) q.rhs = true) : nullable g q.lhs = true := by
  obtain ⟨p, hp, hqp⟩ := mem_prods.mp hq
  rw [lhs_of_mem hqp, nullable_eq, row_eq nullable_grows hwf hp]
  exact List.any_eq_true.mpr ⟨q, hqp, h⟩

/-- One production with a productive right-hand side makes its node productive. -/
private theorem productive_of_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {q : Prod K} (hq : q ∈ g.prods)
    (h : seqProductive (productive g) q.rhs = true) : productive g q.lhs = true := by
  obtain ⟨p, hp, hqp⟩ := mem_prods.mp hq
  rw [lhs_of_mem hqp, productive_eq, row_eq productive_grows hwf hp]
  exact List.any_eq_true.mpr ⟨q, hqp, h⟩

/-- `nullable` finds the nodes that derive the empty string. -/
private theorem nullable_iff {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (n : NodeId) : nullable g n = true ↔ Word g n [] := by
  constructor
  · refine least nullable_grows hwf () (fun n => Word g n []) ?_ n
    intro f hf p hp h
    obtain ⟨q, hqp, hs⟩ := List.any_eq_true.mp h
    have hq : q ∈ g.prods := mem_prods.mpr ⟨p, hp, hqp⟩
    rw [← lhs_of_mem hqp]
    have hs := seqNullable_iff.mp hs
    generalize hr : q.rhs = α at hs
    have hform := form_of_mem hq
    rw [hr] at hform
    cases hform with
    | cls c => obtain ⟨m, hm, _⟩ := hs _ (List.mem_singleton_self _); cases hm
    | nil => exact .nil hq hr
    | one m =>
      obtain ⟨_, hm, h⟩ := hs _ (List.mem_singleton_self _); cases hm
      exact .one hq hr (hf _ h)
    | two a b =>
      obtain ⟨_, ha, h₁⟩ := hs (.nonterminal a) (by simp); cases ha
      obtain ⟨_, hb, h₂⟩ := hs (.nonterminal b) (by simp); cases hb
      exact Word.two (u := []) (v := []) hq hr (hf _ h₁) (hf _ h₂)
  · intro h
    generalize hu : ([] : List K) = u at h
    induction h with
    | cls => cases hu
    | nil hq hr => exact nullable_of_prod hwf hq (by rw [hr]; rfl)
    | one hq hr _ ih =>
      exact nullable_of_prod hwf hq (by rw [hr]; simp [seqNullable, ih hu])
    | two hq hr _ _ ih₁ ih₂ =>
      obtain ⟨h₁, h₂⟩ := List.append_eq_nil_iff.mp hu.symm
      exact nullable_of_prod hwf hq (by rw [hr]; simp [seqNullable, ih₁ h₁.symm, ih₂ h₂.symm])

theorem A1_nullable_holds : A1_nullable := by
  intro T K V _ g hwf n
  exact (nullable_iff hwf n).trans (word_iff hwf).symm

theorem A2_productive_holds : A2_productive := by
  intro T K V _ g hwf n
  have hspec : ProductiveSpec g n ↔ ∃ u, Word g n u := exists_congr fun _ => word_iff hwf
  rw [hspec]
  clear hspec
  constructor
  · refine least productive_grows hwf () (fun n => ∃ u, Word g n u) ?_ n
    intro f hf p hp h
    obtain ⟨q, hqp, hs⟩ := List.any_eq_true.mp h
    have hq : q ∈ g.prods := mem_prods.mpr ⟨p, hp, hqp⟩
    rw [← lhs_of_mem hqp]
    have hs := seqProductive_iff.mp hs
    generalize hr : q.rhs = α at hs
    have hform := form_of_mem hq
    rw [hr] at hform
    cases hform with
    | cls c =>
      rcases hs _ (List.mem_singleton_self _) with ⟨_, hc, k, hk⟩ | ⟨_, hm, _⟩
      · cases hc; exact ⟨_, .cls hq hr hk⟩
      · cases hm
    | nil => exact ⟨_, .nil hq hr⟩
    | one m =>
      rcases hs _ (List.mem_singleton_self _) with ⟨_, hc, _⟩ | ⟨_, hm, h⟩
      · cases hc
      · cases hm; obtain ⟨u, hu⟩ := hf _ h; exact ⟨_, .one hq hr hu⟩
    | two a b =>
      rcases hs (.nonterminal a) (by simp) with ⟨_, hc, _⟩ | ⟨_, ha, h₁⟩
      · cases hc
      rcases hs (.nonterminal b) (by simp) with ⟨_, hc, _⟩ | ⟨_, hb, h₂⟩
      · cases hc
      cases ha; cases hb
      obtain ⟨u, hu⟩ := hf _ h₁; obtain ⟨v, hv⟩ := hf _ h₂
      exact ⟨_, .two hq hr hu hv⟩
  · rintro ⟨u, h⟩
    induction h with
    | cls hq hr hk =>
      exact productive_of_prod hwf hq (by rw [hr]; simpa [seqProductive] using ⟨_, hk⟩)
    | nil hq hr => exact productive_of_prod hwf hq (by rw [hr]; rfl)
    | one hq hr _ ih => exact productive_of_prod hwf hq (by rw [hr]; simp [seqProductive, ih])
    | two hq hr _ _ ih₁ ih₂ =>
      exact productive_of_prod hwf hq (by rw [hr]; simp [seqProductive, ih₁, ih₂])

/-- The table's test finds the nodes that a right-hand side names. -/
private theorem names_iff {K : Type} {α : List (Sym K)} {n : NodeId} :
    (α.any fun x => Sym.node? x == some n) = true ↔ Symbol.nonterminal n ∈ α := by
  simp only [List.any_eq_true, beq_iff_eq]
  constructor
  · rintro ⟨x, hx, h⟩
    cases x <;> simp [Sym.node?] at h
    subst h; exact hx
  · exact fun h => ⟨_, h, rfl⟩

/-- One row of the reachable table. -/
private def reachableRow {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (f : NodeId → Bool) (p : NodeId × Shape T K V) : Bool :=
  decide (p.1 = g.start) || g.prods.any fun q =>
      f q.lhs && q.rhs.any fun x => Sym.node? x == some p.1

/-- The reachable rows grow. -/
private theorem reachable_grows {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    Grows false (fun (_ : Unit) a => a = true) (reachableRow g) :=
  grows_bool (by
    unfold reachableRow
    intro f f' h p
    simp only [Bool.or_eq_true, List.any_eq_true (l := g.prods), Bool.and_eq_true]
    rintro (hs | ⟨q, hq, hl, hr⟩)
    exacts [.inl hs, .inr ⟨q, hq, h _ hl, hr⟩])

/-- `reachable` reads the finished table of these rows. -/
private theorem reachable_eq {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    reachable g n = (tableOf g false (reachableRow g)).valueAt false n := rfl

/-- The start, and what a reachable node's productions name, are reachable. -/
private theorem reachable_row {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {n : NodeId} (hn : n ∈ g.ids)
    (h : n = g.start ∨ ∃ q ∈ g.prods, reachable g q.lhs = true ∧ Symbol.nonterminal n ∈ q.rhs) :
    reachable g n = true := by
  obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
  rw [reachable_eq, row_eq (reachable_grows g) hwf hp]
  show (decide (p.1 = g.start) || g.prods.any fun q =>
      reachable g q.lhs && q.rhs.any fun x => Sym.node? x == some p.1) = true
  simp only [Bool.or_eq_true, decide_eq_true_eq, List.any_eq_true (l := g.prods),
    Bool.and_eq_true, names_iff]
  exact h

/-- A production carries reachability in Mathlib's sense to the nodes it names. -/
private theorem reach_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (hq : q ∈ g.prods) {m : NodeId} (hm : Symbol.nonterminal m ∈ q.rhs)
    (h : ReachableSpec g q.lhs) : ReachableSpec g m := by
  obtain ⟨α, β, h⟩ := h
  have go : ∀ {l r : List (Symbol K NodeId)},
      (⟨q.lhs, l ++ .nonterminal m :: r⟩ : ContextFreeRule K NodeId) ∈ (toCFG g).rules →
      ReachableSpec g m := by
    intro l r hr
    refine ⟨α ++ l, r ++ β, h.trans ?_⟩
    have := ((step_of_prod hr).append_left α).append_right β
    have e₁ : α ++ Symbol.nonterminal q.lhs :: β = α ++ [Symbol.nonterminal q.lhs] ++ β := by
      simp
    have e₂ : α ++ l ++ Symbol.nonterminal m :: (r ++ β) =
        α ++ (l ++ Symbol.nonterminal m :: r) ++ β := by simp
    exact (congrArg₂ (toCFG g).Derives e₁ e₂).mpr this
  have hform := form_of_mem hq
  generalize hr : q.rhs = γ at hm hform
  cases hform with
  | cls c => simp at hm
  | nil => simp at hm
  | one a =>
    simp at hm; subst hm
    exact go (l := []) (r := []) (rule_of_prod hq (.inr (.inr (.inl ⟨_, hr, rfl⟩))))
  | two a b =>
    have hrule := rule_of_prod hq (.inr (.inr (.inr ⟨_, _, hr, rfl⟩)))
    simp at hm
    rcases hm with rfl | rfl
    · exact go (l := []) (r := [.nonterminal b]) hrule
    · exact go (l := [.nonterminal a]) (r := []) hrule

/-- A node that a rule writes is named by a production of the same node. -/
private theorem prod_of_rule {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {r : ContextFreeRule K NodeId} (hr : r ∈ (toCFG g).rules) {m : NodeId}
    (hm : Symbol.nonterminal m ∈ r.output) :
    ∃ q ∈ g.prods, q.lhs = r.input ∧ Symbol.nonterminal m ∈ q.rhs := by
  have key : ∀ l : List (NodeId × Shape T K V),
      r ∈ l.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅ →
      ∃ p ∈ l, r ∈ Shape.rules p.1 p.2 := by
    intro l
    induction l with
    | nil => intro h; simp at h
    | cons p ps ih =>
      intro h
      rcases Finset.mem_union.mp h with h | h
      · exact ⟨p, List.mem_cons_self, h⟩
      · obtain ⟨p', hp', h'⟩ := ih h; exact ⟨p', List.mem_cons_of_mem _ hp', h'⟩
  obtain ⟨⟨n, s⟩, hp, h⟩ := key g.nodes hr
  have wrap : ∀ q : Prod K, q ∈ s.prods n → q.lhs = r.input → Symbol.nonterminal m ∈ q.rhs →
      ∃ q ∈ g.prods, q.lhs = r.input ∧ Symbol.nonterminal m ∈ q.rhs :=
    fun q hq hl hm => ⟨q, mem_prods.mpr ⟨_, hp, hq⟩, hl, hm⟩
  cases s <;> simp only [Shape.rules, Finset.mem_image, Finset.mem_singleton,
    Finset.mem_insert, List.mem_toFinset, List.mem_map] at h
  case term => obtain ⟨_, _, rfl⟩ := h; simp at hm
  case pure => subst h; simp at hm
  case alt ms =>
    obtain ⟨a, ha, rfl⟩ := h
    simp at hm; subst hm
    obtain ⟨i, hi, rfl⟩ := List.getElem_of_mem ha
    refine wrap ⟨n, i, [.nonterminal ms[i]]⟩ ?_ rfl (by simp)
    simp only [Shape.prods, List.mem_map]
    exact ⟨(ms[i], i), List.mk_mem_zipIdx_iff_getElem?.mpr (List.getElem?_eq_getElem hi), rfl⟩
  case star f a =>
    rcases h with rfl | rfl
    · simp at hm
    · exact wrap ⟨n, 1, [.nonterminal a, .nonterminal n]⟩ (by simp [Shape.prods]) rfl
        (by simpa using hm)
  case seq f a b =>
    subst h
    exact wrap ⟨n, 0, [.nonterminal a, .nonterminal b]⟩ (by simp [Shape.prods]) rfl
      (by simpa using hm)
  all_goals
    subst h; simp at hm; subst hm
    exact wrap ⟨n, 0, [.nonterminal m]⟩ (by simp [Shape.prods]) rfl (by simp)

theorem A2r_reachable_holds : A2r_reachable := by
  intro T K V _ g hwf hc n
  constructor
  · refine least (reachable_grows g) hwf () (ReachableSpec g) ?_ n
    intro f hf p _ h
    simp only [reachableRow, Bool.or_eq_true, decide_eq_true_eq,
      List.any_eq_true (l := g.prods), Bool.and_eq_true, names_iff] at h
    rcases h with h | ⟨q, hq, hl, hr⟩
    · rw [h]; exact ⟨[], [], ContextFreeGrammar.Derives.refl _⟩
    · exact reach_prod hq hr (hf _ hl)
  · rintro ⟨α, β, h⟩
    have key : ∀ γ : List (Symbol K NodeId),
        (toCFG g).Derives [Symbol.nonterminal g.start] γ →
        ∀ m, Symbol.nonterminal m ∈ γ → reachable g m = true := by
      intro γ h
      induction h with
      | refl =>
        intro m hm
        cases List.mem_singleton.mp hm
        exact reachable_row hwf hc.1 (.inl rfl)
      | tail _ hs ih =>
        intro m hm
        obtain ⟨r, hr, hw⟩ := hs
        obtain ⟨p, q, rfl, rfl⟩ := hw.exists_parts
        have into : ∀ {x}, (x ∈ p ∨ x ∈ [Symbol.nonterminal r.input]) ∨ x ∈ q →
            x ∈ p ++ [Symbol.nonterminal r.input] ++ q := fun h =>
          List.mem_append.mpr (h.imp_left List.mem_append.mpr)
        rcases (List.mem_append.mp hm).imp_left List.mem_append.mp with (hm | hm) | hm
        · exact ih m (into (.inl (.inl hm)))
        · obtain ⟨q', hq', hl, hm'⟩ := prod_of_rule hr hm
          exact reachable_row hwf (hc.2 q' hq' m hm')
            (.inr ⟨q', hq', hl ▸ ih _ (into (.inl (.inr List.mem_cons_self))), hm'⟩)
        · exact ih m (into (.inr hm))
    exact key _ h n (by simp)

/-- A kind is in a row when it is in one production's part. -/
private theorem mem_firstRow {K : Type} [DecidableEq K] {S : List (Sym K) → Finset K}
    {ps : List (Prod K)} {k : K} :
    k ∈ ps.foldr (fun q acc => S q.rhs ∪ acc) ∅ ↔ ∃ q ∈ ps, k ∈ S q.rhs := by
  induction ps with
  | nil => simp
  | cons q ps ih => simp [ih]

/-- A larger FIRST table gives a sequence no fewer kinds. -/
private theorem firstSeq_mono {K : Type} [DecidableEq K] {N : NodeId → Bool}
    {f f' : NodeId → Finset K} {k : K} (h : ∀ n, k ∈ f n → k ∈ f' n) :
    ∀ α : List (Sym K), k ∈ firstSeq N f α → k ∈ firstSeq N f' α
  | [] => id
  | .terminal _ :: _ => id
  | .nonterminal m :: rest => by
    simp only [firstSeq, Finset.mem_union]
    rintro (hm | hr)
    · exact .inl (h m hm)
    · right; split at hr
      · next hN => rw [ite_eq_left hN]; exact firstSeq_mono h rest hr
      · simp at hr

/-- One row of the FIRST table. -/
private def firstRow {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (f : NodeId → Finset K) (p : NodeId × Shape T K V) : Finset K :=
  (p.2.prods p.1).foldr (fun q acc => firstSeq (nullable g) f q.rhs ∪ acc) ∅

/-- The FIRST rows grow, one kind at a time. -/
private theorem first_grows {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    Grows ∅ (fun (k : K) a => k ∈ a) (firstRow g) := by
  refine ⟨fun _ => Finset.notMem_empty _, fun _ _ h => Finset.ext h, fun k f f' h p => ?_⟩
  unfold firstRow
  show k ∈ List.foldr _ _ _ → k ∈ List.foldr _ _ _
  rw [mem_firstRow, mem_firstRow]
  rintro ⟨q, hq, hk⟩; exact ⟨q, hq, firstSeq_mono h _ hk⟩

/-- `first` reads the finished table of these rows. -/
private theorem first_eq {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    first g n = (tableOf g ∅ (firstRow g)).valueAt ∅ n := rfl

/-- What a production's right-hand side can start with, its node can. -/
private theorem first_of_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {q : Prod K} (hq : q ∈ g.prods) {k : K}
    (h : k ∈ firstSeq (nullable g) (first g) q.rhs) : k ∈ first g q.lhs := by
  obtain ⟨p, hp, hqp⟩ := mem_prods.mp hq
  rw [lhs_of_mem hqp, first_eq, row_eq (first_grows g) hwf hp]
  exact mem_firstRow.mpr ⟨q, hqp, h⟩

theorem A3_first_complete_holds : A3_first_complete := by
  rintro T K V _ g hwf n k ⟨u, h⟩
  replace h := (word_iff hwf).mp h
  generalize hw : k :: u = w at h
  induction h generalizing u with
  | cls hq hr hk =>
    cases hw; exact first_of_prod hwf hq (by rw [hr]; exact hk)
  | nil => cases hw
  | one hq hr _ ih =>
    exact first_of_prod hwf hq (by rw [hr]; simp [firstSeq, ih u hw])
  | @two q a b v₁ v₂ hq hr h₁ _ ih₁ ih₂ =>
    refine first_of_prod hwf hq ?_
    rw [hr]
    cases v₁ with
    | nil =>
      have := (nullable_iff hwf a).mpr h₁
      simp [firstSeq, this, ih₂ u hw]
    | cons x v₁ =>
      cases hw
      simp [firstSeq, ih₁ v₁ rfl]

/-- In a productive node, the second node of a pair is productive. -/
private theorem second_word {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {p : NodeId × Shape T K V} (hp : p ∈ g.nodes) {q : Prod K}
    (hq : q ∈ p.2.prods p.1) {a b : NodeId}
    (hr : q.rhs = [.nonterminal a, .nonterminal b]) {w : List K} (h : Word g p.1 w) :
    ∃ v, Word g b v := by
  have same : ∀ {q' : Prod K}, q' ∈ g.prods → q'.lhs = p.1 → q' ∈ p.2.prods p.1 := by
    intro q' hq' hl
    obtain ⟨p', hp', h'⟩ := mem_prods.mp hq'
    have := List.inj_on_of_nodup_map hwf hp' hp ((lhs_of_mem h').symm.trans hl)
    exact this ▸ h'
  obtain ⟨n, s⟩ := p
  cases s <;> simp only [Shape.prods, List.mem_cons, List.not_mem_nil, or_false,
    List.mem_map] at hq same
  case alt => obtain ⟨_, _, rfl⟩ := hq; simp at hr
  case star =>
    rcases hq with rfl | rfl
    · simp at hr
    · simp at hr; obtain ⟨_, rfl⟩ := hr; exact ⟨w, h⟩
  case seq =>
    subst hq; simp at hr; obtain ⟨rfl, rfl⟩ := hr
    generalize hn : n = m at h
    cases h with
    | cls hq' hr' => have := same hq' hn.symm; subst this; simp at hr'
    | nil hq' hr' => have := same hq' hn.symm; subst this; simp at hr'
    | one hq' hr' => have := same hq' hn.symm; subst this; simp at hr'
    | two hq' hr' _ hv =>
      have := same hq' hn.symm; subst this
      simp at hr'; obtain ⟨_, rfl⟩ := hr'; exact ⟨_, hv⟩
  all_goals subst hq; simp at hr

theorem A4_first_sound_holds : A4_first_sound := by
  intro T K V _ g hwf hp n k
  refine least (first_grows g) hwf k (fun n => FirstSpec g n k) ?_ n
  intro f hf p hpn h
  obtain ⟨q, hqp, hk⟩ := mem_firstRow.mp h
  have hq : q ∈ g.prods := mem_prods.mpr ⟨p, hpn, hqp⟩
  obtain ⟨w, hw⟩ := hp p.1 (List.mem_map_of_mem hpn)
  have hw := (word_iff hwf).mp hw
  suffices ∃ u, Word g p.1 (k :: u) from
    let ⟨u, hu⟩ := this; ⟨u, (word_iff hwf).mpr hu⟩
  have hf : ∀ m, k ∈ f m → ∃ u, Word g m (k :: u) := fun m hm =>
    let ⟨u, hu⟩ := hf m hm; ⟨u, (word_iff hwf).mp hu⟩
  have hform := form_of_mem hq
  generalize hr : q.rhs = α at hk hform
  have hl := lhs_of_mem hqp
  cases hform with
  | cls c => exact ⟨[], hl ▸ .cls hq hr hk⟩
  | nil => simp [firstSeq] at hk
  | one m =>
    simp [firstSeq] at hk
    obtain ⟨u, hu⟩ := hf m hk
    exact ⟨u, hl ▸ .one hq hr hu⟩
  | two a b =>
    simp only [firstSeq, Finset.mem_union] at hk
    rcases hk with hk | hk
    · obtain ⟨u, hu⟩ := hf a hk
      obtain ⟨v, hv⟩ := second_word hwf hpn hqp hr hw
      exact ⟨u ++ v, hl ▸ .two hq hr hu hv⟩
    · split at hk
      · next hN =>
        simp at hk
        obtain ⟨u, hu⟩ := hf b hk
        have ha := (nullable_iff hwf a).mp hN
        exact ⟨u, hl ▸ .two (u := []) hq hr ha hu⟩
      · simp at hk

/-- `S -> a D`, `D -> b D`, with `a` as `true` and `b` as `false`. The ids share
one empty name, and their paths tell them apart: `S` has the path `[]`, `D` has
`[0]`, and the classes of `a` and `b` have `[1]` and `[2]`. -/
private def loopForm : Lowered Bool Bool Unit :=
  let s : NodeId := ⟨String.ofList [], []⟩
  let d : NodeId := ⟨String.ofList [], [0]⟩
  let a : NodeId := ⟨String.ofList [], [1]⟩
  let b : NodeId := ⟨String.ofList [], [2]⟩
  ⟨[(s, .seq (fun _ _ => ()) a d), (d, .seq (fun _ _ => ()) b d),
    (a, .term {true} fun _ => ()), (b, .term {false} fun _ => ())], s⟩

/-- Neither `S` nor `D` of `loopForm` derives any string. -/
private theorem loop_dead {n : NodeId} {w : List Bool} (h : Word loopForm n w) :
    n ≠ ⟨String.ofList [], [0]⟩ ∧ n ≠ ⟨String.ofList [], []⟩ := by
  induction h with
  | cls hq hr | nil hq hr | one hq hr =>
    simp only [loopForm, Lowered.prods, Shape.prods, List.flatMap_cons, List.flatMap_nil,
      List.cons_append, List.nil_append, List.mem_cons, List.not_mem_nil, or_false] at hq
    rcases hq with rfl | rfl | rfl | rfl <;> simp at hr ⊢
  | two hq hr _ _ _ ih =>
    simp only [loopForm, Lowered.prods, Shape.prods, List.flatMap_cons, List.flatMap_nil,
      List.cons_append, List.nil_append, List.mem_cons, List.not_mem_nil, or_false] at hq
    rcases hq with rfl | rfl | rfl | rfl <;> simp at hr
    all_goals obtain ⟨_, rfl⟩ := hr; exact absurd rfl ih.1

theorem A3n_first_needs_productive_holds : A3n_first_needs_productive := by
  have hwf : loopForm.WF := by unfold Lowered.WF; decide
  refine ⟨loopForm, ⟨String.ofList [], []⟩, true, hwf, by decide, ?_⟩
  rintro ⟨u, h⟩
  exact (loop_dead ((word_iff hwf).mp h)).2 rfl

theorem I1_index_holds : I1_index := by
  intro α hash d tb n
  unfold Table.bucket Table.valueAt
  rw [List.find?_filter]
  congr 3
  funext p
  by_cases h : p.1 = n <;> simp [h]

/-- The lookaheads that a list of items stands for. -/
private def cover {T K V : Type} [DecidableEq K] (g : Lowered T K V) (l : List (Item K)) :
    Finset (Option K) :=
  l.foldr (fun i acc => Item.denote g i ∪ acc) ∅

/-- A lookahead is covered when one item stands for it. -/
private theorem mem_cover {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {l : List (Item K)} {la : Option K} : la ∈ cover g l ↔ ∃ i ∈ l, la ∈ Item.denote g i := by
  unfold cover
  induction l with
  | nil => simp
  | cons i l ih => simp [ih]

/-- The kinds that a list of items stands for, without end of input. -/
private def kindsOf {T K V : Type} [DecidableEq K] (g : Lowered T K V) (l : List (Item K)) :
    Finset K :=
  l.foldr (fun i acc => (match i with
    | .cls c => c
    | .label _ n => first g n
    | .endOfInput => ∅) ∪ acc) ∅

/-- They are the lookaheads covered that are kinds. -/
private theorem mem_kindsOf {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {l : List (Item K)} {k : K} : k ∈ kindsOf g l ↔ some k ∈ cover g l := by
  unfold kindsOf cover
  induction l with
  | nil => simp
  | cons i l ih =>
    rw [List.foldr_cons, List.foldr_cons, Finset.mem_union, Finset.mem_union, ih]
    cases i <;> simp [Item.denote]

/-- One row of the items table. -/
private def itemsRow {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (f : NodeId → List (Item K)) (p : NodeId × Shape T K V) : List (Item K) :=
  match p.2 with
  | .label l _ => if first g p.1 = ∅ then [] else [.label l p.1]
  | s => ((s.prods p.1).flatMap fun q => itemsSeq (nullable g) f q.rhs).eraseDups

/-- `items` reads the finished table of these rows. -/
private theorem items_eq {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    items g n = (tableOf g [] (itemsRow g)).valueAt [] n := rfl

/-- What holds of the default, and passes from one round to the next, holds of
the finished table. -/
private theorem rounds_keep {T K V α : Type} [DecidableEq K] [DecidableEq α] {g : Lowered T K V}
    {d : α} {row : (NodeId → α) → NodeId × Shape T K V → α} (hwf : g.WF)
    (P : NodeId → α → Prop) (hd : ∀ n, P n d)
    (hrow : ∀ f : NodeId → α, (∀ n, P n (f n)) → ∀ p ∈ g.nodes, P p.1 (row f p)) (n : NodeId) :
    P n ((tableOf g d row).valueAt d n) := by
  unfold tableOf
  rw [iterate_eq]
  generalize g.rounds = j
  induction j generalizing n with
  | zero => rw [Function.iterate_zero, id, blank_valueAt]; exact hd n
  | succ j ih =>
    rw [Function.iterate_succ_apply']
    by_cases hn : n ∈ g.ids
    · obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
      rw [roundOf, valueAt_map hwf _ _ hp]
      exact hrow _ ih p hp
    · rw [roundOf, valueAt_absent _ _ hn]; exact hd n

/-- The items of a sequence stand for its FIRST, read from what each node's items
stand for. -/
private theorem kind_itemsSeq {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {N : NodeId → Bool} {f : NodeId → List (Item K)} {k : K} : ∀ α : List (Sym K),
    some k ∈ cover g (itemsSeq N f α) ↔ k ∈ firstSeq N (fun m => kindsOf g (f m)) α
  | [] => by simp [itemsSeq, firstSeq, cover]
  | .terminal c :: _ => by
    unfold itemsSeq firstSeq
    split
    · next h => simp [h, cover]
    · simp [cover, Item.denote]
  | .nonterminal m :: rest => by
    have ih := kind_itemsSeq (g := g) (N := N) (f := f) (k := k) rest
    rw [mem_cover] at ih
    unfold itemsSeq firstSeq
    rw [mem_cover]
    simp only [List.mem_eraseDups, List.mem_append, Finset.mem_union, mem_kindsOf]
    rw [mem_cover]
    cases N m <;> simp_all [or_and_right, exists_or]

/-- FIRST with each label's row read from the finished FIRST table. -/
private def labelRow {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (f : NodeId → Finset K) (p : NodeId × Shape T K V) : Finset K :=
  match p.2 with
  | .label _ _ => first g p.1
  | _ => firstRow g f p

/-- These rows grow. -/
private theorem label_grows {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    Grows ∅ (fun (k : K) a => k ∈ a) (labelRow g) := by
  refine ⟨(first_grows g).1, (first_grows g).2.1, fun k f f' h p => ?_⟩
  unfold labelRow
  split
  · exact id
  · exact (first_grows g).2.2 k f f' h p

/-- Reading the labels' rows from FIRST changes no row of it. -/
private theorem label_table {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (n : NodeId) : (tableOf g ∅ (labelRow g)).valueAt ∅ n = first g n := by
  have into : ∀ {f : NodeId → Finset K} {k : K}, (∀ m, k ∈ f m → k ∈ first g m) →
      ∀ p ∈ g.nodes, k ∈ firstRow g f p → k ∈ first g p.1 := by
    intro f k hf p hp h
    obtain ⟨q, hq, hk⟩ := mem_firstRow.mp h
    rw [← lhs_of_mem hq]
    exact first_of_prod hwf (mem_prods.mpr ⟨p, hp, hq⟩) (firstSeq_mono hf _ hk)
  ext k
  constructor
  · refine least (label_grows g) hwf k (fun n => k ∈ first g n) ?_ n
    intro f hf p hp h
    unfold labelRow at h
    split at h
    · exact h
    · exact into hf p hp h
  · intro h
    refine (least (first_grows g) hwf k
      (fun n => k ∈ first g n ∧ k ∈ (tableOf g ∅ (labelRow g)).valueAt ∅ n) ?_ n h).2
    intro f hf p hp h
    have h₁ := into (fun m hm => (hf m hm).1) p hp h
    refine ⟨h₁, ?_⟩
    rw [row_eq (label_grows g) hwf hp]
    unfold labelRow
    split
    · exact h₁
    · exact (first_grows g).2.2 k f _ (fun m hm => (hf m hm).2) p h

/-- Round by round, the items of a node stand for its entry in that table. -/
private theorem kinds_of_items {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (n : NodeId) : kindsOf g (items g n) = first g n := by
  rw [← label_table hwf, items_eq]
  unfold tableOf
  rw [iterate_eq, iterate_eq]
  generalize g.rounds = j
  induction j generalizing n with
  | zero => simp [blank_valueAt, kindsOf]
  | succ j ih =>
    rw [Function.iterate_succ_apply', Function.iterate_succ_apply']
    by_cases hn : n ∈ g.ids
    · obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
      rw [roundOf, valueAt_map hwf _ _ hp, roundOf, valueAt_map hwf _ _ hp]
      simp only [← funext ih]
      ext k
      rw [mem_kindsOf]
      unfold itemsRow labelRow
      split
      · split
        · next h => simp [cover, h]
        · simp [cover, Item.denote]
      · unfold firstRow
        rw [mem_firstRow, mem_cover]
        simp only [List.mem_eraseDups, List.mem_flatMap, ← kind_itemsSeq, mem_cover]
        exact ⟨fun ⟨i, ⟨q, hq, hi⟩, h⟩ => ⟨q, hq, i, hi, h⟩, fun ⟨q, hq, i, hi, h⟩ => ⟨i, ⟨q, hq, hi⟩, h⟩⟩
    · rw [roundOf, valueAt_absent _ _ hn, roundOf, valueAt_absent _ _ hn]; simp [kindsOf]

/-- An item that a grammar's own rows can hold: a nonempty class, or a label whose
node has a nonempty FIRST. -/
private def Shown {T K V : Type} [DecidableEq K] (g : Lowered T K V) (i : Item K) : Prop :=
  (Item.denote g i).Nonempty ∧ none ∉ Item.denote g i

/-- A sequence holds only such items when its nodes do. -/
private theorem shown_itemsSeq {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {N : NodeId → Bool} {f : NodeId → List (Item K)} (hf : ∀ n, ∀ i ∈ f n, Shown g i) :
    ∀ α : List (Sym K), ∀ i ∈ itemsSeq N f α, Shown g i
  | [], i, h => by simp [itemsSeq] at h
  | .terminal c :: _, i, h => by
    unfold itemsSeq at h
    split at h
    · simp at h
    · next hc =>
      obtain rfl := List.mem_singleton.mp h
      exact ⟨(Finset.nonempty_iff_ne_empty.mpr hc).image _, by simp [Item.denote]⟩
  | .nonterminal m :: rest, i, h => by
    unfold itemsSeq at h
    rcases List.mem_append.mp (List.mem_eraseDups.mp h) with h | h
    · exact hf m i h
    · split at h
      · exact shown_itemsSeq hf rest i h
      · simp at h

/-- Every row of the items table holds only such items. -/
private theorem shown_items {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (n : NodeId) : ∀ i ∈ items g n, Shown g i := by
  rw [items_eq]
  refine rounds_keep hwf (fun _ l => ∀ i ∈ l, Shown g i) (fun _ => by simp) ?_ n
  intro f hf p _ i h
  unfold itemsRow at h
  split at h
  · split at h
    · simp at h
    · next hc =>
      obtain rfl := List.mem_singleton.mp h
      exact ⟨(Finset.nonempty_iff_ne_empty.mpr hc).image _, by simp [Item.denote]⟩
  · obtain ⟨q, _, h⟩ := List.mem_flatMap.mp (List.mem_eraseDups.mp h)
    exact shown_itemsSeq hf _ i h

theorem A7_items_holds : A7_items := by
  intro T K V _ g hwf _ n
  refine ⟨?_, fun i h => (shown_items hwf n i h).1⟩
  show cover g (items g n) = _
  ext la
  cases la with
  | none =>
    refine iff_of_false (fun h => ?_) (by simp)
    obtain ⟨i, hi, h⟩ := mem_cover.mp h
    exact (shown_items hwf n i hi).2 h
  | some k => rw [← kinds_of_items hwf n, ← mem_kindsOf]; simp

/-- One row of the FOLLOW table. -/
private def followRow {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (f : NodeId → Finset (Option K)) (p : NodeId × Shape T K V) : Finset (Option K) :=
  (if p.1 = g.start then {none} else ∅) ∪
    (g.prods.flatMap fun q =>
      if reachable g q.lhs then followOf (nullable g) (first g) (f q.lhs) q.rhs else []).foldr
        (fun x acc => if x.1 = p.1 then x.2 ∪ acc else acc) ∅

/-- `follow` reads the finished table of these rows. -/
private theorem follow_eq {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    follow g n = (tableOf g ∅ (followRow g)).valueAt ∅ n := rfl

/-- A node receives what each contribution named for it holds. -/
private theorem mem_gifts {K : Type} [DecidableEq K] {n : NodeId} {la : Option K}
    {l : List (NodeId × Finset (Option K))} :
    la ∈ l.foldr (fun x acc => if x.1 = n then x.2 ∪ acc else acc) ∅ ↔
      ∃ s, (n, s) ∈ l ∧ la ∈ s := by
  induction l with
  | nil => simp
  | cons x l ih =>
    obtain ⟨m, s⟩ := x
    rw [List.foldr_cons]
    split
    · next h =>
      obtain rfl : m = n := h
      rw [Finset.mem_union, ih]
      constructor
      · rintro (h | ⟨s', h, hs⟩)
        exacts [⟨s, List.mem_cons_self, h⟩, ⟨s', List.mem_cons_of_mem _ h, hs⟩]
      · rintro ⟨s', h, hs⟩
        rcases List.mem_cons.mp h with h | h
        · cases h; exact .inl hs
        · exact .inr ⟨s', h, hs⟩
    · next h =>
      rw [ih]
      constructor
      · exact fun ⟨s', h', hs⟩ => ⟨s', List.mem_cons_of_mem _ h', hs⟩
      · rintro ⟨s', h', hs⟩
        rcases List.mem_cons.mp h' with h' | h'
        · cases h'; exact absurd rfl h
        · exact ⟨s', h', hs⟩

/-- A right-hand side gives a node on it the FIRST of what comes after, and what
follows the whole when all that comes after is nullable. -/
private theorem mem_followOf {K : Type} [DecidableEq K] {N : NodeId → Bool}
    {F : NodeId → Finset K} {fl : Finset (Option K)} {n : NodeId} {la : Option K} :
    ∀ α : List (Sym K), (∃ s, (n, s) ∈ followOf N F fl α ∧ la ∈ s) ↔
      ∃ β γ, α = β ++ .nonterminal n :: γ ∧
        (la ∈ (firstSeq N F γ).image some ∨ (seqNullable N γ = true ∧ la ∈ fl))
  | [] => by simp [followOf]
  | .terminal c :: rest => by
    rw [followOf, mem_followOf rest]
    constructor
    · rintro ⟨β, γ, rfl, h⟩; exact ⟨.terminal c :: β, γ, rfl, h⟩
    · rintro ⟨β, γ, he, h⟩
      cases β with
      | nil => cases he
      | cons x β => cases he; exact ⟨β, γ, rfl, h⟩
  | .nonterminal m :: rest => by
    rw [followOf]
    constructor
    · rintro ⟨s, hs, h⟩
      rcases List.mem_cons.mp hs with hs | hs
      · cases hs
        refine ⟨[], rest, rfl, ?_⟩
        rcases Finset.mem_union.mp h with h | h
        · exact .inl h
        · split at h
          · next hN => exact .inr ⟨hN, h⟩
          · simp at h
      · obtain ⟨β, γ, rfl, h⟩ := (mem_followOf rest).mp ⟨s, hs, h⟩
        exact ⟨.nonterminal m :: β, γ, rfl, h⟩
    · rintro ⟨β, γ, he, h⟩
      cases β with
      | nil =>
        cases he
        refine ⟨_, List.mem_cons_self, Finset.mem_union.mpr ?_⟩
        rcases h with h | ⟨hN, h⟩
        · exact .inl h
        · right; rw [ite_eq_left hN]; exact h
      | cons x β =>
        cases he
        obtain ⟨s, hs, h⟩ := (mem_followOf _).mpr ⟨β, γ, rfl, h⟩
        exact ⟨s, List.mem_cons_of_mem _ hs, h⟩

/-- What a row of the FOLLOW table holds. -/
private theorem mem_followRow {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {f : NodeId → Finset (Option K)} {p : NodeId × Shape T K V} {la : Option K} :
    la ∈ followRow g f p ↔ (p.1 = g.start ∧ la = none) ∨
      ∃ q ∈ g.prods, reachable g q.lhs = true ∧ ∃ β γ, q.rhs = β ++ .nonterminal p.1 :: γ ∧
        (la ∈ (firstSeq (nullable g) (first g) γ).image some ∨
          (seqNullable (nullable g) γ = true ∧ la ∈ f q.lhs)) := by
  unfold followRow
  rw [Finset.mem_union, mem_gifts]
  refine or_congr (by split <;> simp_all) ?_
  constructor
  · rintro ⟨s, hs, h⟩
    obtain ⟨q, hq, hs⟩ := List.mem_flatMap.mp hs
    split at hs
    · next hR => exact ⟨q, hq, hR, (mem_followOf _).mp ⟨s, hs, h⟩⟩
    · simp at hs
  · rintro ⟨q, hq, hR, h⟩
    obtain ⟨s, hs, h⟩ := (mem_followOf _).mpr h
    exact ⟨s, List.mem_flatMap.mpr ⟨q, hq, by rw [ite_eq_left hR]; exact hs⟩, h⟩

/-- The FOLLOW rows grow, one lookahead at a time. -/
private theorem follow_grows {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    Grows ∅ (fun (la : Option K) a => la ∈ a) (followRow g) := by
  refine ⟨fun _ => Finset.notMem_empty _, fun _ _ h => Finset.ext h, fun la f f' h p => ?_⟩
  show la ∈ followRow g f p → la ∈ followRow g f' p
  rw [mem_followRow, mem_followRow]
  rintro (hs | ⟨q, hq, hR, β, γ, he, hl⟩)
  · exact .inl hs
  · exact .inr ⟨q, hq, hR, β, γ, he, hl.imp_right fun ⟨hN, hl⟩ => ⟨hN, h _ hl⟩⟩

/-- A row of the finished table, for a listed node. -/
private theorem mem_follow {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} (hn : n ∈ g.ids) {la : Option K} :
    la ∈ follow g n ↔ (n = g.start ∧ la = none) ∨
      ∃ q ∈ g.prods, reachable g q.lhs = true ∧ ∃ β γ, q.rhs = β ++ .nonterminal n :: γ ∧
        (la ∈ (firstSeq (nullable g) (first g) γ).image some ∨
          (seqNullable (nullable g) γ = true ∧ la ∈ follow g q.lhs)) := by
  obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
  rw [follow_eq, row_eq (follow_grows g) hwf hp]
  exact mem_followRow

/-- The lookaheads that a sentential form begins with by syntactic FIRST, and end
of input when all of it is nullable. -/
private def Begins {T K V : Type} [DecidableEq K] (g : Lowered T K V) (la : Option K)
    (γ : List (Symbol K NodeId)) : Prop :=
  γ.foldr (fun x rest => match x with
    | .terminal k => la = some k
    | .nonterminal m => la ∈ (first g m).image some ∨ (nullable g m = true ∧ rest)) (la = none)

/-- Putting a node in place of what its rule writes loses no lookahead. -/
private theorem begins_back {T K V : Type} [DecidableEq K] {g : Lowered T K V} {la : Option K}
    {m : NodeId} {out δ : List (Symbol K NodeId)}
    (h : Begins g la (out ++ δ) → Begins g la (.nonterminal m :: δ)) :
    ∀ γ : List (Symbol K NodeId), Begins g la (γ ++ (out ++ δ)) →
      Begins g la (γ ++ .nonterminal m :: δ)
  | [] => h
  | .terminal _ :: _ => id
  | .nonterminal _ :: γ => fun h' => h'.imp_right fun ⟨hN, h'⟩ => ⟨hN, begins_back h γ h'⟩

/-- Each rule comes from one production, with the same right-hand side but for one
kind in place of a class. -/
private theorem prod_of_rule_form {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {r : ContextFreeRule K NodeId} (hr : r ∈ (toCFG g).rules) : ∃ q ∈ g.prods, q.lhs = r.input ∧
      ((∃ c, ∃ k ∈ c, q.rhs = [.terminal c] ∧ r.output = [.terminal k]) ∨
        (q.rhs = [] ∧ r.output = []) ∨
        (∃ m, q.rhs = [.nonterminal m] ∧ r.output = [.nonterminal m]) ∨
        ∃ a b, q.rhs = [.nonterminal a, .nonterminal b] ∧
          r.output = [.nonterminal a, .nonterminal b]) := by
  have key : ∀ l : List (NodeId × Shape T K V),
      r ∈ l.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅ →
      ∃ p ∈ l, r ∈ Shape.rules p.1 p.2 := by
    intro l
    induction l with
    | nil => intro h; simp at h
    | cons p ps ih =>
      intro h
      rcases Finset.mem_union.mp h with h | h
      · exact ⟨p, List.mem_cons_self, h⟩
      · obtain ⟨p', hp', h'⟩ := ih h; exact ⟨p', List.mem_cons_of_mem _ hp', h'⟩
  obtain ⟨⟨n, s⟩, hp, h⟩ := key g.nodes hr
  have wrap : ∀ {q : Prod K} {P : Prod K → Prop}, q ∈ s.prods n → P q → ∃ q ∈ g.prods, P q :=
    fun hq h => ⟨_, mem_prods.mpr ⟨_, hp, hq⟩, h⟩
  cases s <;> simp only [Shape.rules, Finset.mem_image, Finset.mem_singleton,
    Finset.mem_insert, List.mem_toFinset, List.mem_map] at h
  case term c _ =>
    obtain ⟨k, hk, rfl⟩ := h
    exact wrap (q := ⟨n, 0, [.terminal c]⟩) (by simp [Shape.prods]) ⟨rfl, .inl ⟨c, k, hk, rfl, rfl⟩⟩
  case pure =>
    subst h; exact wrap (q := ⟨n, 0, []⟩) (by simp [Shape.prods]) ⟨rfl, .inr (.inl ⟨rfl, rfl⟩)⟩
  case alt ms =>
    obtain ⟨a, ha, rfl⟩ := h
    obtain ⟨i, hi, rfl⟩ := List.getElem_of_mem ha
    refine wrap (q := ⟨n, i, [.nonterminal ms[i]]⟩) ?_ ⟨rfl, .inr (.inr (.inl ⟨_, rfl, rfl⟩))⟩
    simp only [Shape.prods, List.mem_map]
    exact ⟨(ms[i], i), List.mk_mem_zipIdx_iff_getElem?.mpr (List.getElem?_eq_getElem hi), rfl⟩
  case star f a =>
    rcases h with rfl | rfl
    · exact wrap (q := ⟨n, 0, []⟩) (by simp [Shape.prods]) ⟨rfl, .inr (.inl ⟨rfl, rfl⟩)⟩
    · exact wrap (q := ⟨n, 1, [.nonterminal a, .nonterminal n]⟩) (by simp [Shape.prods])
        ⟨rfl, .inr (.inr (.inr ⟨_, _, rfl, rfl⟩))⟩
  case seq f a b =>
    subst h
    exact wrap (q := ⟨n, 0, [.nonterminal a, .nonterminal b]⟩) (by simp [Shape.prods])
      ⟨rfl, .inr (.inr (.inr ⟨_, _, rfl, rfl⟩))⟩
  all_goals
    subst h
    exact wrap (q := ⟨n, 0, [.nonterminal _]⟩) (by simp [Shape.prods])
      ⟨rfl, .inr (.inr (.inl ⟨_, rfl, rfl⟩))⟩

/-- What a rule's output can begin with, its node can. -/
private theorem begins_rule {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {r : ContextFreeRule K NodeId} (hr : r ∈ (toCFG g).rules) {la : Option K}
    {δ : List (Symbol K NodeId)} (h : Begins g la (r.output ++ δ)) :
    Begins g la (.nonterminal r.input :: δ) := by
  obtain ⟨q, hq, hl, hf⟩ := prod_of_rule_form hr
  rw [← hl]
  have hfirst : ∀ {k}, k ∈ firstSeq (nullable g) (first g) q.rhs → some k ∈ (first g q.lhs).image some :=
    fun hk => Finset.mem_image_of_mem _ (first_of_prod hwf hq hk)
  rcases hf with ⟨c, k, hk, he, ho⟩ | ⟨he, ho⟩ | ⟨m, he, ho⟩ | ⟨a, b, he, ho⟩
  · rw [ho] at h; obtain rfl : la = some k := h
    exact .inl (hfirst (by rw [he]; exact hk))
  · rw [ho] at h
    exact .inr ⟨nullable_of_prod hwf hq (by rw [he]; rfl), h⟩
  · rw [ho] at h
    rcases h with h | ⟨hN, h⟩
    · obtain ⟨k, hk, rfl⟩ := Finset.mem_image.mp h
      exact .inl (hfirst (by rw [he]; simp [firstSeq, hk]))
    · exact .inr ⟨nullable_of_prod hwf hq (by rw [he]; simp [seqNullable, hN]), h⟩
  · rw [ho] at h
    rcases h with h | ⟨ha, h | ⟨hb, h⟩⟩
    · obtain ⟨k, hk, rfl⟩ := Finset.mem_image.mp h
      exact .inl (hfirst (by rw [he]; simp [firstSeq, hk]))
    · obtain ⟨k, hk, rfl⟩ := Finset.mem_image.mp h
      exact .inl (hfirst (by rw [he]; simp [firstSeq, ha, hk]))
    · exact .inr ⟨nullable_of_prod hwf hq (by rw [he]; simp [seqNullable, ha, hb]), h⟩

/-- Each node of a sentential form is listed and reachable. -/
private theorem listed_of_derives {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (hc : g.Closed) {γ : List (Symbol K NodeId)}
    (h : (toCFG g).Derives [Symbol.nonterminal g.start] γ) :
    ∀ m, Symbol.nonterminal m ∈ γ → m ∈ g.ids ∧ reachable g m = true := by
  intro m hm
  obtain ⟨α, β, rfl⟩ := List.append_of_mem hm
  have hr := (A2r_reachable_holds g hwf hc m).mpr ⟨α, β, h⟩
  refine ⟨?_, hr⟩
  by_contra hn
  rw [reachable_eq] at hr
  unfold tableOf at hr
  rw [iterate_eq] at hr
  generalize g.rounds = j at hr
  cases j with
  | zero => rw [Function.iterate_zero, id, blank_valueAt] at hr; cases hr
  | succ j => rw [Function.iterate_succ_apply', roundOf, valueAt_absent _ _ hn] at hr; cases hr

/-- Where an element of three joined lists stands. -/
private theorem split_three {σ : Type} {p o q α β : List σ} {x : σ}
    (h : p ++ (o ++ q) = α ++ x :: β) :
    (∃ p', p = α ++ x :: p' ∧ β = p' ++ (o ++ q)) ∨
      (∃ o₁ o₂, o = o₁ ++ x :: o₂ ∧ β = o₂ ++ q) ∨ ∃ q', q = q' ++ x :: β := by
  have late : ∀ {a : List σ}, o ++ q = a ++ x :: β →
      (∃ o₁ o₂, o = o₁ ++ x :: o₂ ∧ β = o₂ ++ q) ∨ ∃ q', q = q' ++ x :: β := by
    intro a h₁
    rcases List.append_eq_append_iff.mp h₁ with ⟨b, _, h₂⟩ | ⟨b, h₂, h₃⟩
    · exact .inr ⟨b, h₂⟩
    · cases b with
      | nil => exact .inr ⟨[], h₃.symm⟩
      | cons y b => cases h₃; exact .inl ⟨a, b, h₂, rfl⟩
  rcases List.append_eq_append_iff.mp h with ⟨a, _, h₁⟩ | ⟨a, h₁, h₂⟩
  · exact .inr (late h₁)
  · cases a with
    | nil => exact .inr (late (a := []) h₂.symm)
    | cons y a => cases h₂; exact .inl ⟨a, h₁, rfl⟩

/-- A node that a production names receives what can come after it there, when the
production's own node receives what comes after the whole. -/
private theorem follow_in_prod {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (hc : g.Closed) {r : ContextFreeRule K NodeId} (hr : r ∈ (toCFG g).rules)
    (hR : reachable g r.input = true) {δ : List (Symbol K NodeId)} {la : Option K}
    (hin : Begins g la δ → la ∈ follow g r.input) {n : NodeId}
    {o₁ o₂ : List (Symbol K NodeId)} (ho : r.output = o₁ ++ .nonterminal n :: o₂)
    (hb : Begins g la (o₂ ++ δ)) : la ∈ follow g n := by
  obtain ⟨q, hq, hl, hf⟩ := prod_of_rule_form hr
  rw [← hl] at hR hin
  have give : ∀ {β γ m}, q.rhs = β ++ .nonterminal m :: γ →
      (la ∈ (firstSeq (nullable g) (first g) γ).image some ∨
        (seqNullable (nullable g) γ = true ∧ la ∈ follow g q.lhs)) → la ∈ follow g m :=
    fun he h => (mem_follow hwf (hc.2 q hq _ (by rw [he]; simp))).mpr
      (.inr ⟨q, hq, hR, _, _, he, h⟩)
  rcases hf with ⟨c, k, hk, he, ho'⟩ | ⟨he, ho'⟩ | ⟨m, he, ho'⟩ | ⟨a, b, he, ho'⟩
  · rw [ho'] at ho
    rcases List.cons_eq_append_iff.mp ho with ⟨rfl, h⟩ | ⟨_, _, h⟩
    · cases h
    · simp at h
  · rw [ho'] at ho; simp at ho
  · rw [ho'] at ho
    cases o₁ with
    | nil => cases ho; exact give (β := []) he (.inr ⟨rfl, hin hb⟩)
    | cons x o₁ => simp at ho
  · rw [ho'] at ho
    cases o₁ with
    | nil =>
      cases ho
      refine give (β := []) he ?_
      rcases hb with h | ⟨hN, h⟩
      · obtain ⟨k, hk, rfl⟩ := Finset.mem_image.mp h
        exact .inl (Finset.mem_image_of_mem _ (by simp [firstSeq, hk]))
      · exact .inr ⟨by simp [seqNullable, hN], hin h⟩
    | cons x o₁ =>
      cases o₁ with
      | nil => cases ho; exact give (β := [.nonterminal a]) he (.inr ⟨rfl, hin hb⟩)
      | cons y o₁ => simp at ho

/-- One step replaces one node by what a rule writes. -/
private theorem step_parts {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {γ δ : List (Symbol K NodeId)} (h : (toCFG g).Produces γ δ) :
    ∃ (m : NodeId) (o p q : List (Symbol K NodeId)),
      (⟨m, o⟩ : ContextFreeRule K NodeId) ∈ (toCFG g).rules ∧
        γ = p ++ .nonterminal m :: q ∧ δ = p ++ (o ++ q) := by
  obtain ⟨r, hr, hw⟩ := h
  obtain ⟨p, q, h₁, h₂⟩ := hw.exists_parts
  exact ⟨r.input, r.output, p, q, hr, h₁.trans (List.append_assoc p [_] q),
    h₂.trans (List.append_assoc p r.output q)⟩

/-- In any sentential form, what can come after a node is in its FOLLOW set. -/
private theorem follow_of_derives {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (hc : g.Closed) {γ : List (Symbol K NodeId)}
    (h : (toCFG g).Derives [Symbol.nonterminal g.start] γ) :
    ∀ α n β la, γ = α ++ .nonterminal n :: β → Begins g la β → la ∈ follow g n := by
  induction h with
  | refl =>
    intro α n β la he hb
    cases α with
    | nil => cases he; exact (mem_follow hwf hc.1).mpr (.inl ⟨rfl, hb⟩)
    | cons x α =>
      exact absurd (List.cons.inj he).2.symm (List.append_ne_nil_of_right_ne_nil _ (List.cons_ne_nil _ _))
  | tail hd hs ih =>
    intro α n β la he hb
    obtain ⟨m, o, p, q, hr, rfl, hδ⟩ := step_parts hs
    have hR := (listed_of_derives hwf hc hd m
      (List.mem_append_right _ List.mem_cons_self)).2
    rcases split_three (hδ.symm.trans he) with ⟨p', rfl, rfl⟩ | ⟨o₁, o₂, ho, rfl⟩ | ⟨q', rfl⟩
    · exact ih α n (p' ++ .nonterminal m :: q) la (by simp)
        (begins_back (begins_rule hwf hr) p' hb)
    · exact follow_in_prod hwf hc hr hR (fun h => ih p m q la rfl h) ho hb
    · exact ih (p ++ .nonterminal m :: q') n β la (by simp) hb

/-- In a closed form whose nodes are all productive, the nodes before and after a
place in a sentential form can be turned into strings of kinds. -/
private theorem word_of_form {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hp : AllProductive g) : ∀ γ : List (Symbol K NodeId),
    (∀ m, Symbol.nonterminal m ∈ γ → m ∈ g.ids) →
      ∃ u : List K, (toCFG g).Derives γ (u.map Symbol.terminal)
  | [], _ => ⟨[], ContextFreeGrammar.Derives.refl _⟩
  | .terminal k :: γ, h => by
    obtain ⟨u, hu⟩ := word_of_form hp γ fun m hm => h m (List.mem_cons_of_mem _ hm)
    exact ⟨k :: u, hu.append_left [.terminal k]⟩
  | .nonterminal m :: γ, h => by
    obtain ⟨u, hu⟩ := word_of_form hp γ fun m hm => h m (List.mem_cons_of_mem _ hm)
    obtain ⟨v, hv⟩ := hp m (h m List.mem_cons_self)
    refine ⟨v ++ u, ?_⟩
    rw [List.map_append]
    exact (hv.append_right γ).trans (hu.append_left _)

/-- What follows a node, by contexts in which only strings of kinds surround it. -/
private theorem followSpec_of_context {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (hc : g.Closed) (hp : AllProductive g) {n : NodeId}
    {α β : List (Symbol K NodeId)}
    (h : (toCFG g).Derives [Symbol.nonterminal g.start] (α ++ .nonterminal n :: β)) :
    (∀ k z, (toCFG g).Derives β ((k :: z).map Symbol.terminal) → FollowSpec g n (some k)) ∧
      ((toCFG g).Derives β [] → FollowSpec g n none) := by
  obtain ⟨u, hu⟩ := word_of_form hp α fun m hm =>
    (listed_of_derives hwf hc h m (List.mem_append_left _ hm)).1
  have go : ∀ {w : List (Symbol K NodeId)}, (toCFG g).Derives β w →
      (toCFG g).Derives [Symbol.nonterminal g.start] (u.map Symbol.terminal ++ .nonterminal n :: w) :=
    fun hw => (h.trans (hu.append_right _)).trans
      ((hw.append_left [.nonterminal n]).append_left _)
  exact ⟨fun k z hz => ⟨u, z, go hz⟩, fun hz => ⟨u, go hz⟩⟩

/-- A node that a rule writes receives what follows the rule's own node, when what
the rule writes after it derives the empty string. -/
private theorem followSpec_inherit {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (hc : g.Closed) (hp : AllProductive g) {m n : NodeId}
    {α β : List (Symbol K NodeId)}
    (hr : (⟨m, α ++ .nonterminal n :: β⟩ : ContextFreeRule K NodeId) ∈ (toCFG g).rules)
    (hβ : (toCFG g).Derives β []) {la : Option K} (h : FollowSpec g m la) : FollowSpec g n la := by
  have ctx : ∀ {u : List K} {w : List (Symbol K NodeId)},
      (toCFG g).Derives [Symbol.nonterminal g.start] (u.map Symbol.terminal ++ .nonterminal m :: w) →
      (toCFG g).Derives [Symbol.nonterminal g.start]
        ((u.map Symbol.terminal ++ α) ++ .nonterminal n :: (β ++ w)) := by
    intro u w h
    have := ((step_of_prod hr).append_right w).append_left (u.map Symbol.terminal)
    have e : u.map Symbol.terminal ++ (α ++ .nonterminal n :: β ++ w) =
        (u.map Symbol.terminal ++ α) ++ .nonterminal n :: (β ++ w) := by simp
    exact h.trans (e ▸ this)
  cases la with
  | none =>
    obtain ⟨u, h⟩ := h
    have := (followSpec_of_context hwf hc hp (ctx h)).2
    exact this (by simpa using hβ)
  | some k =>
    obtain ⟨u, z, h⟩ := h
    exact (followSpec_of_context hwf hc hp (ctx h)).1 k z (hβ.append_right _)

theorem A5_follow_holds : A5_follow := by
  intro T K V _ g hwf hc hp n la
  constructor
  · refine least (follow_grows g) hwf la (fun n => FollowSpec g n la) ?_ n
    intro f hf p _ h
    rcases mem_followRow.mp h with ⟨hs, rfl⟩ | ⟨q, hq, hR, β, γ, he, h⟩
    · rw [hs]; exact ⟨[], ContextFreeGrammar.Derives.refl _⟩
    · have hform := form_of_mem hq
      generalize hr : q.rhs = ρ at he hform
      cases hform with
      | cls c =>
        rcases List.cons_eq_append_iff.mp he with ⟨rfl, h⟩ | ⟨_, _, h⟩
        · cases h
        · simp at h
      | nil => simp at he
      | one m =>
        cases β with
        | cons x β => simp at he
        | nil =>
          cases he
          rcases h with h | ⟨_, h⟩
          · simp [firstSeq] at h
          · exact followSpec_inherit hwf hc hp (α := []) (β := [])
              (rule_of_prod hq (.inr (.inr (.inl ⟨_, hr, rfl⟩))))
              (ContextFreeGrammar.Derives.refl _) (hf _ h)
      | two a b =>
        have hrule := rule_of_prod hq (.inr (.inr (.inr ⟨_, _, hr, rfl⟩)))
        cases β with
        | nil =>
          cases he
          rcases h with h | ⟨hN, h⟩
          · obtain ⟨k, hk, rfl⟩ := Finset.mem_image.mp h
            have hk : k ∈ first g b := by simpa [firstSeq] using hk
            obtain ⟨z, hz⟩ := A4_first_sound_holds g hwf hp b k hk
            obtain ⟨α', δ, hd⟩ := (A2r_reachable_holds g hwf hc _).mp hR
            have hd' : (toCFG g).Derives [Symbol.nonterminal g.start]
                (α' ++ .nonterminal p.1 :: (.nonterminal b :: δ)) := by
              have := ((step_of_prod hrule).append_right δ).append_left α'
              exact hd.trans this
            obtain ⟨w, hw⟩ := word_of_form hp δ fun m hm => (listed_of_derives hwf hc hd m
              (List.mem_append_right _ (List.mem_cons_of_mem _ hm))).1
            refine (followSpec_of_context hwf hc hp hd').1 k (z ++ w) ?_
            rw [← List.cons_append, List.map_append]
            exact (hz.append_right δ).trans (hw.append_left _)
          · have hb : nullable g b = true := by simpa [seqNullable] using hN
            exact followSpec_inherit hwf hc hp (α := []) (β := [.nonterminal b]) hrule
              ((A1_nullable_holds g hwf b).mp hb) (hf _ h)
        | cons x β =>
          cases β with
          | nil =>
            cases he
            rcases h with h | ⟨_, h⟩
            · simp [firstSeq] at h
            · exact followSpec_inherit hwf hc hp (α := [.nonterminal a]) (β := []) hrule
                (ContextFreeGrammar.Derives.refl _) (hf _ h)
          | cons y β => simp at he
  · cases la with
    | none =>
      rintro ⟨u, h⟩
      exact follow_of_derives hwf hc h _ n [] none rfl rfl
    | some k =>
      rintro ⟨u, z, h⟩
      exact follow_of_derives hwf hc h _ n _ (some k) rfl rfl

theorem I2_repeat_stops_holds : I2_repeat_stops := by
  intro α step j k a hjk h
  induction j generalizing k a with
  | zero =>
    have h : step a = a := h
    clear hjk
    induction k with
    | zero => rfl
    | succ k ih => show repeatSteps step k (step a) = a; rw [h]; exact ih
  | succ j ih =>
    cases k with
    | zero => exact absurd hjk (Nat.not_succ_le_zero _)
    | succ k => exact ih k (step a) (Nat.le_of_succ_le_succ hjk) h

end Heald
