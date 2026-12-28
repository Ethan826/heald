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

/-- The nodes `leftHeads` lists are those after a nullable prefix. -/
private theorem mem_leftHeads {K : Type} {N : NodeId → Bool} {m : NodeId} :
    ∀ {rhs : List (Sym K)}, m ∈ leftHeads N rhs ↔
      ∃ α β, rhs = α ++ .nonterminal m :: β ∧ ∀ x ∈ α, ∃ k, x = .nonterminal k ∧ N k = true
  | [] => by simp [leftHeads]
  | .terminal c :: rest => by
    simp only [leftHeads, List.not_mem_nil, false_iff]
    rintro ⟨α, β, he, hα⟩
    cases α with
    | nil => simp at he
    | cons a α =>
      obtain ⟨rfl, _⟩ := List.cons.inj he
      obtain ⟨k, hk, _⟩ := hα _ (List.mem_cons_self ..)
      cases hk
  | .nonterminal a :: rest => by
    rw [leftHeads, List.mem_cons]
    constructor
    · rintro (rfl | h)
      · exact ⟨[], rest, rfl, by simp⟩
      · split at h
        · next hN =>
          obtain ⟨α, β, rfl, hα⟩ := mem_leftHeads.mp h
          refine ⟨.nonterminal a :: α, β, rfl, fun x hx => ?_⟩
          rcases List.mem_cons.mp hx with rfl | hx
          exacts [⟨a, rfl, hN⟩, hα x hx]
        · cases h
    · rintro ⟨α, β, he, hα⟩
      cases α with
      | nil => exact .inl (by simpa using (List.cons.inj he).1.symm)
      | cons b α =>
        obtain ⟨rfl, rfl⟩ := List.cons.inj he
        obtain ⟨k, hk, hN⟩ := hα _ (List.mem_cons_self ..)
        cases hk
        rw [ite_eq_left hN]
        exact .inr (mem_leftHeads.mpr ⟨α, β, rfl, fun x hx => hα x (List.mem_cons_of_mem _ hx)⟩)

/-- `leftCallsOf` lists exactly the left calls. -/
private theorem mem_leftCallsOf {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n m : NodeId} : m ∈ leftCallsOf g (nullable g) n ↔ LeftCalls g n m := by
  have hsym : ∀ x : Sym K, (∃ k, x = .nonterminal k ∧ nullable g k = true) ↔ SymNullable g x := by
    intro x
    cases x with
    | terminal c => simp [SymNullable]
    | nonterminal k =>
      rw [SymNullable, ← A1_nullable_holds g hwf k]
      exact ⟨fun ⟨_, h, hN⟩ => by cases h; exact hN, fun h => ⟨k, rfl, h⟩⟩
  simp only [leftCallsOf, List.mem_eraseDups, List.mem_flatMap, List.mem_filter,
    decide_eq_true_eq, mem_leftHeads, hsym, LeftCalls]
  constructor
  · rintro ⟨q, ⟨hq, hl⟩, h⟩; exact ⟨q, hq, hl, h⟩
  · rintro ⟨q, hq, hl, h⟩; exact ⟨q, ⟨hq, hl⟩, h⟩

/-- Only a listed node calls. -/
private theorem listed_of_calls {T K V : Type} [DecidableEq K] {g : Lowered T K V} {n m : NodeId}
    (h : LeftCalls g n m) : n ∈ g.ids := by
  obtain ⟨q, hq, rfl, _⟩ := h
  obtain ⟨p, hp, hqp⟩ := mem_prods.mp hq
  rw [lhs_of_mem hqp]; exact List.mem_map_of_mem hp

/-- One row of `leftReach`. -/
private def reachRow {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (f : NodeId → Finset NodeId) (p : NodeId × Shape T K V) : Finset NodeId :=
  (leftCallsOf g (nullable g) p.1).foldr (fun m acc => insert m (f m ∪ acc)) ∅

private theorem mem_reachRow {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {f : NodeId → Finset NodeId} {p : NodeId × Shape T K V} {b : NodeId} :
    b ∈ reachRow g f p ↔ ∃ m, LeftCalls g p.1 m ∧ (b = m ∨ b ∈ f m) := by
  have : ∀ l : List NodeId, b ∈ l.foldr (fun m acc => insert m (f m ∪ acc)) ∅ ↔
      ∃ m ∈ l, b = m ∨ b ∈ f m := by
    intro l
    induction l with
    | nil => simp
    | cons a l ih => simp [ih, or_assoc]
  rw [reachRow, this]
  simp only [mem_leftCallsOf hwf]

private theorem reach_grows {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF) :
    Grows ∅ (fun (b : NodeId) a => b ∈ a) (reachRow g) := by
  refine ⟨fun _ => Finset.notMem_empty _, fun _ _ h => Finset.ext h, fun b f f' h p => ?_⟩
  show b ∈ reachRow g f p → b ∈ reachRow g f' p
  rw [mem_reachRow hwf, mem_reachRow hwf]
  rintro ⟨m, hm, hb⟩
  exact ⟨m, hm, hb.imp_right (h m)⟩

/-- `leftReach` holds what a node reaches by one or more left calls. -/
private theorem mem_leftReach {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n b : NodeId} : b ∈ (leftReach g).valueAt ∅ n ↔ Relation.TransGen (LeftCalls g) n b := by
  have he : leftReach g = tableOf g ∅ (reachRow g) := rfl
  rw [he]
  constructor
  · refine least (reach_grows hwf) hwf b (fun n => Relation.TransGen (LeftCalls g) n b) ?_ n
    intro f hf p _ h
    obtain ⟨m, hm, rfl | hb⟩ := (mem_reachRow hwf).mp h
    exacts [.single hm, .head hm (hf m hb)]
  · intro h
    have row : ∀ {a m}, LeftCalls g a m → (b = m ∨ b ∈ (tableOf g ∅ (reachRow g)).valueAt ∅ m) →
        b ∈ (tableOf g ∅ (reachRow g)).valueAt ∅ a := by
      intro a m ha hb
      obtain ⟨p, hp, rfl⟩ := List.mem_map.mp (listed_of_calls ha)
      rw [row_eq (reach_grows hwf) hwf hp]
      exact (mem_reachRow hwf).mpr ⟨m, ha, hb⟩
    induction h using Relation.TransGen.head_induction_on with
    | single h => exact row h (.inl rfl)
    | head h _ ih => exact row h (.inr ih)

/-- A chain that ends where one more call leads on. -/
private theorem chainTo_snoc {α : Type} {R : α → α → Prop} :
    ∀ {l : List α} {a b c : α}, ChainTo R a l b → R b c → ChainTo R a (l ++ [b]) c
  | [], _, _, _, h, h' => ⟨h, h'⟩
  | _ :: _, _, _, _, ⟨h₁, h₂⟩, h' => ⟨h₁, chainTo_snoc h₂ h'⟩

private theorem transGen_of_chainTo {α : Type} {R : α → α → Prop} :
    ∀ {l : List α} {a b : α}, ChainTo R a l b → Relation.TransGen R a b
  | [], _, _, h => .single h
  | _ :: _, _, _, ⟨h₁, h₂⟩ => .head h₁ (transGen_of_chainTo h₂)

/-- A path of the search, newest node first: it began at `x`, and every call
from its newest node ends a chain from `x`. -/
private def Trail (R : NodeId → NodeId → Prop) (x : NodeId) (path : List NodeId) : Prop :=
  ∃ xs, path.reverse = x :: xs ∧ ∀ y ys, path = y :: ys → ∀ m, R y m → ChainTo R x xs m

private theorem trail_step {R : NodeId → NodeId → Prop} {x y m : NodeId} {ys : List NodeId}
    (h : Trail R x (y :: ys)) (hm : R y m) : Trail R x (m :: y :: ys) := by
  obtain ⟨xs, he, hc⟩ := h
  refine ⟨xs ++ [m], by rw [List.reverse_cons, he]; rfl, ?_⟩
  intro _ _ h' k hk
  obtain ⟨rfl, _⟩ := List.cons.inj h'
  exact chainTo_snoc (hc y ys rfl _ hm) hk

/-- What a round of the search keeps of its new paths: only new ones, and one for
each newest node. -/
private theorem mem_firsts (l : List (List NodeId)) : ∀ acc : List (List NodeId),
    let r := l.foldl (fun acc path =>
      if acc.any (fun q => q.head? == path.head?) then acc else acc ++ [path]) acc
    (∀ p ∈ r, p ∈ acc ∨ p ∈ l) ∧ ∀ p, p ∈ acc ∨ p ∈ l → ∃ q ∈ r, q.head? = p.head? := by
  induction l with
  | nil => intro acc; exact ⟨fun p h => .inl h, fun p h => ⟨p, h.resolve_right (by simp), rfl⟩⟩
  | cons a l ih =>
    intro acc
    simp only [List.foldl_cons]
    obtain ⟨h₁, h₂⟩ := ih (if acc.any (fun q => q.head? == a.head?) then acc else acc ++ [a])
    constructor
    · intro p hp
      rcases h₁ p hp with h | h
      · split at h
        · exact .inl h
        · rcases List.mem_append.mp h with h | h
          exacts [.inl h, .inr (by simp_all)]
      · exact .inr (List.mem_cons_of_mem _ h)
    · intro p hp
      have key : (∃ q ∈ (if acc.any (fun q => q.head? == a.head?) then acc else acc ++ [a]),
          q.head? = p.head?) ∨ p ∈ l := by
        rcases hp with h | h
        · left; refine ⟨p, ?_, rfl⟩; split
          exacts [h, List.mem_append_left _ h]
        · rcases List.mem_cons.mp h with rfl | h
          · left; split
            · next hany =>
              obtain ⟨q, hq, he⟩ := List.any_eq_true.mp hany
              exact ⟨q, hq, by simpa using he⟩
            · exact ⟨p, by simp, rfl⟩
          · exact .inr h
      rcases key with ⟨q, hq, he⟩ | h
      · obtain ⟨r, hr, he'⟩ := h₂ q (.inl hq); exact ⟨r, hr, he'.trans he⟩
      · exact h₂ p (.inr h)

/-- The paths one round of the search makes from its frontier. -/
private def stepsOf {T K V : Type} [DecidableEq K] (g : Lowered T K V) (N : NodeId → Bool)
    (frontier : List (List NodeId)) : List (List NodeId) :=
  frontier.flatMap fun path => match path with
    | [] => []
    | y :: _ => (leftCallsOf g N y).map fun m => m :: path

private theorem mem_stepsOf {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {frontier : List (List NodeId)} {path : List NodeId} :
    path ∈ stepsOf g (nullable g) frontier ↔
      ∃ y ys m, y :: ys ∈ frontier ∧ LeftCalls g y m ∧ path = m :: y :: ys := by
  simp only [stepsOf, List.mem_flatMap]
  constructor
  · rintro ⟨p, hp, h⟩
    cases p with
    | nil => cases h
    | cons y ys =>
      obtain ⟨m, hm, rfl⟩ := List.mem_map.mp h
      exact ⟨y, ys, m, hp, (mem_leftCallsOf hwf).mp hm, rfl⟩
  · rintro ⟨y, ys, m, hp, hm, rfl⟩
    exact ⟨_, hp, List.mem_map.mpr ⟨m, (mem_leftCallsOf hwf).mpr hm, rfl⟩⟩

/-- The paths a round hands to the next one. -/
private def nextOf (seen : List NodeId) (steps : List (List NodeId)) : List (List NodeId) :=
  (steps.filter fun path => match path with
    | m :: _ => !seen.contains m
    | [] => false).foldl (fun acc path =>
      if acc.any (fun q => q.head? == path.head?) then acc else acc ++ [path]) []

private theorem of_mem_nextOf {seen : List NodeId} {steps : List (List NodeId)}
    {p : List NodeId} (h : p ∈ nextOf seen steps) : p ∈ steps ∧ ∃ m ys, p = m :: ys ∧ m ∉ seen := by
  have := ((mem_firsts _ []).1 p h).resolve_left (by simp)
  obtain ⟨hs, hp⟩ := List.mem_filter.mp this
  cases p with
  | nil => cases hp
  | cons m ys => exact ⟨hs, m, ys, rfl, by simpa using hp⟩

private theorem head_nextOf {seen : List NodeId} {steps : List (List NodeId)}
    {m : NodeId} {ys : List NodeId} (h : m :: ys ∈ steps) (hm : m ∉ seen) :
    ∃ zs, m :: zs ∈ nextOf seen steps := by
  have hf : m :: ys ∈ steps.filter fun path => match path with
      | m :: _ => !seen.contains m
      | [] => false := List.mem_filter.mpr ⟨h, by simpa using hm⟩
  obtain ⟨q, hq, he⟩ := (mem_firsts _ []).2 (m :: ys) (.inr hf)
  cases q with
  | nil => cases he
  | cons a zs => obtain rfl := Option.some.inj he; exact ⟨zs, hq⟩

/-- One round of the search, in these terms. -/
private theorem go_succ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (N : NodeId → Bool)
    (x : NodeId) (k : Nat) (frontier : List (List NodeId)) (seen : List NodeId) :
    shortestCycle.go g N x (k + 1) frontier seen =
      match (stepsOf g N frontier).find? (fun path => path.head? == some x) with
      | some path => some path.tail.reverse
      | none => shortestCycle.go g N x k (nextOf seen (stepsOf g N frontier))
          (seen ++ (nextOf seen (stepsOf g N frontier)).filterMap List.head?) := rfl

/-- What the search gives begins at `x` and is a cycle. -/
private theorem go_sound {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {x : NodeId} {c : List NodeId} :
    ∀ (k : Nat) (frontier : List (List NodeId)) (seen : List NodeId),
    (∀ p ∈ frontier, Trail (LeftCalls g) x p) →
    shortestCycle.go g (nullable g) x k frontier seen = some c →
      ∃ xs, c = x :: xs ∧ ChainTo (LeftCalls g) x xs x
  | 0, _, _, _, h => by cases h
  | k + 1, frontier, seen, hf, h => by
    rw [go_succ] at h
    split at h
    · next path hp =>
      obtain ⟨y, ys, m, hy, hm, rfl⟩ := (mem_stepsOf hwf).mp (List.mem_of_find?_eq_some hp)
      have hx : m = x := by simpa using List.find?_some hp
      obtain ⟨xs, he, hc⟩ := hf _ hy
      obtain rfl := Option.some.inj h
      exact ⟨xs, he, hc y ys rfl x (hx ▸ hm)⟩
    · refine go_sound hwf k _ _ (fun p hp => ?_) h
      obtain ⟨y, ys, m, hy, hm, rfl⟩ := (mem_stepsOf hwf).mp (of_mem_nextOf hp).1
      exact trail_step (hf _ hy) hm

/-- A seen node is on the frontier, or all it calls is seen and is not `x`. -/
private def Kept (R : NodeId → NodeId → Prop) (x : NodeId) (frontier : List (List NodeId))
    (seen : List NodeId) : Prop :=
  x ∈ seen ∧ ∀ y ∈ seen, (∃ ys, y :: ys ∈ frontier) ∨ ∀ m, R y m → m ∈ seen ∧ m ≠ x

/-- With enough rounds left, the search finds a cycle through `x` if there is one. -/
private theorem go_complete {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {x : NodeId} (hx : Relation.TransGen (LeftCalls g) x x) :
    ∀ (k : Nat) (frontier : List (List NodeId)) (seen : List NodeId),
      Kept (LeftCalls g) x frontier seen → (g.ids.toFinset \ seen.toFinset).card + 1 ≤ k →
      ∃ c, shortestCycle.go g (nullable g) x k frontier seen = some c
  | 0, _, _, _, h => absurd h (by omega)
  | k + 1, frontier, seen, hK, hk => by
    rw [go_succ]
    split
    · exact ⟨_, rfl⟩
    · next hnone =>
      set next := nextOf seen (stepsOf g (nullable g) frontier) with hnext
      have hno : ∀ y ys m, y :: ys ∈ frontier → LeftCalls g y m → m ≠ x := by
        rintro y ys m hy hm rfl
        have := List.find?_eq_none.mp hnone _ ((mem_stepsOf hwf).mpr ⟨y, ys, m, hy, hm, rfl⟩)
        simp at this
      have hmem : ∀ m, m ∈ seen ++ next.filterMap List.head? ↔ m ∈ seen ∨ ∃ ys, m :: ys ∈ next := by
        intro m
        rw [List.mem_append, List.mem_filterMap]
        refine or_congr_right ⟨?_, fun ⟨ys, h⟩ => ⟨_, h, rfl⟩⟩
        rintro ⟨p, hp, he⟩
        cases p with
        | nil => cases he
        | cons a ys => obtain rfl := Option.some.inj he; exact ⟨ys, hp⟩
      have hK' : Kept (LeftCalls g) x next (seen ++ next.filterMap List.head?) := by
        refine ⟨(hmem x).mpr (.inl hK.1), fun y hy => ?_⟩
        rcases (hmem y).mp hy with hy | hy
        · right
          intro m hm
          rcases hK.2 y hy with ⟨ys, hf⟩ | hd
          · refine ⟨(hmem m).mpr ?_, hno y ys m hf hm⟩
            by_cases hs : m ∈ seen
            · exact .inl hs
            · exact .inr (head_nextOf ((mem_stepsOf hwf).mpr ⟨y, ys, m, hf, hm, rfl⟩) hs)
          · exact ⟨(hmem m).mpr (.inl (hd m hm).1), (hd m hm).2⟩
        · exact .inl hy
      by_cases hlist : ∃ m ys, m :: ys ∈ next ∧ m ∈ g.ids
      · obtain ⟨m, ys, hm, hid⟩ := hlist
        refine go_complete hwf hx k _ _ hK' ?_
        obtain ⟨_, _, _, he, hns⟩ := of_mem_nextOf hm
        obtain ⟨rfl, _⟩ := List.cons.inj he
        have : (g.ids.toFinset \ (seen ++ next.filterMap List.head?).toFinset).card <
            (g.ids.toFinset \ seen.toFinset).card := by
          apply Finset.card_lt_card
          refine ⟨fun a ha => ?_, fun h => ?_⟩
          · simp only [Finset.mem_sdiff, List.mem_toFinset] at ha ⊢
            exact ⟨ha.1, fun h => ha.2 ((hmem a).mpr (.inl h))⟩
          · have := h (show m ∈ g.ids.toFinset \ seen.toFinset by simp [hid, hns])
            simp only [Finset.mem_sdiff, List.mem_toFinset] at this
            exact this.2 ((hmem m).mpr (.inr ⟨ys, hm⟩))
        omega
      · -- No node on the new frontier calls anything: what `x` reaches is seen, and not `x`.
        exfalso
        have hclosed : ∀ b, Relation.TransGen (LeftCalls g) x b →
            b ∈ seen ++ next.filterMap List.head? ∧ b ≠ x := by
          have one : ∀ a b, a ∈ seen ++ next.filterMap List.head? → LeftCalls g a b →
              b ∈ seen ++ next.filterMap List.head? ∧ b ≠ x := by
            intro a b ha hab
            rcases hK'.2 a ha with ⟨ys, hf⟩ | hd
            · exact absurd ⟨a, ys, hf, listed_of_calls hab⟩ hlist
            · exact hd b hab
          intro b h
          induction h with
          | single h => exact one _ _ hK'.1 h
          | tail _ h ih => exact one _ _ ih.1 h
        exact (hclosed x hx).2 rfl

private theorem shortestCycle_sound {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {x : NodeId} {c : List NodeId} (h : shortestCycle g (nullable g) x = some c) :
    ∃ xs, c = x :: xs ∧ ChainTo (LeftCalls g) x xs x := by
  refine go_sound hwf _ _ _ (fun p hp => ?_) h
  obtain rfl := List.mem_singleton.mp hp
  refine ⟨[], rfl, fun y ys he m hm => ?_⟩
  obtain ⟨rfl, _⟩ := List.cons.inj he
  exact hm

private theorem shortestCycle_complete {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {x : NodeId} (hx : Relation.TransGen (LeftCalls g) x x) :
    ∃ c, shortestCycle g (nullable g) x = some c := by
  refine go_complete hwf hx _ _ _ ⟨List.mem_singleton_self _, fun y hy => ?_⟩ ?_
  · obtain rfl := List.mem_singleton.mp hy; exact .inl ⟨[], List.mem_singleton_self _⟩
  · have := (Finset.card_le_card (Finset.sdiff_subset (s := g.ids.toFinset)
      (t := [x].toFinset))).trans (List.toFinset_card_le _)
    simp only [Lowered.ids, List.length_map] at this
    unfold Lowered.rounds
    exact Nat.succ_le_succ this

/-- The nodes `leftCycles` searches from: each on a cycle, and the first of its group. -/
private theorem mem_leftCycles {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {c : List NodeId} : c ∈ leftCycles g ↔ ∃ x, x ∈ g.ids ∧ Relation.TransGen (LeftCalls g) x x ∧
      (∀ m ∈ g.ids, Relation.TransGen (LeftCalls g) x m → Relation.TransGen (LeftCalls g) m x →
        ¬ g.ids.idxOf m < g.ids.idxOf x) ∧ shortestCycle g (nullable g) x = some c := by
  have hR : ∀ n b, b ∈ (leftReach g).valueAt ∅ n ↔ Relation.TransGen (LeftCalls g) n b :=
    fun n b => mem_leftReach hwf
  show c ∈ ((g.ids.filter fun n => decide (n ∈ (leftReach g).valueAt ∅ n)).filter fun n =>
      !((g.ids.filter fun n => decide (n ∈ (leftReach g).valueAt ∅ n)).any fun m =>
        decide (m ∈ (leftReach g).valueAt ∅ n ∧ n ∈ (leftReach g).valueAt ∅ m ∧
          g.ids.idxOf m < g.ids.idxOf n))).filterMap (shortestCycle g (nullable g)) ↔ _
  simp only [List.mem_filterMap, List.mem_filter, decide_eq_true_eq, hR, Bool.not_eq_true',
    List.any_eq_false, not_and]
  constructor
  · rintro ⟨x, ⟨⟨hx, hc⟩, hl⟩, hs⟩
    exact ⟨x, hx, hc, fun m hm h₁ h₂ => hl m ⟨hm, h₂.trans h₁⟩ h₁ h₂, hs⟩
  · rintro ⟨x, hx, hc, hl, hs⟩
    exact ⟨x, ⟨⟨hx, hc⟩, fun m hm h₁ h₂ => hl m hm.1 h₁ h₂⟩, hs⟩

theorem A6s_leftCycles_sound_holds : A6s_leftCycles_sound := by
  intro T K V _ g hwf c hc
  obtain ⟨x, _, _, _, hs⟩ := (mem_leftCycles hwf).mp hc
  obtain ⟨xs, rfl, h⟩ := shortestCycle_sound hwf hs
  exact h

theorem A6c_leftCycles_cover_holds : A6c_leftCycles_cover := by
  intro T K V _ g hwf n h
  have hid : ∀ {a b}, Relation.TransGen (LeftCalls g) a b → a ∈ g.ids := by
    intro a b h
    obtain ⟨m, hm, _⟩ := Relation.TransGen.head'_iff.mp h
    exact listed_of_calls hm
  -- The first node of the group of `n`.
  obtain ⟨x, ⟨h₁, h₂⟩, hmin⟩ := WellFounded.has_min
    (InvImage.wf (fun m => g.ids.idxOf m) Nat.lt_wfRel.wf)
    {m | Relation.TransGen (LeftCalls g) n m ∧ Relation.TransGen (LeftCalls g) m n} ⟨n, h, h⟩
  obtain ⟨c, hs⟩ := shortestCycle_complete hwf (h₂.trans h₁)
  obtain ⟨xs, he, _⟩ := shortestCycle_sound hwf hs
  exact ⟨c, (mem_leftCycles hwf).mpr ⟨x, hid h₂, h₂.trans h₁,
    fun m _ hxm hmx => hmin m ⟨h₁.trans hxm, hmx.trans h₂⟩, hs⟩, x, by simp [he], h₁, h₂⟩

theorem A6_leftCycles_none_holds : A6_leftCycles_none := by
  intro T K V _ g hwf
  constructor
  · intro h n hn
    obtain ⟨c, hc, _⟩ := A6c_leftCycles_cover_holds g hwf n hn
    rw [h] at hc; cases hc
  · intro h
    refine List.eq_nil_iff_forall_not_mem.mpr fun c hc => ?_
    have := A6s_leftCycles_sound_holds g hwf c hc
    cases c with
    | nil => exact this
    | cons x xs => exact h x (transGen_of_chainTo this)

/-- In a well-formed lowering, `shape` gives exactly the listed nodes. -/
private theorem shape_listed {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} {s : Shape T K V} : g.shape n = some s ↔ (n, s) ∈ g.nodes := by
  simp only [Lowered.shape, Option.map_eq_some_iff]
  constructor
  · rintro ⟨p, hp, rfl⟩
    have : p.1 = n := by simpa using List.find?_some hp
    exact this ▸ List.mem_of_find?_eq_some hp
  · intro h
    cases hf : g.nodes.find? (fun p => decide (p.1 = n)) with
    | none => simpa using List.find?_eq_none.mp hf _ h
    | some p =>
      have he : p.1 = n := by simpa using List.find?_some hf
      have := List.inj_on_of_nodup_map hwf (List.mem_of_find?_eq_some hf) h he
      exact ⟨p, rfl, by rw [this]⟩

/-- Two productions of one node come from one row. -/
private theorem same_row {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {p q : Prod K} (hp : p ∈ g.prods) (hq : q ∈ g.prods) (h : p.lhs = q.lhs) :
    ∃ r ∈ g.nodes, p ∈ r.2.prods r.1 ∧ q ∈ r.2.prods r.1 := by
  obtain ⟨r, hr, hp⟩ := mem_prods.mp hp
  obtain ⟨r', hr', hq⟩ := mem_prods.mp hq
  have := List.inj_on_of_nodup_map hwf hr hr' (by rw [← lhs_of_mem hp, ← lhs_of_mem hq, h])
  exact ⟨r, hr, hp, this ▸ hq⟩

/-- A nullable right-hand side is one that derives the empty string. -/
private theorem seqNullable_spec {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF) :
    ∀ {α : List (Sym K)}, seqNullable (nullable g) α = true ↔ SeqDerives g α []
  | [] => by simp [seqNullable, SeqDerives.nil]
  | .terminal c :: α => by
    simp only [seqNullable, Bool.false_eq_true, false_iff]
    intro h; cases h
  | .nonterminal m :: α => by
    rw [seqNullable, Bool.and_eq_true, seqNullable_spec hwf, A1_nullable_holds g hwf m]
    constructor
    · rintro ⟨h₁, h₂⟩; exact SeqDerives.node (u₁ := []) h₁ h₂
    · intro h
      generalize hu : ([] : List K) = u at h
      cases h with
      | node h₁ h₂ =>
        obtain ⟨rfl, rfl⟩ := List.append_eq_nil_iff.mp hu.symm
        exact ⟨h₁, h₂⟩

/-- On a closed form whose nodes are all productive, `firstSeq` holds the kinds that
begin what a production's right-hand side derives. -/
private theorem firstSeq_spec {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (hc : g.Closed) (hp : AllProductive g) {q : Prod K} (hq : q ∈ g.prods) {k : K} :
    k ∈ firstSeq (nullable g) (first g) q.rhs ↔ ∃ u, SeqDerives g q.rhs (k :: u) := by
  have hF : ∀ m, k ∈ first g m ↔ ∃ u, DerivesK g m (k :: u) := fun m =>
    ⟨A4_first_sound_holds g hwf hp m k, A3_first_complete_holds g hwf m k⟩
  have hprod : ∀ m, Symbol.nonterminal m ∈ q.rhs → ProductiveSpec g m := fun m hm =>
    hp m (hc.2 q hq m hm)
  have hform := form_of_mem hq
  generalize q.rhs = α at hform hprod
  have single : ∀ {m : NodeId} {w : List K}, SeqDerives g [.nonterminal m] w → DerivesK g m w := by
    intro m w h
    cases h with
    | node h₁ h₂ => cases h₂; simpa using h₁
  cases hform with
  | cls c =>
    constructor
    · intro h; exact ⟨[], .term h .nil⟩
    · rintro ⟨u, h⟩; cases h with | term h _ => exact h
  | nil =>
    constructor
    · intro h; simp [firstSeq] at h
    · rintro ⟨u, h⟩; cases h
  | one m =>
    simp only [firstSeq, ite_self, Finset.union_empty, hF]
    constructor
    · rintro ⟨u, h⟩; exact ⟨u, by simpa using SeqDerives.node h .nil⟩
    · rintro ⟨u, h⟩; exact ⟨u, single h⟩
  | two a b =>
    simp only [firstSeq, Finset.mem_union, ite_self, Finset.union_empty, hF]
    constructor
    · rintro (⟨u, h⟩ | h)
      · obtain ⟨v, hv⟩ := hprod b (by simp)
        exact ⟨u ++ v, by simpa using SeqDerives.node h (.node hv .nil)⟩
      · split at h
        · next hN =>
          obtain ⟨u, h⟩ := (hF b).mp h
          exact ⟨u, by simpa using
            SeqDerives.node (u₁ := []) ((A1_nullable_holds g hwf a).mp hN) (.node h .nil)⟩
        · simp at h
    · rintro ⟨u, h⟩
      generalize hw : k :: u = w at h
      cases h with
      | @node _ _ u₁ u₂ h₁ h₂ =>
        cases u₁ with
        | nil =>
          right
          rw [ite_eq_left ((A1_nullable_holds g hwf a).mpr h₁)]
          rw [List.nil_append] at hw
          exact (hF b).mpr ⟨u, single (hw ▸ h₂)⟩
        | cons k' u₁ =>
          obtain ⟨rfl, _⟩ := List.cons.inj hw
          exact .inl ⟨u₁, h₁⟩

/-- On such a form `predict` is its specification. -/
private theorem mem_predict {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (hc : g.Closed) (hp : AllProductive g) {q : Prod K} (hq : q ∈ g.prods) {la : Option K} :
    la ∈ predict (nullable g) (first g) (follow g) q ↔ PredictSpec g q la := by
  have hN := seqNullable_spec hwf (α := q.rhs)
  have hG : la ∈ (if seqNullable (nullable g) q.rhs then follow g q.lhs else ∅) ↔
      SeqDerives g q.rhs [] ∧ FollowSpec g q.lhs la := by
    rw [← A5_follow_holds g hwf hc hp, ← hN]
    split <;> simp_all
  rw [predict, Finset.mem_union, hG]
  cases la with
  | none => simp [PredictSpec]
  | some k => simp [PredictSpec, firstSeq_spec hwf hc hp hq]

/-- The conflicts of a form, read off its rows. -/
private theorem mem_conflictsOf {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {r : Refusal K} : r ∈ conflictsOf g ↔ ∃ p ∈ g.nodes, ∃ q ∈ p.2.prods p.1,
      ∃ q' ∈ p.2.prods p.1, q.alt < q'.alt ∧
        predict (nullable g) (first g) (follow g) q ∩
          predict (nullable g) (first g) (follow g) q' ≠ ∅ ∧
        r = .conflict p.1 q.alt q'.alt (conflictKind (nullable g) (first g) q q')
          (predict (nullable g) (first g) (follow g) q ∩
            predict (nullable g) (first g) (follow g) q')
          (factorHint g (nullable g) p.1 q.alt q'.alt) := by
  show r ∈ g.nodes.flatMap (fun p => (p.2.prods p.1).flatMap fun q =>
    (p.2.prods p.1).filterMap fun q' => if q.alt < q'.alt ∧
        predict (nullable g) (first g) (follow g) q ∩
          predict (nullable g) (first g) (follow g) q' ≠ ∅ then
      some (.conflict p.1 q.alt q'.alt (conflictKind (nullable g) (first g) q q')
          (predict (nullable g) (first g) (follow g) q ∩
            predict (nullable g) (first g) (follow g) q')
          (factorHint g (nullable g) p.1 q.alt q'.alt)) else none) ↔ _
  simp only [List.mem_flatMap, List.mem_filterMap, Option.ite_none_right_eq_some,
    Option.some.injEq, and_assoc, eq_comm (a := r)]

/-- In a lowered expression each node but the root has its parent, and each
reference points at a rule's root. -/
private theorem lower_parent {T K V : Type} (r : Name) :
    (∀ path (e : Expr T K V), ∀ p ∈ lowerExpr r path e,
      (p.1 = ⟨r, path⟩ ∨ ⟨p.1.rule, p.1.path.dropLast⟩ ∈ (lowerExpr r path e).map (·.1)) ∧
        ∀ o m, p.2 = .ref o m → m.path = []) ∧
    (∀ path i (es : List (Expr T K V)), ∀ p ∈ lowerAlts r path i es,
      ((∃ j, p.1 = ⟨r, path ++ [j]⟩) ∨
        ⟨p.1.rule, p.1.path.dropLast⟩ ∈ (lowerAlts r path i es).map (·.1)) ∧
        ∀ o m, p.2 = .ref o m → m.path = []) := by
  have root : ∀ {path : List Nat} {j : Nat} {s : Shape T K V}
      {l l' : List (NodeId × Shape T K V)} {p : NodeId × Shape T K V}, l' ⊆ l →
      (p.1 = ⟨r, path ++ [j]⟩ ∨ ⟨p.1.rule, p.1.path.dropLast⟩ ∈ l'.map (·.1)) →
      (⟨p.1.rule, p.1.path.dropLast⟩ : NodeId) ∈ (((⟨r, path⟩, s) :: l).map (·.1)) := by
    intro path j s l l' p hl h
    rcases h with h | h
    · rw [h]; simp
    · exact List.mem_cons_of_mem _ (List.map_subset _ hl h)
  apply lowerExpr.mutual_induct
  case case1 => intro path c f p hp; simp only [lowerExpr, List.mem_singleton] at hp; subst hp; simp
  case case2 => intro path v p hp; simp only [lowerExpr, List.mem_singleton] at hp; subst hp; simp
  case case3 =>
    intro path f e ih p hp
    rw [lowerExpr] at hp ⊢
    rcases List.mem_cons.mp hp with rfl | hp
    · simp
    · exact ⟨.inr (root (List.Subset.refl _) (ih p hp).1), (ih p hp).2⟩
  case case4 =>
    intro path f e₁ e₂ ih₁ ih₂ p hp
    rw [lowerExpr] at hp ⊢
    rcases List.mem_cons.mp hp with rfl | hp
    · simp
    · rcases List.mem_append.mp hp with hp | hp
      · exact ⟨.inr (root (List.subset_append_left _ _) (ih₁ p hp).1), (ih₁ p hp).2⟩
      · exact ⟨.inr (root (List.subset_append_right _ _) (ih₂ p hp).1), (ih₂ p hp).2⟩
  case case5 =>
    intro path es ih p hp
    rw [lowerExpr] at hp ⊢
    rcases List.mem_cons.mp hp with rfl | hp
    · simp
    · refine ⟨.inr ?_, (ih p hp).2⟩
      rcases (ih p hp).1 with ⟨j, h⟩ | h
      · exact root (List.Subset.refl _) (.inl h)
      · exact root (j := 0) (List.Subset.refl _) (.inr h)
  case case6 =>
    intro path f e ih p hp
    rw [lowerExpr] at hp ⊢
    rcases List.mem_cons.mp hp with rfl | hp
    · simp
    · exact ⟨.inr (root (List.Subset.refl _) (ih p hp).1), (ih p hp).2⟩
  case case7 =>
    intro path l e ih p hp
    rw [lowerExpr] at hp ⊢
    rcases List.mem_cons.mp hp with rfl | hp
    · simp
    · exact ⟨.inr (root (List.Subset.refl _) (ih p hp).1), (ih p hp).2⟩
  case case8 =>
    intro path o r' p hp
    simp only [lowerExpr, List.mem_singleton] at hp; subst hp
    exact ⟨.inl rfl, fun o m h => by cases h; rfl⟩
  case case9 => intro path i p hp; simp [lowerAlts] at hp
  case case10 =>
    intro path i e es ih₁ ih₂ p hp
    rw [lowerAlts] at hp ⊢
    rw [List.map_append]
    rcases List.mem_append.mp hp with hp | hp
    · refine ⟨?_, (ih₁ p hp).2⟩
      exact (ih₁ p hp).1.imp (fun h => ⟨i, h⟩) (List.mem_append_left _)
    · exact ⟨(ih₂ p hp).1.imp id (List.mem_append_right _), (ih₂ p hp).2⟩

/-- In a lowering, a node below a root has its parent. -/
private theorem parent_listed {T K V : Type} [DecidableEq K] {G : Grammar T K V} {n : NodeId}
    (hn : n ∈ (lower G).ids) (hp : n.path ≠ []) : ⟨n.rule, n.path.dropLast⟩ ∈ (lower G).ids := by
  obtain ⟨p, hpn, rfl⟩ := List.mem_map.mp hn
  obtain ⟨e, he, hm⟩ := List.mem_flatMap.mp hpn
  rcases ((lower_parent e.1).1 _ _ p hm).1 with h | h
  · exact absurd (by rw [h]) hp
  · exact List.map_subset _ (fun _ hx => List.mem_flatMap.mpr ⟨e, he, hx⟩) h

/-- In a lowering, a reference points at a rule's root. -/
private theorem ref_root {T K V : Type} [DecidableEq K] {G : Grammar T K V} {n m : NodeId}
    {o : Nat} (h : (n, Shape.ref o m) ∈ (lower G).nodes) : m = ⟨m.rule, []⟩ := by
  obtain ⟨e, _, hm⟩ := List.mem_flatMap.mp h
  have := ((lower_parent e.1).1 _ _ _ hm).2 o m rfl
  rw [← this]

/-- The refusals of stage 1. -/
private def nameFaults {T K V : Type} [DecidableEq K] (G : Grammar T K V) : List (Refusal K) :=
  (((G.rules.map (·.1)).eraseDups.filter fun r =>
      decide (2 ≤ (G.rules.map (·.1)).count r)).map .duplicateRule) ++
    ((lower G).nodes.filterMap fun p => match p.2 with
      | .ref _ m => if (G.lookup m.rule).isSome then none else some (.undefinedRule m.rule p.1)
      | _ => none) ++
    ((lower G).nodes.filterMap fun p => match p.2 with
      | .ref o m => if o = G.owner then none else some (.foreignReference m.rule p.1)
      | _ => none) ++
    (if (G.lookup G.start).isSome then [] else [.undefinedStart G.start])

/-- The refusals of stage 2. -/
private def structureFaults {T K V : Type} [DecidableEq K] (G : Grammar T K V) :
    List (Refusal K) :=
  ((lower G).nodes.filterMap fun p =>
      if productive (lower G) p.1 then none
      else if p.1.path = [] ∨ productive (lower G) ⟨p.1.rule, p.1.path.dropLast⟩ then
        some (.nonproductive p.1)
      else none) ++
    (((G.rules.map (·.1)).filter fun r => !reachable (lower G) ⟨r, []⟩).map .unreachableRule) ++
    ((leftCycles (lower G)).map .leftRecursion)

/-- `check` in these terms. -/
private theorem check_eq {T K V : Type} [DecidableEq K] (G : Grammar T K V) : check G =
    if !(nameFaults G).isEmpty then .error (nameFaults G) else
    if !(structureFaults G).isEmpty then .error (structureFaults G) else
    if !(conflictsOf (lower G)).isEmpty then .error (conflictsOf (lower G)) else
    .ok ⟨G, lower G, nullableTable (lower G), firstTable (lower G), itemsTable (lower G),
      epsilonTable (lower G)⟩ := rfl

private theorem mem_nameFaults {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {r : Refusal K} : r ∈ nameFaults G ↔
      (∃ x, 2 ≤ (G.rules.map (·.1)).count x ∧ r = .duplicateRule x) ∨
      (∃ n o m, (n, Shape.ref o m) ∈ (lower G).nodes ∧ G.lookup m.rule = none ∧
        r = .undefinedRule m.rule n) ∨
      (∃ n o m, (n, Shape.ref o m) ∈ (lower G).nodes ∧ o ≠ G.owner ∧
        r = .foreignReference m.rule n) ∨
      (G.lookup G.start = none ∧ r = .undefinedStart G.start) := by
  simp only [nameFaults, List.mem_append, or_assoc]
  refine or_congr ?_ (or_congr ?_ (or_congr ?_ ?_))
  · simp only [List.mem_map (f := Refusal.duplicateRule), List.mem_filter, List.mem_eraseDups,
      decide_eq_true_eq]
    constructor
    · rintro ⟨x, ⟨_, h⟩, rfl⟩; exact ⟨x, h, rfl⟩
    · rintro ⟨x, h, rfl⟩; exact ⟨x, ⟨List.count_pos_iff.mp (by omega), h⟩, rfl⟩
  · rw [List.mem_filterMap]
    constructor
    · rintro ⟨⟨n, s⟩, hp, h⟩
      cases s <;> simp only [reduceCtorEq] at h
      case ref o m =>
        split at h
        · cases h
        · next hl => exact ⟨n, o, m, hp, by simpa using hl, (Option.some.inj h).symm⟩
    · rintro ⟨n, o, m, hp, hl, rfl⟩; exact ⟨_, hp, by simp [hl]⟩
  · rw [List.mem_filterMap]
    constructor
    · rintro ⟨⟨n, s⟩, hp, h⟩
      cases s <;> simp only [reduceCtorEq] at h
      case ref o m =>
        split at h
        · cases h
        · next ho => exact ⟨n, o, m, hp, ho, (Option.some.inj h).symm⟩
    · rintro ⟨n, o, m, hp, ho, rfl⟩; exact ⟨_, hp, by simp [ho]⟩
  · cases h : G.lookup G.start <;> simp

/-- Stage 1 is empty exactly when the names are sound. -/
private theorem names_sound {T K V : Type} [DecidableEq K] {G : Grammar T K V} :
    nameFaults G = [] ↔ NamesSound G := by
  rw [List.eq_nil_iff_forall_not_mem]
  constructor
  · intro h
    have hn : (G.rules.map (·.1)).Nodup := List.nodup_iff_count_le_one.mpr fun x => by
      by_contra hx
      exact h _ (mem_nameFaults.mpr (.inl ⟨x, by omega, rfl⟩))
    have hwf := (G3_lower_wf_holds G hn).1
    refine ⟨hn, ?_, fun n o m hs => ?_, fun n o m hs => ?_⟩
    · by_contra hl
      exact h _ (mem_nameFaults.mpr (.inr (.inr (.inr ⟨by simpa using hl, rfl⟩))))
    · by_contra hl
      exact h _ (mem_nameFaults.mpr
        (.inr (.inl ⟨n, o, m, (shape_listed hwf).mp hs, by simpa using hl, rfl⟩)))
    · by_contra ho
      exact h _ (mem_nameFaults.mpr
        (.inr (.inr (.inl ⟨n, o, m, (shape_listed hwf).mp hs, ho, rfl⟩))))
  · intro hs r hr
    have hwf := (G3_lower_wf_holds G hs.names).1
    rcases mem_nameFaults.mp hr with ⟨x, hx, _⟩ | ⟨n, o, m, hp, hl, _⟩ | ⟨n, o, m, hp, ho, _⟩ |
      ⟨hl, _⟩
    · have := List.nodup_iff_count_le_one.mp hs.names x; omega
    · have := hs.refs n o m ((shape_listed hwf).mpr hp); simp [hl] at this
    · exact ho (hs.owned n o m ((shape_listed hwf).mpr hp))
    · have := hs.start; simp [hl] at this

/-- Sound names give a well-formed, closed lowering. -/
private theorem sound_form {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    (h : NamesSound G) : (lower G).WF ∧ (lower G).Closed :=
  ⟨(G3_lower_wf_holds G h.names).1, (G3c_lower_closed_holds G h.names).mpr ⟨h.start, h.refs⟩⟩

private theorem mem_structureFaults {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {r : Refusal K} : r ∈ structureFaults G ↔
      (∃ n ∈ (lower G).ids, productive (lower G) n = false ∧
        (n.path = [] ∨ productive (lower G) ⟨n.rule, n.path.dropLast⟩ = true) ∧
        r = .nonproductive n) ∨
      (∃ x ∈ G.rules.map (·.1), reachable (lower G) ⟨x, []⟩ = false ∧ r = .unreachableRule x) ∨
      (∃ c ∈ leftCycles (lower G), r = .leftRecursion c) := by
  simp only [structureFaults, List.mem_append, or_assoc]
  refine or_congr ?_ (or_congr ?_ ?_)
  · rw [List.mem_filterMap]
    constructor
    · rintro ⟨p, hp, h⟩
      split at h
      · cases h
      · next hP =>
        split at h
        · next hpar =>
          exact ⟨p.1, List.mem_map_of_mem hp, by simpa using hP, hpar, (Option.some.inj h).symm⟩
        · cases h
    · rintro ⟨n, hn, hP, hpar, rfl⟩
      obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
      exact ⟨p, hp, by simp [hP, hpar]⟩
  · simp only [List.mem_map (f := Refusal.unreachableRule), List.mem_filter, Bool.not_eq_true',
      and_assoc, eq_comm (a := r)]
  · simp only [List.mem_map (f := Refusal.leftRecursion), eq_comm (a := r)]

/-- A nonproductive node is reported, itself or through an ancestor. -/
private theorem dead_reported {T K V : Type} [DecidableEq K] {G : Grammar T K V} :
    ∀ (l : Nat) (n : NodeId), n.path.length = l → n ∈ (lower G).ids →
      productive (lower G) n = false →
      ∃ m, Refusal.nonproductive m ∈ structureFaults G ∧ m.rule = n.rule ∧ m.path <+: n.path
  | 0, n, hl, hn, hP => by
    have he : n.path = [] := List.length_eq_zero_iff.mp hl
    exact ⟨n, mem_structureFaults.mpr (.inl ⟨n, hn, hP, .inl he, rfl⟩), rfl, List.prefix_rfl⟩
  | l + 1, n, hl, hn, hP => by
    have hne : n.path ≠ [] := fun h => by simp [h] at hl
    cases hpar : productive (lower G) ⟨n.rule, n.path.dropLast⟩ with
    | true =>
      exact ⟨n, mem_structureFaults.mpr (.inl ⟨n, hn, hP, .inr hpar, rfl⟩), rfl,
        List.prefix_rfl⟩
    | false =>
      obtain ⟨m, hm, hr, hp⟩ := dead_reported l ⟨n.rule, n.path.dropLast⟩
        (by simp [hl]) (parent_listed hn hne) hpar
      exact ⟨m, hm, hr, hp.trans (List.dropLast_prefix _)⟩

private theorem dead_iff {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} : productive g n = false ↔ ¬ ProductiveSpec g n := by
  rw [← A2_productive_holds g hwf n]; simp

/-- With sound names, stage 2 is empty exactly when the structure is sound. -/
private theorem structure_sound {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    (h : NamesSound G) : structureFaults G = [] ↔ AllProductive (lower G) ∧
      (∀ r ∈ G.rules.map (·.1), ReachableSpec (lower G) ⟨r, []⟩) ∧
      (∀ n, ¬ Relation.TransGen (LeftCalls (lower G)) n n) := by
  obtain ⟨hwf, hc⟩ := sound_form h
  rw [List.eq_nil_iff_forall_not_mem, ← A6_leftCycles_none_holds _ hwf]
  constructor
  · intro hs
    refine ⟨fun n hn => ?_, fun r hr => ?_, List.eq_nil_iff_forall_not_mem.mpr fun c hc => ?_⟩
    · by_contra hP
      obtain ⟨m, hm, _⟩ := dead_reported _ n rfl hn ((dead_iff hwf).mpr hP)
      exact hs _ hm
    · by_contra hR
      refine hs _ (mem_structureFaults.mpr (.inr (.inl ⟨r, hr, ?_, rfl⟩)))
      rw [← A2r_reachable_holds _ hwf hc] at hR; simpa using hR
    · exact hs _ (mem_structureFaults.mpr (.inr (.inr ⟨c, hc, rfl⟩)))
  · rintro ⟨hp, hr, hl⟩ r h
    rcases mem_structureFaults.mp h with ⟨n, hn, hP, _⟩ | ⟨x, hx, hR, _⟩ | ⟨c, hc', _⟩
    · exact (dead_iff hwf).mp hP (hp n hn)
    · have := (A2r_reachable_holds _ hwf hc _).mpr (hr x hx); simp [hR] at this
    · rw [hl] at hc'; cases hc'

/-- What `check` gives, by its first stage that refuses. -/
private theorem check_error {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {rs : List (Refusal K)} (h : check G = .error rs) : rs ≠ [] ∧ (rs = nameFaults G ∨
      (nameFaults G = [] ∧ rs = structureFaults G) ∨
      (nameFaults G = [] ∧ structureFaults G = [] ∧ rs = conflictsOf (lower G))) := by
  rw [check_eq] at h
  cases h₁ : nameFaults G with
  | cons a l => rw [h₁] at h; cases h; exact ⟨List.cons_ne_nil _ _, .inl rfl⟩
  | nil =>
    rw [h₁] at h
    cases h₂ : structureFaults G with
    | cons a l => rw [h₂] at h; cases h; exact ⟨List.cons_ne_nil _ _, .inr (.inl ⟨rfl, rfl⟩)⟩
    | nil =>
      rw [h₂] at h
      cases h₃ : conflictsOf (lower G) with
      | cons a l =>
        rw [h₃] at h; cases h; exact ⟨List.cons_ne_nil _ _, .inr (.inr ⟨rfl, rfl, rfl⟩)⟩
      | nil => rw [h₃] at h; cases h

private theorem check_ok {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (h : check G = .ok c) : nameFaults G = [] ∧ structureFaults G = [] ∧
      conflictsOf (lower G) = [] ∧ c.source = G ∧ c.lowered = lower G := by
  rw [check_eq] at h
  cases h₁ : nameFaults G with
  | cons a l => rw [h₁] at h; cases h
  | nil =>
    rw [h₁] at h
    cases h₂ : structureFaults G with
    | cons a l => rw [h₂] at h; cases h
    | nil =>
      rw [h₂] at h
      cases h₃ : conflictsOf (lower G) with
      | cons a l => rw [h₃] at h; cases h
      | nil => rw [h₃] at h; cases h; exact ⟨rfl, rfl, rfl, rfl, rfl⟩

/-- Two productions of one node that a lookahead predicts are reported. -/
private theorem conflict_reported {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) (hc : g.Closed) (hp : AllProductive g) {p q : Prod K} (hp' : p ∈ g.prods)
    (hq : q ∈ g.prods) (hl : p.lhs = q.lhs) (hi : p.alt < q.alt) {la : Option K}
    (h₁ : PredictSpec g p la) (h₂ : PredictSpec g q la) :
    ∃ k s hint, Refusal.conflict p.lhs p.alt q.alt k s hint ∈ conflictsOf g ∧ la ∈ s := by
  obtain ⟨r, hr, hpr, hqr⟩ := same_row hwf hp' hq hl
  have hla := Finset.mem_inter.mpr
    ⟨(mem_predict hwf hc hp hp').mpr h₁, (mem_predict hwf hc hp hq).mpr h₂⟩
  exact ⟨_, _, _, mem_conflictsOf.mpr ⟨r, hr, p, hpr, q, hqr, hi, Finset.ne_empty_of_mem hla,
    by rw [lhs_of_mem hpr]⟩, hla⟩

theorem H1_check_ok_holds : H1_check_ok := by
  intro T K V _ G
  constructor
  · rintro ⟨c, h⟩
    obtain ⟨h₁, h₂, h₃, _⟩ := check_ok h
    have hn := names_sound.mp h₁
    obtain ⟨hwf, hc⟩ := sound_form hn
    obtain ⟨hp, hr, hl⟩ := (structure_sound hn).mp h₂
    refine ⟨hn, hp, hr, hl, fun p hp' q hq he hne la ⟨hpla, hqla⟩ => ?_⟩
    rcases Nat.lt_or_gt_of_ne hne with hi | hi
    · obtain ⟨_, _, _, hm, _⟩ := conflict_reported hwf hc hp hp' hq he hi hpla hqla
      rw [h₃] at hm; cases hm
    · obtain ⟨_, _, _, hm, _⟩ := conflict_reported hwf hc hp hq hp' he.symm hi hqla hpla
      rw [h₃] at hm; cases hm
  · intro hA
    obtain ⟨hwf, hc⟩ := sound_form hA.sound
    have h₁ := names_sound.mpr hA.sound
    have h₂ := (structure_sound hA.sound).mpr ⟨hA.productive, hA.reachable, hA.noLeftRec⟩
    have h₃ : conflictsOf (lower G) = [] := List.eq_nil_iff_forall_not_mem.mpr fun r hr => by
      obtain ⟨p, hpn, q, hq, q', hq', hi, hs, _⟩ := mem_conflictsOf.mp hr
      obtain ⟨la, hla⟩ := Finset.nonempty_iff_ne_empty.mpr hs
      have m₁ := mem_prods.mpr ⟨p, hpn, hq⟩
      have m₂ := mem_prods.mpr ⟨p, hpn, hq'⟩
      obtain ⟨h₁, h₂⟩ := Finset.mem_inter.mp hla
      exact hA.ll1 q m₁ q' m₂ (by rw [lhs_of_mem hq, lhs_of_mem hq']) (Nat.ne_of_lt hi) la
        ⟨(mem_predict hwf hc hA.productive m₁).mp h₁, (mem_predict hwf hc hA.productive m₂).mp h₂⟩
    rw [check_eq, h₁, h₂, h₃]
    exact ⟨_, rfl⟩

theorem H1l_check_lowered_holds : H1l_check_lowered := by
  intro T K V _ G c h
  exact (check_ok h).2.2.2

theorem H1c_check_closed_holds : H1c_check_closed := by
  intro T K V _ G c h
  obtain ⟨h₁, _, _, _, hl⟩ := check_ok h
  rw [hl]; exact sound_form (names_sound.mp h₁)

theorem H2_refusals_hold_holds : H2_refusals_hold := by
  intro T K V _ G rs h
  obtain ⟨hne, h⟩ := check_error h
  refine ⟨hne, fun r hr => ?_⟩
  rcases h with rfl | ⟨h₁, rfl⟩ | ⟨h₁, h₂, rfl⟩
  · rcases mem_nameFaults.mp hr with ⟨x, hx, rfl⟩ | ⟨n, o, m, hp, hl, rfl⟩ |
      ⟨n, o, m, hp, ho, rfl⟩ | ⟨hl, rfl⟩
    · show 2 ≤ (G.rules.filter fun p => p.1 == x).length
      rwa [List.count, List.countP_map, List.countP_eq_length_filter] at hx
    · exact ⟨⟨o, ref_root hp ▸ hp⟩, hl⟩
    · exact ⟨o, ref_root hp ▸ hp, ho⟩
    · exact ⟨rfl, hl⟩
  · obtain ⟨hwf, hc⟩ := sound_form (names_sound.mp h₁)
    rcases mem_structureFaults.mp hr with ⟨n, hn, hP, _, rfl⟩ | ⟨x, hx, hR, rfl⟩ | ⟨c, hc', rfl⟩
    · exact ⟨hn, (dead_iff hwf).mp hP⟩
    · refine ⟨hx, fun h => ?_⟩
      have := (A2r_reachable_holds _ hwf hc _).mpr h; simp [hR] at this
    · exact A6s_leftCycles_sound_holds _ hwf c hc'
  · have hn := names_sound.mp h₁
    obtain ⟨hwf, hc⟩ := sound_form hn
    have hP := ((structure_sound hn).mp h₂).1
    obtain ⟨p, hpn, q, hq, q', hq', hi, hs, rfl⟩ := mem_conflictsOf.mp hr
    have m₁ := mem_prods.mpr ⟨p, hpn, hq⟩
    have m₂ := mem_prods.mpr ⟨p, hpn, hq'⟩
    exact ⟨hi, Finset.nonempty_iff_ne_empty.mpr hs, q, m₁, q', m₂, lhs_of_mem hq, lhs_of_mem hq',
      rfl, rfl, fun la => by
        rw [Finset.mem_inter, mem_predict hwf hc hP m₁, mem_predict hwf hc hP m₂]⟩

theorem H2c_conflicts_complete_holds : H2c_conflicts_complete := by
  intro T K V _ G rs h hs p q hp hq hl hi la hpla hqla
  obtain ⟨hn, hstr⟩ := hs
  obtain ⟨hwf, hc⟩ := sound_form hn
  have h₁ := names_sound.mpr hn
  have h₂ := (structure_sound hn).mpr hstr
  obtain ⟨hne, h⟩ := check_error h
  rcases h with rfl | ⟨_, rfl⟩ | ⟨_, _, rfl⟩
  · exact absurd h₁ hne
  · exact absurd h₂ hne
  · exact conflict_reported hwf hc hstr.1 hp hq hl hi hpla hqla

/-- With sound names, a refusal of stage 2 is among those `check` gives. -/
private theorem structure_kept {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {rs : List (Refusal K)} (h : check G = .error rs) (hs : NamesSound G) {r : Refusal K}
    (hr : r ∈ structureFaults G) : r ∈ rs := by
  obtain ⟨hne, h⟩ := check_error h
  rcases h with rfl | ⟨_, rfl⟩ | ⟨_, h₂, _⟩
  · exact absurd (names_sound.mpr hs) hne
  · exact hr
  · rw [h₂] at hr; cases hr

theorem H2n_nonproductive_complete_holds : H2n_nonproductive_complete := by
  intro T K V _ G rs h hs n hn hnp
  obtain ⟨m, hm, hr, hp⟩ := dead_reported _ n rfl hn ((dead_iff (sound_form hs).1).mpr hnp)
  exact ⟨m, structure_kept h hs hm, hr, hp⟩

theorem H2l_leftRecursion_reported_holds : H2l_leftRecursion_reported := by
  intro T K V _ G rs h hs c hc
  exact structure_kept h hs (mem_structureFaults.mpr (.inr (.inr ⟨c, hc, rfl⟩)))

/-- What `leads` gives, a node begins with. -/
private theorem leads_sound {T K V : Type} [DecidableEq K] {g : Lowered T K V} {s : Sym K} :
    ∀ (k : Nat) (m : NodeId), leads g k m = some s → Leads g m s
  | 0, _, h => by cases h
  | k + 1, m, h => by
    rw [leads] at h
    split at h
    · next hs => cases h; exact .term hs
    · next hs => cases h; exact .ref hs
    · next hs => exact .map hs (leads_sound k _ h)
    · next hs => exact .label hs (leads_sound k _ h)
    · next hs => exact .seq hs (leads_sound k _ h)
    · cases h

/-- What a hint rests on. -/
private theorem hint_parts {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {N : NodeId → Bool} {n : NodeId} {i j : Nat} {s : Sym K}
    (h : factorHint g N n i j = some s) :
    ∃ ms mi mj, g.shape n = some (.alt ms) ∧ ms[i]? = some mi ∧ ms[j]? = some mj ∧
      Leads g mi s ∧ Leads g mj s ∧ seqNullable N [s] = false := by
  unfold factorHint at h
  split at h
  · next ms hs =>
    split at h
    · next mi mj hi hj =>
      split at h
      · next a b ha hb =>
        split at h
        · next hab =>
          obtain ⟨rfl, hN⟩ := hab
          cases h
          exact ⟨ms, mi, mj, hs, hi, hj, leads_sound _ _ ha, leads_sound _ _ hb, hN⟩
        · cases h
      · cases h
    · cases h
  · cases h

private theorem not_nullable_sym {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    (hwf : g.WF) {s : Sym K} (h : seqNullable (nullable g) [s] = false) : ¬ SymNullable g s := by
  cases s with
  | terminal c => exact id
  | nonterminal m =>
    intro hs
    have := (A1_nullable_holds g hwf m).mpr hs
    simp [seqNullable, this] at h

theorem H3_factorHint_sound_holds : H3_factorHint_sound := by
  intro T K V _ g hwf n i j s h
  obtain ⟨ms, mi, mj, hs, hi, hj, h₁, h₂, hN⟩ := hint_parts h
  exact ⟨ms, mi, mj, hs, hi, hj, h₁, h₂, not_nullable_sym hwf hN⟩

/-- What a nullable node begins with is nullable. -/
private theorem lead_nullable {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {m : NodeId} {s : Sym K} (h : Leads g m s) (hm : nullable g m = true) :
    seqNullable (nullable g) [s] = true := by
  have row : ∀ {n : NodeId} {sh : Shape T K V}, g.shape n = some sh → nullable g n = true →
      ∃ q ∈ sh.prods n, seqNullable (nullable g) q.rhs = true := by
    intro n sh hs hn
    have hp := (shape_listed hwf).mp hs
    rw [nullable_eq, row_eq nullable_grows hwf hp] at hn
    exact List.any_eq_true.mp hn
  induction h with
  | term hs =>
    obtain ⟨q, hq, h⟩ := row hs hm
    simp only [Shape.prods, List.mem_singleton] at hq; subst hq; simp [seqNullable] at h
  | ref hs =>
    obtain ⟨q, hq, h⟩ := row hs hm
    simp only [Shape.prods, List.mem_singleton] at hq; subst hq; exact h
  | map hs _ ih =>
    obtain ⟨q, hq, h⟩ := row hs hm
    simp only [Shape.prods, List.mem_singleton] at hq; subst hq
    exact ih (by simpa [seqNullable] using h)
  | label hs _ ih =>
    obtain ⟨q, hq, h⟩ := row hs hm
    simp only [Shape.prods, List.mem_singleton] at hq; subst hq
    exact ih (by simpa [seqNullable] using h)
  | seq hs _ ih =>
    obtain ⟨q, hq, h⟩ := row hs hm
    simp only [Shape.prods, List.mem_singleton] at hq; subst hq
    simp only [seqNullable, Bool.and_eq_true] at h
    exact ih h.1

theorem H3k_hint_firstFirst_holds : H3k_hint_firstFirst := by
  intro T K V _ g hwf n i j k s x h
  obtain ⟨p, hpn, q, hq, q', hq', _, _, he⟩ := mem_conflictsOf.mp h
  injection he with hn hi hj hk _ hx
  subst hn hi hj
  have hh := hx.symm
  refine ⟨?_, hh⟩
  obtain ⟨ms, mi, mj, hs, hmi, hmj, h₁, h₂, hN⟩ := hint_parts hh
  have hp := (shape_listed hwf).mp hs
  have hshape : p.2 = .alt ms := by
    have := List.inj_on_of_nodup_map hwf hpn hp rfl; rw [this]
  -- Each alternative begins with a symbol that is not nullable, so it is not nullable.
  have dead : ∀ {r : Prod K} {m : NodeId}, r ∈ p.2.prods p.1 → ms[r.alt]? = some m →
      Leads g m x → seqNullable (nullable g) r.rhs = false := by
    intro r m hr hm hl
    rw [hshape] at hr
    obtain ⟨⟨m', i⟩, hmem, rfl⟩ := List.mem_map.mp hr
    have := List.mem_zipIdx_iff_getElem?.mp hmem
    obtain rfl : m' = m := Option.some.inj (this.symm.trans hm)
    by_contra hnull
    have := lead_nullable hwf hl (by simpa [seqNullable] using hnull)
    rw [hN] at this; cases this
  rw [hk, conflictKind, dead hq hmi h₁, dead hq' hmj h₂]

/-- What holds of an expression's root and passes from each of its nodes to those that
the node's productions name holds of all its nodes. -/
private theorem lower_named {T K V : Type} (r : Name) (P : NodeId → Prop) :
    (∀ path (e : Expr T K V), P ⟨r, path⟩ →
      (∀ p ∈ lowerExpr r path e, P p.1 → ∀ q ∈ p.2.prods p.1, ∀ m,
        Symbol.nonterminal m ∈ q.rhs → P m) → ∀ p ∈ lowerExpr r path e, P p.1) ∧
    (∀ path i (es : List (Expr T K V)), (∀ j < es.length, P ⟨r, path ++ [i + j]⟩) →
      (∀ p ∈ lowerAlts r path i es, P p.1 → ∀ q ∈ p.2.prods p.1, ∀ m,
        Symbol.nonterminal m ∈ q.rhs → P m) → ∀ p ∈ lowerAlts r path i es, P p.1) := by
  have one : ∀ {path : List Nat} {e : Expr T K V} {s : Shape T K V} {q : Prod K},
      (P ⟨r, path ++ [0]⟩ →
        (∀ p ∈ lowerExpr r (path ++ [0]) e, P p.1 → ∀ q ∈ p.2.prods p.1, ∀ m,
          Symbol.nonterminal m ∈ q.rhs → P m) → ∀ p ∈ lowerExpr r (path ++ [0]) e, P p.1) →
      P ⟨r, path⟩ → q ∈ s.prods ⟨r, path⟩ → Symbol.nonterminal ⟨r, path ++ [0]⟩ ∈ q.rhs →
      (∀ p ∈ (⟨r, path⟩, s) :: lowerExpr r (path ++ [0]) e, P p.1 → ∀ q ∈ p.2.prods p.1, ∀ m,
        Symbol.nonterminal m ∈ q.rhs → P m) →
      ∀ p ∈ (⟨r, path⟩, s) :: lowerExpr r (path ++ [0]) e, P p.1 := by
    intro path e s q ih h0 hq hm hs p hp
    rcases List.mem_cons.mp hp with rfl | hp
    · exact h0
    · exact ih (hs _ List.mem_cons_self h0 q hq _ hm)
        (fun p hp => hs p (List.mem_cons_of_mem _ hp)) p hp
  apply lowerExpr.mutual_induct
  case case1 =>
    intro path c f h0 _ p hp; simp only [lowerExpr, List.mem_singleton] at hp; exact hp ▸ h0
  case case2 =>
    intro path v h0 _ p hp; simp only [lowerExpr, List.mem_singleton] at hp; exact hp ▸ h0
  case case3 =>
    intro path f e ih h0 hs; rw [lowerExpr] at hs ⊢
    exact one ih h0 List.mem_cons_self (List.mem_singleton_self _) hs
  case case4 =>
    intro path f e₁ e₂ ih₁ ih₂ h0 hs p hp
    rw [lowerExpr] at hs hp
    have hc := hs _ List.mem_cons_self h0 _ List.mem_cons_self
    rcases List.mem_cons.mp hp with rfl | hp
    · exact h0
    · rcases List.mem_append.mp hp with hp | hp
      · exact ih₁ (hc _ List.mem_cons_self) (fun p hp => hs p
          (List.mem_cons_of_mem _ (List.mem_append_left _ hp))) p hp
      · exact ih₂ (hc _ (List.mem_cons_of_mem _ List.mem_cons_self)) (fun p hp => hs p
          (List.mem_cons_of_mem _ (List.mem_append_right _ hp))) p hp
  case case5 =>
    intro path es ih h0 hs p hp
    rw [lowerExpr] at hs hp
    rcases List.mem_cons.mp hp with rfl | hp
    · exact h0
    · refine ih (fun j hj => ?_) (fun p hp => hs p (List.mem_cons_of_mem _ hp)) p hp
      rw [Nat.zero_add]
      refine hs _ List.mem_cons_self h0 ⟨⟨r, path⟩, j, [.nonterminal ⟨r, path ++ [j]⟩]⟩ ?_ _
        (List.mem_singleton_self _)
      simp only [Shape.prods, List.mem_map]
      exact ⟨(⟨r, path ++ [j]⟩, j), List.mem_zipIdx_iff_getElem?.mpr (by simp [hj]), rfl⟩
  case case6 =>
    intro path f e ih h0 hs; rw [lowerExpr] at hs ⊢
    exact one ih h0 (List.mem_cons_of_mem _ List.mem_cons_self) List.mem_cons_self hs
  case case7 =>
    intro path l e ih h0 hs; rw [lowerExpr] at hs ⊢
    exact one ih h0 List.mem_cons_self (List.mem_singleton_self _) hs
  case case8 =>
    intro path o r' h0 _ p hp; simp only [lowerExpr, List.mem_singleton] at hp; exact hp ▸ h0
  case case9 => intro path i _ _ p hp; simp [lowerAlts] at hp
  case case10 =>
    intro path i e es ih₁ ih₂ h0 hs p hp
    rw [lowerAlts] at hs hp
    rcases List.mem_append.mp hp with hp | hp
    · exact ih₁ (h0 0 (by simp)) (fun p hp => hs p (List.mem_append_left _ hp)) p hp
    · refine ih₂ (fun j hj => ?_) (fun p hp => hs p (List.mem_append_right _ hp)) p hp
      have := h0 (j + 1) (by simpa using hj)
      rwa [show i + 1 + j = i + (j + 1) by omega]

/-- In an admissible grammar every node is reachable. -/
private theorem all_reachable {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    (hG : Admissible G) {n : NodeId} (hn : n ∈ (lower G).ids) : ReachableSpec (lower G) n := by
  obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hn
  obtain ⟨e, he, hm⟩ := List.mem_flatMap.mp hp
  refine (lower_named e.1 (ReachableSpec (lower G))).1 _ _
    (hG.reachable _ (List.mem_map_of_mem he)) (fun p hp h q hq m hm => ?_) p hm
  have hq' : q ∈ (lower G).prods := mem_prods.mpr ⟨p, List.mem_flatMap.mpr ⟨e, he, hp⟩, hq⟩
  exact reach_prod hq' hm (lhs_of_mem hq ▸ h)

/-- The start derives a string of kinds, then `n`, then `z`. -/
private def Before {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId)
    (z : List K) : Prop :=
  ∃ u : List K, (toCFG g).Derives [Symbol.nonterminal g.start]
    (u.map Symbol.terminal ++ .nonterminal n :: z.map Symbol.terminal)

private theorem follow_of_before {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} : ∀ {z : List K}, Before g n z → FollowSpec g n z.head?
  | [], h => h
  | _ :: z, ⟨u, h⟩ => ⟨u, z, h⟩

/-- What comes before `z` passes to the nodes of a production. -/
private theorem before_step {T K V : Type} [DecidableEq K] {g : Lowered T K V}
    {n : NodeId} {o v w : List (Symbol K NodeId)} {z : List K}
    (hr : (⟨n, o⟩ : ContextFreeRule K NodeId) ∈ (toCFG g).rules) (h : Before g n z)
    (ho : (toCFG g).Derives o (v ++ w)) :
    ∃ u : List K, (toCFG g).Derives [Symbol.nonterminal g.start]
      (u.map Symbol.terminal ++ (v ++ w) ++ z.map Symbol.terminal) := by
  obtain ⟨u, h⟩ := h
  refine ⟨u, h.trans ?_⟩
  have := (((step_of_prod hr).trans ho).append_right (z.map Symbol.terminal)).append_left
    (u.map Symbol.terminal)
  have e : u.map Symbol.terminal ++ (v ++ w ++ z.map Symbol.terminal) =
      u.map Symbol.terminal ++ (v ++ w) ++ z.map Symbol.terminal := by simp
  exact e ▸ this

private theorem before_one {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (hq : q ∈ g.prods) {m : NodeId} (hr : q.rhs = [.nonterminal m]) {z : List K}
    (h : Before g q.lhs z) : Before g m z := by
  obtain ⟨u, h⟩ := before_step (v := [.nonterminal m]) (w := [])
    (rule_of_prod hq (.inr (.inr (.inl ⟨_, hr, rfl⟩)))) h (ContextFreeGrammar.Derives.refl _)
  have e : u.map Symbol.terminal ++ ([Symbol.nonterminal m] ++ []) ++ z.map Symbol.terminal =
      u.map Symbol.terminal ++ .nonterminal m :: z.map Symbol.terminal := by simp
  exact ⟨u, e ▸ h⟩

private theorem before_left {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (hq : q ∈ g.prods) {a b : NodeId} (hr : q.rhs = [.nonterminal a, .nonterminal b])
    {v z : List K} (h : Before g q.lhs z) (hb : DerivesK g b v) : Before g a (v ++ z) := by
  obtain ⟨u, h⟩ := before_step (v := [.nonterminal a]) (w := v.map Symbol.terminal)
    (rule_of_prod hq (.inr (.inr (.inr ⟨_, _, hr, rfl⟩)))) h (hb.append_left [.nonterminal a])
  have e : u.map Symbol.terminal ++ ([Symbol.nonterminal a] ++ v.map Symbol.terminal) ++
      z.map Symbol.terminal =
      u.map Symbol.terminal ++ .nonterminal a :: (v ++ z).map Symbol.terminal := by simp
  exact ⟨u, e ▸ h⟩

private theorem before_right {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (hq : q ∈ g.prods) {a b : NodeId} (hr : q.rhs = [.nonterminal a, .nonterminal b])
    {v z : List K} (h : Before g q.lhs z) (ha : DerivesK g a v) : Before g b z := by
  obtain ⟨u, h⟩ := before_step (v := v.map Symbol.terminal) (w := [.nonterminal b])
    (rule_of_prod hq (.inr (.inr (.inr ⟨_, _, hr, rfl⟩)))) h (ha.append_right [.nonterminal b])
  have e : u.map Symbol.terminal ++ (v.map Symbol.terminal ++ [Symbol.nonterminal b]) ++
      z.map Symbol.terminal =
      (u ++ v).map Symbol.terminal ++ .nonterminal b :: z.map Symbol.terminal := by simp
  exact ⟨u ++ v, e ▸ h⟩

/-- The next lookahead predicts the production that derives what comes next. -/
private theorem predicts_next {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    {u z : List K} (hu : SeqDerives g q.rhs u) (h : Before g q.lhs z) :
    PredictSpec g q (u ++ z).head? := by
  cases u with
  | cons k u => exact .inl ⟨u, hu⟩
  | nil =>
    have := follow_of_before h
    cases z with
    | nil => exact ⟨hu, this⟩
    | cons k z => exact .inr ⟨hu, this⟩

/-- Two trees of one node that read one input from the same place are equal. -/
private theorem tree_unique {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    (hG : Admissible G) (kind : T → K) {n : NodeId} {d₁ : Tree T} {w₁ : List T}
    (h₁ : Valid (lower G) kind n d₁ w₁) : ∀ {d₂ : Tree T} {w₂ x₁ x₂ : List T} {z : List K},
      Valid (lower G) kind n d₂ w₂ → w₁ ++ x₁ = w₂ ++ x₂ →
      Before (lower G) n (x₁.map kind ++ z) → Before (lower G) n (x₂.map kind ++ z) →
      d₁ = d₂ ∧ w₁ = w₂ := by
  have hwf := (G3_lower_wf_holds G hG.sound.names).1
  have str : ∀ {m d w}, Valid (lower G) kind m d w → DerivesK (lower G) m (w.map kind) :=
    fun h => (G1_bridge_holds _ hwf kind _ _).mp ⟨_, h⟩
  have prod : ∀ {m s q}, (lower G).shape m = some s → q ∈ s.prods m → q ∈ (lower G).prods :=
    fun hs hq => mem_prods.mpr ⟨_, (shape_listed hwf).mp hs, hq⟩
  -- Two productions of one node that derive what comes next are one.
  have same : ∀ {p q : Prod K} {u v : List T} {x y : List T} {z : List K},
      p ∈ (lower G).prods → q ∈ (lower G).prods → p.lhs = q.lhs → u ++ x = v ++ y →
      SeqDerives (lower G) p.rhs (u.map kind) → SeqDerives (lower G) q.rhs (v.map kind) →
      Before (lower G) p.lhs (x.map kind ++ z) → Before (lower G) q.lhs (y.map kind ++ z) →
      p.alt = q.alt := by
    intro p q u v x y z hp hq hl he hu hv hx hy
    by_contra hne
    have e : u.map kind ++ (x.map kind ++ z) = v.map kind ++ (y.map kind ++ z) := by
      rw [← List.append_assoc, ← List.append_assoc, ← List.map_append, ← List.map_append, he]
    exact hG.ll1 p hp q hq hl hne _ ⟨predicts_next hu hx, e ▸ predicts_next hv hy⟩
  have node : ∀ {m : NodeId} {u : List K}, DerivesK (lower G) m u →
      SeqDerives (lower G) [.nonterminal m] u := fun h => by simpa using SeqDerives.node h .nil
  induction h₁ with
  | term hs _ =>
    intro d₂ w₂ x₁ x₂ z h₂ he _ _
    cases h₂ <;> simp_all
  | pure hs => intro d₂ w₂ x₁ x₂ z h₂ he _ _; cases h₂ <;> simp_all
  | map hs _ ih =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    cases h with
    | map hs' h' =>
      cases hs.symm.trans hs'
      have hq := prod hs List.mem_cons_self
      obtain ⟨rfl, rfl⟩ := ih h' he (before_one hq rfl hx) (before_one hq rfl hy)
      exact ⟨rfl, rfl⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  | label hs _ ih =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    cases h with
    | label hs' h' =>
      cases hs.symm.trans hs'
      have hq := prod hs List.mem_cons_self
      obtain ⟨rfl, rfl⟩ := ih h' he (before_one hq rfl hx) (before_one hq rfl hy)
      exact ⟨rfl, rfl⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  | ref hs _ ih =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    cases h with
    | ref hs' h' =>
      cases hs.symm.trans hs'
      have hq := prod hs List.mem_cons_self
      obtain ⟨rfl, rfl⟩ := ih h' he (before_one hq rfl hx) (before_one hq rfl hy)
      exact ⟨rfl, rfl⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  | seq hs h₁ h₂ ih₁ ih₂ =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    cases h with
    | seq hs' ha hb =>
      cases hs.symm.trans hs'
      have hq := prod hs List.mem_cons_self
      rw [List.append_assoc, List.append_assoc] at he
      have la := before_left hq rfl hx (str h₂)
      have lb := before_left hq rfl hy (str hb)
      rw [← List.append_assoc, ← List.map_append] at la lb
      obtain ⟨rfl, rfl⟩ := ih₁ ha he la lb
      obtain ⟨rfl, rfl⟩ := ih₂ hb (List.append_cancel_left he)
        (before_right hq rfl hx (str h₁)) (before_right hq rfl hy (str h₁))
      exact ⟨rfl, rfl⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  | @alt n m ms i d w hs hi h₁ ih =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    cases h with
    | @alt _ m' _ i' _ _ hs' hi' h' =>
      cases hs.symm.trans hs'
      have mem : ∀ {i m}, ms[i]? = some m →
          (⟨n, i, [.nonterminal m]⟩ : Prod K) ∈ (lower G).prods := fun h => prod hs (by
        simp only [Shape.prods, List.mem_map]
        exact ⟨(_, _), List.mem_zipIdx_iff_getElem?.mpr h, rfl⟩)
      have : i = i' := same (mem hi) (mem hi') rfl he (node (str h₁)) (node (str h')) hx hy
      subst this
      obtain rfl := Option.some.inj (hi.symm.trans hi')
      obtain ⟨rfl, rfl⟩ := ih h' he (before_one (mem hi) rfl hx) (before_one (mem hi) rfl hy)
      exact ⟨rfl, rfl⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  | @stop n m f hs =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    cases h with
    | stop _ => exact ⟨rfl, rfl⟩
    | more hs' ha hb =>
      cases hs.symm.trans hs'
      have := same (u := []) (prod hs List.mem_cons_self)
        (prod hs (List.mem_cons_of_mem _ List.mem_cons_self)) rfl he .nil
        (by rw [List.map_append]; exact .node (str ha) (node (str hb))) hx hy
      cases this
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *
  | @more n m f d ds u v hs h₁ h₂ ih₁ ih₂ =>
    intro d₂ w₂ x₁ x₂ z h he hx hy
    have h1 := prod hs (List.mem_cons_of_mem _ List.mem_cons_self)
    cases h with
    | stop _ =>
      have := same (v := []) h1 (prod hs List.mem_cons_self) rfl he
        (by rw [List.map_append]; exact .node (str h₁) (node (str h₂))) .nil hx hy
      cases this
    | more hs' ha hb =>
      cases hs.symm.trans hs'
      rw [List.append_assoc, List.append_assoc] at he
      have la := before_left h1 rfl hx (str h₂)
      have lb := before_left h1 rfl hy (str hb)
      rw [← List.append_assoc, ← List.map_append] at la lb
      obtain ⟨rfl, rfl⟩ := ih₁ ha he la lb
      obtain ⟨he', rfl⟩ := ih₂ hb (List.append_cancel_left he)
        (before_right h1 rfl hx (str h₁)) (before_right h1 rfl hy (str h₁))
      cases he'
      exact ⟨rfl, rfl⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *

theorem U1_unambiguous_holds : U1_unambiguous := by
  intro T K V _ G hG kind n w d₁ d₂ h₁ h₂
  have hwf := (G3_lower_wf_holds G hG.sound.names).1
  have hc := (G3c_lower_closed_holds G hG.sound.names).mpr ⟨hG.sound.start, hG.sound.refs⟩
  have hn : n ∈ (lower G).ids := by
    have : ∃ s, (lower G).shape n = some s := by cases h₁ <;> exact ⟨_, ‹_›⟩
    obtain ⟨s, hs⟩ := this
    exact List.mem_map_of_mem ((shape_listed hwf).mp hs)
  -- Something can come after `n`, and it is the same for both trees.
  obtain ⟨α, β, h⟩ := all_reachable hG hn
  have hl := listed_of_derives hwf hc h
  obtain ⟨u, hu⟩ := word_of_form hG.productive α fun m hm =>
    (hl m (List.mem_append_left _ hm)).1
  obtain ⟨z, hz⟩ := word_of_form hG.productive β fun m hm =>
    (hl m (List.mem_append_right _ (List.mem_cons_of_mem _ hm))).1
  have hb : Before (lower G) n z := ⟨u, (h.trans (hu.append_right _)).trans
    ((hz.append_left [.nonterminal n]).append_left _)⟩
  exact (tree_unique hG kind h₁ (x₁ := []) (x₂ := []) (z := z) h₂ rfl hb hb).1

/-- What `check` keeps is the grammar, its lowering and the four finished tables. -/
private theorem checked_eq {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (h : check G = .ok c) :
    c = ⟨G, lower G, nullableTable (lower G), firstTable (lower G), itemsTable (lower G),
      epsilonTable (lower G)⟩ := by
  rw [check_eq] at h
  split at h
  · cases h
  · split at h
    · cases h
    · split at h
      · cases h
      · cases h; rfl

/-- A nullable node has a production whose right-hand side is nullable. -/
private theorem prod_of_nullable {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} {s : Shape T K V} (hs : g.shape n = some s) (h : nullable g n = true) :
    ∃ q ∈ s.prods n, seqNullable (nullable g) q.rhs = true := by
  rw [nullable_eq, row_eq nullable_grows hwf ((shape_listed hwf).mp hs)] at h
  exact List.any_eq_true.mp h

/-- A kind in a node's FIRST class is in that of one of its productions. -/
private theorem prod_of_first {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} {s : Shape T K V} (hs : g.shape n = some s) {k : K} (h : k ∈ first g n) :
    ∃ q ∈ s.prods n, k ∈ firstSeq (nullable g) (first g) q.rhs := by
  rw [first_eq, row_eq (first_grows g) hwf ((shape_listed hwf).mp hs)] at h
  exact mem_firstRow.mp h

/-- A nullable node has a shape. -/
private theorem shape_of_nullable {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} (h : nullable g n = true) : ∃ s, g.shape n = some s := by
  by_contra hn
  have hn : n ∉ g.ids := fun hm => by
    obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hm
    exact hn ⟨p.2, (shape_listed hwf).mpr hp⟩
  have := nullable_eq g n
  rw [tableOf, iterate_eq, Lowered.rounds, Function.iterate_succ_apply', h] at this
  exact Bool.noConfusion (this.trans (valueAt_absent false (nullableRow _) hn))

/-- A node with a non-empty FIRST class has a shape. -/
private theorem shape_of_first {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {n : NodeId} {k : K} (h : k ∈ first g n) : ∃ s, g.shape n = some s := by
  by_contra hn
  have hn : n ∉ g.ids := fun hm => by
    obtain ⟨p, hp, rfl⟩ := List.mem_map.mp hm
    exact hn ⟨p.2, (shape_listed hwf).mpr hp⟩
  have := first_eq g n
  rw [tableOf, iterate_eq, Lowered.rounds, Function.iterate_succ_apply'] at this
  rw [this.trans (valueAt_absent ∅ (firstRow g _) hn)] at h
  exact Finset.notMem_empty k h

/-- Only a class node has a production that is a class. -/
private theorem term_of_prod {T K V : Type} [DecidableEq K] {n m : NodeId} {i : Nat}
    {cl : Finset K} {s : Shape T K V} (h : (⟨m, i, [.terminal cl]⟩ : Prod K) ∈ s.prods n) :
    ∃ f, s = .term cl f := by
  cases s <;> simp [Shape.prods] at h
  obtain ⟨_, _, rfl⟩ := h; exact ⟨_, rfl⟩

/-- The number of listed nodes that `n` reaches by left calls, `n` among them. -/
private def rank {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) : Nat :=
  (g.ids.toFinset.filter fun m => m = n ∨ m ∈ (leftReach g).valueAt ∅ n).card

/-- No rank is above the number of nodes. -/
private theorem rank_le {T K V : Type} [DecidableEq K] (g : Lowered T K V) (n : NodeId) :
    rank g n ≤ g.nodes.length := by
  refine (Finset.card_filter_le _ _).trans ((List.toFinset_card_le _).trans ?_)
  simp [Lowered.ids]

/-- A listed node has a positive rank. -/
private theorem rank_pos {T K V : Type} [DecidableEq K] {g : Lowered T K V} {n : NodeId}
    (h : n ∈ g.ids) : 0 < rank g n :=
  Finset.card_pos.mpr ⟨n, Finset.mem_filter.mpr ⟨List.mem_toFinset.mpr h, .inl rfl⟩⟩

/-- Without left cycles, a left call lowers the rank. -/
private theorem rank_lt {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (hl : ∀ n, ¬ Relation.TransGen (LeftCalls g) n n) {n m : NodeId} (h : LeftCalls g n m) :
    rank g m < rank g n := by
  have reach : ∀ {x}, x = m ∨ x ∈ (leftReach g).valueAt ∅ m →
      Relation.TransGen (LeftCalls g) n x := by
    rintro x (rfl | hx)
    · exact .single h
    · exact .head h ((mem_leftReach hwf).mp hx)
  refine Finset.card_lt_card (Finset.ssubset_iff_subset_ne.mpr ⟨fun x hx => ?_, fun he => ?_⟩)
  · obtain ⟨h₁, h₂⟩ := Finset.mem_filter.mp hx
    exact Finset.mem_filter.mpr ⟨h₁, .inr ((mem_leftReach hwf).mpr (reach h₂))⟩
  · have : n ∈ g.ids.toFinset.filter fun x => x = n ∨ x ∈ (leftReach g).valueAt ∅ n :=
      Finset.mem_filter.mpr ⟨List.mem_toFinset.mpr (listed_of_calls h), .inl rfl⟩
    rw [← he] at this
    exact hl n (reach (Finset.mem_filter.mp this).2)

/-- The first node of a right-hand side is a left call. -/
private theorem calls_head {T K V : Type} [DecidableEq K] {g : Lowered T K V} {q : Prod K}
    (hq : q ∈ g.prods) {a : NodeId} {β : List (Sym K)} (hr : q.rhs = .nonterminal a :: β) :
    LeftCalls g q.lhs a :=
  ⟨q, hq, rfl, [], β, hr, by simp⟩

/-- The second node is a left call when the first is nullable. -/
private theorem calls_second {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    {q : Prod K} (hq : q ∈ g.prods) {a b : NodeId}
    (hr : q.rhs = [.nonterminal a, .nonterminal b]) (ha : nullable g a = true) :
    LeftCalls g q.lhs b :=
  ⟨q, hq, rfl, [.nonterminal a], [], hr, by
    simpa [SymNullable] using (A1_nullable_holds g hwf a).mp ha⟩

/-- After `k` rounds each entry is an empty tree of its node, and each
nullable node of rank at most `k` has one. -/
private theorem epsilon_rounds {T K V : Type} [DecidableEq K] {g : Lowered T K V} (hwf : g.WF)
    (hl : ∀ n, ¬ Relation.TransGen (LeftCalls g) n n) (kind : T → K) (k : Nat) :
    ∀ n, (∀ d, ((epsilonStep g (nullable g))^[k] (g.blank none)).valueAt none n = some d →
        Valid g kind n d []) ∧
      (nullable g n = true → rank g n ≤ k →
        ∃ d, ((epsilonStep g (nullable g))^[k] (g.blank none)).valueAt none n = some d) := by
  induction k with
  | zero =>
    intro n
    refine ⟨fun d h => ?_, fun hn hk => ?_⟩
    · rw [Function.iterate_zero, id, blank_valueAt] at h; cases h
    · obtain ⟨s, hs⟩ := shape_of_nullable hwf hn
      have := rank_pos (List.mem_map_of_mem ((shape_listed hwf).mp hs))
      dsimp only at this
      omega
  | succ k ih =>
    intro n
    rw [Function.iterate_succ_apply']
    generalize (epsilonStep g (nullable g))^[k] (g.blank none) = tb at ih
    by_cases hn : n ∈ g.ids
    · obtain ⟨⟨n, s⟩, hp, rfl⟩ := List.mem_map.mp hn
      have hs := (shape_listed hwf).mpr hp
      unfold epsilonStep
      rw [valueAt_map hwf none _ hp]
      dsimp only
      cases hN : nullable g n with
      | false => simp
      | true =>
      simp only [Bool.true_eq_false, ite_false, true_implies]
      have mem : ∀ {q}, q ∈ s.prods n → q ∈ g.prods := fun h => mem_prods.mpr ⟨_, hp, h⟩
      -- A nullable node that `n` left-calls has its tree by now.
      have earlier : rank g n ≤ k + 1 → ∀ {q : Prod K} {a : NodeId} {β}, q ∈ s.prods n →
          q.rhs = .nonterminal a :: β → nullable g a = true → ∃ d, tb.valueAt none a = some d := by
        intro hk q a β hq hr ha
        have := rank_lt hwf hl (calls_head (mem hq) hr)
        rw [lhs_of_mem hq] at this
        exact (ih a).2 ha (by omega)
      obtain ⟨q, hq, hsn⟩ := prod_of_nullable hwf hs hN
      cases s with
      | term c f => simp [Shape.prods] at hq; subst hq; simp [seqNullable] at hsn
      | pure v => exact ⟨fun d h => by cases h; exact .pure hs, fun _ => ⟨_, rfl⟩⟩
      | star f m => exact ⟨fun d h => by cases h; exact .stop hs, fun _ => ⟨_, rfl⟩⟩
      | map f m =>
        refine ⟨fun d h => ?_, fun hk => ?_⟩
        · obtain ⟨d, h₁, rfl⟩ := Option.map_eq_some_iff.mp h
          exact .map hs ((ih m).1 d h₁)
        · have hq' := hq
          simp [Shape.prods] at hq; subst hq; simp [seqNullable] at hsn
          obtain ⟨d, h⟩ := earlier hk hq' rfl hsn
          exact ⟨_, by simp [h]; rfl⟩
      | label l m =>
        refine ⟨fun d h => ?_, fun hk => ?_⟩
        · obtain ⟨d, h₁, rfl⟩ := Option.map_eq_some_iff.mp h
          exact .label hs ((ih m).1 d h₁)
        · have hq' := hq
          simp [Shape.prods] at hq; subst hq; simp [seqNullable] at hsn
          obtain ⟨d, h⟩ := earlier hk hq' rfl hsn
          exact ⟨_, by simp [h]; rfl⟩
      | ref o m =>
        refine ⟨fun d h => ?_, fun hk => ?_⟩
        · obtain ⟨d, h₁, rfl⟩ := Option.map_eq_some_iff.mp h
          exact .ref hs ((ih m).1 d h₁)
        · have hq' := hq
          simp [Shape.prods] at hq; subst hq; simp [seqNullable] at hsn
          obtain ⟨d, h⟩ := earlier hk hq' rfl hsn
          exact ⟨_, by simp [h]; rfl⟩
      | seq f a b =>
        refine ⟨fun d h => ?_, fun hk => ?_⟩
        · dsimp only at h
          split at h
          · next da db h₁ h₂ =>
            cases h
            exact Valid.seq (w₁ := []) (w₂ := []) hs ((ih a).1 _ h₁) ((ih b).1 _ h₂)
          · cases h
        · have hq' := hq
          simp [Shape.prods] at hq; subst hq; simp [seqNullable] at hsn
          obtain ⟨d₁, h₁⟩ := earlier hk hq' rfl hsn.1
          have := rank_lt hwf hl (calls_second hwf (mem hq') rfl hsn.1)
          obtain ⟨d₂, h₂⟩ := (ih b).2 hsn.2 (by dsimp only at this; omega)
          exact ⟨_, by simp only [h₁, h₂]; rfl⟩
      | alt ms =>
        refine ⟨fun d h => ?_, fun hk => ?_⟩
        · dsimp only at h
          split at h
          · split at h
            · next i _ m hm =>
              obtain ⟨d, h₁, rfl⟩ := Option.map_eq_some_iff.mp h
              exact .alt hs hm ((ih m).1 d h₁)
            · cases h
          · cases h
        · simp only [Shape.prods, List.mem_map] at hq
          obtain ⟨⟨m, i⟩, hm, rfl⟩ := hq
          simp [seqNullable] at hsn
          have hsome : (ms.findIdx? (nullable g)).isSome := by
            rw [List.findIdx?_isSome, List.any_eq_true]
            exact ⟨m, List.fst_mem_of_mem_zipIdx hm, hsn⟩
          obtain ⟨j, hj⟩ := Option.isSome_iff_exists.mp hsome
          obtain ⟨hlt, hj', _⟩ := List.findIdx?_eq_some_iff_getElem.mp hj
          obtain ⟨d, h⟩ := earlier hk (q := ⟨n, j, [.nonterminal ms[j]]⟩) (by
            simp only [Shape.prods, List.mem_map]
            exact ⟨(ms[j], j), List.mem_zipIdx_iff_getElem?.mpr (by simp [hlt]), rfl⟩) rfl hj'
          exact ⟨_, by simp [hj, hlt, h]; rfl⟩
    · have hv : (epsilonStep g (nullable g) tb).valueAt none n = none :=
        valueAt_absent none _ hn
      rw [hv]
      refine ⟨fun _ h => (by cases h), fun h _ => ?_⟩
      obtain ⟨s, hs⟩ := shape_of_nullable hwf h
      exact absurd (List.mem_map_of_mem ((shape_listed hwf).mp hs)) hn

/-- Exact repetition is iteration. -/
private theorem repeatSteps_eq {α : Type} (step : α → α) :
    ∀ (k : Nat) (a : α), repeatSteps step k a = step^[k] a
  | 0, _ => rfl
  | k + 1, a => repeatSteps_eq step k (step a)

/-- What the parser's proofs use of a checked grammar. -/
private inductive Ready {T K V : Type} [DecidableEq K] (G : Grammar T K V)
    (c : Checked T K V) : Prop
  | intro (adm : Admissible G) (source : c.source = G) (lowered : c.lowered = lower G)
      (null : ∀ n, c.nullableOf n = nullable (lower G) n)
      (fst : ∀ n, c.firstOf n = first (lower G) n)
      (eps : ∀ (kind : T → K) (n : NodeId),
        (∀ d, c.epsilonOf n = some d → Valid (lower G) kind n d []) ∧
          (nullable (lower G) n = true → ∃ d, c.epsilonOf n = some d)) : Ready G c

/-- The grammar is admissible. -/
private theorem Ready.adm {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) :
    Admissible G := by
  cases R; assumption

/-- The checked grammar keeps its source. -/
private theorem Ready.source {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) :
    c.source = G := by
  cases R; assumption

/-- It keeps the lowering. -/
private theorem Ready.lowered {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) :
    c.lowered = lower G := by
  cases R; assumption

/-- Its nullable table answers as `nullable` does. -/
private theorem Ready.null {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) :
    ∀ n, c.nullableOf n = nullable (lower G) n := by
  cases R; assumption

/-- Its FIRST table answers as `first` does. -/
private theorem Ready.fst {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) :
    ∀ n, c.firstOf n = first (lower G) n := by
  cases R; assumption

/-- Its empty trees are valid, and each nullable node has one. -/
private theorem Ready.eps {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) :
    ∀ (kind : T → K) (n : NodeId),
      (∀ d, c.epsilonOf n = some d → Valid (lower G) kind n d []) ∧
        (nullable (lower G) n = true → ∃ d, c.epsilonOf n = some d) := by
  cases R; assumption

/-- A checked grammar is ready. -/
private theorem ready {T K V : Type} [DecidableEq K] {G : Grammar T K V} {c : Checked T K V}
    (h : check G = .ok c) : Ready G c := by
  have hA := (H1_check_ok_holds G).mp ⟨c, h⟩
  obtain rfl := checked_eq h
  have hwf := (G3_lower_wf_holds G hA.sound.names).1
  refine ⟨hA, rfl, rfl, fun _ => rfl, fun _ => rfl, fun kind n => ?_⟩
  have := epsilon_rounds hwf hA.noLeftRec kind (lower G).rounds n
  rw [← repeatSteps_eq] at this
  exact ⟨this.1, fun hn => this.2 hn (Nat.le_succ_of_le (rank_le _ n))⟩

/-- The entries an expansion pushes for a production, top first. -/
private inductive Opens {K : Type} : Prod K → List (Entry K) → Prop
  | cls {n : NodeId} {i : Nat} {c : Finset K} : Opens ⟨n, i, [.terminal c]⟩ [.cls c]
  | one {n a : NodeId} {i : Nat} : Opens ⟨n, i, [.nonterminal a]⟩ [.node a, .close n i 1]
  | two {n a b : NodeId} {i : Nat} :
      Opens ⟨n, i, [.nonterminal a, .nonterminal b]⟩ [.node a, .node b, .close n i 2]

/-- Tree `d` of a node comes from production `q` and reads `u`. For a
right-hand side with nodes, `build` makes `d` from their trees. A class
gives the leaf of its token. For an empty one `d` is left open. -/
private inductive Made {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (kind : T → K) : Prod K → Tree T → List T → Prop
  | cls {n : NodeId} {i : Nat} {cl : Finset K} {t : T} :
      kind t ∈ cl → Made G c kind ⟨n, i, [.terminal cl]⟩ (.tok t) [t]
  | nil {n : NodeId} {i : Nat} {d : Tree T} : Made G c kind ⟨n, i, []⟩ d []
  | one {n a : NodeId} {i : Nat} {d₁ d : Tree T} {u : List T} :
      Valid (lower G) kind a d₁ u → build c n i [d₁] = some d →
      Made G c kind ⟨n, i, [.nonterminal a]⟩ d u
  | two {n a b : NodeId} {i : Nat} {d₁ d₂ d : Tree T} {u₁ u₂ : List T} :
      Valid (lower G) kind a d₁ u₁ → Valid (lower G) kind b d₂ u₂ →
      build c n i [d₁, d₂] = some d →
      Made G c kind ⟨n, i, [.nonterminal a, .nonterminal b]⟩ d (u₁ ++ u₂)

/-- Every tree of a node comes from one of its productions. -/
private theorem made_of_valid {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {n : NodeId} {d : Tree T} {u : List T}
    (h : Valid (lower G) kind n d u) :
    ∃ s, (lower G).shape n = some s ∧ ∃ q ∈ s.prods n, Made G c kind q d u := by
  have hc := R.lowered
  cases h with
  | term hs hk => exact ⟨_, hs, _, List.mem_singleton_self _, .cls hk⟩
  | pure hs => exact ⟨_, hs, _, List.mem_singleton_self _, .nil⟩
  | map hs h => exact ⟨_, hs, _, List.mem_singleton_self _, .one h (by simp [build, hc, hs])⟩
  | label hs h => exact ⟨_, hs, _, List.mem_singleton_self _, .one h (by simp [build, hc, hs])⟩
  | ref hs h => exact ⟨_, hs, _, List.mem_singleton_self _, .one h (by simp [build, hc, hs])⟩
  | seq hs h₁ h₂ =>
    exact ⟨_, hs, _, List.mem_singleton_self _, .two h₁ h₂ (by simp [build, hc, hs])⟩
  | @alt _ m ms i d _ hs hi h =>
    refine ⟨_, hs, ⟨n, i, [.nonterminal m]⟩, ?_, .one h (by simp [build, hc, hs])⟩
    simp only [Shape.prods, List.mem_map]
    exact ⟨(_, _), List.mem_zipIdx_iff_getElem?.mpr hi, rfl⟩
  | stop hs => exact ⟨_, hs, _, List.mem_cons_self, .nil⟩
  | more hs h₁ h₂ =>
    exact ⟨_, hs, _, List.mem_cons_of_mem _ (List.mem_singleton_self _),
      .two h₁ h₂ (by simp [build, hc, hs])⟩

/-- A close marker of a production with one node builds a tree of its node. -/
private theorem build_one {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {n a : NodeId} {i : Nat}
    {s : Shape T K V} (hs : (lower G).shape n = some s)
    (hq : ⟨n, i, [.nonterminal a]⟩ ∈ s.prods n) {d : Tree T} {u : List T}
    (h : Valid (lower G) kind a d u) :
    ∃ t, build c n i [d] = some t ∧ Valid (lower G) kind n t u := by
  have hc := R.lowered
  cases s <;> simp [Shape.prods] at hq
  case map => obtain ⟨_, rfl⟩ := hq; exact ⟨_, by simp only [build, hc, hs], .map hs h⟩
  case label => obtain ⟨_, rfl⟩ := hq; exact ⟨_, by simp only [build, hc, hs], .label hs h⟩
  case ref => obtain ⟨_, rfl⟩ := hq; exact ⟨_, by simp only [build, hc, hs], .ref hs h⟩
  case alt ms =>
    have hi := List.mem_zipIdx_iff_getElem?.mp hq
    exact ⟨_, by simp only [build, hc, hs], .alt hs hi h⟩

/-- A close marker of a production with two nodes builds a tree of its node. -/
private theorem build_two {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {n a b : NodeId} {i : Nat}
    {s : Shape T K V} (hs : (lower G).shape n = some s)
    (hq : ⟨n, i, [.nonterminal a, .nonterminal b]⟩ ∈ s.prods n) {d₁ d₂ : Tree T} {u₁ u₂ : List T}
    (h₁ : Valid (lower G) kind a d₁ u₁) (h₂ : Valid (lower G) kind b d₂ u₂) :
    ∃ t, build c n i [d₁, d₂] = some t ∧ Valid (lower G) kind n t (u₁ ++ u₂) := by
  have hc := R.lowered
  cases s <;> simp [Shape.prods] at hq
  case seq => obtain ⟨_, rfl, rfl⟩ := hq; exact ⟨_, by simp only [build, hc, hs], .seq hs h₁ h₂⟩
  case star f m =>
    obtain ⟨_, rfl, rfl⟩ := hq
    cases h₂ with
    | stop _ => exact ⟨_, by simp only [build, hc, hs], .more hs h₁ (.stop hs)⟩
    | more h h' h'' => exact ⟨_, by simp only [build, hc, hs], .more hs h₁ (.more h h' h'')⟩
    | _ => simp only [hs, Option.some.injEq, reduceCtorEq] at *

/-- An expansion opens a production that can start with the lookahead. -/
private theorem expand_opens {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {n : NodeId} {k : K} (h : k ∈ first (lower G) n) :
    ∃ s, (lower G).shape n = some s ∧ ∃ q ∈ s.prods n,
      k ∈ firstSeq (nullable (lower G)) (first (lower G)) q.rhs ∧
      ∃ es, expand c n (some k) = some es ∧ Opens q es := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  have hc := R.lowered
  obtain ⟨s, hs⟩ := shape_of_first hwf h
  obtain ⟨q, hq, hk⟩ := prod_of_first hwf hs h
  refine ⟨s, hs, ?_⟩
  cases s with
  | term cl f =>
    simp [Shape.prods] at hq; subst hq
    exact ⟨_, List.mem_singleton_self _, hk, _, by simp only [expand, hc, hs], .cls⟩
  | pure v => simp [Shape.prods] at hq; subst hq; simp [firstSeq] at hk
  | map f m =>
    simp [Shape.prods] at hq; subst hq
    exact ⟨_, List.mem_singleton_self _, hk, _, by simp only [expand, hc, hs], .one⟩
  | label f m =>
    simp [Shape.prods] at hq; subst hq
    exact ⟨_, List.mem_singleton_self _, hk, _, by simp only [expand, hc, hs], .one⟩
  | ref f m =>
    simp [Shape.prods] at hq; subst hq
    exact ⟨_, List.mem_singleton_self _, hk, _, by simp only [expand, hc, hs], .one⟩
  | seq f a b =>
    simp [Shape.prods] at hq; subst hq
    exact ⟨_, List.mem_singleton_self _, hk, _, by simp only [expand, hc, hs], .two⟩
  | star f m =>
    refine ⟨q, hq, hk, ?_⟩
    simp [Shape.prods] at hq
    rcases hq with rfl | rfl
    · simp [firstSeq] at hk
    · exact ⟨_, by simp only [expand, hc, hs], .two⟩
  | alt ms =>
    simp only [Shape.prods, List.mem_map] at hq
    obtain ⟨⟨m, i⟩, hm, rfl⟩ := hq
    have hsome : (ms.findIdx? fun a => admits (c.firstOf a) (some k)).isSome := by
      rw [List.findIdx?_isSome, List.any_eq_true]
      exact ⟨m, List.fst_mem_of_mem_zipIdx hm, by simpa [firstSeq, admits, R.fst] using hk⟩
    obtain ⟨j, hj⟩ := Option.isSome_iff_exists.mp hsome
    obtain ⟨hlt, hj', _⟩ := List.findIdx?_eq_some_iff_getElem.mp hj
    refine ⟨⟨n, j, [.nonterminal ms[j]]⟩, ?_, ?_, [.node ms[j], .close n j 1], ?_, .one⟩
    · simp only [Shape.prods, List.mem_map]
      exact ⟨(ms[j], j), List.mem_zipIdx_iff_getElem?.mpr (by simp [hlt]), rfl⟩
    · simpa [firstSeq, admits, R.fst] using hj'
    · simp [expand, hc, hs, hj, hlt]

/-- What one step that goes on does to the state. The targets before and
after are left open, so nothing proved from a move says anything of them. -/
private inductive Move {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (kind : T → K) : Option T → State T K → State T K → Prop
  | close {la : Option T} {n : NodeId} {i r p : Nat} {rest : List (Entry K)}
      {ts : List (Tree T)} {g g' : Option Nat} {d : Tree T} :
      build c n i (ts.take r).reverse = some d →
      Move G c kind la ⟨.close n i r :: rest, ts, p, g⟩ ⟨rest, d :: ts.drop r, p, g'⟩
  | read {t : T} {cl : Finset K} {p : Nat} {rest : List (Entry K)}
      {ts : List (Tree T)} {g g' : Option Nat} :
      kind t ∈ cl →
      Move G c kind (some t) ⟨.cls cl :: rest, ts, p, g⟩ ⟨rest, .tok t :: ts, p + 1, g'⟩
  | expand {t : T} {n : NodeId} {s : Shape T K V} {q : Prod K} {es : List (Entry K)} {p : Nat}
      {rest : List (Entry K)} {ts : List (Tree T)} {g g' : Option Nat} :
      kind t ∈ first (lower G) n → (lower G).shape n = some s → q ∈ s.prods n →
      kind t ∈ firstSeq (nullable (lower G)) (first (lower G)) q.rhs → Opens q es →
      Move G c kind (some t) ⟨.node n :: rest, ts, p, g⟩ ⟨es ++ rest, ts, p, g'⟩
  | skip {la : Option T} {n : NodeId} {p : Nat} {rest : List (Entry K)}
      {ts : List (Tree T)} {g g' : Option Nat} {d : Tree T} :
      admits (first (lower G) n) (la.map kind) = false → nullable (lower G) n = true →
      Valid (lower G) kind n d [] →
      Move G c kind la ⟨.node n :: rest, ts, p, g⟩ ⟨rest, d :: ts, p, g'⟩

/-- Every step that goes on is such a move. -/
private theorem move_of_step {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {la : Option T} {s s' : State T K}
    (h : step c kind la s = .next s') : Move G c kind la s s' := by
  obtain ⟨stack, ts, p, g⟩ := s
  match stack with
  | [] =>
    simp only [step] at h
    split at h
    · split at h
      · split at h <;> cases h
      · cases h
    · cases h
    · cases h
  | .close n i r :: rest =>
    simp only [step] at h
    split at h
    · next hb => cases h; exact .close hb
    · cases h
  | .cls cl :: rest =>
    simp only [step] at h
    split at h
    · split at h
      · next ha => cases h; exact .read (by simpa [admits] using ha)
      · cases h
    · cases h
  | .node m :: rest =>
    simp only [step] at h
    split at h
    · next ha =>
      cases la with
      | none => simp [admits] at ha
      | some t =>
        have hk : kind t ∈ first (lower G) m := by simpa [admits, R.fst] using ha
        obtain ⟨s, hs, q, hq, hkq, es, he, ho⟩ := expand_opens R hk
        simp only [Option.map_some, he] at h
        cases h
        exact .expand hk hs hq hkq ho
    · next ha =>
      split at h
      · next hn =>
        split at h
        · next he =>
          cases h
          exact .skip (by simpa [R.fst] using ha) (by rw [← R.null]; exact hn)
            ((R.eps kind m).1 _ he)
        · cases h
        · cases h
      · cases h

/-- The stack `st` over the finished trees `ts` can read `x` and leave the
one tree `D`. -/
private inductive Finish {T K V : Type} [DecidableEq K] (G : Grammar T K V)
    (c : Checked T K V) (kind : T → K) (D : Tree T) :
    List (Entry K) → List (Tree T) → List T → Prop
  | done : Finish G c kind D [] [D] []
  | node {n : NodeId} {d : Tree T} {u x : List T} {st : List (Entry K)} {ts : List (Tree T)} :
      Valid (lower G) kind n d u → Finish G c kind D st (d :: ts) x →
      Finish G c kind D (.node n :: st) ts (u ++ x)
  | cls {cl : Finset K} {t : T} {x : List T} {st : List (Entry K)} {ts : List (Tree T)} :
      kind t ∈ cl → Finish G c kind D st (.tok t :: ts) x →
      Finish G c kind D (.cls cl :: st) ts (t :: x)
  | close {n : NodeId} {i r : Nat} {d : Tree T} {x : List T} {st : List (Entry K)}
      {ts : List (Tree T)} :
      build c n i (ts.take r).reverse = some d → Finish G c kind D st (d :: ts.drop r) x →
      Finish G c kind D (.close n i r :: st) ts x

/-- A word with a next token is that token and the rest. -/
private theorem drop_cons {T : Type} {w : List T} {p : Nat} {t : T} (h : some t = w[p]?) :
    w.drop p = t :: w.drop (p + 1) := by
  obtain ⟨hp, rfl⟩ := List.getElem?_eq_some_iff.mp h.symm
  exact List.drop_eq_getElem_cons hp

/-- A move loses nothing: what can finish after it could finish before it. -/
private theorem finish_back {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {w : List T} {D : Tree T}
    {la : Option T} {s s' : State T K} (h : Move G c kind la s s') (hla : la = w[s.pos]?)
    (hf : Finish G c kind D s'.stack s'.trees (w.drop s'.pos)) :
    Finish G c kind D s.stack s.trees (w.drop s.pos) := by
  cases h with
  | close hb => exact .close hb hf
  | read hk => rw [drop_cons hla]; exact .cls hk hf
  | skip _ _ hd => exact .node hd hf
  | expand hk hs hq hkq ho =>
    dsimp only at hf ⊢
    generalize List.drop _ w = x at hf
    cases ho with
    | cls =>
      cases hf with
      | cls hk hf =>
        obtain ⟨f, rfl⟩ := term_of_prod hq
        exact Finish.node (u := [_]) (.term hs hk) hf
    | one =>
      obtain rfl := lhs_of_mem hq
      cases hf with
      | node h₁ hf =>
        cases hf with
        | close hb hf =>
          obtain ⟨t, ht, hv⟩ := build_one R hs hq h₁
          obtain rfl := Option.some.inj (ht.symm.trans hb)
          exact .node hv hf
    | two =>
      obtain rfl := lhs_of_mem hq
      cases hf with
      | node h₁ hf =>
        cases hf with
        | node h₂ hf =>
          cases hf with
          | close hb hf =>
            obtain ⟨t, ht, hv⟩ := build_two R hs hq h₁ h₂
            obtain rfl := Option.some.inj (ht.symm.trans hb)
            rw [← List.append_assoc]
            exact .node hv hf

/-- The parser accepts only at the end of input, with an empty stack over
one tree, and with that tree's value. -/
private theorem step_ok {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {la : Option T} {s : State T K}
    {d : Tree T} {v : V} (h : step c kind la s = .done (.ok d v)) :
    la = none ∧ s.stack = [] ∧ s.trees = [d] ∧ eval (lower G) (lower G).start d = some v := by
  obtain ⟨stack, ts, p, g⟩ := s
  match stack with
  | [] =>
    simp only [step] at h
    split at h
    · split at h
      · next e he =>
        split at h
        · next hv =>
          cases h
          rw [R.source] at he hv
          refine ⟨rfl, rfl, rfl, ?_⟩
          rw [← hv]
          exact (G2_lower_holds G R.adm.sound.names kind _ e he _ []).2.symm
        · cases h
      · cases h
    · cases h
    · cases h
  | .close n i r :: rest => simp only [step] at h; split at h <;> cases h
  | .cls cl :: rest =>
    simp only [step] at h
    split at h
    · split at h <;> cases h
    · cases h
  | .node m :: rest =>
    simp only [step] at h
    split at h
    · split at h <;> cases h
    · split at h
      · split at h <;> cases h
      · cases h

/-- An accepting run reads the rest of the input into the tree it returns. -/
private theorem run_sound {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {w : List T} {D : Tree T} {v : V}
    (f : Nat) : ∀ s : State T K, run c kind w f s = .ok D v →
      Finish G c kind D s.stack s.trees (w.drop s.pos) ∧
        eval (lower G) (lower G).start D = some v := by
  induction f with
  | zero => intro s h; cases h
  | succ f ih =>
    intro s h
    rw [run] at h
    split at h
    · next s' hs =>
      obtain ⟨hf, hv⟩ := ih s' h
      exact ⟨finish_back R (move_of_step R hs) rfl hf, hv⟩
    · next r hs =>
      subst h
      obtain ⟨hla, h₁, h₂, hv⟩ := step_ok R hs
      rw [h₁, h₂, List.drop_eq_nil_iff.mpr (List.getElem?_eq_none_iff.mp hla)]
      exact ⟨.done, hv⟩

theorem P2_parse_sound_holds : P2_parse_sound := by
  intro T K V _ G c hc kind w d v h
  have R := ready hc
  obtain ⟨hf, hv⟩ := run_sound R _ _ h
  refine ⟨?_, hv⟩
  simp only [State.init, R.lowered, List.drop_zero] at hf
  generalize w = x at hf
  cases hf with
  | node h hf => cases hf; simpa using h

/-- Whatever valid trees the entries of a stack give, every close marker
can build, and one tree of the start node is left. -/
private def Good {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (kind : T → K) (stack : List (Entry K)) : List (Tree T) → Prop :=
  stack.foldr (fun entry rest ts => match entry with
    | .close n i r => ∃ d, build c n i (ts.take r).reverse = some d ∧ rest (d :: ts.drop r)
    | .cls cl => ∀ t, kind t ∈ cl → rest (.tok t :: ts)
    | .node n => ∀ d u, Valid (lower G) kind n d u → rest (d :: ts))
    fun ts => ∃ d u, ts = [d] ∧ Valid (lower G) kind (lower G).start d u

/-- A move keeps a stack good. -/
private theorem good_move {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {la : Option T} {s s' : State T K}
    (h : Move G c kind la s s') (hg : Good G c kind s.stack s.trees) :
    Good G c kind s'.stack s'.trees := by
  cases h with
  | close hb =>
    obtain ⟨d, hd, hg⟩ := hg
    obtain rfl := Option.some.inj (hd.symm.trans hb)
    exact hg
  | read hk => exact hg _ hk
  | skip _ _ hd => exact hg _ _ hd
  | expand hk hs hq hkq ho =>
    have hl := lhs_of_mem hq
    cases ho with
    | cls =>
      obtain ⟨f, rfl⟩ := term_of_prod hq
      exact fun t ht => hg _ _ (.term hs ht)
    | one =>
      obtain rfl := hl
      intro d u hd
      obtain ⟨t, ht, hv⟩ := build_one R hs hq hd
      exact ⟨t, by simpa using ht, by simpa using hg _ _ hv⟩
    | two =>
      obtain rfl := hl
      intro d₁ u₁ h₁ d₂ u₂ h₂
      obtain ⟨t, ht, hv⟩ := build_two R hs hq h₁ h₂
      exact ⟨t, by simpa using ht, by simpa using hg _ _ hv⟩

/-- The value of a repetition, item by item. -/
private theorem eval_many {T K V : Type} [DecidableEq K] {g : Lowered T K V} {n m : NodeId}
    {f : List V → V} (hs : g.shape n = some (.star f m)) (ds : List (Tree T)) :
    eval g n (.many ds) = (ds.mapM (eval g m)).map f := by
  rw [eval, hs]
  simp

/-- Every valid tree has a value. -/
private theorem eval_valid {T K V : Type} [DecidableEq K] {g : Lowered T K V} {kind : T → K}
    {n : NodeId} {d : Tree T} {w : List T} (h : Valid g kind n d w) :
    ∃ v, eval g n d = some v := by
  induction h with
  | term hs _ => exact ⟨_, by rw [eval, hs]⟩
  | pure hs => exact ⟨_, by rw [eval, hs]⟩
  | map hs _ ih => obtain ⟨v, hv⟩ := ih; exact ⟨_, by rw [eval, hs]; simp only [hv]; rfl⟩
  | label hs _ ih => obtain ⟨v, hv⟩ := ih; exact ⟨v, by rw [eval, hs]; exact hv⟩
  | ref hs _ ih => obtain ⟨v, hv⟩ := ih; exact ⟨v, by rw [eval, hs]; exact hv⟩
  | seq hs _ _ ih₁ ih₂ =>
    obtain ⟨v₁, h₁⟩ := ih₁
    obtain ⟨v₂, h₂⟩ := ih₂
    exact ⟨_, by rw [eval, hs]; simp only [h₁, h₂]; rfl⟩
  | alt hs hi _ ih =>
    obtain ⟨v, hv⟩ := ih
    exact ⟨v, by rw [eval, hs]; simp only [hi]; exact hv⟩
  | stop hs => exact ⟨_, by rw [eval_many hs]; rfl⟩
  | more hs _ _ ih₁ ih₂ =>
    obtain ⟨v₁, h₁⟩ := ih₁
    obtain ⟨v₂, h₂⟩ := ih₂
    rw [eval_many hs] at h₂
    obtain ⟨vs, hvs, _⟩ := Option.map_eq_some_iff.mp h₂
    exact ⟨_, by rw [eval_many hs, List.mapM_cons, h₁, hvs]; rfl⟩

/-- At the end of input, an empty stack over a valid tree accepts it. -/
private theorem step_accept {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {d : Tree T} {u : List T} {p : Nat}
    {g : Option Nat} (h : Valid (lower G) kind (lower G).start d u) :
    ∃ v, step c kind none ⟨[], [d], p, g⟩ = .done (.ok d v) := by
  obtain ⟨v, hv⟩ := eval_valid h
  obtain ⟨e, he⟩ := Option.isSome_iff_exists.mp R.adm.sound.start
  have := (G2_lower_holds G R.adm.sound.names kind _ e he d u).2.trans hv
  exact ⟨v, by simp only [step, R.source, he, this]⟩

/-- A step from a good stack is not stuck. -/
private theorem step_good {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {la : Option T} {s : State T K}
    (hg : Good G c kind s.stack s.trees) : step c kind la s ≠ .done .stuck := by
  obtain ⟨stack, ts, p, g⟩ := s
  match stack with
  | [] =>
    obtain ⟨d, u, rfl, hv⟩ := hg
    cases la with
    | none => obtain ⟨v, h⟩ := step_accept R (p := p) (g := g) hv; rw [h]; simp
    | some t => simp [step]
  | .close n i r :: rest =>
    obtain ⟨d, hd, _⟩ := hg
    simp [step, hd]
  | .cls cl :: rest =>
    simp only [step]
    split
    · split <;> simp
    · simp
  | .node m :: rest =>
    simp only [step]
    split
    · next ha =>
      cases la with
      | none => simp [admits] at ha
      | some t =>
        obtain ⟨_, _, _, _, _, es, he, _⟩ :=
          expand_opens R (k := kind t) (n := m) (by simpa [admits, R.fst] using ha)
        simp [he]
    · split
      · next hn =>
        obtain ⟨d, hd⟩ := (R.eps kind m).2 (by rw [← R.null]; exact hn)
        rw [hd]
        split
        · simp
        · next h => cases h
        · simp
      · simp

/-- The rank of the node that accepts lookahead `k`, found as the scan
finds it, and zero when a class accepts it or nothing does. -/
private def need {T K V : Type} [DecidableEq K] (g : Lowered T K V) (la : Option K)
    (stack : List (Entry K)) : Nat :=
  stack.foldr (fun entry rest => match entry with
    | .close .. => rest
    | .cls _ => 0
    | .node n => if admits (first g n) la then rank g n else if nullable g n then rest else 0) 0

/-- What `need` is under a close marker. -/
private theorem need_close {T K V : Type} [DecidableEq K] (g : Lowered T K V) (la : Option K)
    (n : NodeId) (i r : Nat) (st : List (Entry K)) :
    need g la (.close n i r :: st) = need g la st := rfl

/-- A class needs nothing. -/
private theorem need_cls {T K V : Type} [DecidableEq K] (g : Lowered T K V) (la : Option K)
    (cl : Finset K) (st : List (Entry K)) : need g la (.cls cl :: st) = 0 := rfl

/-- A node needs its rank, or what is below it when it is nullable. -/
private theorem need_node {T K V : Type} [DecidableEq K] (g : Lowered T K V) (la : Option K)
    (n : NodeId) (st : List (Entry K)) : need g la (.node n :: st) =
      if admits (first g n) la then rank g n
      else if nullable g n then need g la st else 0 := rfl

/-- What bounds the moves left: the entries on the stack, and three for
each expansion that can still happen. -/
private def bound {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (kind : T → K) (w : List T) (s : State T K) : Nat :=
  s.stack.length +
    3 * (g.nodes.length * (w.length - (s.pos + 1)) + need g (w[s.pos]?.map kind) s.stack)

/-- No need is above the number of nodes. -/
private theorem need_le {T K V : Type} [DecidableEq K] (g : Lowered T K V) (la : Option K) :
    ∀ st, need g la st ≤ g.nodes.length
  | [] => Nat.zero_le _
  | .close .. :: st => need_le g la st
  | .cls _ :: _ => Nat.zero_le _
  | .node n :: st => by
    rw [need_node]
    split
    · exact rank_le g n
    · split
      · exact need_le g la st
      · exact Nat.zero_le _

/-- At the end of input nothing is needed. -/
private theorem need_none {T K V : Type} [DecidableEq K] (g : Lowered T K V) :
    ∀ st, need g none st = 0
  | [] => rfl
  | .close .. :: st => need_none g st
  | .cls _ :: _ => rfl
  | .node n :: st => by simp [need_node, admits, need_none g st]

/-- Every move lowers the bound. -/
private theorem bound_move {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {w : List T} {la : Option T}
    {s s' : State T K} (h : Move G c kind la s s') (hla : la = w[s.pos]?) :
    bound (lower G) kind w s' < bound (lower G) kind w s := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  unfold bound
  cases h with
  | close hb => simp only [need_close, List.length_cons]; omega
  | skip ha hn _ =>
    dsimp only at hla ⊢
    rw [← hla]
    simp only [need_node, ha, hn, List.length_cons, Bool.false_eq_true, ite_true, ite_false]
    omega
  | @read t cl p rest ts _ _ hk =>
    dsimp only at hla ⊢
    have hp : p < w.length := (List.getElem?_eq_some_iff.mp hla.symm).1
    simp only [need_cls, List.length_cons]
    by_cases he : p + 1 = w.length
    · rw [List.getElem?_eq_none (by omega), Option.map_none, need_none]
      have : w.length - (p + 1 + 1) = w.length - (p + 1) := by omega
      rw [this]; omega
    · have h₁ := need_le (lower G) (w[p + 1]?.map kind) rest
      have h₂ : w.length - (p + 1) = (w.length - (p + 1 + 1)) + 1 := by omega
      rw [h₂, Nat.mul_add_one]; omega
  | @expand t n s q es p rest ts _ _ hk hs hq hkq ho =>
    dsimp only at hla ⊢
    rw [← hla, Option.map_some]
    have hm := (shape_listed hwf).mp hs
    have hq' : q ∈ (lower G).prods := mem_prods.mpr ⟨_, hm, hq⟩
    have hrest : (need (lower G) (some (kind t)) (.node n :: rest)) = rank (lower G) n := by
      simp [need_node, admits, hk]
    have key : need (lower G) (some (kind t)) (es ++ rest) < rank (lower G) n ∧
        es.length ≤ 3 := by
      have hl := lhs_of_mem hq
      cases ho with
      | cls => exact ⟨rank_pos (List.mem_map_of_mem hm), by simp⟩
      | one =>
        have := rank_lt hwf R.adm.noLeftRec (calls_head hq' rfl)
        rw [hl] at this
        simp only [firstSeq, ite_self, Finset.union_empty] at hkq
        exact ⟨by simpa [need_close, need_cls, need_node, admits, hkq] using this, by simp⟩
      | @two _ a b _ =>
        have h₁ := rank_lt hwf R.adm.noLeftRec (calls_head hq' rfl)
        rw [hl] at h₁
        by_cases ha : kind t ∈ first (lower G) a
        · exact ⟨by simpa [need_close, need_cls, need_node, admits, ha] using h₁, by simp⟩
        · simp only [firstSeq, ite_self, Finset.union_empty, Finset.mem_union, ha,
            false_or] at hkq
          split at hkq
          · next hN =>
            have h₂ := rank_lt hwf R.adm.noLeftRec (calls_second hwf hq' rfl hN)
            rw [hl] at h₂
            exact ⟨by simpa [need_close, need_cls, need_node, admits, ha, hN, hkq] using h₂, by simp⟩
          · exact absurd hkq (Finset.notMem_empty _)
    rw [hrest, List.length_append, List.length_cons]
    omega

/-- The first bound is below the fuel. -/
private theorem bound_init {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) (kind : T → K) (w : List T) :
    bound (lower G) kind w (State.init c) < fuelFor c w.length := by
  unfold bound fuelFor
  rw [R.lowered]
  simp only [State.init, List.length_singleton]
  cases w with
  | nil => rw [List.getElem?_nil, Option.map_none, need_none]; simp
  | cons t w =>
    have := need_le (lower G) ((t :: w)[0]?.map kind) [.node c.lowered.start]
    simp only [List.length_cons, Nat.zero_add, Nat.add_sub_cancel]
    rw [Nat.mul_assoc, Nat.mul_add_one]
    omega

/-- The parser's first stack is good. -/
private theorem good_init {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) (kind : T → K) :
    Good G c kind (State.init c).stack (State.init c).trees := by
  simp only [State.init, R.lowered]
  exact fun d u h => ⟨d, u, rfl, h⟩

/-- With fuel above the bound, a run from a good stack is not stuck, and
any other such fuel gives the same result. -/
private theorem run_good {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {w : List T} (f : Nat) :
    ∀ s : State T K, Good G c kind s.stack s.trees → bound (lower G) kind w s < f →
      run c kind w f s ≠ .stuck ∧
        ∀ f', bound (lower G) kind w s < f' → run c kind w f' s = run c kind w f s := by
  induction f with
  | zero => intro s _ h; exact absurd h (Nat.not_lt_zero _)
  | succ f ih =>
    intro s hg hb
    have hs := step_good R (la := w[s.pos]?) hg
    cases he : step c kind w[s.pos]? s with
    | next s' =>
      have hm := move_of_step R he
      have hlt := bound_move R hm rfl
      obtain ⟨h₁, h₂⟩ := ih s' (good_move R hm hg) (by omega)
      refine ⟨by simpa only [run, he] using h₁, fun f' hf' => ?_⟩
      cases f' with
      | zero => omega
      | succ f' => simpa only [run, he] using h₂ f' (by omega)
    | done r =>
      refine ⟨?_, fun f' hf' => ?_⟩
      · simp only [run, he]; rintro rfl; exact hs he
      · cases f' with
        | zero => omega
        | succ f' => simp only [run, he]

theorem P1_parse_not_stuck_holds : P1_parse_not_stuck := by
  intro T K V _ G c hc kind w
  have R := ready hc
  exact (run_good R _ _ (good_init R kind) (bound_init R kind w)).1

theorem P1f_fuel_holds : P1f_fuel := by
  intro T K V _ G c hc kind w f hf
  have R := ready hc
  have hb := bound_init R kind w
  exact (run_good R _ _ (good_init R kind) hb).2 f (Nat.lt_of_lt_of_le hb hf)

/-- With fuel above the bound, prefix mode from a good stack is not stuck. -/
private theorem prefix_good {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {p : List T} (f : Nat) :
    ∀ s : State T K, Good G c kind s.stack s.trees → bound (lower G) kind p s < f →
      runPrefix c kind p f s ≠ .stuck := by
  induction f with
  | zero => intro s _ h; exact absurd h (Nat.not_lt_zero _)
  | succ f ih =>
    intro s hg hb
    rw [runPrefix]
    split
    · simp
    · next t ht =>
      have hs := step_good R (la := some t) hg
      split
      · next s' he =>
        have hm := move_of_step R he
        have := bound_move R hm ht.symm
        exact ih s' (good_move R hm hg) (by omega)
      · simp
      · next r hr he =>
        cases r with
        | ok d v => exact absurd (step_ok R he).1 (by simp)
        | error d => exact absurd rfl (hr d)
        | stuck => exact absurd he hs

theorem P1p_prefix_not_stuck_holds : P1p_prefix_not_stuck := by
  intro T K V _ G c hc kind p
  have R := ready hc
  have := prefix_good R (kind := kind) (p := p) (fuelFor c p.length + 1) _ (good_init R kind)
    (Nat.lt_succ_of_lt (bound_init R kind p))
  unfold expectedNext parsePrefix
  split
  · simp
  · simp
  · next h => exact absurd h this

/-- The symbols a stack still has to derive. -/
private def symsOf {K : Type} (stack : List (Entry K)) : List (Sym K) :=
  stack.flatMap fun
    | .close .. => []
    | .cls cl => [.terminal cl]
    | .node n => [.nonterminal n]

/-- Each node on the stack can come, in a sentence, right before every
string that the entries below it derive. -/
private def Placed {T K V : Type} [DecidableEq K] (g : Lowered T K V)
    (stack : List (Entry K)) : Prop :=
  List.rec (motive := fun _ => Prop) True (fun entry st rest => match entry with
    | .node n => (∀ z, SeqDerives g (symsOf st) z → Before g n z) ∧ rest
    | _ => rest) stack

/-- A move keeps the nodes of the stack placed. -/
private theorem placed_move {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {la : Option T} {s s' : State T K}
    (h : Move G c kind la s s') (hp : Placed (lower G) s.stack) :
    Placed (lower G) s'.stack := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  have hc := (G3c_lower_closed_holds G R.adm.sound.names).mpr
    ⟨R.adm.sound.start, R.adm.sound.refs⟩
  cases h with
  | close _ => exact hp
  | read _ => exact hp
  | skip _ _ _ => exact hp.2
  | expand hk hs hq hkq ho =>
    obtain ⟨hn, hp⟩ := hp
    have hq' := mem_prods.mpr ⟨_, (shape_listed hwf).mp hs, hq⟩
    obtain rfl := lhs_of_mem hq
    cases ho with
    | cls => exact hp
    | one => exact ⟨fun z hz => before_one hq' rfl (hn z hz), hp⟩
    | two =>
      refine ⟨fun z hz => ?_, fun z hz => ?_, hp⟩
      · cases hz with
        | node hb hz => exact before_left hq' rfl (hn _ hz) hb
      · obtain ⟨v, hv⟩ := R.adm.productive _ (hc.2 _ hq' _ List.mem_cons_self)
        exact before_right hq' rfl (hn z hz) hv

/-- What a stack reads, its symbols derive. -/
private theorem syms_finish {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {D : Tree T} {st : List (Entry K)}
    {ts : List (Tree T)} {x : List T} (h : Finish G c kind D st ts x) :
    SeqDerives (lower G) (symsOf st) (x.map kind) := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  induction h with
  | done => exact .nil
  | node hv _ ih =>
    rw [List.map_append]
    exact .node ((G1_bridge_holds _ hwf kind _ _).mp ⟨_, hv⟩) ih
  | cls hk _ ih => exact .term hk ih
  | close _ _ ih => exact ih

/-- A tree whose node's FIRST class refuses the lookahead reads nothing. -/
private theorem reads_nothing {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {n : NodeId} {d : Tree T}
    {u x : List T} (hv : Valid (lower G) kind n d u)
    (h : admits (first (lower G) n) ((u ++ x).head?.map kind) = false) : u = [] := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  cases u with
  | nil => rfl
  | cons t u =>
    have := A3_first_complete_holds _ hwf n (kind t)
      ⟨u.map kind, (G1_bridge_holds _ hwf kind n _).mp ⟨_, hv⟩⟩
    simp [admits, this] at h

/-- The scan finds what accepts the lookahead when the stack can finish. -/
private theorem scan_finish {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {D : Tree T} {st : List (Entry K)}
    {ts : List (Tree T)} {x : List T} (h : Finish G c kind D st ts x) :
    ∀ k, ∃ j, scan c (x.head?.map kind) k st = some j := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  induction h with
  | done => intro k; exact ⟨k, rfl⟩
  | cls hk _ _ => intro k; exact ⟨k, by simp [scan, admits, hk]⟩
  | close _ _ ih => intro k; exact ih (k + 1)
  | node hv _ ih =>
    intro k
    rw [scan]
    split
    · exact ⟨k, rfl⟩
    · next ha =>
      rw [R.fst, Bool.not_eq_true] at ha
      obtain rfl := reads_nothing R hv ha
      have hn : c.nullableOf _ = true := (R.null _).trans ((A1_nullable_holds _ hwf _).mpr
        ((G1_bridge_holds _ hwf kind _ []).mp ⟨_, hv⟩))
      rw [ite_eq_left hn]
      exact ih (k + 1)

/-- Two productions of one node with one index are the same. -/
private theorem prod_eq {T K V : Type} [DecidableEq K] {n : NodeId} {s : Shape T K V}
    {p q : Prod K} (hp : p ∈ s.prods n) (hq : q ∈ s.prods n) (h : p.alt = q.alt) : p = q := by
  cases s <;> simp only [Shape.prods, List.mem_cons, List.not_mem_nil, or_false,
    List.mem_map] at hp hq
  case alt =>
    obtain ⟨⟨a, i⟩, ha, rfl⟩ := hp
    obtain ⟨⟨b, j⟩, hb, rfl⟩ := hq
    have h : i = j := h
    subst h
    have ha : _ = some a := List.mem_zipIdx_iff_getElem?.mp ha
    have hb : _ = some b := List.mem_zipIdx_iff_getElem?.mp hb
    exact congrArg (fun m => (⟨n, i, [.nonterminal m]⟩ : Prod K))
      (Option.some.inj (ha.symm.trans hb))
  case star =>
    rcases hp with rfl | rfl <;> rcases hq with rfl | rfl <;> first | rfl | cases h
  all_goals rw [hp, hq]

/-- The production behind a tree derives what the tree reads. -/
private theorem seq_of_made {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {q : Prod K} {d : Tree T} {u : List T}
    (h : Made G c kind q d u) : SeqDerives (lower G) q.rhs (u.map kind) := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  have str : ∀ {m d w}, Valid (lower G) kind m d w → DerivesK (lower G) m (w.map kind) :=
    fun h => (G1_bridge_holds _ hwf kind _ _).mp ⟨_, h⟩
  cases h with
  | cls hk => exact .term hk .nil
  | nil => exact .nil
  | one h _ => simpa using SeqDerives.node (str h) .nil
  | two h₁ h₂ _ => simpa using SeqDerives.node (str h₁) (.node (str h₂) .nil)

/-- A state that can finish with `D` steps to another such state, or
accepts `D`. -/
private theorem step_finish {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {w : List T} {D : Tree T}
    {u : List T} (hD : Valid (lower G) kind (lower G).start D u) {s : State T K}
    (hf : Finish G c kind D s.stack s.trees (w.drop s.pos)) (hp : Placed (lower G) s.stack) :
    (∃ s', step c kind w[s.pos]? s = .next s' ∧
        Finish G c kind D s'.stack s'.trees (w.drop s'.pos)) ∨
      ∃ v, step c kind w[s.pos]? s = .done (.ok D v) := by
  have hwf := (G3_lower_wf_holds G R.adm.sound.names).1
  have hc := (G3c_lower_closed_holds G R.adm.sound.names).mpr
    ⟨R.adm.sound.start, R.adm.sound.refs⟩
  obtain ⟨stack, ts, p, g⟩ := s
  dsimp only at hf hp ⊢
  rw [← List.head?_drop]
  generalize hy : w.drop p = y at hf
  cases hf with
  | done => exact .inr (step_accept R hD)
  | @cls cl t x _ _ hk hf =>
    have hx : w.drop (p + 1) = x := by rw [← List.tail_drop, hy]; rfl
    exact .inl ⟨⟨_, _, p + 1, none⟩, by simp [step, admits, hk], hx ▸ hf⟩
  | @close n i r d _ _ _ hb hf =>
    exact .inl ⟨⟨_, _, p, _⟩, by simp only [step, hb]; rfl, hy ▸ hf⟩
  | @node n d u x st _ hv hf =>
    obtain ⟨hn, _⟩ := hp
    cases ha : admits (first (lower G) n) ((u ++ x).head?.map kind) with
    | true =>
      cases hh : (u ++ x).head? with
      | none => rw [hh] at ha; simp [admits] at ha
      | some t =>
        rw [hh] at ha
        have hk : kind t ∈ first (lower G) n := by simpa [admits] using ha
        obtain ⟨s, hs, q, hq, hkq, es, he, ho⟩ := expand_opens R hk
        obtain ⟨s', hs', q', hq', hm⟩ := made_of_valid R hv
        obtain rfl := Option.some.inj (hs.symm.trans hs')
        have mem : ∀ {q}, q ∈ s.prods n → q ∈ (lower G).prods := fun h =>
          mem_prods.mpr ⟨_, (shape_listed hwf).mp hs, h⟩
        -- The production of the tree and the one the parser opens are one.
        have h₁ : PredictSpec (lower G) q (some (kind t)) :=
          .inl ((firstSeq_spec hwf hc R.adm.productive (mem hq)).mp hkq)
        have h₂ : PredictSpec (lower G) q' (some (kind t)) := by
          have := predicts_next (seq_of_made R hm)
            ((lhs_of_mem hq').symm ▸ hn _ (syms_finish R hf))
          rwa [← List.map_append, List.head?_map, hh] at this
        have hi : q.alt = q'.alt := by
          by_contra hne
          exact R.adm.ll1 q (mem hq) q' (mem hq')
            ((lhs_of_mem hq).trans (lhs_of_mem hq').symm) hne _ ⟨h₁, h₂⟩
        obtain rfl := prod_eq hq hq' hi
        refine .inl ⟨⟨es ++ st, ts, p, none⟩, ?_, ?_⟩
        · have ha' : admits (c.firstOf n) (some (kind t)) = true := by rw [R.fst]; exact ha
          simp only [step, Option.map_some, ha', he, ite_true]
        · dsimp only
          rw [hy]
          cases ho with
          | cls => cases hm with | cls hk => exact .cls hk hf
          | one =>
            cases hm with
            | one h hb => exact .node h (.close (by simpa using hb) (by simpa using hf))
          | two =>
            cases hm with
            | two h h' hb =>
              rw [List.append_assoc]
              exact .node h (.node h' (.close (by simpa using hb) (by simpa using hf)))
    | false =>
      obtain rfl := reads_nothing R hv ha
      have hN := (A1_nullable_holds _ hwf n).mpr ((G1_bridge_holds _ hwf kind n []).mp ⟨_, hv⟩)
      obtain ⟨e, he⟩ := (R.eps kind n).2 hN
      obtain rfl := U1_unambiguous_holds G R.adm kind n [] _ _ hv ((R.eps kind n).1 e he)
      have ha' : admits (c.firstOf n) (x.head?.map kind) = false := by rw [R.fst]; exact ha
      have hN' : c.nullableOf n = true := (R.null n).trans hN
      obtain ⟨j, hj⟩ := scan_finish R hf 1
      rw [List.nil_append] at hy ⊢
      refine .inl ⟨⟨st, d :: ts, p, countDown (some (g.getD j))⟩, ?_, hy ▸ hf⟩
      cases g <;> simp [step, ha', hN', hj, he]

/-- With fuel above the bound, a run from a state that can finish with `D`
returns `D`. -/
private theorem run_finish {T K V : Type} [DecidableEq K] {G : Grammar T K V}
    {c : Checked T K V} (R : Ready G c) {kind : T → K} {w : List T} {D : Tree T}
    {u : List T} (hD : Valid (lower G) kind (lower G).start D u) (f : Nat) :
    ∀ s : State T K, Finish G c kind D s.stack s.trees (w.drop s.pos) →
      Placed (lower G) s.stack → bound (lower G) kind w s < f →
      ∃ v, run c kind w f s = .ok D v := by
  induction f with
  | zero => intro s _ _ h; exact absurd h (Nat.not_lt_zero _)
  | succ f ih =>
    intro s hf hp hb
    rcases step_finish R hD hf hp with ⟨s', he, hf'⟩ | ⟨v, he⟩
    · have hm := move_of_step R he
      have := bound_move R hm rfl
      simpa only [run, he] using ih s' hf' (placed_move R hm hp) (by omega)
    · exact ⟨v, by simp only [run, he]⟩

theorem P3_parse_complete_holds : P3_parse_complete := by
  intro T K V _ G c hc kind w d h
  have R := ready hc
  refine run_finish R h _ _ ?_ ?_ (bound_init R kind w)
  · simp only [State.init, R.lowered, List.drop_zero]
    simpa using Finish.node (x := []) h .done
  · simp only [State.init, R.lowered]
    refine ⟨fun z hz => ?_, trivial⟩
    cases hz
    exact ⟨[], ContextFreeGrammar.Derives.refl _⟩

end Heald
