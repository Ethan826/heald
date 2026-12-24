import { assert, expect, it } from "vitest"
import { inventory, partitionErrors, selection } from "./suite-selection.ts"
import { batchErrors, expectedBatches,
  type Registration } from "./suite-registration.ts"

it("every test file belongs to exactly one command", () => {
  const files = inventory("test")
  expect(files.length).toBeGreaterThanOrEqual(92)
  expect(partitionErrors(files, selection())).toEqual([])
})

it("the partition rejects missing, overlapping and misassigned files", () => {
  const files = inventory("test")
  const { fast, exhaustive } = selection()
  const named = "test/oracle/o1-a.test.ts"
  expect(partitionErrors([...files, "test/unassigned.test.ts"],
    { fast, exhaustive })).toContain("unassigned: test/unassigned.test.ts")
  expect(partitionErrors(files, { fast: [...fast, named], exhaustive }))
    .toContain(`overlap: ${named}`)
  expect(partitionErrors(files, { fast: [...fast, named],
    exhaustive: exhaustive.filter((file) => file !== named) }))
    .toContain(`named exhaustive: ${named}`)
})

const key = ({ file, name }: Registration): string => `${file}: ${name}`
const unexpected = (batch: Registration) =>
  `unexpected or repeated: ${key(batch)}`
const missingError = (batch: Registration) => `missing: ${key(batch)}`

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
