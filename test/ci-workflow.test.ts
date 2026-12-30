import { readFileSync } from "node:fs"
import { Result, Schema } from "effect"
import { expect, it } from "vitest"
import expectedWorkflow from "./ci-workflow-expected.json"

const timeouts = { plan: 15, part: 90, verify: 15 }
const job = Schema.Struct({
  "timeout-minutes": Schema.optionalKey(Schema.Unknown),
})
const decode = Schema.decodeUnknownResult(Schema.Struct({
  jobs: Schema.Struct({ plan: job, part: job, verify: job }),
}))

const workflowErrors = (source: string): ReadonlyArray<string> => {
  const parsed = Result.try(() => Bun.YAML.parse(source))
  if (Result.isFailure(parsed)) {
    return [`workflow must be valid YAML: ${String(parsed.failure)}`]
  }
  const decoded = decode(parsed.success)
  if (Result.isFailure(decoded)) return ["workflow must define all three jobs"]
  const { jobs } = decoded.success
  const names = ["plan", "part", "verify"] as const
  return names.filter(name => jobs[name]["timeout-minutes"] !== timeouts[name])
    .map(name => `${name} must have timeout-minutes: ${String(timeouts[name])}`)
}

const workflow = readFileSync(".github/workflows/ci.yml", "utf8")

// An edit to both copies can pass. The reviewer sees both in the diff.
it("matches the whole reviewed CI workflow", () => {
  expect(Bun.YAML.parse(workflow)).toEqual(expectedWorkflow)
})

it("pins the workflow's three job time limits", () => {
  expect(workflowErrors(workflow)).toEqual([])
})

for (const [name, limit] of Object.entries(timeouts)) {
  const header = `  ${name}:\n`
  const line = `    timeout-minutes: ${String(limit)}\n`
  const message = `${name} must have timeout-minutes: ${String(limit)}`
  it(`rejects the ${name} timeout when removed or changed`, () => {
    const original = header + line
    expect(workflow).toContain(original)
    expect(workflowErrors(workflow.replace(original, header)))
      .toEqual([message])
    const changed = `    timeout-minutes: ${String(limit + 1)}\n`
    expect(workflowErrors(workflow.replace(original, header + changed)))
      .toEqual([message])
  })
}

it("rejects malformed YAML", () => {
  expect(workflowErrors("jobs: ["))
    .toEqual([
      "workflow must be valid YAML: SyntaxError: YAML Parse error: "
      + "Unexpected token",
    ])
})
