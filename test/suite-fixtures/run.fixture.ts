import { describe, expect, inject, it } from "vitest"

declare module "vitest" {
  interface ProvidedContext {
    readonly runFault: string
  }
}

const fault = inject("runFault")
const pass = () => { expect(true).toBe(true) }
const batch = "R corpus [0, 1)"

it("still runs", pass)
describe("group", () => {
  if (fault === "skipped") it.skip("ordinary", pass)
  else if (fault === "todo") it.todo("ordinary")
  else if (fault === "renamed") it("renamed", pass)
  else if (fault === "fails") it("ordinary", () => { expect(1).toBe(2) })
  else if (fault !== "deleted") it("ordinary", pass)
  if (fault === "repeated") it("ordinary", pass)
  if (fault === "added") it("added", pass)
})

describe("batches", () => {
  if (fault === "batch skipped") it.skip(batch, pass)
  else if (fault !== "batch missing") it(batch, pass)
  if (fault === "batch unexpected") it("R corpus [1, 2)", pass)
})
