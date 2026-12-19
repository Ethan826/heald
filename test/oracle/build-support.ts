import { Option, Result } from "effect"
import { assert } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import { kinds, type KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { buildGrammar } from "./build.ts"
import type { EKind, Expr, GrammarDescription, Token } from "./description.ts"

// Separate alphabet so builder tests can fail independently of alphabet.ts.
const alphabet = kinds<Token<EKind>, EKind>({
  kinds: ["a", "b"], kindOf: (token) => token.kind,
  samples: { a: { kind: "a", payload: zero }, b: { kind: "b", payload: zero } },
})

/** Check a built class on both payloads of both kinds (design 5.3). */
export const classMembership = (
  terminalClass: KindClass<EKind>,
): ReadonlyArray<boolean> => {
  assert(Result.isSuccess(alphabet))
  const tokens: ReadonlyArray<Token<EKind>> = [
    { kind: "a", payload: zero }, { kind: "a", payload: succ(zero) },
    { kind: "b", payload: zero }, { kind: "b", payload: succ(zero) },
  ]
  const algebra = alphabet.success
  return tokens.map((token) => algebra.member(terminalClass, token))
}

/** Build against an independently constructed E alphabet (design 11.3). */
export const build = (description: GrammarDescription<EKind>) => {
  assert(Result.isSuccess(alphabet))
  return buildGrammar(description, alphabet.success)
}

/** Make a one-rule description for the builder checks (design 5.2). */
export const single = (body: Expr<EKind>): GrammarDescription<EKind> =>
  ({ owner: 0, rules: [["S", body]], start: "S" })

/** Distinguishable pure fixture yielding zero (design 11.3). */
export const first: Expr<EKind> = {
  _tag: "Pure", value: { _tag: "Nat", value: zero },
}

/** Distinguishable pure fixture yielding one (design 11.3). */
export const second: Expr<EKind> = {
  _tag: "Pure", value: { _tag: "Nat", value: succ(zero) },
}

/** Assert that a fixture with a defined start has a root (design 5.2). */
export const root = (description: GrammarDescription<EKind>) => {
  const candidate = build(description).root()
  assert(Option.isSome(candidate))
  return candidate.value
}
