import { isBatch } from "./suite-registration.ts"

/** One test as Vitest reports it at the end of a run. */
export interface ReportedTest {
  readonly file: string
  readonly name: string
  readonly fullName: string
  readonly state: string
}

/** The reviewed names of each file's ordinary tests, in the file's order. */
export type TestList = Readonly<Record<string, ReadonlyArray<string>>>

const line = (file: string, name: string) => `${file}: ${name}`

/**
 * Compare the ordinary tests that passed with the reviewed list, in both
 * directions and with repeats. A skipped or todo test, a batch included, is
 * reported as such.
 */
export const testErrors = (list: TestList, files: ReadonlyArray<string>,
  reported: ReadonlyArray<ReportedTest>):
  ReadonlyArray<string> => {
  const errors: Array<string> = []
  const missing = new Map<string, number>()
  for (const file of files) {
    const names = list[file]
    if (names === undefined) errors.push(`no test list for ${file}`)
    for (const name of names ?? []) {
      const key = line(file, name)
      missing.set(key, (missing.get(key) ?? 0) + 1)
    }
  }
  for (const { file, name, fullName, state } of reported) {
    const key = line(file, fullName)
    if (state !== "passed" && state !== "failed") {
      errors.push(`did not run (${state}): ${key}`)
    }
    if (isBatch(name)) continue
    const left = missing.get(key) ?? 0
    if (left === 0) errors.push(`not in the test list: ${key}`)
    else missing.set(key, left - 1)
  }
  for (const [key, left] of missing) {
    if (left > 0) errors.push(`missing test (${String(left)}): ${key}`)
  }
  return errors
}
