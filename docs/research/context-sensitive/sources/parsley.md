# Staged selective parser combinators

Accessed 2026-12-18.

- Verified citation: Jamie Willis, Nicolas Wu, and Matthew Pickering. *Staged Selective Parser Combinators*. PACMPL 4 (ICFP), article 120, 2020, 30 pp. [DOI](https://doi.org/10.1145/3409002), [PDF](https://mpickering.github.io/papers/parsley-icfp.pdf#page=1).
- Verified (abstract, §§1–3): authors drop monadic structure and use selective effects, a static AST, optimization, plus compilation to an abstract machine followed by partial evaluation. §2 describes deterministic choice with backtracking, which differs from heald's unordered CFG choice. Their motivation is "leveraging the static information present in the grammar." Their identifier example conditionally rejects a keyword. Type preservation of AST transformations is among the contributions. Staging here means compilation before parsing; it does not generate checked grammars while parsing.
- Verified: paper CC BY 4.0; [ParsleyHaskell repository](https://github.com/j-mie6/ParsleyHaskell) advertises BSD-3-Clause, `select`, `branch`, and registers in place of monadic operations. This is a later repository; original 2020 artifact commit/license unverified.
- Unverified: full mechanized correctness of the parser, heald-style LL(1) rejection, exact FIRST/FOLLOW or expected-next. Optimization and static structure are weaker evidence than those theorems.
