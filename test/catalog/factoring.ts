import { Option, Result } from "effect"
import { as, optional, zipRight } from "../../src/domain/Derived.ts"
import { many, oneOf, zipWith } from "../../src/domain/Grammar.ts"
import { define } from "../../src/domain/Rules.ts"
import { anyOf, char, range, string } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"

/** The `kEvent` values of design 14.3. */
export type KEvent =
  | { readonly _tag: "WildPitch" }
  | { readonly _tag: "StolenBase"; readonly base: number }

/** The `play` values of design 14.3. */
export type Play =
  | { readonly _tag: "Single"; readonly fielders: ReadonlyArray<number> }
  | { readonly _tag: "Strikeout" }
  | { readonly _tag: "StrikeoutPlus"; readonly event: KEvent }

interface Rules { readonly play: Play; readonly kEvent: KEvent }

const wildPitch: KEvent = { _tag: "WildPitch" }
const strikeout: Play = { _tag: "Strikeout" }

/**
 * Design 14.1's two drafts of `play`, each with `kEvent` as design 14.3
 * defines it: the first draft, whose alternatives 1 and 2 both begin
 * with `K`, and the factored draft.
 */
export const factoring = () => Result.gen(function*() {
  const single = yield* char("S")
  const strike = yield* char("K")
  const plus = yield* char("+")
  const fielder = yield* range("1", "9")
  const wp = yield* string("WP")
  const sb = yield* string("SB")
  const base = yield* anyOf("123H")
  const kEvent = oneOf(
    as(wp, wildPitch),
    zipWith(sb, base, (_, at): KEvent => ({ _tag: "StolenBase", base: at })),
  )
  const singles = zipWith(single, many(fielder),
    (_, fielders): Play => ({ _tag: "Single", fielders }))
  const conflicting = define<CodePoint, CodePointClass, Rules>()(r => ({
    play: oneOf(
      singles,
      as(strike, strikeout),
      zipWith(strike, zipRight(plus, r.ref("kEvent")),
        (_, event): Play => ({ _tag: "StrikeoutPlus", event })),
    ),
    kEvent,
  }), "play")
  const factored = define<CodePoint, CodePointClass, Rules>()(r => ({
    play: oneOf(
      singles,
      zipWith(strike, optional(zipRight(plus, r.ref("kEvent"))),
        (_, tail): Play => Option.match(tail, {
          onNone: () => strikeout,
          onSome: (event): Play => ({ _tag: "StrikeoutPlus", event }),
        })),
    ),
    kEvent,
  }), "play")
  return { conflicting, factored }
})

/** The inputs design 14.1 names for check T1, members of both drafts. */
export const factoringMembers = ["K", "K+WP", "K+SB2", "S8"]

/** Inputs neither draft accepts, written by hand from 14.1 and 14.3. */
export const factoringNonmembers = ["", "K+", "K+SB4", "KK", "WP", "8", "S8K"]
