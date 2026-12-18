# Vest

Accessed 2026-12-18.

- Verified citation: Yi Cai, Pratap Singh, Zhengyao Lin, Jay Bosamiya, Joshua Gancher, Milijana Surbatovich, and Bryan Parno. *Vest: Verified, Secure, High-Performance Parsing and Serialization for Rust*. USENIX Security 2025, pp. 6917–6935. [Publisher](https://www.usenix.org/conference/usenixsecurity25/presentation/cai-yi), [PDF](https://www.usenix.org/system/files/usenixsecurity25-cai-yi.pdf#page=2).
- Verified (§§1, 4.1): VestDSL generates Rust parser/serializer implementations with Verus proofs of round trips, safety, plus source-level side-channel resistance. For eligible combinators a prefix lemma establishes "the same number of bytes parsed" upon extending successful input; disjointness supports choice and productivity supports repetition. Dependent and variant formats are supported; Bitcoin, TLS 1.3 and WebAssembly case studies. Compiler and Verus trusted.
- Verified artifact: [Vest](https://github.com/secure-foundations/vest), MIT. Unverified: exact LL/FIRST/FOLLOW/completion equivalence; version-specific license/proof audit. Prefix stability is particularly relevant to checked stages.
