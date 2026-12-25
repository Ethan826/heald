import { Result } from "effect"
import { defineConfig } from "vitest/config"
import type { Reporter } from "vitest/node"
import { commandForMode, type Command } from "./suite-parts.ts"
import {
  fileErrors, inventory, partitionErrors, selection,
} from "./suite-selection.ts"
import { batchErrors, isBatch, partFileErrors } from "./suite-registration.ts"

const fail = (errors: ReadonlyArray<string>): void => {
  if (errors.length === 0) return
  process.stderr.write(`${errors.join("\n")}\n`)
  process.exitCode = 1
}

const reporter = (command: Command): Reporter => ({
  onTestRunEnd: (modules) => {
    const selected = selection()
    const ran = modules.filter((module) => {
      const state = module.state()
      return state === "passed" || state === "failed"
    }).map((module) => module.relativeModuleId)
    const completed = modules.flatMap((module) =>
      [...module.children.allTests("passed")].filter((test) =>
        isBatch(test.name)).map((test) => ({
        file: module.relativeModuleId, name: test.name,
      })))
    fail(fileErrors(`reported ${command} file`, selected[command], ran))
    fail(batchErrors(command, completed))
    fail(partitionErrors(inventory("test"), selected))
    fail(partFileErrors(selected))
  },
})

/** Every test command uses the file and completed-batch reporter. */
export default defineConfig(({ mode }) => {
  const parsed = commandForMode(mode)
  if (Result.isFailure(parsed)) {
    fail([parsed.failure])
    return { test: { include: [], passWithNoTests: false, watch: false } }
  }
  const command = parsed.success
  return { test: {
    include: [...selection()[command]],
    reporters: ["default", reporter(command)],
    pool: "forks",
    // Bound contention with the unit tests' existing time limits (S3).
    maxWorkers: 4,
  } }
})
