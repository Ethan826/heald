import { describe, expect, it } from "vitest"
import {
  checkCallErrors, inventoryErrors, readExampleInputs,
} from "../support/example-files.ts"

const inputs = () => readExampleInputs(process.cwd())

describe("dossier example files", () => {
  it("agrees with the folder, the dossier links, and the gate total", () => {
    expect(inventoryErrors(inputs())).toEqual([])
  })

  it.each(["empty", "repeated", "two fields", "unknown module", "zero"])(
    "rejects an inventory that is %s",
    (fault) => {
      const clean = inputs()
      const first = clean.list.split("\n")[0] ?? ""
      const variants = new Map([
        ["empty", ""],
        ["repeated", clean.list + first + "\n"],
        ["two fields", clean.list.replace(/ Tables \d+/u, " Tables")],
        ["unknown module", clean.list.replace(" Tables ", " Unknown ")],
        ["zero", clean.list.replace(/ Tables \d+/u, " Tables 0")],
      ])
      const list = variants.get(fault) ?? clean.list
      expect(inventoryErrors({ ...clean, list })[0]).toMatch(/^inventory:/u)
      expect(inventoryErrors(clean)).toEqual([])
    },
  )

  it("rejects a listed file removed from the inventory", () => {
    const clean = inputs()
    const list = clean.list.split("\n").slice(1).join("\n")
    expect(inventoryErrors({ ...clean, list })).toContain(
      "inventory paths differ from the folder",
    )
    expect(inventoryErrors(clean)).toEqual([])
  })

  it("rejects an unlisted file in the folder", () => {
    const clean = inputs()
    const files = [...clean.files, "docs/plans/unlisted-witnesses.lean"]
    expect(inventoryErrors({ ...clean, files })).toContain(
      "inventory paths differ from the folder",
    )
    expect(inventoryErrors(clean)).toEqual([])
  })

  it.each(["removed", "retargeted", "commented", "quoted"])(
    "rejects a dossier link that is %s",
    (fault) => {
      const clean = inputs()
      const link = /\[`docs\/plans\/[^\n]+?-witnesses\.lean`\]\([^)]+\)/u
      const variants = new Map([
        ["removed", () => ""],
        ["retargeted", (text: string) =>
          text.replace(
            /\(.*\)$/u, "(../../../docs/plans/other-witnesses.lean)",
          )],
        ["commented", (text: string) => `<!-- ${text} -->`],
        ["quoted", (text: string) => `\`\` ${text} \`\``],
      ])
      const change = variants.get(fault) ?? ((text: string) => text)
      const dossier = clean.dossier.replace(link, change)
      expect(inventoryErrors({ ...clean, dossier })).toContain(
        "inventory paths differ from the dossier links",
      )
      expect(inventoryErrors(clean)).toEqual([])
    },
  )

  it("rejects a gate total that differs from the inventory", () => {
    const clean = inputs()
    const gate =
      clean.gate.replace("5 files, 85 examples", "5 files, 84 examples")
    expect(inventoryErrors({ ...clean, gate })).toContain(
      "proof gate total differs from the inventory",
    )
    expect(inventoryErrors(clean)).toEqual([])
  })

  // This compares shell source text. The shell fixtures exercise the function.
  it("requires one call of the example gate after the controls stage", () => {
    const { gate } = inputs()
    const call = "  examples_stage examples.sh || return 1"
    expect(checkCallErrors(gate)).toEqual([])
    expect(checkCallErrors(gate.replace(call, ""))).toHaveLength(1)
    const repeated = gate.replace(call, `${call}\n${call}`)
    expect(checkCallErrors(repeated)).toHaveLength(1)
  })

  it("rejects omission of the example gate fixtures from heald_stage", () => {
    const { gate } = inputs()
    const call = "  examples_gate_fixtures || return 1"
    expect(checkCallErrors(gate.replace(call, ""))).toEqual([
      "heald_stage must call the example gate fixtures once",
    ])
    expect(checkCallErrors(gate)).toEqual([])
  })

  it("rejects a repeated call of the example gate fixtures", () => {
    const { gate } = inputs()
    const call = "  examples_gate_fixtures || return 1"
    const repeated = gate.replace(call, `${call}\n${call}`)
    expect(checkCallErrors(repeated)).toEqual([
      "heald_stage must call the example gate fixtures once",
    ])
    expect(checkCallErrors(gate)).toEqual([])
  })
})
