# Narcissus

Accessed 2026-12-18.

- Verified citation: Benjamin Delaware, Sorawit Suriyakarn, Clément Pit-Claudel, Qianchuan Ye, and Adam Chlipala. *Narcissus: Correct-by-Construction Derivation of Decoders and Encoders from Binary Formats*. PACMPL 3 (ICFP), article 82, 2019. [Author publication page and PDF](https://adam.chlipala.net/papers/NarcissusICFP19/), [preprint](https://arxiv.org/abs/1803.04870).
- Verified (paper pp. 6–7): example formats encode an 8-bit list length, with a message invariant length < 256; derived decoder uses the length for a list decoder. Custom formats require CorrectEncoder and CorrectDecoder proofs. The paper says "Formats may be underspecified" and decoders must interpret the allowed formats correctly. Proofs and derivation tactics use Coq; format semantics is relational over encoded data instead of an LL table. Network stack case study is described on the publication page.
- Verified artifact location: [Fiat/Narcissus](https://github.com/mit-plv/fiat/tree/master/src/Narcissus); [root license](https://github.com/mit-plv/fiat/blob/master/LICENSE) exists. Unverified: classification and component-specific license for Narcissus; use ideas only pending that check. Unverified: FIRST/FOLLOW, exact completion or a claim of unique encoding for all permitted formats.
