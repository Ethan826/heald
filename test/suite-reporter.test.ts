import { expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { vi } from "vitest"
import { createVitest } from "vitest/node"
import suiteConfig, { countReporter } from "./suite.config.ts"
import type {} from "./suite-fixtures/counts.fixture.ts"
import { exhaustiveParts } from "./suite-parts.ts"

it("wires the count reporter into every suite mode", () => {
  for (const mode of ["test", "node", "exhaustive", ...exhaustiveParts]) {
    const config = suiteConfig({ mode, command: "serve" })
    expect(config.test?.reporters, mode).toContain(countReporter)
  }
})

const file = "test/suite-fixtures/counts.fixture.ts"
const cases = [
  { label: "accepts both test forms",
    counts: { plain: true, effect: true, other: false },
    message: undefined },
  { label: "refuses a missing it count",
    counts: { plain: false, effect: true, other: false },
    message: "R corpus [0, 1) (steps undefined, limit 0): missing step count" },
  { label: "refuses a missing it.effect count",
    counts: { plain: true, effect: false, other: false },
    message: "R replay [0, 1) (steps undefined, limit 0): missing step count" },
  { label: "refuses a count from an unregistered kind",
    counts: { plain: true, effect: true, other: true },
    message: "unregistered [0, 1) (steps 0, limit missing): unknown batch kind",
  },
]

for (const { label, counts, message } of cases) {
  it.effect(label,
    () => Effect.gen(function*() {
      const exitCode = process.exitCode
      const stderr = vi.spyOn(process.stderr, "write")
      const start = Effect.tryPromise(() => createVitest({
        config: false, include: [file], watch: false,
        reporters: [countReporter],
        pool: "forks", maxWorkers: 1, cache: false,
        provide: { reportedCounts: counts },
      }))
      const result = yield* Effect.acquireUseRelease(
        start,
        runner => Effect.tryPromise(() => runner.start()).pipe(
          Effect.map(run => ({
            run, exitCode: process.exitCode, messages: [...stderr.mock.calls],
          })),
        ),
        runner => Effect.tryPromise(() => runner.close()).pipe(Effect.orDie),
      ).pipe(Effect.ensuring(Effect.sync(() => {
        stderr.mockRestore()
        process.exitCode = exitCode
      })))
      const completed = result.run.testModules.flatMap(module =>
        [...module.children.allTests("passed")].map(test => test.name))
      expect(completed).toEqual([
        "R corpus [0, 1)", "R replay [0, 1)", "unregistered [0, 1)",
      ])
      expect(result.run.unhandledErrors).toEqual([])
      if (message === undefined) {
        expect(result.exitCode).toBe(exitCode)
      } else {
        expect(result.exitCode).toBe(1)
        expect(result.messages).toContainEqual([`${file}: ${message}\n`])
      }
    }), 30_000)
}
