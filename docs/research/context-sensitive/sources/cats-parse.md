# cats-parse

Accessed 2026-12-18.

- Verified citation: Typelevel contributors, *cats-parse*, repository README and API links (1.0.0 example). [Official repository](https://github.com/typelevel/cats-parse). Artifact MIT, as displayed by repository.
- Verified: README's safety goal distinguishes `Parser0`, which may consume nothing, from `Parser`, which "must consume at least one character on success." `rep` requires the productive type; `with1` lets sequencing recover that type. Backtracking is opt-in. This is a useful precedent for a public type-level distinction.
- Unverified: mechanized proofs of these guarantees, full bind API semantics, static LL/FIRST/FOLLOW or exact expected-next. No version-pinned artifact audit.
