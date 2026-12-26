import { it as effectIt } from "@effect/vitest"
import { Effect } from "effect"
import { inject, it, type TestContext } from "vitest"

declare module "vitest" {
  interface ProvidedContext {
    readonly reportedCounts: {
      readonly plain: boolean
      readonly effect: boolean
      readonly other: boolean
    }
  }
}

const record = (task: TestContext["task"],
  kind: "plain" | "effect" | "other"): void => {
  if (inject("reportedCounts")[kind]) task.meta.steps = 0
}

it("R corpus [0, 1)", ({ task }) => { record(task, "plain") })
effectIt.effect("R replay [0, 1)", ({ task }) =>
  Effect.sync(() => { record(task, "effect") }))
it("unregistered [0, 1)", ({ task }) => { record(task, "other") })
