import Heald.Mathlib

namespace Heald

variable {T K V : Type} [DecidableEq K]

/-- An expectation item (8.4). -/
inductive Item (K : Type) where
  | cls (c : Finset K)
  | label (l : String) (n : NodeId)
  | endOfInput
deriving DecidableEq

/-- An expected set: items to show, in read-out order without repeats,
and the exact lookaheads (`none` is end of input). -/
structure Expected (K : Type) where
  items : List (Item K)
  set : Finset (Option K)

@[heald_exec] def Expected.union (a b : Expected K) : Expected K :=
  ⟨(a.items ++ b.items).eraseDups, a.set ∪ b.set⟩

/-- A table: one entry per lowered node, in the order of `Lowered.nodes`. -/
abbrev Table (α : Type) := List (NodeId × α)

/-- The entry of node `n`, or `d` when the table has none. -/
@[heald_exec] def Table.valueAt {α : Type} (d : α) (tb : Table α) (n : NodeId) : α :=
  ((tb.find? fun p => decide (p.1 = n)).map (·.2)).getD d

/-- The table with `d` for every node: where every analysis starts. -/
@[heald_exec] def Lowered.blank {α : Type} (g : Lowered T K V) (d : α) : Table α :=
  g.nodes.map fun p => (p.1, d)

/-- The number of rounds every analysis may run, `L + 1` (6.5). -/
@[heald_exec] def Lowered.rounds (g : Lowered T K V) : Nat := g.nodes.length + 1

/-- Apply `step` at most `k` times, stopping early at a fixed point (6.5).
Structural recursion on `k`. -/
@[heald_exec] def iterate {α : Type} [DecidableEq α] (step : α → α) : Nat → α → α
  | 0, a => a
  | k + 1, a => let b := step a; if b = a then a else iterate step k b

/-- The node a symbol names, if it is a node. -/
@[heald_exec] def Sym.node? : Sym K → Option NodeId
  | .nonterminal m => some m
  | .terminal _ => none

/-- What `check` keeps for the parser (6.9). -/
structure Checked (T K V : Type) where
  source : Grammar T K V
  lowered : Lowered T K V
  nullableT : Table Bool
  firstT : Table (Finset K)
  itemsT : Table (List (Item K))
  epsilonT : Table (Option (Tree T))

@[heald_exec] def Checked.nullableOf (c : Checked T K V) (n : NodeId) : Bool :=
  c.nullableT.valueAt false n
@[heald_exec] def Checked.firstOf (c : Checked T K V) (n : NodeId) : Finset K :=
  c.firstT.valueAt ∅ n
@[heald_exec] def Checked.itemsOf (c : Checked T K V) (n : NodeId) : List (Item K) :=
  c.itemsT.valueAt [] n
@[heald_exec] def Checked.epsilonOf (c : Checked T K V) (n : NodeId) : Option (Tree T) :=
  c.epsilonT.valueAt none n

/-- Diagnostics (7.4). All three carry the expected set of the stack at
the failure, read by `readOut` (10.7). -/
inductive Diagnostic (T K : Type) where
  | unexpectedToken (pos : Nat) (found : T) (expected : Expected K)
  | unexpectedEnd (pos : Nat) (expected : Expected K)
  | trailingInput (pos : Nat) (found : T) (expected : Expected K)

def Diagnostic.pos : Diagnostic T K → Nat
  | .unexpectedToken p _ _ => p
  | .unexpectedEnd p _ => p
  | .trailingInput p _ _ => p

def Diagnostic.expected : Diagnostic T K → Expected K
  | .unexpectedToken _ _ e => e
  | .unexpectedEnd _ e => e
  | .trailingInput _ _ e => e

inductive ParseResult (T K V : Type) where
  | ok (tree : Tree T) (value : V)
  | error (d : Diagnostic T K)
  | stuck

inductive ExpectedResult (T K : Type) where
  | ok (E : Expected K)
  | error (d : Diagnostic T K)
  | stuck

/-- A right-hand side is nullable when the node test `N` holds for each
of its symbols, all of them nodes. -/
@[heald_exec] def seqNullable (N : NodeId → Bool) : List (Sym K) → Bool
  | [] => true
  | .terminal _ :: _ => false
  | .nonterminal m :: rest => N m && seqNullable N rest

@[heald_exec] def nullableTable (g : Lowered T K V) : Table Bool :=
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (p.2.prods p.1).any fun q => seqNullable (tb.valueAt false) q.rhs))
    g.rounds (g.blank false)

@[heald_exec] def nullable (g : Lowered T K V) (n : NodeId) : Bool :=
  (nullableTable g).valueAt false n

/-- A right-hand side is productive when each class on it is non-empty
and each node on it passes the node test `P`. -/
@[heald_exec] def seqProductive (P : NodeId → Bool) : List (Sym K) → Bool
  | [] => true
  | .terminal c :: rest => decide c.Nonempty && seqProductive P rest
  | .nonterminal m :: rest => P m && seqProductive P rest

@[heald_exec] def productiveTable (g : Lowered T K V) : Table Bool :=
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (p.2.prods p.1).any fun q => seqProductive (tb.valueAt false) q.rhs))
    g.rounds (g.blank false)

@[heald_exec] def productive (g : Lowered T K V) (n : NodeId) : Bool :=
  (productiveTable g).valueAt false n

/-- The start is reachable; so is every node on a right-hand side of a
production whose left-hand node is reachable. -/
@[heald_exec] def reachableTable (g : Lowered T K V) : Table Bool :=
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, decide (p.1 = g.start) || g.prods.any fun q =>
        tb.valueAt false q.lhs && q.rhs.any fun x => Sym.node? x == some p.1))
    g.rounds (g.blank false)

@[heald_exec] def reachable (g : Lowered T K V) (n : NodeId) : Bool :=
  (reachableTable g).valueAt false n

/-- The first class of a right-hand side under the nullable test `N`
and the FIRST table `F`: a class contributes itself and stops the scan;
a node contributes its FIRST class and lets the scan go on only if it is
nullable. -/
@[heald_exec] def firstSeq (N : NodeId → Bool) (F : NodeId → Finset K) :
    List (Sym K) → Finset K
  | [] => ∅
  | .terminal c :: _ => c
  | .nonterminal m :: rest => F m ∪ (if N m then firstSeq N F rest else ∅)

@[heald_exec] def firstTable (g : Lowered T K V) : Table (Finset K) :=
  let N := (nullableTable g).valueAt false
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (p.2.prods p.1).foldr (fun q acc => firstSeq N (tb.valueAt ∅) q.rhs ∪ acc) ∅))
    g.rounds (g.blank ∅)

@[heald_exec] def first (g : Lowered T K V) (n : NodeId) : Finset K :=
  (firstTable g).valueAt ∅ n

/-- What right-hand side `α` adds to the FOLLOW set of each node on it,
when `fl` follows its left-hand node (6.4). -/
@[heald_exec] def followOf (N : NodeId → Bool) (F : NodeId → Finset K)
    (fl : Finset (Option K)) : List (Sym K) → List (NodeId × Finset (Option K))
  | [] => []
  | .terminal _ :: rest => followOf N F fl rest
  | .nonterminal m :: rest =>
      (m, (firstSeq N F rest).image some ∪ (if seqNullable N rest then fl else ∅)) ::
        followOf N F fl rest

/-- End of input follows the start; only productions whose left-hand
node is reachable contribute (the conventions of 6.4). -/
@[heald_exec] def followTable (g : Lowered T K V) : Table (Finset (Option K)) :=
  let N := (nullableTable g).valueAt false
  let F := (firstTable g).valueAt ∅
  let R := (reachableTable g).valueAt false
  iterate (fun tb =>
      let gifts := g.prods.flatMap fun q =>
        if R q.lhs then followOf N F (tb.valueAt ∅ q.lhs) q.rhs else []
      g.nodes.map fun p =>
        (p.1, (if p.1 = g.start then {none} else ∅) ∪
          gifts.foldr (fun x acc => if x.1 = p.1 then x.2 ∪ acc else acc) ∅))
    g.rounds (g.blank ∅)

@[heald_exec] def follow (g : Lowered T K V) (n : NodeId) : Finset (Option K) :=
  (followTable g).valueAt ∅ n

/-- The nodes that `α` calls with only nullable nodes before them. -/
@[heald_exec] def leftHeads (N : NodeId → Bool) : List (Sym K) → List NodeId
  | [] => []
  | .terminal _ :: _ => []
  | .nonterminal m :: rest => m :: (if N m then leftHeads N rest else [])

/-- The nodes that `n` left-calls, in production order, without repeats. -/
@[heald_exec] def leftCallsOf (g : Lowered T K V) (N : NodeId → Bool) (n : NodeId) :
    List NodeId :=
  ((g.prods.filter fun q => decide (q.lhs = n)).flatMap fun q => leftHeads N q.rhs).eraseDups

/-- For each node, every node it reaches by one or more left calls. -/
@[heald_exec] def leftReach (g : Lowered T K V) : Table (Finset NodeId) :=
  let N := (nullableTable g).valueAt false
  iterate (fun tb => g.nodes.map fun p =>
      (p.1, (leftCallsOf g N p.1).foldr (fun m acc => insert m (tb.valueAt ∅ m ∪ acc)) ∅))
    g.rounds (g.blank ∅)

/-- A shortest left-call cycle through `x`, by breadth-first search over
at most `L + 1` layers, keeping the first path to each new node. Paths
are kept newest node first. The result starts at `x` and does not repeat
it at the end, the form `IsCycle` reads. -/
@[heald_exec] def shortestCycle (g : Lowered T K V) (N : NodeId → Bool) (x : NodeId) :
    Option (List NodeId) :=
  go g.rounds [[x]] [x]
where
  go : Nat → List (List NodeId) → List NodeId → Option (List NodeId)
  | 0, _, _ => none
  | k + 1, frontier, seen =>
    let steps := frontier.flatMap fun path => match path with
      | [] => []
      | y :: _ => (leftCallsOf g N y).map fun m => m :: path
    match steps.find? (fun path => path.head? == some x) with
    | some path => some path.tail.reverse
    | none =>
      let fresh := steps.filter fun path => match path with
        | m :: _ => !seen.contains m
        | [] => false
      let next := fresh.foldl (fun acc path =>
        if acc.any (fun q => q.head? == path.head?) then acc else acc ++ [path]) []
      go k next (seen ++ next.filterMap List.head?)

/-- One shortest cycle for each group of nodes that reach one another by
left calls, searched from the group's first node in `g.nodes` order. -/
@[heald_exec] def leftCycles (g : Lowered T K V) : List (List NodeId) :=
  let N := (nullableTable g).valueAt false
  let R := (leftReach g).valueAt ∅
  let cyclic := g.ids.filter fun n => decide (n ∈ R n)
  let leaders := cyclic.filter fun n => !(cyclic.any fun m =>
    decide (m ∈ R n ∧ n ∈ R m ∧ g.ids.idxOf m < g.ids.idxOf n))
  leaders.filterMap (shortestCycle g N)

/-- The items of a right-hand side, read as `firstSeq` reads classes. An
empty class gives no item. -/
@[heald_exec] def itemsSeq (N : NodeId → Bool) (I : NodeId → List (Item K)) :
    List (Sym K) → List (Item K)
  | [] => []
  | .terminal c :: _ => if c = ∅ then [] else [.cls c]
  | .nonterminal m :: rest => (I m ++ (if N m then itemsSeq N I rest else [])).eraseDups

/-- A label node's items are its label alone when its FIRST class is
non-empty, and none otherwise; every other node's items come from its
productions (8.4). -/
@[heald_exec] def itemsTable (g : Lowered T K V) : Table (List (Item K)) :=
  let N := (nullableTable g).valueAt false
  let F := (firstTable g).valueAt ∅
  iterate (fun tb => g.nodes.map fun p => (p.1, match p.2 with
      | .label l _ => if F p.1 = ∅ then [] else [.label l p.1]
      | s => ((s.prods p.1).flatMap fun q => itemsSeq N (tb.valueAt []) q.rhs).eraseDups))
    g.rounds (g.blank [])

@[heald_exec] def items (g : Lowered T K V) (n : NodeId) : List (Item K) :=
  (itemsTable g).valueAt [] n

/-- What node `m` begins with, seen through `map`, `label` and the first
part of `seq`, with fuel against cycles. -/
@[heald_exec] def leads (g : Lowered T K V) : Nat → NodeId → Option (Sym K)
  | 0, _ => none
  | k + 1, m => match g.shape m with
    | some (.term c _) => some (.terminal c)
    | some (.ref _ r) => some (.nonterminal r)
    | some (.map _ m') => leads g k m'
    | some (.label _ m') => leads g k m'
    | some (.seq _ a _) => leads g k a
    | _ => none

/-- A factoring hint for alternatives `i` and `j` of choice node `n`
(6.8): the symbol both begin with, if they begin with the same one and
it cannot match the empty input under the nullable test `N`. -/
@[heald_exec] def factorHint (g : Lowered T K V) (N : NodeId → Bool) (n : NodeId) (i j : Nat) :
    Option (Sym K) :=
  match g.shape n with
  | some (.alt ms) =>
    match ms[i]?, ms[j]? with
    | some mi, some mj =>
      match leads g g.rounds mi, leads g g.rounds mj with
      | some a, some b => if a = b ∧ seqNullable N [a] = false then some a else none
      | _, _ => none
    | _, _ => none
  | _ => none

/-- Apply `step` exactly `k` times, with no test for a fixed point: the
entries of the empty-tree table are trees, and comparing two of them
would walk each as if it were unshared (6.9). Structural recursion on
`k`. -/
@[heald_exec] def repeatSteps {α : Type} (step : α → α) : Nat → α → α
  | 0, a => a
  | k + 1, a => repeatSteps step k (step a)

/-- One round of empty trees (6.9). Each nullable node's entry is one
new tree node over the entries that the table `tb` holds for the nodes
of its first nullable production; those entries are read, never
rebuilt, so the trees share their children. A node that is not nullable
has no empty tree. -/
@[heald_exec] def epsilonStep (g : Lowered T K V) (N : NodeId → Bool)
    (tb : Table (Option (Tree T))) : Table (Option (Tree T)) :=
  let E := tb.valueAt none
  g.nodes.map fun p => (p.1, if N p.1 = false then none else match p.2 with
    | .pure _ => some .unit
    | .map _ m => (E m).map .one
    | .label _ m => (E m).map .one
    | .ref _ m => (E m).map .one
    | .seq _ a b => match E a, E b with
      | some da, some db => some (.two da db)
      | _, _ => none
    | .alt ms => match ms.findIdx? N with
      | some i => match ms[i]? with
        | some m => (E m).map (.pick i)
        | none => none
      | none => none
    | .star _ _ => some (.many [])
    | .term _ _ => none)

/-- The empty trees (6.9): `L + 1` rounds of `epsilonStep` from the
blank table. On a grammar without left recursion every nullable node's
entry is final after `L` rounds; on other grammars an entry may stay
`none`, and `check` never keeps such a grammar. -/
@[heald_exec] def epsilonTable (g : Lowered T K V) : Table (Option (Tree T)) :=
  repeatSteps (epsilonStep g ((nullableTable g).valueAt false)) g.rounds (g.blank none)

/-- The lookaheads that predict production `q` (6.6). -/
@[heald_exec] def predict (N : NodeId → Bool) (F : NodeId → Finset K)
    (Fo : NodeId → Finset (Option K)) (q : Prod K) : Finset (Option K) :=
  (firstSeq N F q.rhs).image some ∪ (if seqNullable N q.rhs then Fo q.lhs else ∅)

@[heald_exec] def conflictKind (N : NodeId → Bool) (F : NodeId → Finset K)
    (p q : Prod K) : ConflictKind :=
  match seqNullable N p.rhs, seqNullable N q.rhs with
  | true, true => .followFollow
  | false, false => .firstFirst
  | _, _ => if firstSeq N F p.rhs ∩ firstSeq N F q.rhs = ∅ then .firstFollow else .firstFirst

/-- Every pair of productions of one node whose predict sets meet, in
node order and then alternative order. The hint is `factorHint`'s, which
is `none` unless both alternatives begin with the same symbol that
cannot match the empty input; such a conflict is always first/first
(theorem H3k). -/
@[heald_exec] def conflictsOf (g : Lowered T K V) : List (Refusal K) :=
  let N := (nullableTable g).valueAt false
  let F := (firstTable g).valueAt ∅
  let Fo := (followTable g).valueAt ∅
  g.nodes.flatMap fun p =>
    let ps := p.2.prods p.1
    ps.flatMap fun q => ps.filterMap fun q' =>
      let shared := predict N F Fo q ∩ predict N F Fo q'
      if q.alt < q'.alt ∧ shared ≠ ∅ then
        some (.conflict p.1 q.alt q'.alt (conflictKind N F q q') shared
          (factorHint g N p.1 q.alt q'.alt))
      else none

/-- `check` (6.8): names, then structure, then conflicts; the refusals of
the first stage that has any, all of them. -/
@[heald_exec] def check (G : Grammar T K V) : Except (List (Refusal K)) (Checked T K V) :=
  let g := lower G
  let names := G.rules.map (·.1)
  let stage1 : List (Refusal K) :=
    ((names.eraseDups.filter fun r => decide (2 ≤ names.count r)).map .duplicateRule) ++
    (g.nodes.filterMap fun p => match p.2 with
      | .ref _ m => if (G.lookup m.rule).isSome then none else some (.undefinedRule m.rule p.1)
      | _ => none) ++
    (g.nodes.filterMap fun p => match p.2 with
      | .ref o m => if o = G.owner then none else some (.foreignReference m.rule p.1)
      | _ => none) ++
    (if (G.lookup G.start).isSome then [] else [.undefinedStart G.start])
  if !stage1.isEmpty then .error stage1 else
  let P := (productiveTable g).valueAt false
  let R := (reachableTable g).valueAt false
  let stage2 : List (Refusal K) :=
    (g.nodes.filterMap fun p =>
      if P p.1 then none
      else if p.1.path = [] ∨ P ⟨p.1.rule, p.1.path.dropLast⟩ then some (.nonproductive p.1)
      else none) ++
    ((names.filter fun r => !R ⟨r, []⟩).map .unreachableRule) ++
    ((leftCycles g).map .leftRecursion)
  if !stage2.isEmpty then .error stage2 else
  let stage3 := conflictsOf g
  if !stage3.isEmpty then .error stage3 else
  .ok ⟨G, g, nullableTable g, firstTable g, itemsTable g, epsilonTable g⟩

/-- What an item stands for. -/
def Item.denote (g : Lowered T K V) : Item K → Finset (Option K)
  | .cls c => c.image some
  | .label _ n => (first g n).image some
  | .endOfInput => {none}

/-- The rows of a table whose ids have the hash `k`, in the table's order. -/
def Table.bucket {α : Type} (hash : NodeId → Nat) (tb : Table α) (k : Nat) : Table α :=
  tb.filter fun p => decide (hash p.1 = k)

end Heald
