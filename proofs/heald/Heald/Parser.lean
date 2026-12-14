import Heald.Analysis

namespace Heald

variable {T K V : Type} [DecidableEq K]

/-- Stack entries (7.1). -/
inductive Entry (K : Type) where
  | node (n : NodeId)
  | cls (c : Finset K)
  | close (n : NodeId) (i r : Nat)

/-- Parser state (7.1). `target` is the number of entries above the entry
the last scan found, counting the top (7.3). -/
structure State (T K : Type) where
  stack : List (Entry K)
  trees : List (Tree T)
  pos : Nat
  target : Option Nat

@[heald_exec] def State.init (c : Checked T K V) : State T K :=
  ⟨[.node c.lowered.start], [], 0, none⟩

/-- Class `cl` admits the lookahead; end of input is admitted by no class. -/
@[heald_exec] def admits (cl : Finset K) : Option K → Bool
  | some a => decide (a ∈ cl)
  | none => false

/-- The target after one pop: one less, unset when it would reach zero. -/
@[heald_exec] def countDown : Option Nat → Option Nat
  | some (k + 2) => some (k + 1)
  | _ => none

/-- The viability scan (7.3) over the entries below the top. `k` is the
number of entries above the one being read, counting the top; the
first call passes 1. Returns that count at the entry that accepts `la`. -/
@[heald_exec] def scan (c : Checked T K V) (la : Option K) : Nat → List (Entry K) → Option Nat
  | k, [] => if la = none then some k else none
  | k, .close .. :: rest => scan c la (k + 1) rest
  | k, .cls cl :: _ => if admits cl la then some k else none
  | k, .node m :: rest =>
      if admits (c.firstOf m) la then some k
      else if c.nullableOf m then scan c la (k + 1) rest else none

/-- The entries that replace node `m`, top first, when the lookahead is in
its FIRST class (7.2). -/
@[heald_exec] def expand (c : Checked T K V) (m : NodeId) (la : Option K) :
    Option (List (Entry K)) :=
  match c.lowered.shape m with
  | some (.term cl _) => some [.cls cl]
  | some (.map _ a) => some [.node a, .close m 0 1]
  | some (.label _ a) => some [.node a, .close m 0 1]
  | some (.ref _ a) => some [.node a, .close m 0 1]
  | some (.seq _ a b) => some [.node a, .node b, .close m 0 2]
  | some (.alt ms) =>
    match ms.findIdx? (fun a => admits (c.firstOf a) la) with
    | some i => (ms[i]?).map fun a => [.node a, .close m i 1]
    | none => none
  | some (.star _ a) => some [.node a, .node m, .close m 1 2]
  | _ => none

/-- The tree of node `n`'s alternative `i` from its finished children,
oldest first (5.6). -/
@[heald_exec] def build (c : Checked T K V) (n : NodeId) (i : Nat) :
    List (Tree T) → Option (Tree T)
  | [d] => match c.lowered.shape n with
    | some (.alt _) => some (.pick i d)
    | some (.map _ _) => some (.one d)
    | some (.label _ _) => some (.one d)
    | some (.ref _ _) => some (.one d)
    | _ => none
  | [d₁, d₂] => match c.lowered.shape n, d₂ with
    | some (.seq _ _ _), _ => some (.two d₁ d₂)
    | some (.star _ _), .many ds => some (.many (d₁ :: ds))
    | _, _ => none
  | _ => none

/-- The expected set of a stack, top first (8.2). -/
@[heald_exec] def readOut (c : Checked T K V) : List (Entry K) → Expected K
  | [] => ⟨[.endOfInput], {none}⟩
  | .close .. :: rest => readOut c rest
  | .cls cl :: _ => ⟨[.cls cl], cl.image some⟩
  | .node m :: rest =>
    let here : Expected K := ⟨c.itemsOf m, (c.firstOf m).image some⟩
    if c.nullableOf m then here.union (readOut c rest) else here

/-- The diagnostic of a failing step (7.2, "Fail"), chosen from the
expected set of the stack and the lookahead alone. -/
@[heald_exec] def fail (c : Checked T K V) (la : Option T) (s : State T K) : Diagnostic T K :=
  let E := readOut c s.stack
  match la with
  | none => .unexpectedEnd s.pos E
  | some t => if E.set = {none} then .trailingInput s.pos t E else .unexpectedToken s.pos t E

inductive Step (T K V : Type) where
  | next (s : State T K)
  | done (r : ParseResult T K V)

/-- One parser step (7.2) on lookahead `la`. -/
@[heald_exec] def step (c : Checked T K V) (kind : T → K) (la : Option T) (s : State T K) :
    Step T K V :=
  let lk := la.map kind
  match s.stack with
  | [] =>
    match la, s.trees with
    | none, [d] =>
      match c.source.lookup c.source.start with
      | some e => match seval c.source e d with
        | some v => .done (.ok d v)
        | none => .done .stuck
      | none => .done .stuck
    | none, _ => .done .stuck
    | some _, _ => .done (.error (fail c la s))
  | .close n i r :: rest =>
    match build c n i (s.trees.take r).reverse with
    | some d => .next ⟨rest, d :: s.trees.drop r, s.pos, countDown s.target⟩
    | none => .done .stuck
  | .cls cl :: rest =>
    match la with
    | some t =>
      if admits cl lk then .next ⟨rest, .tok t :: s.trees, s.pos + 1, none⟩
      else .done (.error (fail c la s))
    | none => .done (.error (fail c la s))
  | .node m :: rest =>
    if admits (c.firstOf m) lk then
      match expand c m lk with
      | some es => .next ⟨es ++ rest, s.trees, s.pos, none⟩
      | none => .done .stuck
    else if c.nullableOf m then
      let tgt := match s.target with
        | some k => some k
        | none => scan c lk 1 rest
      match tgt, c.epsilonOf m with
      | some k, some d => .next ⟨rest, d :: s.trees, s.pos, countDown (some k)⟩
      | some _, none => .done .stuck
      | none, _ => .done (.error (fail c la s))
    else .done (.error (fail c la s))

/-- Apply `step` at most `f` times; structural recursion on the fuel. -/
@[heald_exec] def run (c : Checked T K V) (kind : T → K) (w : List T) :
    Nat → State T K → ParseResult T K V
  | 0, _ => .stuck
  | f + 1, s => match step c kind w[s.pos]? s with
    | .next s' => run c kind w f s'
    | .done r => r

/-- The fuel of 7.6 for an input of `n` terminals. -/
@[heald_exec] def fuelFor (c : Checked T K V) (n : Nat) : Nat :=
  4 * c.lowered.nodes.length * n + 2

@[heald_exec] def parse (c : Checked T K V) (kind : T → K) (w : List T) : ParseResult T K V :=
  run c kind w (fuelFor c w.length) (State.init c)

inductive PrefixResult (T K : Type) where
  | reached (s : State T K)
  | error (d : Diagnostic T K)
  | stuck

/-- Prefix mode (8.2): step while a token of `p` is unread, and stop
right after matching the last one, before any lookahead past `p`. -/
@[heald_exec] def runPrefix (c : Checked T K V) (kind : T → K) (p : List T) :
    Nat → State T K → PrefixResult T K
  | 0, _ => .stuck
  | f + 1, s =>
    match p[s.pos]? with
    | none => .reached s
    | some t => match step c kind (some t) s with
      | .next s' => runPrefix c kind p f s'
      | .done (.error d) => .error d
      | .done _ => .stuck

@[heald_exec] def parsePrefix (c : Checked T K V) (kind : T → K) (p : List T) :
    PrefixResult T K :=
  runPrefix c kind p (fuelFor c p.length + 1) (State.init c)

/-- Expected-next (8.2): the read-out of the stack after prefix mode, or
the first-error diagnostic for an invalid prefix. -/
@[heald_exec] def expectedNext (c : Checked T K V) (kind : T → K) (p : List T) :
    ExpectedResult T K :=
  match parsePrefix c kind p with
  | .reached s => .ok (readOut c s.stack)
  | .error d => .error d
  | .stuck => .stuck

end Heald
