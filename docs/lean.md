# Where Lean could help

The owner asked (2026-12-13) whether Lean is useful anywhere in heald
to prove tricky things. This note is the coordinator's proposal. The
owner decides whether any of it is in scope; follow the skill
`proof-dossier` before any proof work starts, which requires the prior
art to be exhausted and every statement approved before a proof.

## The claims, ranked by how much a proof would add

| Claim | Why it is tricky | Proposal |
| --- | --- | --- |
| A1. Nullable is right: the analysis says a rule can match the empty input exactly when it can. | A fixpoint over recursive rules; an off-by-one in the iteration passes most tests. | Prove, with A2. |
| A2. FIRST sets are right: token `t` is in a rule's first set exactly when some input the rule accepts starts with `t`. | The same fixpoint, and the interaction of nullable prefixes with sequencing. | Prove. |
| A3. Expected-next is right: after a prefix `p`, token `t` is offered exactly when some input `p t w` is accepted. | This is the anti-goal in `vision.md`: a completion the parser rejects. It combines partial parsing with A1 and A2. | Prove. The most valuable result. |
| A4. The analysis terminates. | Monotone iteration over a finite lattice, but only if the grammar's rule set is finite and recursion goes through `lazy`. | Prove alongside A1 and A2. |
| A5. Left-recursion detection is sound: every grammar heald accepts is free of left recursion, so the parse interpreter terminates. | Detection runs over the same graph as A1. | Prove if A1 is proved; otherwise test. |
| A6. The parse interpreter accepts exactly the grammar's language. | Backtracking and choice semantics; well-trodden ground (Danielsson 2010; CoStar 2021). | Test with a bounded oracle; prove only if A3's proof needs it. |
| A7. The applicative and alternative laws hold. | Routine for a free structure. | Property tests; no proof. |

## The cheap check comes first

Before any proof, build a bounded oracle in the TypeScript test suite:
for small grammars over a two- or three-letter alphabet, enumerate every
input up to a length bound, decide membership by brute force, and
compare against A1, A2, A3 and the parse interpreter. That catches most
mistakes in an afternoon. The skill `adversarial-procedure-review`
describes the method. A proof is then for what the bound cannot reach:
arbitrary recursion depth and arbitrary input length.

## Prior art to exhaust first

From memory; the proof session verifies each before relying on it.

- Lean's Mathlib may already define context-free grammars and their
  languages. If it does, state A1 to A3 against that definition.
- CoStar (Lasser et al., PLDI 2021, Coq) proves an ALL(*) parser sound
  and complete; its handling of prediction is close to A3.
- Jourdan, Pottier and Leroy (ESOP 2012, Coq) validate LR(1) automata
  against their grammar.
- Danielsson (ICFP 2010, Agda) proves total parser combinators
  terminate.
- The FIRST and nullable fixpoints are textbook (Aho et al., 2006), so
  the statements are published; a mechanized proof over heald's
  representation would be new work.

## The gap a proof leaves

A Lean proof covers a model of heald's grammar type. The TypeScript
code stays outside it. State the gap in the dossier, and close it in testing: the
TypeScript analysis and the Lean model's executable functions run on
the same generated grammars, and their outputs must agree.

## Proposal

1. 1.0 ships with the bounded oracle for A1 to A7 and no proofs.
2. If the owner wants proofs, a separate tranche proves A1, A2 and A4
   together, then A3, in Lean 4, as a proof dossier with its statements
   approved before any proof is written.
3. A5 to A7 stay as tests unless a proof of A3 needs them.

## Digests of the executable definitions

The Lean model's executable definitions are pinned by digest in
`proofs/heald/functions.txt`, one line per definition, so that the
correspondence gate of design 11.2 can tell when a Lean definition
changes. The proof dossier, `proofs/heald/dossier/README.md`, says
what each digest covers and how the list of definitions was fixed.

The kernel controls of design 10.8, which show that the theorems are
not vacuous, are in `proofs/heald/Heald/Examples.lean`. The dossier's
"Controls" section lists each control, how the gate pins it, what it
leaves to review, and the controls that wait for a theorem.
