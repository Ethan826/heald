# Total parser combinators

Accessed 2026-12-18.

- Verified citation: Nils Anders Danielsson. *Total Parser Combinators*. ICFP 2010. [DOI](https://doi.org/10.1145/1863543.1863585), [PDF](https://www.cse.chalmers.se/~nad/publications/danielsson-parser-combinators.pdf#page=1).
- Verified (abstract, §1): parser combinators with monadic sequence and restricted left recursion, plus derivatives and types indexed by empty-input behavior. Mixed induction/coinduction controls where potentially infinite structure is allowed. Choice must be inductive; sequencing allows coinduction when the other argument rejects empty input. The paper states a "machine-checked correctness proof" in Agda against formal semantics, alongside totality on finite input. §§3.5, 4.5 are identified as expressivity results; §1 qualifies the applicative result by finite alphabets and infinite grammars.
- Verified artifact: [author repository](https://github.com/nad/parser-combinators), MIT (current repository). Paper author copy has ACM personal-use notice.
- Unverified: exact theorem dependencies, 2010 commit license and any LL(1) conflict or completion result. Adopting the entire coinductive grammar formalism would entail much more than adding a node to heald.
