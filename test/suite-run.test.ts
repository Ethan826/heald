import { expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { vi } from "vitest"
import { createVitest } from "vitest/node"
import { runReporter } from "./suite-run-reporter.ts"
import type {} from "./suite-fixtures/run.fixture.ts"

const file = "test/suite-fixtures/run.fixture.ts"
const absent = "test/suite-fixtures/absent.fixture.ts"
const ordinary = "group > ordinary"
const batch = "R corpus [0, 1)"
const missing = `missing test: ${file}: ${ordinary}`
const skipped = `test did not run (skipped): ${file}: ${ordinary}`
const cases = [
  { fault: "sound", errors: [] },
  { fault: "fails", errors: [] },
  { fault: "skipped", errors: [skipped, missing] },
  { fault: "todo", errors: [skipped, missing] },
  { fault: "deleted", errors: [missing] },
  { fault: "added", errors: [`unlisted test: ${file}: group > added`] },
  { fault: "renamed", errors: [
    `unlisted test: ${file}: group > renamed`, missing,
  ] },
  { fault: "repeated", errors: [`repeated test: ${file}: ${ordinary}`] },
  { fault: "batch skipped", errors: [
    `missing: ${file}: ${batch}`,
    `test did not run (skipped): ${file}: batches > ${batch}`,
  ] },
  { fault: "batch missing", errors: [`missing: ${file}: ${batch}`] },
  { fault: "batch unexpected", errors: [
    `unexpected or repeated: ${file}: R corpus [1, 2)`,
  ] },
  { fault: "missing module", errors: [
    `missing reported fast file: ${absent}`,
    `missing test: ${absent}: absent test`,
  ] },
  { fault: "no list", errors: [`no test list: ${file}`] },
]

for (const { fault, errors } of cases) {
  it.effect(`checks run reporting with fixture: ${fault}`, () =>
    Effect.gen(function*() {
      const exitCode = process.exitCode
      const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true)
      const files = fault === "missing module" ? [file, absent] : [file]
      const tests = fault === "no list" ? {} : {
        [file]: ["still runs", ordinary], [absent]: ["absent test"],
      }
      const reporter = runReporter({
        command: "fast", files, tests, batches: [{ file, name: batch }],
      })
      const start = Effect.tryPromise(() => createVitest({
        config: false, include: [file], watch: false,
        reporters: [reporter], pool: "forks", maxWorkers: 1, cache: false,
        provide: { runFault: fault },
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
      const passed = result.run.testModules.flatMap(module =>
        [...module.children.allTests("passed")].map(test => test.fullName))
      expect(passed).toContain("still runs")
      expect(result.run.unhandledErrors).toEqual([])
      expect(result.messages)
        .toEqual(errors.length === 0 ? [] : [[`${errors.join("\n")}\n`]])
      expect(result.exitCode)
        .toBe(errors.length > 0 || fault === "fails" ? 1 : exitCode)
    }), 30_000)
}
