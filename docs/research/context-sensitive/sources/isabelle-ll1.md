# Isabelle LL(1) parser generator

Accessed 2026-12-18.

- Verified citation: S. Tilscher and S. Wimmer. *LL(1) Parser Generator*. Archive of Formal Proofs, May 2, 2024. [Stable entry](https://isa-afp.org/entries/LL1_Parser.html), [development entry read](https://devel.isa-afp.org/entries/LL1_Parser.html).
- Verified: abstract states precomputed NULLABLE, FIRST, FOLLOW, plus a lookahead table; correctness and soundness, plus error-free termination for LL(1); proof structure based on Vermillion; JSON example. Artifact BSD as stated. This is Isabelle/HOL formalization, another useful comparison for static core.
- Unverified: exact theorem statements, exact expected-next extension, dependent syntax and particular BSD variant.
