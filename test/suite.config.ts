import { defineConfig } from "vitest/config"
import type { Reporter } from "vitest/node"
import {
  fileErrors, inventory, partFiles, partitionErrors, selection, type Command,
} from "./suite-selection.ts"
import { batchErrors, isBatch } from "./suite-registration.ts"

const fail = (errors: ReadonlyArray<string>): void => {
  if (errors.length === 0) return
  process.stderr.write(`${errors.join("\n")}\n`)
  process.exitCode = 1
}

const reporter = (command: Command, part?: string): Reporter => ({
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
    fail(fileErrors(`reported ${command} file`, part === undefined ? selected[command] : partFiles(part), ran))
    fail(batchErrors(command, completed, part === undefined ? undefined : partFiles(part)))
    fail(partitionErrors(inventory("test"), selected))
  },
})

/** Every test command uses the file and completed-batch reporter. */
export default defineConfig(({ mode }) => {
  const part = mode.startsWith("exhaustive:") ? mode.slice(11) : undefined
  const command: Command = part !== undefined ? "exhaustive" :
    mode === "exhaustive" || mode === "node" ? mode : "fast"
  return { test: {
    include: [...(part === undefined ? selection()[command] : partFiles(part))],
    reporters: ["default", reporter(command, part)],
    pool: "forks",
    // Bound contention with the unit tests' existing time limits (S3).
    maxWorkers: 4,
  } }
})
