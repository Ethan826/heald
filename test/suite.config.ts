import { defineConfig } from "vitest/config"
import type { Reporter } from "vitest/node"
import { inventory, partitionErrors, selection,
  type Command } from "./suite-selection.ts"
import { batchErrors, isBatch } from "./suite-registration.ts"

const fail = (errors: ReadonlyArray<string>): void => {
  if (errors.length === 0) return
  process.stderr.write(`${errors.join("\n")}\n`)
  process.exitCode = 1
}

const reporter = (command: Command): Reporter => ({
  onTestRunEnd: (modules) => {
    const base = `${process.cwd()}/`
    const completed = modules.flatMap((module) =>
      [...module.children.allTests("passed")].filter((test) =>
        isBatch(test.name)).map((test) => ({
        file: module.moduleId.slice(base.length), name: test.name,
      })))
    fail(batchErrors(command, completed))
    fail(partitionErrors(inventory("test"), selection()))
  },
})

/** Both package commands use the partition and completed-batch reporter. */
export default defineConfig(({ mode }) => {
  const command: Command = mode === "exhaustive" ? "exhaustive" : "fast"
  return { test: {
    include: [...selection()[command]],
    reporters: ["default", reporter(command)],
    // Bound contention with the unit tests' existing time limits (S3).
    maxWorkers: 4,
  } }
})
