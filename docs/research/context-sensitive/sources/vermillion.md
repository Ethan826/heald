# Vermillion

Accessed 2026-12-18.

- Verified citation: Sam Lasser, Chris Casinghino, Kathleen Fisher, and Cody Roux. *A Verified LL(1) Parser Generator*. ITP 2019, LIPIcs 141, article 24, pp. 24:1–18. [DOI](https://doi.org/10.4230/LIPIcs.ITP.2019.24), [publisher PDF](https://drops.dagstuhl.de/storage/00lipics/lipics-vol141-itp2019/LIPIcs.ITP.2019.24/LIPIcs.ITP.2019.24.pdf#page=1).
- Verified (§§1–2): Coq proof of parse table generator soundness/completeness and parser soundness/completeness plus termination "without using fuel parameters." Uses dependent token/value types and production actions. JSON extraction and benchmark are reported. Grammar structure remains a CFG.
- Verified: paper CC BY; [artifact](https://github.com/slasser/vermillion) BSD-3-Clause, README lists main correctness results in Main.v. Unverified: exact heald P5 analogue, any runtime-dependent grammars in this artifact.
