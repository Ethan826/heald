import { succ, zero } from "../../src/domain/Natural.ts"
import type { EKind, Expr, GrammarDescription } from "./description.ts"

const term = (...kinds: ReadonlyArray<EKind>): Expr<EKind> =>
  Object.freeze({ _tag: "Term", kinds: Object.freeze([...kinds]) })
const first: Expr<EKind> = Object.freeze({
  _tag: "Pure", value: Object.freeze({ _tag: "Nat", value: zero }),
})
const second: Expr<EKind> = Object.freeze({
  _tag: "Pure", value: Object.freeze({ _tag: "Nat", value: succ(zero) }),
})
const fixture = (
  name: string, start: string, rules: GrammarDescription<EKind>["rules"],
): { readonly name: string; readonly description: GrammarDescription<EKind> } =>
  Object.freeze({
    name,
    description: Object.freeze({
      owner: 0, start, rules: Object.freeze(rules.map(([name, body]) =>
        Object.freeze<readonly [string, Expr<EKind>]>([name, body]))),
    }),
  })

/** Exceptional descriptions excluded from family counts (design 15.2). */
export const exceptionalDescriptions: ReadonlyArray<{
  readonly name: string
  readonly description: GrammarDescription<EKind>
}> = Object.freeze([
  fixture("empty class", "S", [["S", term()]]),
  fixture("duplicate rules", "S", [["S", first], ["S", second]]),
  fixture("undefined start", "T", [["S", first]]),
  fixture("three alternatives", "S", [["S", Object.freeze({
    _tag: "Alt",
    alternatives: Object.freeze([term("a"), term("b"), term("a", "b")]),
  })]]),
  fixture("second start", "T", [["S", first], ["T", second]]),
  fixture("missing repeated reference", "S", [["S", Object.freeze({
    _tag: "Star", action: "list",
    source: Object.freeze({ _tag: "Ref", owner: 0, name: "X" }),
  })]]),
  fixture("foreign local name", "S", [
    ["S", Object.freeze({ _tag: "Ref", owner: 1, name: "T" })],
    ["T", second],
  ]),
])
