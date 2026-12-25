import { readFileSync } from "node:fs"
import process from "node:process"
import { isMainThread } from "node:worker_threads"
import { expect, it } from "vitest"

const countdown = (remaining: number): number =>
  remaining === 0 ? 0 : countdown(remaining - 1)

it("is not Bun", () => {
  expect(process.versions.bun).toBeUndefined()
})

it("is the pinned version", () => {
  expect(`${process.version.slice(1)}\n`)
    .toBe(readFileSync(".node-version", "utf8"))
})

it("runs in a process of its own", () => {
  expect(isMainThread).toBe(true)
})

it("overflows on a deep tail call", () => {
  expect(countdown(1_000)).toBe(0)
  expect(() => countdown(100_000)).toThrow(RangeError)
})
