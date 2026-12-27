import Heald.Parser

namespace Heald

variable {T K V : Type} [DecidableEq K]

/-- G1, the bridge: a production-identified derivation exists exactly
when Mathlib's derivation relation derives the kinds of the tokens. -/
def G1_bridge : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (kind : T → K)
    (n : NodeId) (w : List T),
    (∃ d, Valid g kind n d w) ↔ DerivesK g n (w.map kind)

/-- G1L, the bridge at the start node, in terms of `language`. -/
def G1_language : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (kind : T → K) (w : List T),
    (∃ d, Valid g kind g.start d w) ↔ w.map kind ∈ (toCFG g).language

/-- G2: the lowering preserves derivations and values, rule by rule. -/
def G2_lower : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (hn : (G.rules.map (·.1)).Nodup)
    (kind : T → K) (r : Name) (e : Expr T K V) (he : G.lookup r = some e)
    (d : Tree T) (w : List T),
    (SValid G kind e d w ↔ Valid (lower G) kind ⟨r, []⟩ d w) ∧
      seval G e d = eval (lower G) ⟨r, []⟩ d

/-- G3: the lowering of a rule set with distinct names is well formed,
and starts at the start rule's root. -/
def G3_lower_wf : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (hn : (G.rules.map (·.1)).Nodup),
    (lower G).WF ∧ (lower G).start = ⟨G.start, []⟩

/-- G4, lifting: when every class kind is realized, every string of
kinds that a node derives is the kinds of a token string it derives. -/
def G4_lift : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (kind : T → K)
    (hr : g.Realized kind) (n : NodeId) (u : List K) (h : DerivesK g n u),
    ∃ w : List T, w.map kind = u ∧ ∃ d, Valid g kind n d w

/-- What `check` accepts, stated without its algorithm. -/
structure Admissible (G : Grammar T K V) : Prop where
  sound : NamesSound G
  productive : AllProductive (lower G)
  reachable : ∀ r ∈ G.rules.map (·.1), ReachableSpec (lower G) ⟨r, []⟩
  noLeftRec : ∀ n, ¬ Relation.TransGen (LeftCalls (lower G)) n n
  ll1 : ∀ p ∈ (lower G).prods, ∀ q ∈ (lower G).prods, p.lhs = q.lhs → p.alt ≠ q.alt →
    ∀ la, ¬ (PredictSpec (lower G) p la ∧ PredictSpec (lower G) q la)

/-- What each refusal asserts about the grammar. -/
def Refusal.Holds (G : Grammar T K V) : Refusal K → Prop
  | .duplicateRule r => 2 ≤ (G.rules.filter (fun p => p.1 == r)).length
  | .undefinedRule r n => (∃ o, (n, Shape.ref o ⟨r, []⟩) ∈ (lower G).nodes) ∧ G.lookup r = none
  | .foreignReference r n => ∃ o, (n, Shape.ref o ⟨r, []⟩) ∈ (lower G).nodes ∧ o ≠ G.owner
  | .undefinedStart r => r = G.start ∧ G.lookup r = none
  | .nonproductive n => n ∈ (lower G).ids ∧ ¬ ProductiveSpec (lower G) n
  | .unreachableRule r => r ∈ G.rules.map (·.1) ∧ ¬ ReachableSpec (lower G) ⟨r, []⟩
  | .leftRecursion c => IsCycle (LeftCalls (lower G)) c
  | .conflict n i j _ s _ => i < j ∧ s.Nonempty ∧
      ∃ p ∈ (lower G).prods, ∃ q ∈ (lower G).prods,
        p.lhs = n ∧ q.lhs = n ∧ p.alt = i ∧ q.alt = j ∧
        ∀ la, la ∈ s ↔ (PredictSpec (lower G) p la ∧ PredictSpec (lower G) q la)

/-- The prefix `p` has a continuation in the language. -/
def Viable (g : Lowered T K V) (kind : T → K) (p : List T) : Prop :=
  ∃ z : List K, DerivesK g g.start (p.map kind ++ z)

/-- G3c: a lowering of a rule set with distinct names is closed exactly
when its start rule and every rule that a reference names are defined.
Distinct names are needed because `shape` finds the first node of an id:
with two rules `A`, the first `pure` and the second a reference to an
undefined `B`, `shape` never shows the reference, and the lowering is
not closed. -/
def G3c_lower_closed : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (hn : (G.rules.map (·.1)).Nodup),
    (lower G).Closed ↔
      ((G.lookup G.start).isSome ∧
        ∀ n o m, (lower G).shape n = some (.ref o m) → (G.lookup m.rule).isSome)

def A1_nullable : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (n : NodeId),
    nullable g n = true ↔ NullableSpec g n

def A2_productive : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (n : NodeId),
    productive g n = true ↔ ProductiveSpec g n

/-- A2r needs `Closed`: in a lowered form whose start `S` is `star f X`
with no node `X`, Mathlib derives `S ⇒ X S`, so `X` is reachable, while
the table has no row for `X` and `reachable` returns `false` there. -/
def A2r_reachable : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (hc : g.Closed) (n : NodeId),
    reachable g n = true ↔ ReachableSpec g n

def A3_first_complete : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (n : NodeId) (k : K),
    FirstSpec g n k → k ∈ first g n

def A4_first_sound : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (hp : AllProductive g)
    (n : NodeId) (k : K),
    k ∈ first g n → FirstSpec g n k

/-- A3n: without productivity, syntactic FIRST exceeds language FIRST
(the grammar `S -> a D`, `D -> b D` of 6.3). -/
def A3n_first_needs_productive : Prop :=
  ∃ (g : Lowered Bool Bool Unit) (n : NodeId) (k : Bool),
    g.WF ∧ k ∈ first g n ∧ ¬ FirstSpec g n k

/-- A5 needs `Closed` for the reason A2r does: in the same lowered form,
`S ⇒ X S ⇒ X`, so end of input follows `X`, while `follow` returns the
empty set at a node with no row. -/
def A5_follow : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (hc : g.Closed) (hp : AllProductive g)
    (n : NodeId) (la : Option K),
    la ∈ follow g n ↔ FollowSpec g n la

def A6_leftCycles_none : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF),
    leftCycles g = [] ↔ ∀ n, ¬ Relation.TransGen (LeftCalls g) n n

def A6s_leftCycles_sound : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF),
    ∀ c ∈ leftCycles g, IsCycle (LeftCalls g) c

def A6c_leftCycles_cover : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (n : NodeId)
    (h : Relation.TransGen (LeftCalls g) n n),
    ∃ c ∈ leftCycles g, ∃ m ∈ c,
      Relation.TransGen (LeftCalls g) n m ∧ Relation.TransGen (LeftCalls g) m n

def A7_items : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF)
    (hnl : ∀ m, ¬ Relation.TransGen (LeftCalls g) m m) (n : NodeId),
    (items g n).foldr (fun i acc => Item.denote g i ∪ acc) ∅ = (first g n).image some ∧
      ∀ i ∈ items g n, (Item.denote g i).Nonempty

def H1_check_ok : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V),
    (∃ c, check G = .ok c) ↔ Admissible G

def H1l_check_lowered : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (h : check G = .ok c),
    c.source = G ∧ c.lowered = lower G

/-- H1c: every grammar `check` keeps has a well-formed, closed lowering,
so the analysis theorems' hypotheses `WF` and `Closed` hold for it. -/
def H1c_check_closed : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (h : check G = .ok c),
    c.lowered.WF ∧ c.lowered.Closed

def H2_refusals_hold : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs),
    rs ≠ [] ∧ ∀ r ∈ rs, r.Holds G

/-- H2c: once the structure is sound, every conflicting pair and every
shared lookahead is reported. -/
def H2c_conflicts_complete : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs)
    (hs : NamesSound G ∧
      AllProductive (lower G) ∧
      (∀ r ∈ G.rules.map (·.1), ReachableSpec (lower G) ⟨r, []⟩) ∧
      (∀ n, ¬ Relation.TransGen (LeftCalls (lower G)) n n))
    (p q : Prod K) (hp : p ∈ (lower G).prods) (hq : q ∈ (lower G).prods)
    (hl : p.lhs = q.lhs) (hi : p.alt < q.alt) (la : Option K)
    (hpla : PredictSpec (lower G) p la) (hqla : PredictSpec (lower G) q la),
    ∃ k s hint, Refusal.conflict p.lhs p.alt q.alt k s hint ∈ rs ∧ la ∈ s

/-- H2n: once names are sound, every nonproductive node is reported,
itself or through an ancestor in its rule. -/
def H2n_nonproductive_complete : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs) (hs : NamesSound G)
    (n : NodeId) (hn : n ∈ (lower G).ids) (hnp : ¬ ProductiveSpec (lower G) n),
    ∃ m, Refusal.nonproductive m ∈ rs ∧ m.rule = n.rule ∧ m.path <+: n.path

def H2l_leftRecursion_reported : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (rs : List (Refusal K))
    (h : check G = .error rs) (hs : NamesSound G),
    ∀ c ∈ leftCycles (lower G), Refusal.leftRecursion c ∈ rs

/-- H3: a factoring hint is offered only when both alternatives begin
with the same symbol, and that symbol cannot match the empty input. -/
def H3_factorHint_sound : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (n : NodeId) (i j : Nat)
    (s : Sym K) (h : factorHint g (nullable g) n i j = some s),
    ∃ ms mi mj, g.shape n = some (.alt ms) ∧ ms[i]? = some mi ∧ ms[j]? = some mj ∧
      Leads g mi s ∧ Leads g mj s ∧ ¬ SymNullable g s

/-- H3k: a conflict that `conflictsOf` reports with a hint is first/first,
and its hint is the one `factorHint` gives. So the hint condition of 6.8
and C7 holds of the approved definition: two alternatives that both
match the empty input, such as `zipRight(ref(A), pure(1))` and
`zipRight(ref(A), pure(2))` with `A = pure(unit)`, get no hint. -/
def H3k_hint_firstFirst : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (g : Lowered T K V) (hwf : g.WF) (n : NodeId) (i j : Nat)
    (k : ConflictKind) (s : Finset (Option K)) (x : Sym K)
    (h : Refusal.conflict n i j k s (some x) ∈ conflictsOf g),
    k = .firstFirst ∧ factorHint g (nullable g) n i j = some x

/-- U1 (C2): an admissible grammar has at most one derivation of any
string from any node. -/
def U1_unambiguous : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (hG : Admissible G) (kind : T → K)
    (n : NodeId) (w : List T) (d₁ d₂ : Tree T)
    (h₁ : Valid (lower G) kind n d₁ w) (h₂ : Valid (lower G) kind n d₂ w),
    d₁ = d₂

def P1_parse_not_stuck : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T),
    parse c kind w ≠ .stuck

/-- P1f: more fuel than `fuelFor` changes nothing (the TypeScript's
fuel comes from the bound heald computes for its internal cursor, at
least the input length, 7.4). -/
def P1f_fuel : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (f : Nat)
    (hf : fuelFor c w.length ≤ f),
    run c kind w f (State.init c) = parse c kind w

def P1p_prefix_not_stuck : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T),
    expectedNext c kind p ≠ .stuck

def P2_parse_sound : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (d : Tree T) (v : V)
    (h : parse c kind w = .ok d v),
    Valid (lower G) kind (lower G).start d w ∧ eval (lower G) (lower G).start d = some v

def P3_parse_complete : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (d : Tree T)
    (h : Valid (lower G) kind (lower G).start d w),
    ∃ v, parse c kind w = .ok d v

/-- P4: the first error is at the end of the longest viable prefix, and
its expected set is that prefix's exact expected set. -/
def P4_parse_error : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (e : Diagnostic T K)
    (h : parse c kind w = .error e),
    e.pos ≤ w.length ∧
    Viable (lower G) kind (w.take e.pos) ∧
    (e.pos < w.length → ¬ Viable (lower G) kind (w.take (e.pos + 1))) ∧
    (e.pos = w.length → ¬ DerivesK (lower G) (lower G).start (w.map kind)) ∧
    expectedNext c kind (w.take e.pos) = .ok e.expected

/-- P4k: which diagnostic is used. It is decided by the exact expected
set and the position alone (7.2, "Fail"); a trailing-input diagnostic
shows end of input as its only item. -/
def P4k_parse_error_kind : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (w : List T) (e : Diagnostic T K)
    (h : parse c kind w = .error e),
    ((∃ x, e = .unexpectedEnd w.length x) ↔ e.pos = w.length) ∧
    ((∃ t x, e = .trailingInput e.pos t x) ↔
      (e.pos < w.length ∧ e.expected.set = {none})) ∧
    ((∃ t x, e = .trailingInput e.pos t x) → e.expected.items = [.endOfInput])

/-- P5 (C1): expected-next is exact. -/
def P5_expected_exact : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (E : Expected K)
    (h : expectedNext c kind p = .ok E),
    (∀ k, some k ∈ E.set ↔ ∃ z, DerivesK (lower G) (lower G).start (p.map kind ++ k :: z)) ∧
    (none ∈ E.set ↔ DerivesK (lower G) (lower G).start (p.map kind))

def P5i_expected_items : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (E : Expected K)
    (h : expectedNext c kind p = .ok E),
    E.items.foldr (fun i acc => Item.denote (lower G) i ∪ acc) ∅ = E.set

/-- P5n: items are listed once each, and each stands for something, so a
set of end of input alone has `[.endOfInput]` as its items (8.4). -/
def P5n_expected_items_nonempty : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (E : Expected K)
    (h : expectedNext c kind p = .ok E),
    E.items.Nodup ∧ ∀ i ∈ E.items, (Item.denote (lower G) i).Nonempty

/-- P5t (C1 over tokens, 5.3): when every class kind is realized, a token
is offered exactly when some token continuation completes the prefix
with it, end of input exactly when the prefix is a member, and every
offered kind is the kind of an actual token. -/
def P5t_expected_tokens : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (hr : (lower G).Realized kind)
    (p : List T) (E : Expected K) (h : expectedNext c kind p = .ok E),
    (∀ t : T, some (kind t) ∈ E.set ↔
      ∃ w : List T, ∃ d, Valid (lower G) kind (lower G).start d (p ++ t :: w)) ∧
    (none ∈ E.set ↔ ∃ d, Valid (lower G) kind (lower G).start d p) ∧
    (∀ k, some k ∈ E.set → ∃ t : T, kind t = k)

def P5v_expected_viable : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T),
    (∃ E, expectedNext c kind p = .ok E) ↔ Viable (lower G) kind p

def P6_expected_error : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (c : Checked T K V)
    (hc : check G = .ok c) (kind : T → K) (p : List T) (e : Diagnostic T K)
    (h : expectedNext c kind p = .error e),
    parse c kind p = .error e

def L1_map_id : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (e : Expr T K V), SSem G kind (.map id e) = SSem G kind e

def L2_map_comp : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f g : V → V) (e : Expr T K V),
    SSem G kind (.map f (.map g e)) = SSem G kind (.map (f ∘ g) e)

def L3_seq_pure_left : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (a : V) (e : Expr T K V),
    SSem G kind (.seq f (.pure a) e) = SSem G kind (.map (f a) e)

def L4_seq_pure_right : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (b : V) (e : Expr T K V),
    SSem G kind (.seq f e (.pure b)) = SSem G kind (.map (fun x => f x b) e)

def L5_seq_assoc : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f₁ f₂ g₁ g₂ : V → V → V) (a b c : Expr T K V)
    (h : ∀ x y z, f₂ (f₁ x y) z = g₂ x (g₁ y z)),
    SSem G kind (.seq f₂ (.seq f₁ a b) c) = SSem G kind (.seq g₂ a (.seq g₁ b c))

def L6_seq_map : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (g : V → V) (a b : Expr T K V),
    SSem G kind (.seq f (.map g a) b) = SSem G kind (.seq (fun x y => f (g x) y) a b)

def L7_alt_comm : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (a b : Expr T K V),
    SSem G kind (.alt [a, b]) = SSem G kind (.alt [b, a])

def L8_alt_assoc : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (a b c : Expr T K V),
    SSem G kind (.alt [.alt [a, b], c]) = SSem G kind (.alt [a, .alt [b, c]])

def L9_alt_unit : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (a : Expr T K V),
    SSem G kind (.alt [.alt [], a]) = SSem G kind a ∧ SSem G kind (.alt []) = ∅

def L10_seq_alt_left : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (a b c : Expr T K V),
    SSem G kind (.seq f (.alt [a, b]) c) = SSem G kind (.alt [.seq f a c, .seq f b c])

def L11_seq_alt_right : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (a b c : Expr T K V),
    SSem G kind (.seq f a (.alt [b, c])) = SSem G kind (.alt [.seq f a b, .seq f a c])

def L12_seq_fail : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (a : Expr T K V),
    SSem G kind (.seq f (.alt []) a) = ∅ ∧ SSem G kind (.seq f a (.alt [])) = ∅

def L13_label : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (l : String) (e : Expr T K V),
    SSem G kind (.label l e) = SSem G kind e

def L14_star : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : List V → V) (e : Expr T K V),
    SSem G kind (.star f e) =
      {x | ∃ xs : List (List T × V), (∀ y ∈ xs, y ∈ SSem G kind e) ∧
        x = ((xs.map (·.1)).flatten, f (xs.map (·.2)))}

def L15_map_alt : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V) (a b : Expr T K V),
    SSem G kind (.map f (.alt [a, b])) = SSem G kind (.alt [.map f a, .map f b])

def L16_seq_map_right : Prop :=
  ∀ {T K V : Type} [DecidableEq K] (G : Grammar T K V) (kind : T → K)
    (f : V → V → V) (g : V → V) (a b : Expr T K V),
    SSem G kind (.seq f a (.map g b)) = SSem G kind (.seq (fun x y => f x (g y)) a b)

/-- I1: reading a node from the bucket of its own hash gives what reading
the whole table gives. It holds for every hash, collisions included, and
for tables that repeat an id. -/
def I1_index : Prop :=
  ∀ {α : Type} (hash : NodeId → Nat) (d : α) (tb : Table α) (n : NodeId),
    (tb.bucket hash (hash n)).valueAt d n = tb.valueAt d n

/-- I2: once a round changes nothing, no later round does. So the rounds may
stop there, whatever their number was to be. -/
def I2_repeat_stops : Prop :=
  ∀ {α : Type} (step : α → α) (j k : Nat) (a : α), j ≤ k →
    step (repeatSteps step j a) = repeatSteps step j a →
      repeatSteps step k a = repeatSteps step j a

end Heald
