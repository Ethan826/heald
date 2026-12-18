# Research log

Date: 2026-12-18. Scope limited to the research folder. No repository modifications, installs, git operations, build, test or proof runs. No papers or executable artifacts downloaded to disk. All external work was reading via the web research tool; no claims rest on executing an external artifact.

## Local context

Read `PROMPT.md`. Read `/Users/ethan/Desktop/projects/heddle/vision.md`, `docs/prior-art.md`, plus the design `docs/plans/2026-12-13-heald-design.md` sections 1–7 and 10 (targeted passages for parser state, result, viability, approved theorem statements and `parsePrefix`). Also inspected the expected-next context and searched corresponding definitions in `proofs/heald/Heald/{Parser,Spec,Analysis}.lean`. The initial full design read was too large for one tool output, so targeted source reads followed. The approved design is the reference for the model, without assuming proof completion. Did not read or touch either `heald-wt` or `heald-state`.

## External search record

Search engine queries grouped by topic below. The source notes contain precise URLs and verified/unverified markers. PDF passages and publisher abstracts were read via web search/open/find; verification refers to what the accessible source actually stated. No exhaustive independent formal proof or code audit was performed.

| Search terms and places | Results and follow-up |
|---|---|
| Jim Mandelbaum Walker data dependent grammars Yakker POPL 2010 semantics; Princeton author's PDF; theorem search | Verified grammar/transducer and Earley correspondence theorem statements. Yakker runnable artifact/license unresolved; unrelated Yacker ignored. Technical version with full theorem text accessible, published DOI known. |
| Mokhov selective applicative functors ICFP 2019, static analysis, select; conference abstract and Newcastle eprints, with Hackage and GitHub | Verified abstraction, implementation interface and MIT package; found Coq selective-laws repository. Publisher DOI and author's Newcastle PDF failed to open; Newcastle search-index license statement visible. Full paper details and Coq artifact license unverified. |
| Willis Wu Pickering Parsley staged selective parser combinators PDF and GitHub | Read paper and repository documentation. Current Haskell repo BSD-3-Clause; original artifact version unverified. PEG-style/backtracking choice is a semantic mismatch with heald. |
| Danielsson total parser combinators Agda ICFP 2010, with author GitHub | PDF abstract and introduction describe a verified total parser built on indexed nullability and coinduction. MIT current artifact, original commit and proof dependency details unverified. |
| EverParse USENIX 2019 F* parser, prefix lemma, LowParse truncation; USENIX, Microsoft author PDF and repository | First guessed PDF URL failed. Recovered publication and author PDF; §5 Definition 2 and §5.1 `trunc`, `and_then`, variable-length data directly relevant. Apache-2.0 current repo. |
| Narcissus ICFP 2019 decoder encoder Delaware, Chlipala author page, arXiv, Fiat repository | One bare PDF URL failed; authors' PDF and page-prefixed PDF opened. Sensor example and proof requirements verified. Root LICENSE link reached but text unavailable on follow-up; raw URL also failed. Component license class unknown, no code reuse recommended. |
| Lasser verified LL(1) ITP 2019 Vermillion, later ALL(*) CoStar, semantic actions dynamic validation CoStar++, Isabelle LL1 | Publisher PDF and repositories read; CoStar++ bare author PDF failed, page-prefixed path opened and Theorems 1–4 inspected. DOI resolved from bibliography link but publisher open failed. CoStar++ branch/raw license unreachable. Isabelle AFP development entry read, proof outline not audited. |
| Interval Parsing Grammars PLDI 2023 Zhang Morrisett Tan, with arXiv and artifact searches | Full PDF opened; found Theorem 5.1 and Appendix A.1, checksum/two-pass examples, biased choice and future correctness proof. No reliable artifact/license found. |
| Verified dependent parsing netstring, derivatives, Coq; Sarracino Tan Morrisett, plus dependent-regular-grammars repo | Found directly relevant 2022 work, verified relation and derivative theorem statement, plus netstring theorem. MIT artifact and recursive extension qualification. |
| Verified dependent binary parser combinators Rust Verus Vest 2025, paper and repo | USENIX paper and repository open; §4.1 prefix and disjointness lemma descriptions, plus productivity, round-trip scope verified. MIT artifact. |
| Data-dependent grammars Iguana Afroozeh Izmaylova, official docs FAQ and repo | XML example verified; GLL and nontermination qualification verified. Full CC paper and artifact license unverified. |
| Morpheus data-dependent parser automated verification | ECOOP publisher abstract and arXiv record open; retained as a lead. Mechanization details and code license unverified. |
| Parsec, Megaparsec, Attoparsec Hackage packages | Package pages and license tags opened; monadic interfaces corroborated by Parsley paper. Detailed API, versions/implementation not audited. |
| cats-parse Typelevel `Parser0` and `Parser`, official GitHub | README consumption distinction and MIT artifact verified. |
| Chevrotain recording, gates, grammar errors, computeContentAssist | Official docs and repo read; two guessed feature/guide URLs inaccessible. Recovered content assist via documented 10.5.0 BaseParser API. No claim of exact semantic assistance under gates. Apache-2.0. |
| Kaitai Struct user guide, compiler/runtime licenses | Official manual and project website accessible, version 0.11. Compiler GPLv3+, JS runtime Apache-2.0, many other runtimes MIT. |

## Analysis and checks

Hand-derived distinguishing examples using the approved full-parse semantics: optional `a` stages (FOLLOW/split failure and ambiguity), nullable infinite chain, invalid generated branch, fixed-length body expected sets and token-class payload distinctions. No executable harness or Lean proofs were attempted. The report distinguishes a whole-language claim from a statement about a selected checked grammar. Added a concrete independent-region relation and proposed theorem sketches, along with conditions on plan termination and framing. Rechecked deliverables for cited note links and coverage of every memory candidate.
