import { Result } from "effect"
import { defineConfig } from "vitest/config"
import type { Reporter } from "vitest/node"
import { commandForMode, type Command } from "./suite-parts.ts"
import {
  fileErrors, inventory, partitionErrors, selection,
} from "./suite-selection.ts"
import {
  batchErrors, isBatch, partFileErrors, type Registration,
} from "./suite-registration.ts"
import tests from "./suite-tests.json"
import { testErrors, type TestList } from "./suite-tests.ts"
import { countErrors } from "./suite-counts.ts"

const fail = (errors: ReadonlyArray<string>): void => {
  if (errors.length === 0) return
  process.stderr.write(`${errors.join("\n")}\n`)
  process.exitCode = 1
}

/** What one run must report: its files, its batches and its test list. */
export interface Expected {
  readonly command: Command
  readonly files: ReadonlyArray<string>
  readonly tests: TestList
  readonly batches: (completed: ReadonlyArray<Registration>) =>
    ReadonlyArray<string>
}

/** Refuse a run whose files, batches or ordinary tests are not the expected. */
export const runReporter = (expected: Expected): Reporter => ({
  onTestRunEnd: (modules) => {
    const ran = modules.filter((module) => {
      const state = module.state()
      return state === "passed" || state === "failed"
    }).map((module) => module.relativeModuleId)
    const all = modules.flatMap((module) =>
      [...module.children.allTests()].map((test) => ({
        file: module.relativeModuleId, name: test.name,
        fullName: test.fullName, state: test.result().state,
      })))
    fail(fileErrors(`reported ${expected.command} file`, expected.files, ran))
    fail(expected.batches(all.filter(({ name, state }) =>
      state === "passed" && isBatch(name))))
    fail(testErrors(expected.tests, expected.files, all))
  },
})

/** Refuse a wrong division of the files on disk among the commands. */
export const partitionReporter: Reporter = {
  onTestRunEnd: () => {
    const selected = selection()
    fail(partitionErrors(inventory("test"), selected))
    fail(partFileErrors(selected))
  },
}

/** Check step counts from every passed batch or test reporting a count. */
export const countReporter: Reporter = {
  onTestRunEnd: (modules) => {
    const completed = modules.flatMap((module) =>
      [...module.children.allTests("passed")].filter(test =>
        isBatch(test.name) || "steps" in test.meta()).map(test => ({
        file: module.relativeModuleId,
        name: test.name,
        steps: test.meta().steps,
      })))
    fail(countErrors(completed))
  },
}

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
    reporters: ["default", runReporter({
      command, files: selection()[command], tests,
      batches: (completed) => batchErrors(command, completed),
    }), partitionReporter, countReporter],
    pool: "forks",
    // Bound contention with the unit tests' existing time limits (S3).
    maxWorkers: 4,
  } }
})
