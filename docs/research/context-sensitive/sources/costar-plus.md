# CoStar++

Accessed 2026-12-18.

- Verified citation: Sam Lasser, Chris Casinghino, Derek Egolf, Kathleen Fisher, and Cody Roux. *Verified ALL(*) Parsing with Semantic Actions and Dynamic Input Validation*. NASA Formal Methods (NFM), 2023, pp. 414–429. [DOI](https://doi.org/10.1007/978-3-031-33170-1_25) (metadata link, publisher open failed). [Authors' paper](https://tyconmismatch.com/papers/nfm2023_verified_allstar.pdf#page=1).
- Verified (§2.1, §§3–5): optional Boolean predicates and typed actions are attached to completed production RHS values. Example rejects duplicate JSON object keys. Coq Theorems 1–4 cover correctness of unique values, ambiguous results (two distinct trees), absence of internal Error, and completeness for non-left-recursive well-formed base CFGs. The paper says "the interpreter never returns an `Error` value" under those conditions. This checks constraints within syntactic parsing; it does not add arbitrary new productions based on a result.
- Verified: [CoStar main repository](https://github.com/slasser/CoStar) advertises BSD-3-Clause and identifies branch predicates-and-actions as CoStar++. Unverified: branch failed to open, so its specific license and code are unverified. Also unverified: paper license, operational use in heald, expected-next for validated language.
