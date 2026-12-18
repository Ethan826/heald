# Chevrotain

Accessed 2026-12-18.

- Verified citation: Chevrotain contributors, *Chevrotain documentation*, [internals](https://chevrotain.io/docs/guide/internals.html), [grammar errors](https://chevrotain.io/docs/guide/resolving_grammar_errors.html), [gates](https://chevrotain.io/docs/features/gates.html), [10.5.0 BaseParser API](https://chevrotain.io/documentation/10_5_0/classes/BaseParser.html). [Repository](https://github.com/Chevrotain/chevrotain), Apache-2.0.
- Verified: grammar recording obtains inspectable DSL structure before parsing. Grammar errors describe bounded LL(k) lookahead and common prefix order effects. Gates allow state/parameters to disable known alternatives and support custom lookahead. `computeContentAssist` returns syntactic paths for preceding tokens. Runtime gate example demonstrates static grammar plus dynamic flow. 
- Unverified: exact content assist in the presence of arbitrary predicates, FIRST/FOLLOW public API and machine-checked correctness. Current API version not pinned; cited content assist page is specifically 10.5.0.
