import { readFileSync } from "node:fs"
import { Result, Schema } from "effect"
import { assert, expect, it } from "vitest"
import {
  fileErrors, inventory, partitionErrors, selection,
} from "./suite-selection.ts"
import { batchErrors, expectedBatches,
  type Registration } from "./suite-registration.ts"

const packageScripts = Schema.fromJsonString(Schema.Struct({
  scripts: Schema.Struct({
    test: Schema.String,
    "test:node": Schema.String,
    "test:exhaustive": Schema.String,
  }),
}))

it("the package scripts run the Bun and Node suites in order", () => {
  const scripts = Schema.decodeUnknownResult(packageScripts)(
    readFileSync("package.json", "utf8"),
  )
  expect(scripts).toEqual(Result.succeed({ scripts: {
    test: "bun --bun vitest run --config test/suite.config.ts"
      + " && bun run test:node",
    "test:node": "node node_modules/vitest/vitest.mjs run"
      + " --config test/suite.config.ts --mode node",
    "test:exhaustive": "bun --bun vitest run --config test/suite.config.ts"
      + " --mode exhaustive",
  } }))
})

it("pins the K10 E and sample differential batch counts", () => {
  const exhaustive = expectedBatches("exhaustive")
  const fast = expectedBatches("fast")
  expect(exhaustive.filter(({ name }) => name.startsWith("K10 E [")))
    .toHaveLength(3_371)
  expect(fast.filter(({ name }) => name.startsWith("K10 E [")))
    .toHaveLength(219)
  expect(fast.filter(({ name }) => name.startsWith("O3 differential [")))
    .toHaveLength(5_457)
})

it("every test file is assigned to exactly one partition", () => {
  const files = inventory("test")
  expect(files.length).toBeGreaterThanOrEqual(93)
  expect(partitionErrors(files, selection())).toEqual([])
})

it("the partition rejects missing, overlapping and misassigned files", () => {
  const files = inventory("test")
  const selected = selection()
  const { fast, exhaustive } = selected
  const named = "test/oracle/o1-a.test.ts"
  expect(partitionErrors([...files, "test/unassigned.test.ts"],
    selected)).toContain("unassigned: test/unassigned.test.ts")
  expect(partitionErrors(files, { ...selected, fast: [...fast, named] }))
    .toContain(`overlap: ${named}`)
  expect(partitionErrors(files, { ...selected, fast: [...fast, named],
    exhaustive: exhaustive.filter((file) => file !== named) }))
    .toContain(`named exhaustive: ${named}`)
})

const runtime = "test/node/runtime.test.ts"
const position = "test/format/position.test.ts"

it("rejects an extra Node exclusion even when the Node list agrees", () => {
  const selected = selection()
  expect(partitionErrors(inventory("test"), {
    ...selected,
    nodeExcluded: [...selected.nodeExcluded, position],
    node: selected.node.filter((file) => file !== position),
  })).toEqual([
    `unexpected or repeated node exclusion: ${position}`,
    `named node: ${position}`,
  ])
})

it("rejects a fast file missing from the Node selection", () => {
  const selected = selection()
  const ordinary = "test/domain/cursor.test.ts"
  expect(partitionErrors(inventory("test"), {
    ...selected, node: selected.node.filter((file) => file !== ordinary),
  })).toEqual([`missing node file: ${ordinary}`])
})

it("rejects the runtime test assigned to both fast and Node-only", () => {
  const selected = selection()
  expect(partitionErrors(inventory("test"), {
    ...selected, fast: [...selected.fast, runtime],
  })).toEqual([`overlap: ${runtime}`])
})

it("rejects moving the runtime test out of the Node-only partition", () => {
  const selected = selection()
  const files = inventory("test")
  expect(partitionErrors(files, {
    ...selected, fast: [...selected.fast, runtime], nodeOnly: [],
  })).toEqual([`missing node-only file: ${runtime}`])
  expect(partitionErrors(files, {
    ...selected, exhaustive: [...selected.exhaustive, runtime], nodeOnly: [],
    node: selected.node.filter((file) => file !== runtime),
  })).toEqual([`missing node-only file: ${runtime}`])
})

it("reports unrun and unselected files independently of the selection", () => {
  const selected = [position, runtime]
  expect(fileErrors("reported node file", selected, [])).toEqual([
    `missing reported node file: ${position}`,
    `missing reported node file: ${runtime}`,
  ])
  expect(fileErrors("reported node file", selected, [position, runtime]))
    .toEqual([])
  expect(fileErrors("reported node file", selected, [position, "extra"]))
    .toEqual([
      "unexpected or repeated reported node file: extra",
      `missing reported node file: ${runtime}`,
    ])
})

const key = ({ file, name }: Registration): string => `${file}: ${name}`
const unexpected = (batch: Registration) =>
  `unexpected or repeated: ${key(batch)}`
const missingError = (batch: Registration) => `missing: ${key(batch)}`

it("the Node gate checks each O3 context batch exactly once", () => {
  const context = {
    file: "test/oracle/o3-separators.test.ts", name: "O3 context [0, 1)",
  }
  const expected = expectedBatches("node")
  expect(expected).toHaveLength(655)
  const others = expected.filter((batch) => key(batch) !== key(context))
  expect(batchErrors("node", others)).toEqual([
    "missing: test/oracle/o3-separators.test.ts: O3 context [0, 1)",
  ])
  expect(batchErrors("node", [...expected, context])).toEqual([
    "unexpected or repeated: test/oracle/o3-separators.test.ts:"
      + " O3 context [0, 1)",
  ])
})

it("the registration gate detects repeated groups and removed workers", () => {
  for (const mode of ["fast", "exhaustive"] as const) {
    const expected = expectedBatches(mode)
    expect(batchErrors(mode, expected)).toEqual([])
    const workers = [...new Set(expected.map(({ file }) => file))]
    const first = workers[0]
    const second = workers[1]
    assert(first !== undefined && second !== undefined)
    const own = expected.filter(({ file }) => file === first)
    const others = expected.filter(({ file }) => file !== first)
    const foreign = expected.filter(({ file }) => file === second)
    expect(own.length).toBeGreaterThan(0)
    expect(foreign.length).toBeGreaterThan(0)
    expect(batchErrors(mode, others)).toEqual(own.map(missingError))
    const relabeled = foreign.map((batch) => ({ ...batch, file: first }))
    expect(batchErrors(mode, [...others, ...relabeled]))
      .toEqual([...relabeled.map(unexpected), ...own.map(missingError)])
  }
})

it("the registration gate reports a repeat when nothing is missing", () => {
  for (const mode of ["fast", "exhaustive"] as const) {
    const expected = expectedBatches(mode)
    const repeated = expected[0]
    assert(repeated !== undefined)
    expect(batchErrors(mode, [...expected, repeated]))
      .toEqual([unexpected(repeated)])
  }
})

it("the registration gate reports a batch run by the wrong worker", () => {
  for (const mode of ["fast", "exhaustive"] as const) {
    const expected = expectedBatches(mode)
    const workers = [...new Set(expected.map(({ file }) => file))]
    const first = workers[0]
    const second = workers[1]
    assert(first !== undefined && second !== undefined)
    const borrowed = expected.find(({ file }) => file === second)
    assert(borrowed !== undefined)
    const stray = { ...borrowed, file: first }
    expect(batchErrors(mode, [...expected, stray]))
      .toEqual([unexpected(stray)])
    const index = expected.findIndex(({ file }) => file === first)
    const original = expected[index]
    assert(original !== undefined)
    const moved = { ...original, file: second }
    const shifted = expected.map((batch, at) => at === index ? moved : batch)
    expect(batchErrors(mode, shifted))
      .toEqual([unexpected(moved), missingError(original)])
  }
})
