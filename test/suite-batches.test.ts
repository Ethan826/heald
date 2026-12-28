import { assert, expect, it } from "vitest"
import { exhaustiveParts } from "./suite-parts.ts"
import {
  batchErrors, expectedBatches, isBatch, partBatchErrors, type Registration,
} from "./suite-registration.ts"
import { fileErrors, selection } from "./suite-selection.ts"

const key = ({ file, name }: Registration): string => `${file}: ${name}`
const unexpected = (batch: Registration) =>
  `unexpected or repeated: ${key(batch)}`
const missingError = (batch: Registration) => `missing: ${key(batch)}`

it("the Node gate checks each O3 context batch exactly once", () => {
  const context = {
    file: "test/oracle/o3-separators.test.ts", name: "O3 context [0, 1)",
  }
  const expected = expectedBatches("node")
  expect(expected).toHaveLength(1_847)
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

const [partA, partB, partK10O1] = exhaustiveParts

it("joins exhaustive batches once and checks each part's batches", () => {
  const files = selection()[partK10O1]
  const removed = "test/oracle/o1-a.test.ts"
  const label = "reported exhaustive:k10-o1 file"
  expect(fileErrors(label, files, files.filter((file) => file !== removed)))
    .toEqual([`missing ${label}: ${removed}`])
  const batches = expectedBatches(partK10O1)
  const [o1, ...rest] = batches
  assert(o1 !== undefined)
  expect(o1.file).toBe("test/oracle/o1-a.test.ts")
  expect(batchErrors(partK10O1, rest)).toEqual([missingError(o1)])
  expect(batchErrors(partK10O1, [...batches, o1])).toEqual([unexpected(o1)])
  const partBatches = { [partA]: expectedBatches(partA),
    [partB]: expectedBatches(partB), [partK10O1]: batches }
  const [first, ...restA] = partBatches[partA]
  const [second, ...restB] = partBatches[partB]
  assert(first !== undefined && second !== undefined)
  expect(partBatchErrors({ ...partBatches, [partK10O1]: [...batches, o1] }))
    .toEqual([unexpected(o1)])
  expect(partBatchErrors({ ...partBatches, [partA]: [],
    [partB]: [...partBatches[partA], ...partBatches[partB]],
  })).toEqual([`empty batches for ${partA}`, `wrong batches for ${partB}`])
  expect(partBatchErrors({ ...partBatches,
    [partA]: [second, ...restA], [partB]: [first, ...restB],
  })).toEqual([`wrong batches for ${partA}`, `wrong batches for ${partB}`])
})

it("reports missing and repeated family R registrations in Bun and Node",
  () => {
    const file = "test/oracle/families-r.test.ts"
    const replay = "R replay [0, 200)"
    const totals = "R corpus totals"
    const seeds = "R replay order and seeds"
    for (const command of ["fast", "node"] as const) {
      const expected = expectedBatches(command)
      const own = expected.filter((batch) => batch.file === file)
      expect(own).toHaveLength(22)
      expect(own.every(({ name }) => isBatch(name))).toBe(true)
      for (const name of [replay, totals, seeds]) {
        expect(batchErrors(command,
          expected.filter((batch) => batch.name !== name)))
          .toEqual([missingError({ file, name })])
      }
      expect(batchErrors(command, [...expected, { file, name: replay }]))
        .toEqual([unexpected({ file, name: replay })])
    }
  })

it("pins K5, K6, K7, K8, K14, O4 and T05 batch ranges and closing tests", () => {
  const groups = [
    ["node", "K5 E", 169, "K5 E [0, 1000)", "K5 E [168000, 168510)"],
    ["node", "K5 R", 10, "K5 R [0, 200)", "K5 R [1800, 2000)"],
    ["fast", "K5 E", 169, "K5 E [0, 1000)", "K5 E [168000, 168510)"],
    ["fast", "K5 R", 10, "K5 R [0, 200)", "K5 R [1800, 2000)"],
    ["node", "K8 E", 169, "K8 E [0, 1000)", "K8 E [168000, 168510)"],
    ["node", "K8 R", 10, "K8 R [0, 200)", "K8 R [1800, 2000)"],
    ["fast", "K8 E", 169, "K8 E [0, 1000)", "K8 E [168000, 168510)"],
    ["fast", "K8 R", 10, "K8 R [0, 200)", "K8 R [1800, 2000)"],
    ["node", "K14 E", 169, "K14 E [0, 1000)", "K14 E [168000, 168510)"],
    ["node", "K14 R", 10, "K14 R [0, 200)", "K14 R [1800, 2000)"],
    ["fast", "K14 E", 169, "K14 E [0, 1000)", "K14 E [168000, 168510)"],
    ["fast", "K14 R", 10, "K14 R [0, 200)", "K14 R [1800, 2000)"],
    ["node", "T05 E", 11, "T05 E [0, 1000)", "T05 E [10000, 10914)"],
    ["node", "T05 R", 10, "T05 R [0, 200)", "T05 R [1800, 2000)"],
    ["fast", "T05 E", 11, "T05 E [0, 1000)", "T05 E [10000, 10914)"],
    ["fast", "T05 R", 10, "T05 R [0, 200)", "T05 R [1800, 2000)"],
    ["node", "K7 E", 169, "K7 E [0, 1000)", "K7 E [168000, 168510)"],
    ["node", "K7 R", 10, "K7 R [0, 200)", "K7 R [1800, 2000)"],
    ["fast", "K7 E", 169, "K7 E [0, 1000)", "K7 E [168000, 168510)"],
    ["fast", "K7 R", 10, "K7 R [0, 200)", "K7 R [1800, 2000)"],
    ["node", "O4 E", 169, "O4 E [0, 1000)", "O4 E [168000, 168510)"],
    ["node", "O4 R", 10, "O4 R [0, 200)", "O4 R [1800, 2000)"],
    ["node", "O4 rewriting", 55, "O4 rewriting [0, 200)", "O4 rewriting [10800, 10914)"],
    ["fast", "O4 E", 169, "O4 E [0, 1000)", "O4 E [168000, 168510)"],
    ["fast", "O4 R", 10, "O4 R [0, 200)", "O4 R [1800, 2000)"],
    ["fast", "O4 rewriting", 55, "O4 rewriting [0, 200)", "O4 rewriting [10800, 10914)"],
    ["fast", "K6 R", 2_033, "K6 R [0, 1)", "K6 R [1999, 2000)"],
    ["fast", "K6 E", 110, "K6 E [0, 100)", "K6 E [10900, 10914)"],
    [partK10O1, "K6 E", 1_686, "K6 E [0, 100)", "K6 E [168500, 168510)"],
    ["exhaustive", "K6 E", 1_686, "K6 E [0, 100)", "K6 E [168500, 168510)"],
  ] as const
  for (const [command, prefix, count, first, last] of groups) {
    const expected = expectedBatches(command)
    const batches = expected
      .filter(({ name }) => name.startsWith(`${prefix} [`))
    expect(batches).toHaveLength(count)
    expect(batches.at(0)?.name).toBe(first)
    expect(batches.at(-1)?.name).toBe(last)
    const totals = expected.filter(({ name }) =>
      name.startsWith(`${prefix} `) && name.includes("totals"))
    const wanted = !prefix.startsWith("K6") ? [`${prefix} totals`]
      : [0, 1, 2, 3].map((worker) =>
        `${prefix}${prefix === "K6 E" && command === "fast" ? " sample" : ""}`
        + ` totals ${String(worker)}`)
    expect(totals.map(({ name }) => name)).toEqual(wanted)
    const [example] = batches
    assert(example !== undefined)
    expect(batches.every(({ name }) => isBatch(name))).toBe(true)
    for (const entry of [example, ...totals]) {
      expect(isBatch(entry.name)).toBe(true)
      expect(batchErrors(command, expected.filter(item => item !== entry)))
        .toEqual([missingError(entry)])
      expect(batchErrors(command, [...expected, entry]))
        .toEqual([unexpected(entry)])
    }
  }
})

it("requires every K6 R word range on its grammar's worker", () => {
  const expected = expectedBatches("fast")
  const file = "test/oracle/k6-r2.test.ts"
  const names = [
    "K6 R [382, 383) words [0, 256)", "K6 R [382, 383) words [256, 512)",
    "K6 R [382, 383) words [512, 768)", "K6 R [382, 383) words [768, 1024)",
  ]
  expect(expected.filter(({ name }) => name.startsWith("K6 R [382, 383)")))
    .toEqual(names.map(name => ({ file, name })))
  for (const name of names) {
    const batch = { file, name }
    expect(isBatch(name)).toBe(true)
    expect(batchErrors("fast", expected.filter(item => item.name !== name)))
      .toEqual([missingError(batch)])
    expect(batchErrors("fast", [...expected, batch]))
      .toEqual([unexpected(batch)])
  }
})

it("pins the K4 and rehearsal registrations independently in both commands",
  () => {
    const k4 = "test/oracle/k4.test.ts"
    const rehearsal = "test/oracle/o3-rehearsal.test.ts"
    const groups = [
      { file: k4, prefix: "K4 E [", count: 169, first: "K4 E [0, 1000)",
        last: "K4 E [168000, 168510)" },
      { file: k4, prefix: "K4 R [", count: 10, first: "K4 R [0, 200)",
        last: "K4 R [1800, 2000)" },
      { file: rehearsal, prefix: "O3 rehearsal [", count: 5,
        first: "O3 rehearsal [0, 20)", last: "O3 rehearsal [80, 100)" },
    ]
    for (const command of ["fast", "node"] as const) {
      const expected = expectedBatches(command)
      const totals = expected.filter(({ file, name }) =>
        file === k4 && name.endsWith(" totals"))
      expect(totals.map(({ name }) => name))
        .toEqual(["K4 E totals", "K4 R totals"])
      for (const { file, prefix, count, first, last } of groups) {
        const own = expected.filter((batch) =>
          batch.file === file && batch.name.startsWith(prefix))
        expect(own).toHaveLength(count)
        expect(own.every(({ name }) => isBatch(name))).toBe(true)
        expect(own.at(0)?.name).toBe(first)
        expect(own.at(-1)?.name).toBe(last)
      }
      const representatives = [
        ...groups.map(({ file, first: name }) => ({ file, name })), ...totals,
      ]
      for (const batch of representatives) {
        expect(isBatch(batch.name)).toBe(true)
        expect(batchErrors(command, expected.filter((entry) =>
          key(entry) !== key(batch)))).toEqual([missingError(batch)])
        expect(batchErrors(command, [...expected, batch]))
          .toEqual([unexpected(batch)])
      }
      expect(expected.filter(({ file }) => file === k4)).toHaveLength(181)
    }
  })
