// heald's layers, drawn by the decision-core-architecture skill's renderer
// (.claude/skills/decision-core-architecture/diagram/onion.ts, vendored and
// pinned). `bun run diagram` writes docs/diagrams/layers.svg from this spec,
// and test/docs/layers.test.ts requires the committed SVG to equal the
// renderer's output, the import lists to equal the lint layer table in
// eslint.config.js, and each layer to be drawn as planned exactly while its
// directory under src/ is empty.
import { Array as Arr } from "effect"
import {
  type OnionSpec,
  renderOnion,
} from "../../.claude/skills/decision-core-architecture/diagram/onion.ts"

/** heald's layers from the center outward, with what each may import. */
export const spec: OnionSpec = {
  rings: [
    [{ dir: "domain", name: "Domain", note: "grammars", planned: false, imports: Arr.empty() }],
    [
      {
        dir: "format", name: "Format", note: "text",
        planned: false, imports: ["Domain", "Features"],
      },
      { dir: "features", name: "Features", note: "decisions", planned: false, imports: ["Domain"] },
    ],
    [{ dir: "facade", name: "Facade", note: "public API", planned: true, imports: ["Domain", "Features", "Format"] }],
  ],
  caption:
    "Domain holds grammars as data. Features checks, parses and analyzes them. Format turns strings into characters and renders diagnostics, importing only the result types of Features. The facade is the public API and decides nothing. Every import points inward. heald does no input or output, so it has no Runtime or Program layer and no app shell.",
  title:
    "Layers of heald: Domain at the center, then Features and Format, then the facade; imports point inward",
}

/** The SVG for {@link spec}. */
export const render = (): string => renderOnion(spec)
