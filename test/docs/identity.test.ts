// The probe texts of the identity check (task T02g, ruling C2; review
// mxqen3iy-asz9hj F1, owner ruling R18), checked here without Lean.
//
// Facts:
// - The real probe, as `identity.ts --probe` prints it, gives the argument
//   `(checkRead := true)` exactly once, at the end of the
//   `HealdIdentity.run` call itself, so the comparison with the search
//   receives the very constants the check judges (owner ruling R13).
// - No fixture probe gives it: neither a copy of Laws.lean nor a fixture of
//   generated.txt, written as proofs/check.sh writes it.
// - The rule bites: the real probe with the argument removed, or with it
//   on a line apart from the call, fails it.
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import { commandProbe, fixtureOf, fixtures, generatedFixtures } from "../support/identity.ts"

const checkRead = "(checkRead := true)"
const runCall = "HealdIdentity.run (← Lean.getEnv)"

/** The text of a probe, or a line that fails every rule below, naming why. */
const textOf = (probe: Result.Result<string, string>): string =>
  Result.isSuccess(probe) ? probe.success : `not written: ${probe.failure}`

/** The lines of `text` that call HealdIdentity.run. */
const runLines = (text: string): ReadonlyArray<string> => text.split("\n").filter((line) => line.includes(runCall))

/** Whether `text` gives the argument exactly once, at the end of its one HealdIdentity.run call. */
const argumentOnRun = (text: string): boolean => {
  const calls = runLines(text)
  return text.split(checkRead).length === 2 && calls.length === 1 && calls.every((line) => line.endsWith(` ${checkRead}`))
}

describe("the identity probes (owner ruling R18)", () => {
  const real = textOf(commandProbe(process.cwd(), ""))
  const lawFixtures = Object.keys(fixtures).map((name): readonly [string, string] => [name, textOf(fixtureOf(process.cwd(), name))])
  const listFixtures = Object.keys(generatedFixtures).map((name): readonly [string, string] => [
    name,
    textOf(commandProbe(process.cwd(), `../.tmp/generated-${name}.txt`)),
  ])

  it("the real probe gives the argument once, on the HealdIdentity.run call itself", () => {
    expect(argumentOnRun(real)).toBe(true)
  })

  it.each([...lawFixtures, ...listFixtures])("the fixture probe %s calls HealdIdentity.run once, without the argument", (_name, text) => {
    expect([runLines(text).length, text.split(checkRead).length - 1]).toEqual([1, 0])
  })

  it("covers every fixture", () => {
    expect([lawFixtures.length, listFixtures.length]).toEqual([9, 9])
  })

  it.each([
    ["the argument removed", real.split(` ${checkRead}`).join("")],
    ["the argument on a line apart from the call", real.split(` ${checkRead}`).join("").replace(/\n$/u, `\n-- ${checkRead}\n`)],
    ["the argument given twice", real.replace(checkRead, `${checkRead} ${checkRead}`)],
  ])("refuses the real probe with %s (must-fail)", (_case, text) => {
    expect(argumentOnRun(text)).toBe(false)
  })
})
