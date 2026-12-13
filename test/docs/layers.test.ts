// The README's layer drawing (docs/diagrams/layers.svg) is generated from
// docs/diagrams/layers.ts by the decision-core-architecture skill's renderer.
// These tests fail when:
//
// - the committed SVG differs from the renderer's output (a stale or
//   hand-edited drawing; regenerate with `bun run diagram`);
// - the drawing's import lists differ from the lint layer table in
//   eslint.layers.json (a drawing that disagrees with the rules);
// - a layer is drawn as planned while src/<dir> holds files, or as built
//   while it holds none;
// - a directory under src/ is not a layer;
// - the SVG loses its dark-mode colors or gains a background.
//
// Blind spot: it cannot tell whether a note or the caption is accurate.
import { describe, expect, it } from "@effect/vitest"
import { Array as Arr, Order as Ord, Record as Rec } from "effect"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { layerTable } from "../../.claude/skills/decision-core-architecture/diagram/onion.ts"
import { render, spec } from "../../docs/diagrams/layers.ts"
import linted from "../../eslint.layers.json"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** The repository root. */
const root = process.cwd()

/** The source directory the layer table governs. */
const source = `${root}/src`

/** Every layer in the drawing. */
const drawn = Arr.flatten(spec.rings)

/** A list in a stable order, for comparison. */
const sorted = (items: ReadonlyArray<string>): ReadonlyArray<string> => Arr.sort(items, Ord.String)

/** Whether src/<dir> exists and holds at least one entry. */
const hasCode = (dir: string): boolean =>
  existsSync(`${source}/${dir}`) && Arr.isReadonlyArrayNonEmpty(readdirSync(`${source}/${dir}`))

describe("the layer drawing", () => {
  const committed = readFileSync(`${root}/docs/diagrams/layers.svg`, "utf8")

  it("is the renderer's output, byte for byte", () => {
    expect(committed).toBe(render())
  })

  it("lists the same imports per layer as the lint layer table", () => {
    expect(Rec.map(layerTable(spec), sorted)).toEqual(Rec.map(linted, sorted))
  })

  it("draws a layer as planned exactly while its directory holds no code", () => {
    expect(Arr.map(drawn, (layer) => [layer.dir, layer.planned])).toEqual(
      Arr.map(drawn, (layer) => [layer.dir, !hasCode(layer.dir)]),
    )
  })

  it("covers every directory under src/", () => {
    const directories = existsSync(source) ? readdirSync(source) : []
    expect(Arr.difference(directories, Arr.map(drawn, (layer) => layer.dir))).toEqual([])
  })

  it("keeps its dark-mode colors and has no background", () => {
    expect(committed).toContain("@media (prefers-color-scheme: dark)")
    expect(committed).not.toContain("<rect")
  })
})
