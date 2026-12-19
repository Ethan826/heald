import type { Array as Arr, Result } from "effect"
import { zero } from "../../src/domain/Natural.ts"
import {
  kinds, type KindAlgebra, type KindsProblem,
} from "../../src/domain/TerminalAlgebra.ts"
import type { EKind, RKind, Token } from "./description.ts"

/** Ordered family E kinds (design 11.5). */
export const eKinds: ReadonlyArray<EKind> = Object.freeze(["a", "b"])

/** Ordered family R kinds (design 11.5). */
export const rKinds: ReadonlyArray<RKind> = Object.freeze(["a", "b", "c", "d"])

/** A validated alphabet or its nonempty list of faults (design 5.3). */
export type AlphabetResult<K extends RKind> = Result.Result<
  KindAlgebra<Token<K>, K>, Arr.NonEmptyReadonlyArray<KindsProblem<K>>
>

const sample = <K extends RKind>(kind: K): Token<K> =>
  Object.freeze({ kind, payload: zero })

/** Family E alphabet (design 11.5). */
export const eAlgebra: AlphabetResult<EKind> = kinds({
  kinds: eKinds,
  kindOf: (token: Token<EKind>) => token.kind,
  samples: Object.freeze({ a: sample("a"), b: sample("b") }),
})

/** Family R alphabet (design 11.5). */
export const rAlgebra: AlphabetResult<RKind> = kinds({
  kinds: rKinds,
  kindOf: (token: Token<RKind>) => token.kind,
  samples: Object.freeze({
    a: sample("a"), b: sample("b"), c: sample("c"), d: sample("d"),
  }),
})

