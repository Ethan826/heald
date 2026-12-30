import { Result } from "effect"
import { defineConfig } from "vitest/config"
import type { Reporter } from "vitest/node"
import { commandForMode } from "./suite-parts.ts"
import { inventory, partitionErrors, selection } from "./suite-selection.ts"
import {
  expectedBatches, isBatch, partFileErrors,
} from "./suite-registration.ts"
import { countErrors } from "./suite-counts.ts"
import { fail, runReporter } from "./suite-run-reporter.ts"
import testNames from "./suite-tests.json" with { type: "json" }

/** Check the file partition even when Vitest collects no modules. */
export const partitionReporter: Reporter = {
  onTestRunEnd: () => {
    const selected = selection()
    fail([
      ...partitionErrors(inventory("test"), selected),
      ...partFileErrors(selected),
    ])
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

/** Every test command checks the files, tests, batches and step counts. */
export default defineConfig(({ mode }) => {
  const parsed = commandForMode(mode)
  if (Result.isFailure(parsed)) {
    fail([parsed.failure])
    return { test: { include: [], passWithNoTests: false, watch: false } }
  }
  const command = parsed.success
  const files = selection()[command]
  const run = runReporter({
    command, files, tests: testNames, batches: expectedBatches(command),
  })
  return { test: {
    include: [...files],
    reporters: ["default", run, partitionReporter, countReporter],
    pool: "forks",
    // Bound contention with the unit tests' existing time limits (S3).
    maxWorkers: 4,
  } }
})
