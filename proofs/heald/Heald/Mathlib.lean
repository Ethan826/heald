import Heald.Lowered

namespace Heald

variable {T K V : Type} [DecidableEq K]

open Classical in
/-- The Mathlib rules of one lowered node. A class expands to one rule
per kind (C15). -/
noncomputable def Shape.rules (n : NodeId) :
    Shape T K V → Finset (ContextFreeRule K NodeId)
  | .term c _ => c.image fun k => ⟨n, [Symbol.terminal k]⟩
  | .pure _ => {⟨n, []⟩}
  | .map _ m => {⟨n, [Symbol.nonterminal m]⟩}
  | .seq _ a b => {⟨n, [Symbol.nonterminal a, Symbol.nonterminal b]⟩}
  | .alt ms => (ms.map fun m =>
      (⟨n, [Symbol.nonterminal m]⟩ : ContextFreeRule K NodeId)).toFinset
  | .star _ m => {⟨n, []⟩, ⟨n, [Symbol.nonterminal m, Symbol.nonterminal n]⟩}
  | .label _ m => {⟨n, [Symbol.nonterminal m]⟩}
  | .ref _ m => {⟨n, [Symbol.nonterminal m]⟩}

open Classical in
/-- The Mathlib grammar of a lowered form (5.8). -/
noncomputable def toCFG (g : Lowered T K V) : ContextFreeGrammar K where
  NT := NodeId
  initial := g.start
  rules := g.nodes.foldr (fun p acc => Shape.rules p.1 p.2 ∪ acc) ∅

/-- Node `n` derives the string of kinds `u`, in Mathlib's sense. -/
def DerivesK (g : Lowered T K V) (n : NodeId) (u : List K) : Prop :=
  (toCFG g).Derives [Symbol.nonterminal n] (u.map Symbol.terminal)

def NullableSpec (g : Lowered T K V) (n : NodeId) : Prop := DerivesK g n []

def ProductiveSpec (g : Lowered T K V) (n : NodeId) : Prop := ∃ u, DerivesK g n u

def AllProductive (g : Lowered T K V) : Prop := ∀ n ∈ g.ids, ProductiveSpec g n

/-- Language FIRST: `n` derives a terminal string that begins with `k`. -/
def FirstSpec (g : Lowered T K V) (n : NodeId) (k : K) : Prop :=
  ∃ u, DerivesK g n (k :: u)

def ReachableSpec (g : Lowered T K V) (n : NodeId) : Prop :=
  ∃ α β : List (Symbol K NodeId),
    (toCFG g).Derives [Symbol.nonterminal g.start] (α ++ Symbol.nonterminal n :: β)

/-- FOLLOW by contexts (C1): `k` follows `n` when the start derives
`u n k z` with `u` and `z` terminal strings; end of input (`none`)
follows `n` when the start derives `u n`. -/
def FollowSpec (g : Lowered T K V) (n : NodeId) : Option K → Prop
  | some k => ∃ u z : List K, (toCFG g).Derives [Symbol.nonterminal g.start]
      (u.map Symbol.terminal ++ Symbol.nonterminal n :: (k :: z).map Symbol.terminal)
  | none => ∃ u : List K, (toCFG g).Derives [Symbol.nonterminal g.start]
      (u.map Symbol.terminal ++ [Symbol.nonterminal n])

/-- A right-hand side derives a string of kinds. -/
inductive SeqDerives (g : Lowered T K V) : List (Sym K) → List K → Prop
  | nil : SeqDerives g [] []
  | term {c : Finset K} {k : K} {α : List (Sym K)} {u : List K} :
      k ∈ c → SeqDerives g α u → SeqDerives g (.terminal c :: α) (k :: u)
  | node {m : NodeId} {α : List (Sym K)} {u₁ u₂ : List K} :
      DerivesK g m u₁ → SeqDerives g α u₂ → SeqDerives g (.nonterminal m :: α) (u₁ ++ u₂)

/-- The lookaheads that predict production `p`, over the language. -/
def PredictSpec (g : Lowered T K V) (p : Prod K) : Option K → Prop
  | some k => (∃ u, SeqDerives g p.rhs (k :: u)) ∨
      (SeqDerives g p.rhs [] ∧ FollowSpec g p.lhs (some k))
  | none => SeqDerives g p.rhs [] ∧ FollowSpec g p.lhs none

def SymNullable (g : Lowered T K V) : Sym K → Prop
  | .terminal _ => False
  | .nonterminal m => NullableSpec g m

/-- `n` left-calls `m`: some production of `n` has `m` after a nullable prefix. -/
def LeftCalls (g : Lowered T K V) (n m : NodeId) : Prop :=
  ∃ p ∈ g.prods, p.lhs = n ∧ ∃ α β, p.rhs = α ++ .nonterminal m :: β ∧
    ∀ x ∈ α, SymNullable g x

def ChainTo {α : Type} (R : α → α → Prop) : α → List α → α → Prop
  | a, [], b => R a b
  | a, x :: xs, b => R a x ∧ ChainTo R x xs b

def IsCycle {α : Type} (R : α → α → Prop) : List α → Prop
  | [] => False
  | x :: xs => ChainTo R x xs x

/-- What stage 1 of `check` requires (6.8): distinct rule names, a
defined start rule, and every reference defined and owned by `G`. -/
structure NamesSound (G : Grammar T K V) : Prop where
  names : (G.rules.map (·.1)).Nodup
  start : (G.lookup G.start).isSome
  refs : ∀ n o m, (lower G).shape n = some (.ref o m) → (G.lookup m.rule).isSome
  owned : ∀ n o m, (lower G).shape n = some (.ref o m) → o = G.owner

/-- `n`, seen through `map` and `label` nodes, is the symbol `s`, or a
`seq` whose first part is (used by factoring hints). -/
inductive Leads (g : Lowered T K V) : NodeId → Sym K → Prop
  | term {m : NodeId} {c : Finset K} {f : T → V} :
      g.shape m = some (.term c f) → Leads g m (.terminal c)
  | ref {m r : NodeId} {o : Nat} : g.shape m = some (.ref o r) → Leads g m (.nonterminal r)
  | map {m m' : NodeId} {f : V → V} {s : Sym K} :
      g.shape m = some (.map f m') → Leads g m' s → Leads g m s
  | label {m m' : NodeId} {l : String} {s : Sym K} :
      g.shape m = some (.label l m') → Leads g m' s → Leads g m s
  | seq {m a b : NodeId} {f : V → V → V} {s : Sym K} :
      g.shape m = some (.seq f a b) → Leads g a s → Leads g m s

inductive ConflictKind where
  | firstFirst
  | firstFollow
  | followFollow

/-- Refusals (6.8). -/
inductive Refusal (K : Type) where
  | duplicateRule (r : Name)
  | undefinedRule (r : Name) (site : NodeId)
  | foreignReference (r : Name) (site : NodeId)
  | undefinedStart (r : Name)
  | nonproductive (n : NodeId)
  | unreachableRule (r : Name)
  | leftRecursion (cycle : List NodeId)
  | conflict (n : NodeId) (i j : Nat) (kind : ConflictKind)
      (shared : Finset (Option K)) (hint : Option (Sym K))

end Heald
