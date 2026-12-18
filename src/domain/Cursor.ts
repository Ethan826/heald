import { Array as Arr } from "effect"
import { constant } from "effect/Function"
import { succ, zero, type Natural } from "./Natural.ts"

/** A token and remaining input, end, or input error (design 7.4). */
export type CursorStep<T, E> =
  | { readonly _tag: "Token"; readonly token: T; readonly rest: Cursor<T, E> }
  | { readonly _tag: "End" }
  | { readonly _tag: "Error"; readonly error: E }

/** Input with an upper bound on the tokens left (design 7.4). */
export interface Cursor<T, E> {
  readonly bound: Natural
  readonly next: () => CursorStep<T, E>
}

/**
 * Snapshot an array as frozen cursors with exact remaining token counts
 * (design 5.2, 7.4 and 7.7). Each token is read once and kept by identity.
 */
export const fromArray = <T>(input: ReadonlyArray<T>): Cursor<T, never> => {
  const end = Object.freeze<CursorStep<T, never>>({ _tag: "End" })
  const empty = Object.freeze<Cursor<T, never>>({
    bound: zero, next: constant(end),
  })
  const prepend = (rest: Cursor<T, never>, token: T): Cursor<T, never> => {
    const step = Object.freeze<CursorStep<T, never>>({
      _tag: "Token", token, rest,
    })
    return Object.freeze({ bound: succ(rest.bound), next: constant(step) })
  }
  return Arr.reduceRight(input, empty, prepend)
}
