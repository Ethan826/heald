import { Effect } from "effect"

// This counter measures the instrumented oracle loops. It omits viability
// and productive witness rounds, the K6 occurrence walk, K4 reachability,
// tree keys and all source code under src/. The CI job timeout covers
// growth confined to that work. Totals above MAX_SAFE_INTEGER are outside
// the counter's domain.
let steps = 0

/** Keep Vitest's default timeout from applying to batches and totals. */
export const batchTimeout = 30 * 60 * 1_000

/** Record one turn of a counted oracle loop. */
export const countStep = (): void => {
  steps += 1
}

/** Measure one synchronous run, including any work in nested counts. */
export const counted = <A>(run: () => A) => {
  const before = steps
  const result = run()
  return { result, steps: steps - before }
}

/** Measure an Effect at execution, preserving its failures and interruption. */
export const countedEffect = <A, E, R>(run: Effect.Effect<A, E, R>) =>
  Effect.gen(function*() {
    const before = steps
    const result = yield* run
    return { result, steps: steps - before }
  })
