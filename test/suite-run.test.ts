import { assert, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { vi } from "vitest"
import { createVitest } from "vitest/node"
import suiteConfig, {
  countReporter, partitionReporter, runReporter,
} from "./suite.config.ts"
import type { Variant } from "./suite-fixtures/run.fixture.ts"
import { exhaustiveParts } from "./suite-parts.ts"
import { selection } from "./suite-selection.ts"

const file = "test/suite-fixtures/run.fixture.ts"
const batch = "R corpus totals"
const reporter = runReporter({
  command: "fast", files: [file],
  tests: { [file]: ["a group > first", "a group > twice", "a group > twice"] },
  batches: (completed) => completed.length === 1 ? []
    : [`missing: ${file}: ${batch}`],
})

const cases: ReadonlyArray<{
  readonly variant: Variant
  readonly messages: ReadonlyArray<string>
}> = [
  { variant: "sound", messages: [] },
  { variant: "skipped", messages: [
    `did not run (skipped): ${file}: a group > first`] },
  { variant: "todo", messages: [
    `did not run (skipped): ${file}: later`,
    `not in the test list: ${file}: later`] },
  { variant: "deleted", messages: [
    `missing test (1): ${file}: a group > twice`] },
  { variant: "added", messages: [`not in the test list: ${file}: added`] },
  { variant: "renamed", messages: [
    `not in the test list: ${file}: a group > first, renamed`,
    `missing test (1): ${file}: a group > first`] },
  { variant: "batch-skipped", messages: [
    `missing: ${file}: ${batch}`,
    `did not run (skipped): ${file}: ${batch}`] },
]

for (const { variant, messages } of cases) {
  it.effect(`the run reporter judges a real run: ${variant}`,
    () => Effect.gen(function*() {
      const before = process.exitCode
      const stderr = vi.spyOn(process.stderr, "write")
      const start = Effect.tryPromise(() => createVitest({
        config: false, include: [file], watch: false, reporters: [reporter],
        pool: "forks", maxWorkers: 1, cache: false, provide: { variant },
      }))
      const seen = yield* Effect.acquireUseRelease(start,
        (runner) => Effect.tryPromise(() => runner.start()).pipe(
          Effect.map(() => ({
            exitCode: process.exitCode,
            written: stderr.mock.calls.map(([text]) => text).join(""),
          }))),
        (runner) => Effect.tryPromise(() => runner.close()).pipe(Effect.orDie),
      ).pipe(Effect.ensuring(Effect.sync(() => {
        stderr.mockRestore()
        process.exitCode = before
      })))
      expect(seen.written).toBe(messages.map((text) => `${text}\n`).join(""))
      expect(seen.exitCode).toBe(messages.length === 0 ? before : 1)
    }), 30_000)
}

const configured = [
  { mode: "test", files: selection().fast },
  { mode: "node", files: selection().node },
  { mode: "exhaustive", files: selection().exhaustive },
  ...exhaustiveParts.map((mode) => ({ mode, files: selection()[mode] })),
]

it("each command's settings are exactly these", () => {
  for (const { mode, files } of configured) {
    const { test, ...others } = suiteConfig({ mode, command: "serve" })
    const { reporters, ...settings } = test ?? {}
    expect(others, mode).toEqual({})
    expect(settings, mode)
      .toEqual({ include: files, pool: "forks", maxWorkers: 4 })
    assert(Array.isArray(reporters))
    expect(reporters, mode).toHaveLength(4)
    expect([reporters[0], reporters[2], reporters[3]], mode)
      .toEqual(["default", partitionReporter, countReporter])
  }
})
