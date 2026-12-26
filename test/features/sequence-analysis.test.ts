import { expect, it, vi } from "vitest"
import type { NodeId, ProductionSymbol } from "../../src/domain/Lowered.ts"
import { seqNullable } from "../../src/features/nullable.ts"
import { seqProductive } from "../../src/features/productive.ts"
import { id, symbol } from "../catalog/expected.ts"
import { algebra, cls } from "../oracle/span-support.ts"

it("sequence helpers distinguish empty sequences and both terminal classes",
  () => {
    const pass = () => true
    expect(seqNullable(pass, [])).toBe(true)
    expect(seqProductive(algebra, pass, [])).toBe(true)
    const nonempty = [{ _tag: "Class", terminalClass: cls("a") }] as const
    const empty = [{ _tag: "Class", terminalClass: cls() }] as const
    expect(seqNullable(pass, nonempty)).toBe(false)
    expect(seqNullable(pass, empty)).toBe(false)
    expect(seqProductive(algebra, pass, nonempty)).toBe(true)
    expect(seqProductive(algebra, pass, empty)).toBe(false)
  })

const nodes = [id("first"), id("middle"), id("last")]
const rhs = nodes.map(symbol)
for (const [position, rejected] of nodes.entries()) {
  it(`sequence helpers stop at the rejected ${rejected.rule} node`, () => {
    const test = vi.fn((node: NodeId) => node !== rejected)
    expect(seqNullable(test, rhs)).toBe(false)
    expect(test.mock.calls.flat()).toEqual(nodes.slice(0, position + 1))
    test.mockClear()
    expect(seqProductive(algebra, test, rhs)).toBe(false)
    expect(test.mock.calls.flat()).toEqual(nodes.slice(0, position + 1))
  })
}

it("both sequence helpers scan 100,000 qualifying symbols", () => {
  const node = symbol(id("S"))
  const input: ReadonlyArray<ProductionSymbol<never>> =
    Array.from({ length: 100_000 }, () => node)
  const test = vi.fn(() => true)
  expect(seqNullable(test, input)).toBe(true)
  expect(test).toHaveBeenCalledTimes(100_000)
  test.mockClear()
  expect(seqProductive(algebra, test, input)).toBe(true)
  expect(test).toHaveBeenCalledTimes(100_000)
})
