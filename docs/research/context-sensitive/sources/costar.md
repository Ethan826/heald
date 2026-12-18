# CoStar

Accessed 2026-12-18.

- Verified citation: Sam Lasser, Chris Casinghino, Kathleen Fisher, Cody Roux. *CoStar: A Verified ALL(*) Parser*. PLDI 2021, 15 pp. [DOI](https://doi.org/10.1145/3453483.3454053), [PDF](https://dl.tufts.edu/downloads/6108vs58v?filename=6395wp01x.pdf#page=1).
- Verified (abstract): Coq ALL(*) interpreter that is sound and complete on CFGs without left recursion; it "correctly detects ambiguous inputs" and terminates without internal error in that domain. Reported linear time on benchmark grammars is empirical. Runtime ambiguity reporting differs from heald's grammar check.
- Verified: publication CC BY 4.0, [artifact](https://github.com/slasser/CoStar) BSD-3-Clause, dependency CoLoR separately under CeCILL per README. No code copied. Unverified: exact heald expected-next, static LL(1) certification.
