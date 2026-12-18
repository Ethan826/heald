# Interval parsing grammars

Accessed 2026-12-18.

- Verified citation: Jialun Zhang, Greg Morrisett, and Gang Tan. *Interval Parsing Grammars for File Format Parsing*. PACMPL 7 (PLDI), article 150, June 2023. [DOI](https://doi.org/10.1145/3591264), [arXiv](https://arxiv.org/abs/2304.04859), [PDF](https://arxiv.org/pdf/2304.04859).
- Verified (§§2, 4–6, Appendix A): terminals/nonterminals have relative input intervals and synthesized attributes. Supports dependent lengths, random access, overlaps and multi-pass PDF parsing. Ordered choice is used. Static check enumerates elementary dependency cycles and uses SMT to establish interval shrinkage. Blackbox parsers are assumed terminating. Theorem 5.1/A.1: successful check implies parsing terminates on every input; proof is mathematical in appendix. Conclusion describes denotational parser correctness proof as future work. Authors report ZIP, ELF, GIF, PE and partial PDF case studies.
- Unverified: machine-checked proof or artifact license/location; paper has ACM copyright notice. No assertion of exact next-token completion or LL(1). Use the interval/measure ideas only.
