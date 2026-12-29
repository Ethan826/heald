import { describe, inject, it } from "vitest"

/** The fixture's variants: each changes one thing about the sound run. */
export type Variant =
  "sound" | "skipped" | "todo" | "deleted" | "added" | "renamed"
  | "batch-skipped"

declare module "vitest" {
  interface ProvidedContext {
    readonly variant: Variant
  }
}

const variant = inject("variant")
const body = () => undefined

it("R corpus totals", { skip: variant === "batch-skipped" }, body)
describe("a group", () => {
  it(variant === "renamed" ? "first, renamed" : "first",
    { skip: variant === "skipped" }, body)
  it("twice", body)
  if (variant !== "deleted") it("twice", body)
})
if (variant === "added") it("added", body)
if (variant === "todo") it.todo("later")
