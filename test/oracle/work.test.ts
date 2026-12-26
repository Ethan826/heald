import { assert, expect, it } from "@effect/vitest"
import {
  Cause, Effect, Exit, Fiber, Layer, ManagedRuntime, Result,
} from "effect"
import { counted, countedEffect, countStep } from "./work.ts"

const value = Object.freeze({ answer: 42 })
const one = () => {
  countStep()
  return value
}
const two = () => {
  countStep()
  return one()
}
const single = Effect.sync(one)

it.effect("keeps result identity and isolates back-to-back counts", () =>
  Effect.gen(function*() {
    for (const runs of [[one, two], [two, one]]) {
      const expected = runs.map(run => run === one ? 1 : 2)
      expect(runs.map(run => counted(run).steps)).toEqual(expected)
      const observed = yield* Effect.forEach(runs,
        run => countedEffect(Effect.sync(run)))
      expect(observed.map(({ steps }) => steps)).toEqual(expected)
      for (const { result } of observed) expect(result).toBe(value)
    }
    expect(counted(one).result).toBe(value)
  }))

const expectPlainOuter = (run: () => { readonly steps: number }) => {
  const outer = counted(() => {
    countStep()
    return run()
  })
  expect([outer.steps, outer.result.steps]).toEqual([2, 1])
}

it.effect("counts inner work in both plain and Effect scopes", () =>
  Effect.gen(function*() {
    const plain = () => counted(one)
    const effect = countedEffect(single)
    expectPlainOuter(plain)
    // A synchronous runner lets the plain outer call include the Effect.
    const runtime = ManagedRuntime.make(Layer.empty)
    yield* Effect.sync(() => {
      expectPlainOuter(() => runtime.runSync(effect))
    }).pipe(Effect.ensuring(runtime.disposeEffect))
    for (const run of [Effect.sync(plain), effect]) {
      const outer = yield* countedEffect(
        Effect.sync(countStep).pipe(Effect.andThen(run)),
      )
      expect([outer.steps, outer.result.steps]).toEqual([2, 1])
    }
  }))

it("propagates assertion failures and counts the next run", () => {
  const check = Result.try(() => counted(() => {
    countStep()
    expect(1, "assertion inside the batch").toBe(2)
  }))
  expect(check).toMatchObject({
    _tag: "Failure",
    failure: {
      actual: 1, expected: 2,
      name: "AssertionError",
      message: "assertion inside the batch: expected 1 to be 2"
        + " // Object.is equality",
    },
  })
  expect(counted(two).steps).toBe(2)
})

it.effect("propagates failure and interruption from Effects", () =>
  Effect.gen(function*() {
    const before = Effect.sync(countStep)
    const run = before.pipe(Effect.andThen(Effect.fail(value)))
    const failed = yield* Effect.result(countedEffect(run))
    assert(Result.isFailure(failed))
    expect(failed.failure).toBe(value)
    expect((yield* countedEffect(single)).steps).toBe(1)

    const interrupt = before.pipe(Effect.andThen(Effect.interrupt))
    const fiber = yield* Effect.forkChild(countedEffect(interrupt))
    const exited = yield* Fiber.await(fiber)
    assert(Exit.isFailure(exited))
    expect(Cause.hasInterruptsOnly(exited.cause)).toBe(true)
    expect(Cause.interruptors(exited.cause)).toEqual(new Set([fiber.id]))
    expect((yield* countedEffect(single)).steps).toBe(1)
  }))
