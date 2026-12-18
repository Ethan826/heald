# Certified parsing of dependent regular grammars

Accessed 2026-12-18.

- Verified citation: John Sarracino, Gang Tan, and Greg Morrisett. *Certified Parsing of Dependent Regular Grammars*. IEEE Security and Privacy Workshops (SPW), 2022, pp. 113–123. [DOI](https://doi.org/10.1109/SPW54247.2022.9833893), [author PDF](https://goto.ucsd.edu/~john/files/papers/depgrammars.pdf#page=1).
- Verified (§III and §V): inductive typed grammar relation linking string and grammar to result value, dependent bind extends regex concatenation. Brzozowski derivatives and empty-string evaluation produce parse results; derivative soundness/completeness mechanized in Coq. `net_str_spec` states precisely that the parsed body length equals the number before the colon and the body ends with a comma. The paper states "All proofs in this work are mechanized in Coq unless otherwise stated." The library returns possible results, so the guarantee does not impose heald's single-lookahead determinism.
- Verified: [artifact](https://github.com/jsarracino/dependent-regular-grammars) MIT, README identifies `Regular.v`, relation `Parses` and evaluator `parses_derivs`; it labels the separate recursive PHOAS encoding less polished. Unverified: full recursive extension guarantees, proof audit, ahead-of-time LL/FIRST/FOLLOW or expected-next.
