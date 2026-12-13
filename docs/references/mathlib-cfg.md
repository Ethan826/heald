# Mathlib's context-free grammars

Read by the coordinator on 2026-12-13 from Mathlib at tag `v4.35.0`
(commit `56a005855ea17e0b0958f73ec801ae140b0a1679`), the release that
matches heald's Lean toolchain. Files:
`Mathlib/Computability/ContextFreeGrammar.lean` (author Martin Dvorak,
2023) and `Mathlib/Computability/Language.lean`. Mathlib is released
under the Apache License 2.0. The excerpts below are quoted from those
files with their doc comments shortened; the files are the authority.

heald's proofs state their claims against these definitions, so that
"the language of a grammar" is a definition heald did not write.

## Symbols and languages (Language.lean)

```lean
/-- A language is a set of strings over an alphabet. -/
def Language (α) :=
  Set (List α)

/-- Symbols for use by all kinds of grammars. -/
inductive Symbol (T N : Type*)
  | terminal (t : T) : Symbol T N
  | nonterminal (n : N) : Symbol T N
```

`Language α` has `+` (union), `*` (concatenation, `image2 (· ++ ·)`),
`0` (empty), `1` (`{[]}`) and Kleene star, with `mem_add`, `mem_mul`,
`mem_one` and `mem_kstar` characterizing membership.

## Grammars, derivations, language (ContextFreeGrammar.lean)

```lean
structure ContextFreeRule (T N : Type*) where
  input : N
  output : List (Symbol T N)

structure ContextFreeGrammar (T : Type*) where
  NT : Type
  initial : NT
  rules : Finset (ContextFreeRule T NT)

inductive Rewrites (r : ContextFreeRule T N) : List (Symbol T N) → List (Symbol T N) → Prop
  | head (s : List (Symbol T N)) :
      r.Rewrites (Symbol.nonterminal r.input :: s) (r.output ++ s)
  | cons (x : Symbol T N) {s₁ s₂ : List (Symbol T N)} (hrs : Rewrites r s₁ s₂) :
      r.Rewrites (x :: s₁) (x :: s₂)

def Produces (g : ContextFreeGrammar T) (u v : List (Symbol T g.NT)) : Prop :=
  ∃ r ∈ g.rules, r.Rewrites u v

abbrev Derives (g : ContextFreeGrammar T) :
    List (Symbol T g.NT) → List (Symbol T g.NT) → Prop :=
  Relation.ReflTransGen g.Produces

def Generates (g : ContextFreeGrammar T) (s : List (Symbol T g.NT)) : Prop :=
  g.Derives [Symbol.nonterminal g.initial] s

def language (g : ContextFreeGrammar T) : Language T :=
  { w : List T | g.Generates (w.map Symbol.terminal) }
```

Also in the file: `rewrites_iff` (a rewrite replaces one nonterminal
occurrence between a shared prefix and suffix), `Derives.refl`,
`Derives.trans`, `Produces.single`, `mem_language_iff`, and
`Language.IsContextFree` with closure under reversal.

## What this means for heald

- A Mathlib grammar is a finite set of rules over a nonterminal type,
  with one initial nonterminal. A heald grammar is a tree of combinators
  with recursion through named references. The design defines the
  translation from one to the other (each combinator node and each
  reference becomes a nonterminal) and states it as part of the model,
  for review like any other definition.
- Mathlib defines membership by derivation. It defines nothing about
  parsing, nullable, FIRST, FOLLOW or LL(1); those are heald's
  definitions, stated in Lean and proved to agree with `language`.
- `rules` is a `Finset`, so a grammar's rules are finite. heald's
  grammars are finite by construction; the design says how the Lean
  model shows it.
