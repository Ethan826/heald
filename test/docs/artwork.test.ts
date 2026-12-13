// The README's banner honors GitHub's dark mode through a <picture> whose
// dark source is docs/artwork/the-first-pass-dark.svg. That file must be
// the master, docs/artwork/the-first-pass.svg, with the root element's
// data-theme="light" changed to data-theme="dark" and nothing else.
//
// Counterexamples it must fail: an edit to the master not carried to the
// dark copy, a dark copy left on the light theme, a master that names its
// theme twice. Blind spot: it does not judge the dark palette's contrast.
import { describe, expect, it } from "@effect/vitest"
import { String as Str } from "effect"
import { readFileSync } from "node:fs"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** The artwork directory. */
const artwork = `${process.cwd()}/docs/artwork`

/** The light theme's attribute on the master's root element. */
const lightTheme = `data-theme="light"`

/** The dark theme's attribute on the dark copy's root element. */
const darkTheme = `data-theme="dark"`

/** The text of a file in the artwork directory. */
const textOf = (name: string): string => readFileSync(`${artwork}/${name}`, "utf8")

/** How many times `part` occurs in `whole`. */
const occurrences = (whole: string, part: string): number => Str.split(whole, part).length - 1

describe("the dark copy of the artwork", () => {
  const master = textOf("the-first-pass.svg")
  const dark = textOf("the-first-pass-dark.svg")

  it("starts from a master that names the light theme exactly once", () => {
    expect(occurrences(master, lightTheme)).toBe(1)
  })

  it("is the master with only the theme changed", () => {
    expect(dark).toBe(Str.replace(lightTheme, darkTheme)(master))
  })
})
