// The inventory comparator of the gate's witness (task T02b, ruling C2;
// review findings F4 and mxnha8iq-a9bb1l:F4): it reads only the three
// record shapes the inventory writes, and fails on anything else before
// comparing, even when both inventories hold the same malformed record.
// Sizes and times are decimal strings of whole bytes and nanoseconds.
//
// Facts:
// - Two equal inventories of well-formed records compare equal (the twin).
// - A file record without its size or time, a symlink record whose target
//   is not a string, a record of another type (a socket), an extra
//   element, an empty path and a repeated path each fail with the
//   malformed-record diagnostic, naming the line.
// - A removed, added or changed entry is named.
// - Two file records one nanosecond apart differ; a float of milliseconds
//   would round both to one value.
import { describe, expect, it } from "@effect/vitest"
import { compareInventories } from "../support/witness.ts"

const file = JSON.stringify(["dep/README", "file", "10", "1765700000000500000"])
const directory = JSON.stringify(["dep", "directory"])
const link = JSON.stringify(["dep/docs/link", "symlink", "../README"])
const inventory = `${[directory, file, link].join("\n")}\n`

/** The diagnostic for a malformed line in the inventory taken before the gate. */
const malformed = (line: string): string =>
  `the inventory before the gate: a line that is not a file, directory or symlink record of the permitted shape, or repeats a path: ${line}`

describe("the inventory comparator", () => {
  it("reports no difference between two equal well-formed inventories (the twin)", () => {
    expect(compareInventories(inventory, inventory)).toEqual([])
  })

  it.each([
    { label: "a file record without size or time", line: JSON.stringify(["dep/README", "file"]) },
    { label: "a file record with a negative size", line: JSON.stringify(["dep/README", "file", "-1", "0"]) },
    { label: "a file record with a fractional size", line: JSON.stringify(["dep/README", "file", "1.5", "0"]) },
    { label: "a file record with a numeric time", line: JSON.stringify(["dep/README", "file", "10", 1765700000000.5]) },
    { label: "a file record with a leading zero", line: JSON.stringify(["dep/README", "file", "010", "0"]) },
    { label: "a symlink record with a numeric target", line: JSON.stringify(["dep/docs/link", "symlink", 7]) },
    { label: "a socket record", line: JSON.stringify(["dep/socket", "socket"]) },
    { label: "a directory record with an extra element", line: JSON.stringify(["dep", "directory", 0]) },
    { label: "a record with an empty path", line: JSON.stringify(["", "directory"]) },
    { label: "a line that is not an array", line: JSON.stringify({ path: "dep", type: "directory" }) },
  ])("fails on $label, even when both inventories hold it", ({ line }) => {
    const text = `${line}\n`
    expect(compareInventories(text, text)).toEqual([
      malformed(line),
      malformed(line).replace("the inventory before the gate", "the inventory after the gate"),
    ])
  })

  it("fails on a repeated path", () => {
    const text = `${directory}\n${directory}\n`
    expect(compareInventories(text, text)[0]).toBe(malformed(directory))
  })

  it("names a removed, an added and a changed entry", () => {
    const other = JSON.stringify(["dep/LICENSE", "file", "1", "0"])
    const retargeted = JSON.stringify(["dep/docs/link", "symlink", "../.lake"])
    expect(compareInventories(inventory, `${[directory, other, retargeted].join("\n")}\n`)).toEqual([
      "removed file dep/README",
      "added file dep/LICENSE",
      `changed dep/docs/link: ${link} became ${retargeted}`,
    ])
  })

  it("names a file whose time moved by one nanosecond", () => {
    const later = JSON.stringify(["dep/README", "file", "10", "1765700000000500001"])
    expect(compareInventories(inventory, `${[directory, later, link].join("\n")}\n`)).toEqual([
      `changed dep/README: ${file} became ${later}`,
    ])
  })
})
