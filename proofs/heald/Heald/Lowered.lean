import Heald.Grammar

namespace Heald

variable {T K V : Type} [DecidableEq K]

/-- A lowered node: a rule and the path of child indices from its root. -/
structure NodeId where
  rule : Name
  path : List Nat
deriving DecidableEq

/-- The shape of a lowered node (5.5). -/
inductive Shape (T K V : Type) where
  | term  (c : Finset K) (f : T → V)
  | pure  (v : V)
  | map   (f : V → V) (m : NodeId)
  | seq   (f : V → V → V) (m₁ m₂ : NodeId)
  | alt   (ms : List NodeId)
  | star  (f : List V → V) (m : NodeId)
  | label (l : String) (m : NodeId)
  | ref   (o : Nat) (m : NodeId)

structure Lowered (T K V : Type) where
  nodes : List (NodeId × Shape T K V)
  start : NodeId

@[heald_exec] def Lowered.ids (g : Lowered T K V) : List NodeId := g.nodes.map (·.1)

/-- Node ids are distinct. -/
def Lowered.WF (g : Lowered T K V) : Prop := g.ids.Nodup

@[heald_exec] def Lowered.shape (g : Lowered T K V) (n : NodeId) : Option (Shape T K V) :=
  (g.nodes.find? (fun p => decide (p.1 = n))).map (·.2)

mutual
/-- The lowered nodes of expression `e` of rule `r` at `path` (5.5): the
node itself first, then its children's nodes, in child order. -/
@[heald_exec] def lowerExpr (r : Name) : List Nat → Expr T K V → List (NodeId × Shape T K V)
  | path, .term c f => [(⟨r, path⟩, .term c f)]
  | path, .pure v => [(⟨r, path⟩, .pure v)]
  | path, .map f e =>
      (⟨r, path⟩, .map f ⟨r, path ++ [0]⟩) :: lowerExpr r (path ++ [0]) e
  | path, .seq f e₁ e₂ =>
      (⟨r, path⟩, .seq f ⟨r, path ++ [0]⟩ ⟨r, path ++ [1]⟩) ::
        (lowerExpr r (path ++ [0]) e₁ ++ lowerExpr r (path ++ [1]) e₂)
  | path, .alt es =>
      (⟨r, path⟩, .alt ((List.range es.length).map fun i => ⟨r, path ++ [i]⟩)) ::
        lowerAlts r path 0 es
  | path, .star f e =>
      (⟨r, path⟩, .star f ⟨r, path ++ [0]⟩) :: lowerExpr r (path ++ [0]) e
  | path, .label l e =>
      (⟨r, path⟩, .label l ⟨r, path ++ [0]⟩) :: lowerExpr r (path ++ [0]) e
  | path, .ref o r' => [(⟨r, path⟩, .ref o ⟨r', []⟩)]

/-- The nodes of the alternatives `es`, the first of them at index `i`. -/
@[heald_exec] def lowerAlts (r : Name) (path : List Nat) :
    Nat → List (Expr T K V) → List (NodeId × Shape T K V)
  | _, [] => []
  | i, e :: es => lowerExpr r (path ++ [i]) e ++ lowerAlts r path (i + 1) es
end

/-- The lowering of 5.5: every rule's nodes, in rule order; the start is
the start rule's root. A reference to an undefined rule points at a node
id that no node has; `check` refuses it (R2). -/
@[heald_exec] def lower (G : Grammar T K V) : Lowered T K V :=
  ⟨G.rules.flatMap (fun p => lowerExpr p.1 [] p.2), ⟨G.start, []⟩⟩

/-- Every kind that a class of `g` mentions is the kind of some token
(5.3). The token-level theorems assume it. -/
def Lowered.Realized (g : Lowered T K V) (kind : T → K) : Prop :=
  ∀ n c f, g.shape n = some (.term c f) → ∀ k ∈ c, ∃ t : T, kind t = k

/-- Lowered semantics: tree `d` derives tokens `w` from node `n`. -/
inductive Valid (g : Lowered T K V) (kind : T → K) : NodeId → Tree T → List T → Prop
  | term {n : NodeId} {c : Finset K} {f : T → V} {t : T} :
      g.shape n = some (.term c f) → kind t ∈ c → Valid g kind n (.tok t) [t]
  | pure {n : NodeId} {v : V} :
      g.shape n = some (.pure v) → Valid g kind n .unit []
  | map {n m : NodeId} {f : V → V} {d : Tree T} {w : List T} :
      g.shape n = some (.map f m) → Valid g kind m d w → Valid g kind n (.one d) w
  | seq {n m₁ m₂ : NodeId} {f : V → V → V} {d₁ d₂ : Tree T} {w₁ w₂ : List T} :
      g.shape n = some (.seq f m₁ m₂) → Valid g kind m₁ d₁ w₁ → Valid g kind m₂ d₂ w₂ →
      Valid g kind n (.two d₁ d₂) (w₁ ++ w₂)
  | alt {n m : NodeId} {ms : List NodeId} {i : Nat} {d : Tree T} {w : List T} :
      g.shape n = some (.alt ms) → ms[i]? = some m → Valid g kind m d w →
      Valid g kind n (.pick i d) w
  | stop {n m : NodeId} {f : List V → V} :
      g.shape n = some (.star f m) → Valid g kind n (.many []) []
  | more {n m : NodeId} {f : List V → V} {d : Tree T} {ds : List (Tree T)}
      {w₁ w₂ : List T} :
      g.shape n = some (.star f m) → Valid g kind m d w₁ → Valid g kind n (.many ds) w₂ →
      Valid g kind n (.many (d :: ds)) (w₁ ++ w₂)
  | label {n m : NodeId} {l : String} {d : Tree T} {w : List T} :
      g.shape n = some (.label l m) → Valid g kind m d w → Valid g kind n (.one d) w
  | ref {n m : NodeId} {o : Nat} {d : Tree T} {w : List T} :
      g.shape n = some (.ref o m) → Valid g kind m d w → Valid g kind n (.one d) w

/-- The value of a lowered derivation. -/
def eval (g : Lowered T K V) : NodeId → Tree T → Option V
  | n, .tok t => match g.shape n with
    | some (.term _ f) => some (f t)
    | _ => none
  | n, .unit => match g.shape n with
    | some (.pure v) => some v
    | _ => none
  | n, .one d => match g.shape n with
    | some (.map f m) => (eval g m d).map f
    | some (.label _ m) => eval g m d
    | some (.ref _ m) => eval g m d
    | _ => none
  | n, .two d₁ d₂ => match g.shape n with
    | some (.seq f m₁ m₂) => do
        let a ← eval g m₁ d₁
        let b ← eval g m₂ d₂
        pure (f a b)
    | _ => none
  | n, .pick i d => match g.shape n with
    | some (.alt ms) => do
        let m ← ms[i]?
        eval g m d
    | _ => none
  | n, .many ds => match g.shape n with
    | some (.star f m) => (ds.attach.mapM fun (⟨d, _⟩ : {x // x ∈ ds}) => eval g m d).map f
    | _ => none
termination_by n d => sizeOf d

/-- Symbols of heald's own productions: a class or a node. -/
abbrev Sym (K : Type) := Symbol (Finset K) NodeId

/-- A production with its stable identity: node and alternative index. -/
structure Prod (K : Type) where
  lhs : NodeId
  alt : Nat
  rhs : List (Sym K)

@[heald_exec] def Shape.prods (n : NodeId) : Shape T K V → List (Prod K)
  | .term c _ => [⟨n, 0, [.terminal c]⟩]
  | .pure _ => [⟨n, 0, []⟩]
  | .map _ m => [⟨n, 0, [.nonterminal m]⟩]
  | .seq _ a b => [⟨n, 0, [.nonterminal a, .nonterminal b]⟩]
  | .alt ms => ms.zipIdx.map fun (m, i) => ⟨n, i, [.nonterminal m]⟩
  | .star _ m => [⟨n, 0, []⟩, ⟨n, 1, [.nonterminal m, .nonterminal n]⟩]
  | .label _ m => [⟨n, 0, [.nonterminal m]⟩]
  | .ref _ m => [⟨n, 0, [.nonterminal m]⟩]

@[heald_exec] def Lowered.prods (g : Lowered T K V) : List (Prod K) :=
  g.nodes.flatMap fun p => p.2.prods p.1

/-- Closed (5.5): the start node and every node that a production names
have a definition. The tables of 10.5 have a row for each defined node
only, so the theorems that compare a table with a specification at
any node assume this. -/
def Lowered.Closed (g : Lowered T K V) : Prop :=
  g.start ∈ g.ids ∧ ∀ p ∈ g.prods, ∀ m, Symbol.nonterminal m ∈ p.rhs → m ∈ g.ids

end Heald
