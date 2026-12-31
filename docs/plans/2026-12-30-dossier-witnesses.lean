/-
Examples for the dossier's rows of tasks T02b, P-a1, P-a2, P-b1, P-b2 and P-i2, checked in Lean
on 2026-12-30. They are not part of the Lean project. To check them, copy
proofs/heald/Heald/Theorems/Tables.lean without its last line, append this file, and run
`lake env lean` on the copy in proofs/heald. They use the module's private lemmas.
-/
/-! ## The laws -/

/-- No rules: the laws are about expressions, and the expressions here use no reference. -/
private def none₀ : Grammar Char Char Nat := { owner := 0, start := "S", rules := [] }
private def tm (c : Char) : Expr Char Char Nat := .term {c} fun _ => 1

-- L9 is not vacuous: both sides contain the word `a` with the value 1.
example : (['a'], 1) ∈ SSem none₀ id (.alt [.alt [], tm 'a']) ∧ (['a'], 1) ∈ SSem none₀ id (tm 'a') :=
  ⟨⟨.pick 1 (.tok 'a'), .alt rfl (.term (by decide)), by simp [seval, tm]⟩,
   ⟨.tok 'a', .term (by decide), by simp [seval, tm]⟩⟩
-- The unit is the empty choice. With `pure 0` in its place the law is false: the choice then
-- matches the empty word, and `a` does not.
example : ([], 0) ∈ SSem none₀ id (.alt [.pure 0, tm 'a']) ∧ ([], 0) ∉ SSem none₀ id (tm 'a') :=
  ⟨⟨.pick 0 .unit, .alt rfl .pure, by simp [seval]⟩, fun ⟨_, h, _⟩ => by cases h⟩
-- L9's second part: `alt []` contains no word, and `pure 0` contains the empty word.
example : SSem none₀ id (.alt []) = ∅ ∧ SSem none₀ id (.pure 0) ≠ ∅ :=
  ⟨(L9_alt_unit_holds none₀ id (tm 'a')).2, fun h => by
    have : (([] : List Char), 0) ∈ SSem none₀ id (.pure 0) := ⟨.unit, .pure, by simp [seval]⟩
    rw [h] at this; exact this⟩

-- L13: both sides contain the word `a` with the value 1.
example : (['a'], 1) ∈ SSem none₀ id (.label "l" (tm 'a')) ∧ (['a'], 1) ∈ SSem none₀ id (tm 'a') :=
  ⟨⟨.one (.tok 'a'), .label (.term (by decide)), by simp [seval, tm]⟩,
   ⟨.tok 'a', .term (by decide), by simp [seval, tm]⟩⟩
-- A label is not `map`: `map` with a function that adds 1 gives the word another value.
example : (['a'], 2) ∈ SSem none₀ id (.map (· + 1) (tm 'a')) ∧ (['a'], 2) ∉ SSem none₀ id (tm 'a') :=
  ⟨⟨.one (.tok 'a'), .map (.term (by decide)), by simp [seval, tm]⟩, fun ⟨_, h, hv⟩ => by
    cases h; simp [seval, tm] at hv⟩
-- L13 is about words and values. The labeled and the unlabeled expression have different trees
-- for `a`, so the same claim about trees is false.
example : SValid none₀ id (.label "l" (tm 'a')) (.one (.tok 'a')) ['a'] ∧
    ¬ SValid none₀ id (tm 'a') (.one (.tok 'a')) ['a'] :=
  ⟨.label (.term (by decide)), fun h => by cases h⟩

-- L7: `a | a b` and `a b | a` both contain `ab`. Under ordered choice, which takes the first
-- alternative that matches, the first form stops after `a` and the second reads `ab`.
private def ab : Expr Char Char Nat := .seq (fun _ _ => 2) (tm 'a') (tm 'b')
private def ordered (p q : List Char → Option Nat) (w : List Char) : Option Nat := (p w).or (q w)
private def reads (v w : List Char) : Option Nat := if v <+: w then some v.length else none
example : (['a', 'b'], 2) ∈ SSem none₀ id (.alt [tm 'a', ab]) ∧
    (['a', 'b'], 2) ∈ SSem none₀ id (.alt [ab, tm 'a']) := by
  have h : (['a', 'b'], 2) ∈ SSem none₀ id (.alt [tm 'a', ab]) :=
    ⟨.pick 1 (.two (.tok 'a') (.tok 'b')),
      .alt rfl (.seq (w₁ := ['a']) (w₂ := ['b']) (.term (by decide)) (.term (by decide))),
      by simp [seval, tm, ab]⟩
  exact ⟨h, L7_alt_comm_holds none₀ id (tm 'a') ab ▸ h⟩
example : ordered (reads ['a']) (reads ['a', 'b']) ['a', 'b'] = some 1 ∧
    ordered (reads ['a', 'b']) (reads ['a']) ['a', 'b'] = some 2 := by decide

/-! ## The lowering and the bridge -/

private def gr (rules : List (Name × Expr Char Char Nat)) : Grammar Char Char Nat :=
  { owner := 0, start := "S", rules := rules }
private def root (r : Name) : NodeId := ⟨r, []⟩

-- G2: the tree `pick 1 unit` of `S = alt [pure 1, pure 1]`, on both sides. A lowering without
-- the second alternative keeps the word and the value and loses this tree.
private def both : Grammar Char Char Nat := gr [("S", .alt [.pure 1, .pure 1])]
private def oneGone : Lowered Char Char Nat := lower (gr [("S", .alt [.pure 1])])
example : SValid both id (.alt [.pure 1, .pure 1]) (.pick 1 .unit) [] ∧
    Valid (lower both) id (root "S") (.pick 1 .unit) [] := by
  have h : SValid both id (.alt [.pure 1, .pure 1]) (.pick 1 .unit) [] := .alt rfl .pure
  exact ⟨h, ((G2_lower_holds both (by decide) id "S" _ rfl _ _).1).mp h⟩
example : Valid oneGone id (root "S") (.pick 0 .unit) [] ∧
    eval oneGone (root "S") (.pick 0 .unit) = eval (lower both) (root "S") (.pick 1 .unit) ∧
    ¬ Valid oneGone id (root "S") (.pick 1 .unit) [] := by
  refine ⟨((G2_lower_holds (gr [("S", .alt [.pure 1])]) (by decide) id "S" _ rfl _ _).1).mp
    (.alt rfl .pure), ?_, fun h => ?_⟩
  · simp [eval, oneGone, lower, lowerExpr, lowerAlts, Lowered.shape, both, gr, root, List.range_succ]
  · have := ((G2_lower_holds (gr [("S", .alt [.pure 1])]) (by decide) id "S" _ rfl _ _).1).mpr h
    cases this with | alt he _ => simp at he
-- G2: `S = pure 1` lowered to `pure 2` keeps the tree and changes its value.
example : eval (lower (gr [("S", .pure 1)])) (root "S") .unit = some 1 ∧
    eval (lower (gr [("S", .pure 2)])) (root "S") .unit = some 2 := by
  simp [eval, lower, lowerExpr, Lowered.shape, gr, root]

-- G3: with two rules `S` the ids repeat.
example : ¬ (lower (gr [("S", .pure 0), ("S", .pure 1)])).WF := by unfold Lowered.WF; decide
-- G3: the start is the root of `S`, although the first rule is `A`. With the
-- root of `A` as the start the ids are still distinct, so distinct ids alone do not show
-- that the start is wrong.
private def second : Grammar Char Char Nat := gr [("A", .pure 0), ("S", tm 's')]
example : (lower second).WF ∧ (lower second).start = root "S" := G3_lower_wf_holds second (by decide)
private def wrongStart : Lowered Char Char Nat := ⟨(lower second).nodes, root "A"⟩
example : wrongStart.WF ∧ wrongStart.start ≠ root "S" := by
  constructor
  · unfold Lowered.WF; decide
  · decide

-- G3c: two rules `A`, the second with an undefined reference. `shape` shows only the first.
private def hidden : Grammar Char Char Nat := gr [("S", .ref 0 "A"), ("A", .pure 0), ("A", .ref 0 "B")]
example : (hidden.lookup hidden.start).isSome ∧
    (lower hidden).shape (root "A") matches some (.pure 0) ∧ ¬ (lower hidden).Closed := by
  refine ⟨by decide, by decide, fun h => ?_⟩
  exact absurd (h.2 ⟨root "A", 0, [.nonterminal (root "B")]⟩ (by
    simp [Lowered.prods, lower, lowerExpr, Shape.prods, hidden, gr, root]) (root "B")
    List.mem_cons_self) (by decide)
-- G3c with distinct names: a closed form, one that lacks a referenced rule, and one that lacks its
-- start rule. The last two are not closed.
example : (lower (gr [("S", .pure 0), ("U", .pure 1)])).Closed := by
  constructor <;> simp [lower, lowerExpr, gr, Lowered.ids, Lowered.prods, Shape.prods]
example : ¬ (lower (gr [("S", .ref 0 "X")])).Closed := fun h =>
  absurd (h.2 ⟨root "S", 0, [.nonterminal (root "X")]⟩ (by
    simp [Lowered.prods, lower, lowerExpr, Shape.prods, gr, root]) (root "X")
    List.mem_cons_self) (by decide)
example : ¬ (lower (gr [("T", .pure 0)])).Closed := fun h => absurd h.1 (by decide)

-- G1: `S -> a | b | c` derives `c`, and `c` has a tree. Without the last alternative `S` does not
-- derive `c`.
private def three : Lowered Char Char Nat := lower (gr [("S", .alt [tm 'a', tm 'b', tm 'c'])])
private def twoOf : Lowered Char Char Nat := lower (gr [("S", .alt [tm 'a', tm 'b'])])
private theorem three_c : Valid three id (root "S") (.pick 2 (.tok 'c')) ['c'] :=
  ((G2_lower_holds (gr [("S", .alt [tm 'a', tm 'b', tm 'c'])]) (by decide) id "S" _ rfl _ _).1).mp
    (.alt rfl (.term (by decide)))
example : DerivesK three (root "S") ['c'] :=
  (G1_bridge_holds three (by unfold Lowered.WF; decide) id _ ['c']).mp ⟨_, three_c⟩
example : ¬ DerivesK twoOf (root "S") ['c'] := fun h => by
  obtain ⟨d, hd⟩ := (G1_bridge_holds twoOf (by unfold Lowered.WF; decide) id _ ['c']).mpr h
  have := ((G2_lower_holds (gr [("S", .alt [tm 'a', tm 'b'])]) (by decide) id "S" _ rfl _ _).1).mpr hd
  cases this with
  | @alt _ i _ _ _ he hv =>
    match i, he with
    | 0, he => cases he; cases hv with | term h => exact absurd h (by decide)
    | 1, he => cases he; cases hv with | term h => exact absurd h (by decide)
-- G1: with a rule `S -> ε` added, the class node derives the empty word. In
-- the form without that rule, the empty word has no tree.
private def justA : Lowered Char Char Nat := lower (gr [("S", tm 'a')])
open Classical in
example : ({ toCFG justA with rules := insert ⟨root "S", []⟩ (toCFG justA).rules } :
      ContextFreeGrammar Char).Derives [.nonterminal (root "S")] [] ∧
    ¬ ∃ d, Valid justA id (root "S") d [] := by
  refine ⟨Relation.ReflTransGen.single
    ⟨⟨root "S", []⟩, Finset.mem_insert_self _ _, ContextFreeRule.Rewrites.input_output⟩, ?_⟩
  rintro ⟨d, h⟩
  have := ((G2_lower_holds (gr [("S", tm 'a')]) (by decide) id "S" _ rfl _ _).1).mpr h
  cases this
-- G1L: `S = s` after a rule `A = pure 0`. The language of the start contains `s`.
-- With `A` as the start, the language contains the empty word and not `s`.
private theorem s_tree : Valid (lower second) id (root "S") (.tok 's') ['s'] :=
  ((G2_lower_holds second (by decide) id "S" _ rfl _ _).1).mp (.term (by decide))
example : ['s'] ∈ (toCFG (lower second)).language :=
  (G1_language_holds (lower second) (by unfold Lowered.WF; decide) id ['s']).mp ⟨_, s_tree⟩
example : ([] : List Char) ∈ (toCFG wrongStart).language ∧ ['s'] ∉ (toCFG wrongStart).language := by
  have hw : wrongStart.WF := by unfold Lowered.WF; decide
  constructor
  · exact (G1_language_holds wrongStart hw id []).mp ⟨.unit, .pure (v := 0) (by rfl)⟩
  · intro h
    obtain ⟨d, hd⟩ := (G1_language_holds wrongStart hw id ['s']).mpr h
    have hs : wrongStart.shape wrongStart.start = some (.pure 0) := by rfl
    have empty : ∀ {n : NodeId} {d : Tree Char} {w : List Char}, Valid wrongStart id n d w →
        wrongStart.shape n = some (.pure 0) → w = [] := by
      intro n d w h hn
      cases h <;> simp_all
    exact absurd (empty hd hs) (by decide)
-- G4 with the identity: every class is realized, and the kind string `s` is lifted to the token string `s`.
example : (lower second).Realized id := fun _ _ _ _ k _ => ⟨k, rfl⟩
example : ∃ w : List Char, w.map id = ['s'] ∧ ∃ d, Valid (lower second) id (root "S") d w :=
  ⟨['s'], rfl, _, s_tree⟩
-- G4 without `Realized`: one token, of kind `a`. `S = [b]` derives the kind string `b`, which no token has.
private def unitB : Lowered Unit Char Nat := ⟨[(root "S", .term {'b'} fun _ => 0)], root "S"⟩
private def unitB' : Lowered Char Char Nat := ⟨[(root "S", .term {'b'} fun _ => 0)], root "S"⟩
example : DerivesK unitB (root "S") ['b'] ∧
    ¬ ∃ w : List Unit, w.map (fun _ => 'a') = ['b'] := by
  constructor
  · have h : DerivesK unitB' (root "S") ['b'] :=
      (G1_bridge_holds unitB' (by unfold Lowered.WF; decide) id _ ['b']).mp
        ⟨.tok 'b', .term (c := {'b'}) (f := fun _ => 0) (by rfl) (by decide)⟩
    exact h
  · rintro ⟨w, h⟩
    cases w with
    | nil => cases h
    | cons x w => simp at h

/-! ## The tables -/

private def nid (r : String) (p : List Nat) : NodeId := ⟨r, p⟩
/-- `S = map f (pure 0)`: two nodes. -/
private def chain : Lowered Bool Bool Nat :=
  ⟨[(nid "S" [], .map id (nid "S" [0])), (nid "S" [0], .pure 0)], nid "S" []⟩
/-- `S = ref S`, which derives nothing. -/
private def selfRef : Lowered Bool Bool Nat := ⟨[(nid "S" [], .ref 0 (nid "S" []))], nid "S" []⟩
/-- `S = term {}`, which derives nothing. -/
private def noKind : Lowered Bool Bool Nat := ⟨[(nid "S" [], .term ∅ fun _ => 0)], nid "S" []⟩

-- A1 and A2: `S` is nullable and productive, and a table stopped after one round has
-- `false` for both.
example : chain.WF ∧ NullableSpec chain (nid "S" []) ∧ ProductiveSpec chain (nid "S" []) ∧
    (roundOf chain false nullableRow (chain.blank false)).valueAt false (nid "S" []) = false ∧
    (roundOf chain false productiveRow (chain.blank false)).valueAt false (nid "S" []) = false := by
  have hwf : chain.WF := by unfold Lowered.WF; decide
  exact ⟨hwf, (A1_nullable_holds chain hwf _).mp (by decide),
    (A2_productive_holds chain hwf _).mp (by decide), by decide, by decide⟩
-- A1: `S = ref S` derives no string, and a table that starts at `true` keeps `S` marked.
example : ¬ ProductiveSpec selfRef (nid "S" []) := fun h =>
  absurd ((A2_productive_holds selfRef (by unfold Lowered.WF; decide) _).mpr h) (by decide)
example : ¬ NullableSpec selfRef (nid "S" []) ∧
    (iterate (roundOf selfRef false nullableRow) selfRef.rounds (selfRef.blank true)).valueAt
      false (nid "S" []) = true := by
  have hwf : selfRef.WF := by unfold Lowered.WF; decide
  exact ⟨fun h => absurd ((A1_nullable_holds selfRef hwf _).mpr h) (by decide), by decide⟩
-- A2: with an empty class `S` is not productive. A test that accepts every class would mark it.
example : ¬ ProductiveSpec noKind (nid "S" []) := fun h =>
  absurd ((A2_productive_holds noKind (by unfold Lowered.WF; decide) _).mpr h) (by decide)

/-- `S` and `U`, both `pure 0`, with the start `S`. -/
private def unused : Lowered Bool Bool Nat :=
  ⟨[(nid "S" [], .pure 0), (nid "U" [], .pure 0)], nid "S" []⟩
-- A2r: the form is well formed and closed, `S` is reachable and `U` is not.
example : unused.WF ∧ unused.Closed ∧ ReachableSpec unused (nid "S" []) ∧
    ¬ ReachableSpec unused (nid "U" []) := by
  have hwf : unused.WF := by unfold Lowered.WF; decide
  have hc : unused.Closed := by
    constructor <;> simp [unused, nid, Lowered.ids, Lowered.prods, Shape.prods]
  exact ⟨hwf, hc, (A2r_reachable_holds unused hwf hc _).mp (by decide),
    fun h => absurd ((A2r_reachable_holds unused hwf hc _).mpr h) (by decide)⟩

/-- `S -> A b`, `A -> ε | a`, with `a` as `true` and `b` as `false`. -/
private def maybeA : Lowered Bool Bool Nat :=
  ⟨[(nid "S" [], .seq (fun _ _ => 0) (nid "A" []) (nid "b" [])),
    (nid "b" [], .term {false} fun _ => 0),
    (nid "A" [], .alt [nid "A" [0], nid "A" [1]]), (nid "A" [0], .pure 0),
    (nid "A" [1], .term {true} fun _ => 0)], nid "S" []⟩
-- A3 and A4: the form meets A4's hypotheses, `first` at `S` is `{a, b}`, and `S` does derive a
-- string that begins with `b`. A FIRST that treats `A` as not nullable has `a` alone.
example : maybeA.WF ∧ AllProductive maybeA ∧ first maybeA (nid "S" []) = {true, false} ∧
    FirstSpec maybeA (nid "S" []) false ∧
    firstSeq (fun _ => false) (first maybeA)
      [.nonterminal (nid "A" []), .nonterminal (nid "b" [])] = {true} := by
  have hwf : maybeA.WF := by unfold Lowered.WF; decide
  have hp : AllProductive maybeA := fun n hn =>
    (A2_productive_holds maybeA hwf n).mp (by revert n; decide)
  exact ⟨hwf, hp, by decide, A4_first_sound_holds maybeA hwf hp _ _ (by decide), by decide⟩
-- A4 and A3n: in `S -> a D`, `D -> b D` neither `S` nor `D` derives a string. `first` at `S`
-- contains `a` all the same, and no string of `S` begins with `a`.
example : ¬ ProductiveSpec loopForm loopForm.start ∧
    ¬ ProductiveSpec loopForm ⟨String.ofList [], [0]⟩ := by
  have hwf : loopForm.WF := by unfold Lowered.WF; decide
  exact ⟨fun ⟨_, h⟩ => (loop_dead ((word_iff hwf).mp h)).2 rfl,
    fun ⟨_, h⟩ => (loop_dead ((word_iff hwf).mp h)).1 rfl⟩
example : loopForm.WF ∧ ¬ AllProductive loopForm ∧ true ∈ first loopForm loopForm.start ∧
    ¬ FirstSpec loopForm loopForm.start true := by
  have hwf : loopForm.WF := by unfold Lowered.WF; decide
  refine ⟨hwf, fun h => ?_, by decide, fun ⟨u, h⟩ => (loop_dead ((word_iff hwf).mp h)).2 rfl⟩
  exact absurd ((A2_productive_holds loopForm hwf _).mpr (h loopForm.start (by decide))) (by decide)

/-! ## The indexed lookup and the rounds -/

private def n₁ : NodeId := nid "a" []
private def n₂ : NodeId := nid "b" []
private def twice : Table Nat := [(n₁, 1), (n₁, 2)]
/-- A hash that gives `n₁` and `n₂` the same number. -/
private def same (n : NodeId) : Nat := n.rule.length + n.path.length
private def apart (n : NodeId) : Nat := if n = n₁ then 0 else 1
-- I1: the bucket gives what the table gives, for a repeated id and for two ids with one hash.
example : (twice.bucket same (same n₁)).valueAt 0 n₁ = 1 ∧ twice.valueAt 0 n₁ = 1 := by decide
example : same n₁ = same n₂ ∧
    (Table.bucket same [(n₁, 1), (n₂, 2)] (same n₂)).valueAt 0 n₂ = 2 ∧
    Table.valueAt 0 [(n₁, 1), (n₂, 2)] n₂ = 2 := by decide
-- A reversed bucket gives the later row, the bucket of another hash gives none, and a bucket cut
-- to one row loses `n₂`.
example : Table.valueAt 0 (twice.bucket same (same n₁)).reverse n₁ = 2 := by decide
example : (twice.bucket apart (apart n₂)).valueAt 0 n₁ = 0 := by decide
example : Table.valueAt 0 ((Table.bucket same [(n₁, 1), (n₂, 2)] (same n₂)).take 1) n₂ = 0 := by
  decide

-- I2: `min (n + 1) 1` stops at 1, so one round and three rounds give the same
-- number, and zero rounds give another. With
-- `n + 1` the second round still changes the result.
private def upTo (n : Nat) : Nat := min (n + 1) 1
example : upTo (repeatSteps upTo 1 0) = repeatSteps upTo 1 0 ∧
    repeatSteps upTo 3 0 = repeatSteps upTo 1 0 ∧
    repeatSteps upTo 0 0 ≠ repeatSteps upTo 1 0 := by decide
example : repeatSteps (· + 1) 1 0 = 1 ∧ repeatSteps (· + 1) 2 0 = 2 := by decide

end Heald
