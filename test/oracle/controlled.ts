import { Effect, Random } from "effect"
import { expect } from "@effect/vitest"

/** Supply exact random fractions to exercise draw boundaries (design 11.5). */
export const controlled = <A>(
  effect: Effect.Effect<A>, draws: ReadonlyArray<number>,
): Effect.Effect<A> => Effect.suspend(() => {
  let index = 0
  const nextDoubleUnsafe = () => {
    const draw = draws[index]
    expect(draw, "missing controlled draw").toBeDefined()
    index += 1
    return draw ?? 0
  }
  const service: Random.Random = {
    nextDoubleUnsafe,
    nextIntUnsafe: () => expect.unreachable("expected bounded draw"),
  }
  return Effect.provideService(effect, Random.Random, service).pipe(
    Effect.tap(() => Effect.sync(() => {
      expect(index).toBe(draws.length)
    })),
  )
})

/** Fraction at the center of a selected ticket (design 11.5). */
export const ticket = (index: number, count: number): number =>
  (index + 0.5) / count
