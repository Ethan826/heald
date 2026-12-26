import { batchKind, closingTests, limits } from "./oracle/limits.ts"
import type { Registration } from "./suite-registration.ts"

/** A passed test and its count as transported by Vitest. */
export interface CompletedTest extends Registration {
  readonly steps: unknown
}

const show = (steps: unknown): string => {
  if (typeof steps === "string") return JSON.stringify(steps)
  if (steps === null || typeof steps !== "object") return String(steps)
  return "object"
}

/** Read reported counts only. Identity and timing have separate checks. */
export const countErrors = (completed: ReadonlyArray<CompletedTest>):
  ReadonlyArray<string> => {
  const errors: Array<string> = []
  for (const { file, name, steps } of completed) {
    if (steps === undefined && closingTests.has(name)) continue
    const kind = batchKind(name)
    const limit = kind === undefined ? undefined : limits.get(kind)
    const batch = `${file}: ${name} (steps ${show(steps)}, `
      + `limit ${limit === undefined ? "missing" : String(limit)})`
    if (limit === undefined) errors.push(`${batch}: unknown batch kind`)
    else if (steps === undefined) errors.push(`${batch}: missing step count`)
    else if (typeof steps !== "number" || !Number.isSafeInteger(steps)
      || steps < 0) errors.push(`${batch}: invalid step count`)
    else if (steps === 0 && limit !== 0) {
      errors.push(`${batch}: expected at least one step`)
    } else if (steps > limit) errors.push(`${batch}: step limit exceeded`)
  }
  return errors
}
