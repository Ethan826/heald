# EverParse

Accessed 2026-12-18.

- Verified citation: Tahina Ramananandro, Antoine Delignat-Lavaud, Cédric Fournet, Nikhil Swamy, Tej Chajed, Nadim Kobeissi, and Jonathan Protzenko. *EverParse: Verified Secure Zero-Copy Parsers for Authenticated Message Formats*. USENIX Security 2019, pp. 1465–1482. [Publisher](https://www.usenix.org/conference/usenixsecurity19/presentation/delignat-lavaud), [author PDF](https://www.microsoft.com/en-us/research/wp-content/uploads/2019/05/20190601everparse.pdf#page=1).
- Verified (publisher abstract): tag-length-value formats, LowParse combinators and formal properties in F*, safety, parsing/serialization inverse properties and unique binary representation. The compiler supplies a formal specification and implementation checked against it. Key qualification: "we do not formalize the semantics of the input language". TLS and DER examples, plus Bitcoin, were evaluated by authors.
- Verified: [project repository](https://github.com/project-everest/everparse) labels artifact Apache-2.0. Earlier release and subcomponent licenses unverified.
- Verified (§5, Definition 2, §5.1): strong prefix property means successful parsing of a consumed prefix gives the same result on any input sharing that prefix. The library has a primitive `and_then`, with composability conditions, and `p trunc n`, which succeeds only if parsing consumes exactly the supplied n-byte slice and has the strong prefix property even if p lacks it. A variable-length data combinator reads and validates a size then invokes truncation. The paper also states additional value recovery conditions for non-malleable dependent composition. This is direct prior art for heald's proposed framed stages.
- Unverified: proof audit, exact completion or classical LL(1) analysis.
