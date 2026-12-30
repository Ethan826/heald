import { expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { vi } from "vitest"
import type { Reporter } from "vitest/node"
import suiteConfig, {
  countReporter, partitionReporter,
} from "./suite.config.ts"
import type { Command } from "./suite-parts.ts"
import * as registration from "./suite-registration.ts"
import * as selections from "./suite-selection.ts"
import testNames from "./suite-tests.json"

const modes: ReadonlyArray<readonly [string, Command]> = [
  ["test", "fast"],
  ["node", "node"],
  ["exhaustive", "exhaustive"],
  ["exhaustive:o3-a", "exhaustive:o3-a"],
  ["exhaustive:o3-b", "exhaustive:o3-b"],
  ["exhaustive:k10-o1", "exhaustive:k10-o1"],
]
const names: Partial<Record<string, ReadonlyArray<string>>> = testNames

const missingTests = (files: ReadonlyArray<string>) =>
  files.flatMap(file => (names[file] ?? []).map(name =>
    `missing test: ${file}: ${name}`))

const missingMessages = (command: Command, files: ReadonlyArray<string>) => [
  ...files.map(file => `missing reported ${command} file: ${file}`),
  ...registration.expectedBatches(command).map(({ file, name }) =>
    `missing: ${file}: ${name}`),
  ...missingTests(files),
]

const hooks = (mode: string): ReadonlyArray<Reporter> => {
  const reporters = suiteConfig({ mode, command: "serve" }).test?.reporters
  if (!Array.isArray(reporters)) return []
  const entries: ReadonlyArray<unknown> = reporters
  return entries.filter((value): value is Reporter =>
    typeof value === "object" && value !== null && "onTestRunEnd" in value &&
    typeof value.onTestRunEnd === "function")
}

const capture = (reporter: Reporter | undefined) => Effect.acquireUseRelease(
  Effect.sync(() => ({
    original: process.exitCode,
    stderr: vi.spyOn(process.stderr, "write").mockReturnValue(true),
  })),
  ({ stderr }) => Effect.sync(() => {
    reporter?.onTestRunEnd?.([], [], "passed")
    return { messages: [...stderr.mock.calls], exitCode: process.exitCode }
  }),
  ({ original, stderr }) => Effect.sync(() => {
    stderr.mockRestore()
    process.exitCode = original
  }),
)

it("pins the entire Vitest configuration of every mode", () => {
  const files = selections.selection()
  for (const [mode, command] of modes) {
    const [run, partitions] = hooks(mode)
    expect(run?.onTestRunEnd, mode).toBeTypeOf("function")
    expect(partitions, mode).toBe(partitionReporter)
    expect(Object.keys(run ?? {}), mode).toEqual(["onTestRunEnd"])
    const config = suiteConfig({ mode, command: "serve" })
    expect(config, mode).toStrictEqual({
      test: {
        include: [...files[command]],
        reporters: ["default", expect.any(Object), partitionReporter,
          countReporter],
        pool: "forks", maxWorkers: 4,
      },
    })
    expect(hooks(mode)[2], mode).toBe(countReporter)
  }
})

it.effect("reports every missing file, batch and test for each mode", () =>
  Effect.gen(function*() {
    const selected = selections.selection()
    for (const [mode, command] of modes) {
      const [run] = hooks(mode)
      const { messages, exitCode } = yield* capture(run)
      const expected = `${missingMessages(command, selected[command])
        .join("\n")}\n`
      expect(messages, mode).toEqual([[expected]])
      expect(exitCode, mode).toBe(1)
    }
  }))

it.effect("runs both partition checks in every mode", () =>
  Effect.acquireUseRelease(
    Effect.sync(() => ({
      partition: vi.spyOn(selections, "partitionErrors")
        .mockReturnValue(["partition diagnostic"]),
      files: vi.spyOn(registration, "partFileErrors")
        .mockReturnValue(["part file diagnostic"]),
    })),
    () => Effect.gen(function*() {
      for (const [mode] of modes) {
        const [, reporter] = hooks(mode)
        const { messages, exitCode } = yield* capture(reporter)
        expect(messages, mode).toEqual([[
          "partition diagnostic\npart file diagnostic\n",
        ]])
        expect(exitCode, mode).toBe(1)
      }
    }),
    ({ partition, files }) => Effect.sync(() => {
      partition.mockRestore()
      files.mockRestore()
    }),
  ))
