# Selective applicative functors

Accessed 2026-12-18.

- Verified citation via [ICFP program and abstract](https://icfp19.sigplan.org/details/icfp-2019-papers/27/Selective-Applicative-Functors): Andrey Mokhov, Georgy Lukyanov, Simon Marlow, and Jeremie Dimino. *Selective Applicative Functors*. PACMPL 3 (ICFP), 2019. [DOI](https://doi.org/10.1145/3341694).
- Verified (abstract; [implementation README](https://github.com/snowleopard/selective)): effects are "declared statically" while selection occurs dynamically. `select : F (Either A B) → F (A → B) → F B`; a Right can skip the second effect. The library explains both an applicative implementation that runs every effect and a monadic implementation that skips. The Haskell artifact is MIT.
- Verified ([Coq repository](https://github.com/tuura/selective-theory-coq)): a related formalization reports laws for functor, applicative, plus selective instances. Unverified: its proof details, code license and relationship to the exact publication artifact.
- Unverified: full paper (publisher and author PDF failed), parser-specific soundness, exact FIRST/FOLLOW, LL(1), or expected-next. A finite set of declared effects alone leaves these properties unestablished. Verified paper license CC BY 4.0 per [Newcastle publication record](https://eprints.ncl.ac.uk/258640), whose search-index abstract and license were visible; direct open failed.
