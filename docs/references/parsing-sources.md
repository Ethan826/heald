# Parsing sources, checked

Checked on 2026-12-13 for the design tranche, by a research agent the
coordinator dispatched, using web search and page fetches. DBLP refused
automated access, so bibliographic data comes from Crossref records,
publisher pages (Dagstuhl, ACM via Crossref, EPTCS), authors' pages and
arXiv. Where the primary text could not be read, the entry says so.
Each entry gives (a) the citation, (b) the pages checked, (c) what the
work contains that bears on heald, and (d) whether the claim was
verified, corrected or not found. The design cites these entries by
number; a source not here, or here as NOT FOUND, is marked unverified in
the design.

---

## 1. Swierstra and Duponcheel, "Deterministic, Error-Correcting Combinator Parsers"

**(a)** S. Doaitse Swierstra and Luc Duponcheel. "Deterministic, Error-Correcting Combinator Parsers." In *Advanced Functional Programming* (Second International School, AFP 1996), Lecture Notes in Computer Science vol. 1129, Springer, 1996, pp. 184–207. DOI 10.1007/3-540-61628-4_7.

**(b)**
- Crossref: https://api.crossref.org/works?query.bibliographic=Swierstra+Duponcheel+Deterministic+Error-Correcting+Combinator+Parsers (authors, pages, year, DOI)
- https://bibtex.github.io/AFP-1996-SwierstraD96.html (volume 1129)
- Content, from secondary sources: J. Hughes, "Generalising Monads to Arrows" (1998 draft), https://www.cs.tufts.edu/~nr/cs257/archive/john-hughes/arrows.pdf, §3; and Capriotti and Kaposi (item 7), https://arxiv.org/pdf/1403.0749, §1.4.

**(c)** I could not read the paper itself. Springer is paywalled, and Semantic Scholar says the publisher has withheld the abstract. Two later papers describe it. Hughes §3 says the parsers are restricted to LL(1), and each parser holds "static information, which can be computed before parsing begins" (whether it accepts the empty sequence, and which tokens it can accept first), alongside a dynamic parsing function. The library gives up monadic `>>=` for a sequencing operator of type `Parser s (a -> b) -> Parser s a -> Parser s b`. Capriotti and Kaposi §1.4 say the paper defines an applicative functor "which keeps track of first sets, and whether a parser accepts the empty string."

**(d)** VERIFIED for the substance, through the two secondary sources above. One wording point: the paper predates the terms "applicative functor" (2008) and "arrow" (Hughes, 1998/2000). Its interface has the applicative shape, and Hughes's arrows were inspired by it. "Applicative-style" is fair as a retrospective label. Do not cite the paper as presenting arrows.

---

## 2. Krishnaswami and Yallop, "A typed, algebraic approach to parsing"

**(a)** Neelakantan R. Krishnaswami and Jeremy Yallop. "A Typed, Algebraic Approach to Parsing." In *Proceedings of the 40th ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI 2019)*, Phoenix, AZ, ACM, 2019, pp. 379–393. DOI 10.1145/3314221.3314625.

**(b)**
- Crossref: https://api.crossref.org/works?query.bibliographic=Krishnaswami+Yallop+A+typed+algebraic+approach+to+parsing
- Author PDF: https://www.cl.cam.ac.uk/~jdy22/papers/a-typed-algebraic-approach-to-parsing.pdf (text extracted and read)

**(c)** The paper gives a type system for context-free expressions (μ-regular expressions, with a least fixed-point operator `fix`). A type is a record `{Null; First; FLast}`. FLast is "the set of characters which can follow the last character of a string in L" and is "used as an alternative to the Follow sets traditionally used in LL(1) parsing", because Follow is a property of a grammar and not of a language. The authors prove the type system sound with respect to the denotational semantics and "that all well-typed grammars are unambiguous". The derived combinator library "guarantees linear-time parsing with no backtracking and single-token lookahead".

**(d)** VERIFIED. "flast" is spelled FLast in the paper. heald uses classical FOLLOW sets on a grammar, and the paper explains why it chose FLast instead. Cite it for that comparison.

---

## 3. Lasser, Casinghino, Fisher, Roux, "A Verified LL(1) Parser Generator"

**(a)** Sam Lasser, Chris Casinghino, Kathleen Fisher and Cody Roux. "A Verified LL(1) Parser Generator." In *10th International Conference on Interactive Theorem Proving (ITP 2019)*, LIPIcs vol. 141, Schloss Dagstuhl, 2019, article 24, pp. 24:1–24:18. DOI 10.4230/LIPIcs.ITP.2019.24.

**(b)** https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.ITP.2019.24 and the PDF on the same site (text extracted).

**(c)** The abstract says: "We use the Coq Proof Assistant to verify that the generator and the parsers that it produces are sound and complete". The paper also proves that both terminate on all inputs without fuel. Its §2 defines NULLABLE, FIRST and FOLLOW. The generator produces an LL(1) parse table "if such a table exists". The case study is a JSON parser that the authors report as linear-time and 2–4x slower than an unverified parser.

**(d)** VERIFIED.

---

## 4. Edelmann, Hamza, Kunčak, "Zippy LL(1) parsing with derivatives"

**(a)** Romain Edelmann, Jad Hamza and Viktor Kunčak. "Zippy LL(1) Parsing with Derivatives." In *Proceedings of the 41st ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI 2020)*, ACM, 2020, pp. 1036–1051. DOI 10.1145/3385412.3385992. The extended arXiv version is titled "LL(1) Parsing with Derivatives and Zippers", arXiv:1911.12737.

**(b)**
- Crossref: https://api.crossref.org/works?query.bibliographic=Zippy+LL(1)+parsing+with+derivatives
- https://arxiv.org/abs/1911.12737v2
- Author PDF: https://lara.epfl.ch/~kuncak/papers/EdelmannETAL20ZippyLLParsingDerivatives.pdf (text extracted)

**(d) first, because the claim needs correcting:** CORRECTED. The claims about derivatives, the zipper, Scallion and Coq are right. "Support for completions / enumerating expected tokens" overstates the paper:
- The paper only says its representation makes "parsing resumption, error reporting and completion straightforward to support" (§1). It presents no completion feature and proves nothing about one.
- The "enumeration" the paper means is "enumeration of recognised sequences": the token sequences that a syntax accepts. It is used for pretty printing and for showing LL(1) conflicts. It is not an enumeration of the tokens expected next.
- §8.2 says that "the first set of a syntax can be used to suggest fixes in case of parse errors". §8.3 says a parse error returns `UnexpectedToken` or `UnexpectedEnd` together with a residual syntax that "can be used for error reporting and recovery, and to resume parsing".
- Coq covers the syntax properties (computed by propagator networks) and the zipper-based parsing algorithm (about 9,000 lines, at https://github.com/epfl-lara/scallion-proofs). The Scala library is a hand-written port of that model; no code is extracted from it.
- The paper defines LL(1) through "should-not-follow" sets in place of FOLLOW sets.

**(c)** The paper specializes parsing with derivatives to LL(1) context-free expressions and gives a linear-time algorithm on a zipper-like structure. Its correctness is proved in Coq, and it is implemented in the Scala parser-combinator library Scallion. A suitable claim for heald: the parser state is an expression, and the paper says this makes error reporting and completion straightforward. The first set of the residual syntax can be used to suggest fixes.

---

## 5. Lasser et al., "CoStar: A Verified ALL(*) Parser"

**(a)** Sam Lasser, Chris Casinghino, Kathleen Fisher and Cody Roux. "CoStar: A Verified ALL(*) Parser." In *Proceedings of the 42nd ACM SIGPLAN International Conference on Programming Language Design and Implementation (PLDI 2021)*, ACM, 2021, pp. 420–434. DOI 10.1145/3453483.3454053.

**(b)**
- Crossref: https://api.crossref.org/works?query.bibliographic=Lasser+Casinghino+Fisher+Roux+A+Verified+LL(1)+Parser+Generator (the CoStar record was returned by this query)
- https://pldi21.sigplan.org/details/pldi-2021-papers/28/CoStar-A-Verified-ALL-Parser

**(c)** CoStar is a parser verified in Coq and based on ANTLR's ALL(*) algorithm. The abstract says "CoStar is sound and complete for all non-left-recursive grammars". It terminates without error on such grammars, detects ambiguous inputs, and runs in linear time on many unambiguous grammars in practice. It is related work for heald, but ALL(*) is not LL(1).

**(d)** VERIFIED. The item gave no claim beyond the citation. The full author list is the four names above.

---

## 6. Disselkoen et al., "How We Built Cedar: A Verification-Guided Approach"

**(a)** Craig Disselkoen, Aaron Eline, Shaobo He, Kyle Headley, Michael Hicks, Kesha Hietala, John Kastner, Anwar Mamat, Matt McCutchen, Neha Rungta, Bhakti Shah, Emina Torlak and Andrew Wells. "How We Built Cedar: A Verification-Guided Approach." In *Companion Proceedings of the 32nd ACM International Conference on the Foundations of Software Engineering (FSE Companion '24)*, Porto de Galinhas, Brazil, ACM, 2024, pp. 351–357. DOI 10.1145/3663529.3663854. Presented in the FSE 2024 Industry track. Also arXiv:2407.01688.

**(b)**
- Crossref: https://api.crossref.org/works/10.1145/3663529.3663854
- https://arxiv.org/abs/2407.01688 and https://arxiv.org/html/2407.01688v1
- https://2024.esec-fse.org/details/fse-2024-industry/33/How-We-Built-Cedar-A-Verification-Guided-Approach (track, from search results)

**(c)** The paper names its process verification-guided development: write an executable model and prove properties of it, then check the production code against the model "using differential random testing (DRT)", and use property-based testing for the parts the model does not cover. In the body: "We write these models in the Lean programming language", and "the production code, which is written in Rust." The authors report 4 soundness bugs found by proof and 21 bugs found by testing.

**(d)** VERIFIED. The venue is FSE Companion '24, industry track.

---

## 7. Capriotti and Kaposi, "Free Applicative Functors"

**(a)** Paolo Capriotti and Ambrus Kaposi. "Free Applicative Functors." In *Proceedings of the 5th Workshop on Mathematically Structured Functional Programming (MSFP 2014)*, Electronic Proceedings in Theoretical Computer Science (EPTCS) vol. 153, 2014, pp. 2–30. DOI 10.4204/EPTCS.153.2. Also arXiv:1403.0749.

**(b)**
- Crossref: https://api.crossref.org/works/10.4204/EPTCS.153.2
- https://arxiv.org/abs/1403.0749 and https://arxiv.org/pdf/1403.0749 (text extracted)

**(c)** The abstract says the fixed structure of applicative computations "makes it possible to perform certain kinds of static analysis on applicative values". The paper defines the free applicative functor, proves the laws and the adjunction, and presents FreeA as "a general solution for the problem of constructing embedded languages that allow the definition of functions performing static analysis". One option-parser value is given several interpretations: running it as a parser, computing its default with `parserDefault`, and listing its options. §1.4 ties this to Swierstra and Duponcheel's first-set analysis.

**(d)** VERIFIED.

---

## 8. McBride and Paterson, "Applicative Programming with Effects"

**(a)** Conor McBride and Ross Paterson. "Applicative Programming with Effects." *Journal of Functional Programming* 18(1):1–13, 2008. DOI 10.1017/S0956796807006326.

**(b)**
- Crossref: https://api.crossref.org/works?query.bibliographic=McBride+Paterson+Applicative+programming+with+effects
- https://www.staff.city.ac.uk/~ross/papers/Applicative.html

**(c)** The paper introduces "Applicative functors—an abstract characterisation of an applicative style of effectful programming", which is weaker than monads and so applies more widely. It defines the `Applicative` class and its laws, and compares applicative functors with monads and arrows.

**(d)** VERIFIED.

---

## 9. Undecidability of CFG ambiguity

**(a)**
- David G. Cantor. "On the Ambiguity Problem of Backus Systems." *Journal of the ACM* 9(4):477–479, October 1962. DOI 10.1145/321138.321145.
- Robert W. Floyd. "On Ambiguity in Phrase Structure Languages." *Communications of the ACM* 5(10):526, October 1962. DOI 10.1145/368959.368993.
- N. Chomsky and M. P. Schützenberger. "The Algebraic Theory of Context-Free Languages." In P. Braffort and D. Hirschberg (eds.), *Computer Programming and Formal Systems*, Studies in Logic and the Foundations of Mathematics 35, North-Holland, 1963, pp. 118–161. DOI 10.1016/S0049-237X(08)72023-8.

**(b)**
- Crossref for Cantor: https://api.crossref.org/works?query.bibliographic=Cantor+On+the+ambiguity+problem+of+Backus+systems
- Floyd record: https://lclem.github.io/bibliographer/articles/10.1145/368959.368993
- H. J. Hoogeboom, "Undecidable Problems for Context-free Grammars" (Leiden lecture notes): https://liacs.leidenuniv.nl/~hoogeboomhj/second/codingcomputations.pdf. This is the source of the three full references above and of Theorem 8.
- C. Brabrand, R. Giegerich and A. Møller, "Analyzing Ambiguity of Context-Free Grammars" (CIAA 2007 version): https://cs.au.dk/~amoeller/papers/ambiguity/ambiguity.pdf

**(c)** I could not read the 1962–63 papers themselves (ACM DL returned 403, and no abstracts are online). Hoogeboom's notes state "Theorem 8 ([Ca62, Fl62, CS63]). It is undecidable whether G is ambiguous for linear grammar G", proved by reduction from the Post correspondence problem. Linear grammars are context-free, so the general CFG case follows. The Brabrand, Giegerich and Møller abstract says: "It has been known since 1962 that the ambiguity problem for context-free grammars is undecidable." Wikipedia's "Ambiguous grammar" article cites Hopcroft, Motwani and Ullman, *Introduction to Automata Theory, Languages, and Computation*, 3rd ed., 2006, Theorem 9.20, p. 415, for the same fact. That is a textbook source if one is preferred, but I did not see the book itself.

**(d)** VERIFIED: the claim holds and the three attributions are standard. The confirmation comes from the secondary sources above; the original papers were not read.

---

## 10. Aho, Lam, Sethi, Ullman, *Compilers: Principles, Techniques, and Tools*, 2nd ed.

**(a)** Alfred V. Aho, Monica S. Lam, Ravi Sethi and Jeffrey D. Ullman. *Compilers: Principles, Techniques, and Tools*, 2nd ed. Addison-Wesley (Pearson), 2006 (published 31 August 2006, copyright 2007). ISBN 978-0-321-48681-3.

**(b)**
- Publisher's table of contents (section level only): https://www.informit.com/store/compilers-principles-techniques-and-tools-9780321486813
- Subsection numbers, from NYU's 2006–07 course notes that follow the 2nd edition (the notes mention a "2e" typo): https://cs.nyu.edu/~gottlieb/courses/2000s/2006-07-spring/compilers/lectures/lecture-05.html and https://cs.nyu.edu/~gottlieb/courses/2000s/2006-07-spring/compilers/lectures/lecture-06.html

**(c)** Section numbers. The publisher's page confirms only 4.3 "Writing a Grammar" and 4.4 "Top-Down Parsing". The subsections below come from the NYU notes:

| Topic | Section |
|---|---|
| Elimination of left recursion | 4.3.3 "Eliminating Left Recursion" |
| Left factoring | 4.3.4 "Left Factoring" |
| FIRST and FOLLOW | 4.4.2 "FIRST and FOLLOW" |
| LL(1) grammars | 4.4.3 "LL(1) Grammars" |
| Nonrecursive predictive parsing | 4.4.4 "Nonrecursive Predictive Parsing" |
| Error recovery in predictive parsing (panic mode, synchronizing sets) | 4.4.5 "Error Recovery in Predictive Parsing" |

Also in those notes: 4.2.5 "Ambiguity" and 4.3.2 "Eliminating Ambiguity".

"LL(1) grammars are unambiguous": I found no authoritative source that states this outright. The candidates fell short:
- Aho's own Columbia lecture notes (cs4115) define LL(1) but do not mention ambiguity.
- Wikipedia's "LL grammar" article says only that "LLR grammars are unambiguous" and that every LL(k) grammar is LLR, without a citation for the first statement.
- An Edinburgh note saying "no ambiguous grammar can be LL(1)" is now offline (HTTP 410).
- Krishnaswami and Yallop (item 2) prove that all grammars well-typed in their system are unambiguous. That result is about their type system; it does not cover classical LL(1).

I believe the 2nd edition states it in §4.4.3 ("No left-recursive or ambiguous grammar can be LL(1)"), but I could not confirm that wording from a source, so do not quote it until someone checks the book.

**(d)** VERIFIED for the book and its section numbers. The subsection numbers rest on course notes; the publisher's table of contents lists sections only. Check them against a physical copy before publishing. NOT FOUND for the unambiguity statement.

---

## 11. Grune and Jacobs, *Parsing Techniques: A Practical Guide*, 2nd ed.

**(a)** Dick Grune and Ceriel J. H. Jacobs. *Parsing Techniques: A Practical Guide*, 2nd ed. Springer, New York, 2008, 622 pp. The author's page links to Springer's page for ISBN 978-0-387-20248-8 and also lists ISBN 978-1-4419-1901-4, which is probably the softcover. I believe the series is Monographs in Computer Science and the DOI is 10.1007/978-0-387-68954-8, but Springer redirected to a login page, so I did not confirm either.

**(b)**
- Author's page: https://dickgrune.com/Books/PTAPG_2nd_Edition/
- Table of contents PDF: https://dickgrune.com/Books/PTAPG_2nd_Edition/PT2Ed_TOC.pdf (text extracted)
- Annotated bibliography and index: https://dickgrune.com/Books/PTAPG_2nd_Edition/CompleteList.pdf (text extracted)

**(c)** Section numbers from the table of contents:
- Chapter 8 "Deterministic Top-Down Parsing" (p. 235)
- 8.2 "LL(1) Parsing" (p. 239)
- 8.2.1 "LL(1) Parsing without ε-Rules"
- 8.2.2 "LL(1) Parsing with ε-Rules"
- 8.2.3 "LL(1) versus Strong-LL(1)"
- 8.2.4 "Full LL(1) Parsing"
- 8.2.5 "Solving LL(1) Conflicts"
- 8.2.6 "LL(1) and Recursive Descent"
- 16.2.5 "Error Detection in Deterministic Top-Down Parsers" (p. 525)
- 16.6.1 "Panic Mode"
- 16.6.2 "FOLLOW-Set Error Recovery"
- 16.6.3 "Acceptable-Sets Derived from Continuations"

The table of contents has no "correct-prefix" or "viable-prefix" heading. The book's annotated bibliography (entry 396, on Pittl's LLP(k) parsers) says such a parser "does not have the correct-prefix property, as the LL(k) and LR(k) parsers have". So the book does treat the property as holding for LL(k) parsers.

A caveat relevant to heald comes from entry 943 (Fischer, Tai and Milton, "Immediate error detection in strong LL(1) parsers", *Information Processing Letters* 8(5), 1979): "A strong-LL(1) parser will sometimes perform some incorrect parsing actions, connected with ε-matches, when confronted with an erroneous input symbol, before signalling an error". A table driven by FOLLOW sets can therefore make ε-predictions before it reports an error. The error is still reported at the right token, but the predictor stack, and any expected-token set read from it, may already have changed.

**(d)** VERIFIED for the book and the LL(1) section numbers. NOT FOUND: the section number where the correct-prefix property is stated. 16.2.5 is the probable place, but that is unconfirmed. The claim itself is supported by the book's annotated bibliography, with the strong-LL(1) caveat above.

---

## 12. Leijen and Meijer, "Parsec: Direct Style Monadic Parser Combinators For The Real World"

**(a)** Daan Leijen and Erik Meijer. "Parsec: Direct Style Monadic Parser Combinators For The Real World." Technical Report UU-CS-2001-27, Department of Computer Science, Universiteit Utrecht, July 2001. No DOI.

**(b)**
- Microsoft Research page: https://www.microsoft.com/en-us/research/publication/parsec-direct-style-monadic-parser-combinators-for-the-real-world (gives UU-CS-2001-27 and July 2001)
- Full text: https://www.cs.tufts.edu/~nr/cs257/archive/daan-leijen/parsec.pdf (text extracted)

**(c)** The abstract says Parsec, on a parse error, reports "both the position of the error as well as all grammar productions that would have been legal at that point in the input". The paper's choice combinator merges the error messages of the alternatives (`mergeError` and `merge` combine the expected lists). It then introduces `(<?>)`, which "labels a parser with a name": `p <?> msg` behaves like `p`, but "when it fails without consuming input, it sets the expected productions to msg". This produces messages such as `expecting letter, digit or '_'`.

**(d)** VERIFIED. One caveat on the report number: a search snippet of the Utrecht research portal showed "2001-35". I could not open that page (HTTP 403), and the PDF does not print a number. UU-CS-2001-27 rests on the Microsoft Research page, so confirm it if the number matters.

---

## 13. Ford, "Parsing Expression Grammars: A Recognition-Based Syntactic Foundation"

**(a)** Bryan Ford. "Parsing Expression Grammars: A Recognition-Based Syntactic Foundation." In *Proceedings of the 31st ACM SIGPLAN-SIGACT Symposium on Principles of Programming Languages (POPL 2004)*, Venice, ACM, 2004, pp. 111–122. DOI 10.1145/964001.964011. Also published in *ACM SIGPLAN Notices* 39(1), DOI 10.1145/982962.964011.

**(b)**
- Crossref: https://api.crossref.org/works?query.bibliographic=Ford+Parsing+expression+grammars+a+recognition-based+syntactic+foundation
- Author's page: https://bford.info/pub/lang/peg/

**(c)** "Where CFGs express nondeterministic choice between alternatives, PEGs instead use prioritized choice." PEGs therefore cannot be ambiguous and can be parsed in linear time. This is the contrast with heald's unordered choice.

**(d)** VERIFIED.

---

## 14. Earley, "An efficient context-free parsing algorithm"

**(a)** Jay Earley. "An Efficient Context-Free Parsing Algorithm." *Communications of the ACM* 13(2):94–102, February 1970. DOI 10.1145/362007.362035. It was reprinted in CACM 26(1):57–61, January 1983 (DOI 10.1145/357980.358005); cite the 1970 original.

**(b)** Crossref: https://api.crossref.org/works?query.bibliographic=Earley+An+efficient+context-free+parsing+algorithm

**(c)** According to the abstract, this is a general context-free parsing algorithm. It runs in O(n³) time in general, O(n²) for unambiguous grammars, and linear time on a large class of grammars, including most LR(k) grammars.

**(d)** VERIFIED.

---

## 15. Mathlib's `ContextFreeGrammar.lean` (Martin Dvorak)

**(a)** The file is `Mathlib/Computability/ContextFreeGrammar.lean` in mathlib4. Its header reads "Copyright (c) 2023 Martin Dvorak. All rights reserved." and "Authors: Martin Dvorak". It defines `Symbol`, `ContextFreeRule`, `ContextFreeGrammar` (with `NT`, `initial` and `rules : Finset`), `Rewrites`, `Produces`, `Derives`, `Generates`, `language` and `Language.IsContextFree`, and proves closure under reversal. The file cites no paper.

The closest published work:
Martin Dvorak and Jasmin Blanchette. "Closure Properties of General Grammars – Formally Verified." In *14th International Conference on Interactive Theorem Proving (ITP 2023)*, LIPIcs vol. 268, Schloss Dagstuhl, 2023, article 15, pp. 15:1–15:16. DOI 10.4230/LIPIcs.ITP.2023.15. arXiv:2302.06420. Code: https://github.com/madvorak/grammars.

**(b)**
- https://raw.githubusercontent.com/leanprover-community/mathlib4/master/Mathlib/Computability/ContextFreeGrammar.lean
- https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.ITP.2023.15
- https://github.com/madvorak/grammars

**(c)** The ITP 2023 paper formalizes general (type-0) grammars in Lean 3 and proves closure under union, reversal, concatenation and Kleene star. Its main text does not discuss context-free grammars or Mathlib. The companion `madvorak/grammars` repository ("Formal grammars in Lean 3") also covers context-free grammars and some of their closure properties. Its README says nothing about Mathlib or upstreaming.

**(d)** The file header is VERIFIED. NOT FOUND: a paper about the Mathlib context-free grammar file, or about Dvořák's work on closure properties of context-free languages. The ITP 2023 paper is about type-0 grammars in Lean 3. Cite it only as "the author's earlier Lean 3 grammar formalization", and cite the Mathlib file directly, by name and with a commit hash.

---

## 16. Haskell `Earley` library (Olle Fredriksson)

**(a)** Olle Fredriksson. *Earley: Parsing all context-free grammars using Earley's algorithm.* Haskell package, Hackage, latest version 0.13.0.1 (uploaded 2019-02-24), BSD-3-Clause.

**(b)** https://hackage.haskell.org/package/Earley

**(c)** Grammars are written in an embedded DSL with semantic actions "in applicative style". `Grammar` is a `Monad` and `MonadFix` used only to bind `rule`s, and productions are not monadic. `fullParses` returns all parses together with a `Report` giving the position reached and the expected tokens. The documentation's example reports position 2, expecting `"("`, `"identifier"` or `"product"`. The package also has a language generator.

**(d)** VERIFIED.

---

## 17. Danielsson, "Total Parser Combinators"

**(a)** Nils Anders Danielsson. "Total Parser Combinators." In *Proceedings of the 15th ACM SIGPLAN International Conference on Functional Programming (ICFP 2010)*, Baltimore, ACM, 2010, pp. 285–296. DOI 10.1145/1863543.1863585.

**(b)**
- Crossref: https://api.crossref.org/works/10.1145/1863543.1863585
- Author's page: https://www.cse.chalmers.se/~nad/publications/danielsson-parser-combinators.html

**(c)** The abstract describes "A monadic parser combinator library which guarantees termination of parsing" while still allowing many forms of left recursion. It uses dependent types and mixed induction and coinduction in Agda, gives a formal semantics, and includes a machine-checked correctness proof.

**(d)** VERIFIED.

---

## 18. Jourdan, Pottier, Leroy, "Validating LR(1) Parsers"

**(a)** Jacques-Henri Jourdan, François Pottier and Xavier Leroy. "Validating LR(1) Parsers." In *Programming Languages and Systems: 21st European Symposium on Programming (ESOP 2012)*, LNCS vol. 7211, Springer, 2012, pp. 397–416. DOI 10.1007/978-3-642-28869-2_20.

**(b)**
- Crossref: https://api.crossref.org/works/10.1007/978-3-642-28869-2_20
- https://xavierleroy.org/bibrefs/Jourdan-Pottier-Leroy.html

**(c)** The paper presents a validator, written and proved correct in Coq, that checks an LR(1) automaton produced by an unverified generator (Menhir) against its grammar. "The validation process is independent of which technique was used to construct A." It was used to build a verified C99 parser for CompCert. This is translation validation, an alternative to verifying the generator itself.

**(d)** VERIFIED.

---

## 19. ECMAScript: string iteration yields code points

**(a)** ECMA-262, *ECMAScript® Language Specification*, §22.1.3.36 "String.prototype [ %Symbol.iterator% ] ( )". The helper is §11.1.4 "Static Semantics: CodePointAt ( string, position )", and the interpretation of Strings as UTF-16 is in §6.1.4. These numbers are from the current editor's draft, which is titled "ECMAScript® 2027 Language Specification". Numbers can change between editions, so cite by anchor or check the edition you cite.

**(b)**
- https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype-%symbol.iterator%
- https://tc39.es/ecma262/multipage/ecmascript-language-source-code.html#sec-codepointat

**(c)** The spec says: "This method returns an iterator object that iterates over the code points of a String value, returning each code point as a String value." Each step calls `CodePointAt(string, position)` and advances by `[[CodeUnitCount]]`, which is 1 or 2. Two details matter for heald:
- Each item is a String of one or two UTF-16 code units. To get the integer, use `codePointAt(0)`.
- `CodePointAt` returns `[[IsUnpairedSurrogate]]`, and the iterator yields an unpaired surrogate as its own one-unit string instead of rejecting it. Iterating does not validate well-formed Unicode.

**(d)** VERIFIED. Strictly, the iterator yields code points encoded as strings, and lone surrogates come through unchanged.

---

## 20. Bar-Hillel, Perles and Shamir: a context-free grammar cut by a finite automaton

Checked on 2026-12-27 by the coordinator, for task T04f3.

**(a)** Yehoshua Bar-Hillel, M. Perles and E. Shamir. "On formal properties of simple phrase structure grammars." *Zeitschrift für Phonetik, Sprachwissenschaft und Kommunikationsforschung* 14, 1961, pp. 143–172. Read through Clemente Pasti, Andreas Opedal, Tiago Pimentel, Tim Vieira, Jason Eisner and Ryan Cotterell, "On the Intersection of Context-Free and Regular Languages", arXiv 2209.06809v2, 2023.

**(b)**
- https://arxiv.org/pdf/2209.06809v2 (text extracted; section 3 and Figure 2 read)

**(c)** Section 3 says that the 1961 paper "showed how to construct a CFG G∩" whose language is the intersection of a grammar's with an automaton's. Figure 2, on the left, gives the rules. A nonterminal is a triple `(q0, X, qM)`. A production `X -> X1 ... XM` gives one rule for each choice of states between its symbols, an empty production gives `(q0, X, q0) -> ε`, and a terminal follows the arcs of the automaton. The original asks for an automaton without empty arcs. T04f3's pairs of states `(i, j)` for a node are the triples `(i, node, j)` that derive some word. Marking one occurrence of a node by a new terminal is not in the paper.

**(d)** VERIFIED for the construction, through the secondary source. The 1961 paper itself was not read.

---

## Tally

- VERIFIED: 1, 2, 3, 5, 6, 7, 8, 9, 12, 13, 14, 16, 17, 18, 19, 20. Items 1, 9 and 20 are confirmed through secondary sources because the primary texts were not readable.
- CORRECTED: 4.
- Partly NOT FOUND:
  - Item 10: the claim that LL(1) grammars are unambiguous has no authoritative source.
  - Item 11: no section number found for the correct-prefix property.
  - Item 15: no paper exists for the Mathlib context-free grammar file.
