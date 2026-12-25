import { readFileSync } from "node:fs"
import { Result } from "effect"
import { assert, expect, it } from "vitest"
import {
  commandForMode, exhaustiveParts, fileErrors, inventory,
  partitionErrors, selection,
} from "./suite-selection.ts"
import {
  batchErrors, ciParts, expectedBatches, partBatchErrors, partFileErrors,
  partListErrors, scriptErrors, scripts, type Registration,
} from "./suite-registration.ts"

it("requires the exact CI parts in order", () => {
  expect(partListErrors(readFileSync("tools/ci/parts.json", "utf8")))
    .toEqual([])
  for (const wrong of [ciParts.slice(0, -1),
    ciParts.filter((part) => part !== "test"),
    ["test", "check", ...ciParts.slice(2)], [], "check"]) {
    expect(partListErrors(JSON.stringify(wrong)))
      .toEqual(["CI parts must match the six ordered scripts"])
  }
  expect(partListErrors("[")).toEqual(["CI parts must be valid JSON"])
})

it("requires the exact commands for CI and local verification", () => {
  expect(scriptErrors(readFileSync("package.json", "utf8"))).toEqual([])
  const wrong = { "test:exhaustive:o3-a": scripts["test:exhaustive:o3-b"],
    verify: scripts.verify.replace(" && bun run proofs", ""),
    test: "bun run check" }
  for (const [name, command] of Object.entries(wrong)) {
    expect(scriptErrors(JSON.stringify({
      scripts: { ...scripts, [name]: command },
    }))).toEqual([`incorrect package script: ${name}`])
  }
})

it("pins the K10 E and sample differential batch counts", () => {
  expect(partBatchErrors({
    "exhaustive:o3-a": expectedBatches("exhaustive:o3-a"),
    "exhaustive:o3-b": expectedBatches("exhaustive:o3-b"),
    "exhaustive:k10-o1": expectedBatches("exhaustive:k10-o1"),
  })).toEqual([])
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

const [partA, partB] = exhaustiveParts
const selected = selection()

it("reports omissions, repeats and foreign exhaustive part files", () => {
  const original = selected[partA]
  const [first, ...rest] = original
  assert(first !== undefined)
  const [other] = selected[partB]
  assert(other !== undefined)
  const repeat = (file: string) => `repeated exhaustive part file: ${file}`
  const faults = [
    { files: rest, error: `missing exhaustive part file: ${first}` },
    { files: [...original, first], error: repeat(first) },
    { files: [...original, other], error: repeat(other) },
    { files: [...original, position],
      error: `non-exhaustive part file: ${position}` },
  ]
  for (const { files, error } of faults) {
    expect(partFileErrors({ ...selected, [partA]: files }))
      .toEqual([error, `wrong files for ${partA}`])
  }
})

it("requires each exhaustive part to hold its assigned files", () => {
  expect(partFileErrors(selected)).toEqual([])
  const [first, ...restA] = selected[partA]
  const [second, ...restB] = selected[partB]
  assert(first !== undefined && second !== undefined)
  expect(partFileErrors({ ...selected,
    [partA]: [second, ...restA], [partB]: [first, ...restB],
  })).toEqual([`wrong files for ${partA}`, `wrong files for ${partB}`])
  expect(partFileErrors({ ...selected, [partA]: [],
    [partB]: [...selected[partA], ...selected[partB]],
  })).toEqual([`empty exhaustive part: ${partA}`, `wrong files for ${partB}`])
})

it("maps Vitest modes exactly and reports unknown modes", () => {
  expect(commandForMode("test")).toEqual(Result.succeed("fast"))
  for (const mode of ["node", "exhaustive", ...exhaustiveParts]) {
    expect(commandForMode(mode)).toEqual(Result.succeed(mode))
  }
  for (const mode of ["exhaustive:o3-c", "exhaustve"]) {
    expect(commandForMode(mode))
      .toEqual(Result.fail(`unknown Vitest mode: ${mode}`))
  }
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
  expect(expected).toHaveLength(677)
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
