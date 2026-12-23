import { expect, it } from "vitest"
import { inventory, partitionErrors, selection } from "./suite-selection.ts"
import { batchErrors, expectedBatches } from "./suite-registration.ts"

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

it("the registration gate detects repeated groups and removed workers", () => {
  for (const mode of ["fast", "exhaustive"] as const) {
    const expected = expectedBatches(mode)
    expect(batchErrors(mode, expected)).toEqual([])
    const workers = [...new Set(expected.map(({ file }) => file))]
    const first = workers[0]
    const second = workers[1]
    expect(first).toBeDefined()
    expect(second).toBeDefined()
    const missing = expected.filter(({ file }) => file !== first)
    expect(batchErrors(mode, missing).length).toBeGreaterThan(0)
    const duplicate = [...missing, ...expected.filter(({ file }) =>
      file === second).map((batch) => ({ ...batch, file: first ?? "" }))]
    expect(batchErrors(mode, duplicate).length).toBeGreaterThan(0)
  }
})
