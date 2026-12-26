import { it as effectIt } from "@effect/vitest"
import { Effect, type Scope } from "effect"
import { it, type TestContext } from "vitest"
import { batchTimeout, counted, countedEffect } from "./work.ts"

declare module "vitest" {
  interface TaskMeta {
    steps?: unknown
  }
}

const report = (task: TestContext["task"], name: string,
  detail: string | undefined, steps: number, started: number): void => {
  task.meta.steps = steps
  const counts = detail === undefined ? "" : `${detail}, `
  process.stdout.write(`${name}: ${counts}${String(steps)} steps, `
    + `${String(Date.now() - started)} ms\n`)
}

/** Register a synchronous batch. Its optional result describes other counts. */
export const registerBatch = (
  name: string, run: () => string | undefined,
): void => {
  it(name, ({ task }) => {
    const started = Date.now()
    const { result, steps } = counted(run)
    report(task, name, result, steps, started)
  }, batchTimeout)
}

/** Register an Effect batch with the same count, metadata, and log format. */
export const registerEffectBatch = <E>(name: string,
  run: () => Effect.Effect<string | undefined, E, Scope.Scope>): void => {
  effectIt.effect(name, ({ task }) => Effect.gen(function*() {
    const started = Date.now()
    const { result, steps } = yield* countedEffect(Effect.suspend(run))
    report(task, name, result, steps, started)
  }), batchTimeout)
}
