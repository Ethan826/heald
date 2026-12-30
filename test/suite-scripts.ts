import { Result, Schema } from "effect"

const packageScripts = Schema.decodeUnknownResult(Schema.fromJsonString(
  Schema.Struct({ scripts: Schema.Record(Schema.String, Schema.String) }),
))

const bunSuite = "bun --bun vitest run --config test/suite.config.ts"
const exhaustive = `${bunSuite} --mode exhaustive`

/** Commands pinned independently of the package scripts that execute them. */
export const scripts = {
  verify: "bun run check && bun run test && bun run test:exhaustive"
    + " && bun run proofs",
  check: "tsc --noEmit && bun run lint && bun run lint:rules"
    + " && bun run recursion && bun run tsdoc && bun run prose"
    + " && bun run baseline && bun run setup-failures",
  lint: "eslint .",
  "lint:rules": "sh tools/lint-check/check.sh",
  recursion: "sh tools/recursion/check.sh",
  tsdoc: "sh tools/tsdoc/check.sh",
  prose: "sh tools/prose/check.sh",
  baseline: "bash .claude/skills/agent-baseline/scripts/baseline.sh"
    + " check AGENTS.md",
  "setup-failures": "sh tools/setup-failures/check.sh",
  test: `${bunSuite} && bun run test:node`,
  "test:node": "node node_modules/vitest/vitest.mjs run"
    + " --config test/suite.config.ts --mode node",
  "test:exhaustive": exhaustive,
  "test:exhaustive:o3-a": `${exhaustive}:o3-a`,
  "test:exhaustive:o3-b": `${exhaustive}:o3-b`,
  "test:exhaustive:k10-o1": `${exhaustive}:k10-o1`,
  proofs: "sh proofs/check.sh",
}

/** Refuse missing or changed commands required by CI and local verification. */
export const scriptErrors = (source: string): ReadonlyArray<string> => {
  const parsed = packageScripts(source)
  if (Result.isFailure(parsed)) return ["invalid package.json scripts"]
  return Object.entries(scripts)
    .filter(([name, command]) => parsed.success.scripts[name] !== command)
    .map(([name]) => `incorrect package script: ${name}`)
}
