import type { Reporter, TestModule } from "vitest/node"
import type { Command } from "./suite-parts.ts"
import {
  completedBatchErrors, isBatch, type Registration,
} from "./suite-registration.ts"
import { fileErrors } from "./suite-selection.ts"

/** Write the gate's diagnostics and fail the run when any are present. */
export const fail = (errors: ReadonlyArray<string>): void => {
  if (errors.length === 0) return
  process.stderr.write(`${errors.join("\n")}\n`)
  process.exitCode = 1
}

type TestLists = Partial<Record<string, ReadonlyArray<string>>>

interface ExpectedRun {
  readonly command: Command
  readonly files: ReadonlyArray<string>
  readonly tests: TestLists
  readonly batches: ReadonlyArray<Registration>
}

const ran = (state: string) => state === "passed" || state === "failed"

const testLists = (files: ReadonlyArray<string>, lists: TestLists) => {
  const missing = new Map<string, Set<string>>()
  const errors: Array<string> = []
  for (const file of files) {
    const names = lists[file]
    if (names === undefined) errors.push(`no test list: ${file}`)
    else missing.set(file, new Set(names))
  }
  return { missing, errors }
}

const ordinaryErrors = (module: TestModule, expected: Set<string> | undefined,
  errors: Array<string>): void => {
  const seen = new Set<string>()
  for (const test of module.children.allTests()) {
    const state = test.result().state
    const { fullName, name } = test
    const id = `${module.relativeModuleId}: ${fullName}`
    if (!ran(state)) errors.push(`test did not run (${state}): ${id}`)
    if (isBatch(name)) continue
    if (seen.has(fullName)) errors.push(`repeated test: ${id}`)
    else if (expected !== undefined && !expected.has(fullName)) {
      errors.push(`unlisted test: ${id}`)
    }
    seen.add(fullName)
    if (ran(state)) expected?.delete(fullName)
  }
}

const testErrors = (expected: ExpectedRun,
  modules: ReadonlyArray<TestModule>): ReadonlyArray<string> => {
  const files = [...new Set([
    ...expected.files, ...modules.map(module => module.relativeModuleId),
  ])]
  const { missing, errors } = testLists(files, expected.tests)
  for (const module of modules) {
    ordinaryErrors(module, missing.get(module.relativeModuleId), errors)
  }
  for (const [file, names] of missing) {
    for (const name of names) errors.push(`missing test: ${file}: ${name}`)
  }
  return errors
}

/** Compare the reported modules, ordinary tests and passed batches. */
export const runReporter = (expected: ExpectedRun): Reporter => ({
  onTestRunEnd: (modules) => {
    const files = modules.filter(module => ran(module.state()))
      .map(module => module.relativeModuleId)
    const completed = modules.flatMap(module =>
      [...module.children.allTests("passed")]
        .filter(test => isBatch(test.name))
        .map(test => ({ file: module.relativeModuleId, name: test.name })))
    fail([
      ...fileErrors(`reported ${expected.command} file`, expected.files, files),
      ...completedBatchErrors(expected.batches, completed),
      ...testErrors(expected, modules),
    ])
  },
})
