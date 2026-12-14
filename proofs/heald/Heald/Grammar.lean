import Heald.Attr
import Mathlib.Computability.ContextFreeGrammar

namespace Heald

/-- Rule names. -/
abbrev Name := String

/-- Source expressions over tokens `T`, kinds `K` and values `V` (5.1).
`alt []` is the empty grammar. A reference records the owner `o`, the
rule set that built it (5.2, "Reference ownership"). -/
inductive Expr (T K V : Type) where
  | term  (c : Finset K) (f : T → V)
  | pure  (v : V)
  | map   (f : V → V) (e : Expr T K V)
  | seq   (f : V → V → V) (e₁ e₂ : Expr T K V)
  | alt   (es : List (Expr T K V))
  | star  (f : List V → V) (e : Expr T K V)
  | label (l : String) (e : Expr T K V)
  | ref   (o : Nat) (r : Name)

/-- A rule set, its owner and the name of its start rule. -/
structure Grammar (T K V : Type) where
  owner : Nat
  rules : List (Name × Expr T K V)
  start : Name

/-- The first rule named `r`. -/
@[heald_exec] def Grammar.lookup {T K V : Type} (G : Grammar T K V) (r : Name) :
    Option (Expr T K V) :=
  (G.rules.find? (fun p => p.1 == r)).map (·.2)

/-- Derivation trees: the alternative taken at each choice and the
iterations of each repetition (5.6). -/
inductive Tree (T : Type) where
  | tok  (t : T)
  | unit
  | one  (d : Tree T)
  | two  (d₁ d₂ : Tree T)
  | pick (i : Nat) (d : Tree T)
  | many (ds : List (Tree T))

/-- Source semantics, read directly from the expressions: tree `d`
derives tokens `w` from `e`. This relation never goes through the
lowering (C16). A reference is resolved by name in `G` whatever its
owner; `check` refuses a reference that `G` does not own (R8), and for
the references it owns the TypeScript resolver gives the same rule
(5.2). -/
inductive SValid {T K V : Type} (G : Grammar T K V) (kind : T → K) :
    Expr T K V → Tree T → List T → Prop
  | term {c : Finset K} {f : T → V} {t : T} :
      kind t ∈ c → SValid G kind (.term c f) (.tok t) [t]
  | pure {v : V} : SValid G kind (.pure v) .unit []
  | map {f : V → V} {e : Expr T K V} {d : Tree T} {w : List T} :
      SValid G kind e d w → SValid G kind (.map f e) (.one d) w
  | seq {f : V → V → V} {e₁ e₂ : Expr T K V} {d₁ d₂ : Tree T} {w₁ w₂ : List T} :
      SValid G kind e₁ d₁ w₁ → SValid G kind e₂ d₂ w₂ →
      SValid G kind (.seq f e₁ e₂) (.two d₁ d₂) (w₁ ++ w₂)
  | alt {es : List (Expr T K V)} {i : Nat} {e : Expr T K V} {d : Tree T} {w : List T} :
      es[i]? = some e → SValid G kind e d w → SValid G kind (.alt es) (.pick i d) w
  | stop {f : List V → V} {e : Expr T K V} :
      SValid G kind (.star f e) (.many []) []
  | more {f : List V → V} {e : Expr T K V} {d : Tree T} {ds : List (Tree T)}
      {w₁ w₂ : List T} :
      SValid G kind e d w₁ → SValid G kind (.star f e) (.many ds) w₂ →
      SValid G kind (.star f e) (.many (d :: ds)) (w₁ ++ w₂)
  | label {l : String} {e : Expr T K V} {d : Tree T} {w : List T} :
      SValid G kind e d w → SValid G kind (.label l e) (.one d) w
  | ref {o : Nat} {r : Name} {e : Expr T K V} {d : Tree T} {w : List T} :
      G.lookup r = some e → SValid G kind e d w → SValid G kind (.ref o r) (.one d) w

/-- The value of a source derivation; `none` when the tree does not fit. -/
@[heald_exec] def seval {T K V : Type} (G : Grammar T K V) : Expr T K V → Tree T → Option V
  | .term _ f, .tok t => some (f t)
  | .pure v, .unit => some v
  | .map f e, .one d => (seval G e d).map f
  | .seq f e₁ e₂, .two d₁ d₂ => do
      let a ← seval G e₁ d₁
      let b ← seval G e₂ d₂
      pure (f a b)
  | .alt es, .pick i d => do
      let e ← es[i]?
      seval G e d
  | .star f e, .many ds => (ds.attach.mapM fun (⟨d, _⟩ : {x // x ∈ ds}) => seval G e d).map f
  | .label _ e, .one d => seval G e d
  | .ref _ r, .one d => do
      let e ← G.lookup r
      seval G e d
  | _, _ => none
termination_by e d => sizeOf d

/-- What an expression denotes at the observation boundary of C12:
each string it derives, with each value it yields for that string. -/
def SSem {T K V : Type} (G : Grammar T K V) (kind : T → K) (e : Expr T K V) :
    Set (List T × V) :=
  {x | ∃ d, SValid G kind e d x.1 ∧ seval G e d = some x.2}

end Heald
