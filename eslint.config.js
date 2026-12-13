// House lint rules. The rules themselves are the reference config vendored
// with the effect-v4 skill (.claude/skills/effect-v4/lint/eslint.rules.js,
// pinned by hash in .claude/skills/VENDORED.json); only the parameters below
// belong to this project. Change a rule in the skills repository and
// re-vendor; never edit the vendored copy or switch a rule off in place.
//
// The layer table follows decision-core-architecture as the owner approved
// it on 2026-12-13. docs/diagrams/layers.ts draws it, and
// test/docs/layers.test.ts fails if the drawing and this table differ.
// The table itself is eslint.layers.json, so the test can read it too.
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { buildConfig } from "./.claude/skills/effect-v4/lint/eslint.rules.js"

/** Each layer under src/ and the layers it may import. */
const layers = JSON.parse(readFileSync(new URL("./eslint.layers.json", import.meta.url), "utf8"))

export default buildConfig({
  tsconfigRootDir: fileURLToPath(new URL(".", import.meta.url)),
  layers,
  coreLayers: ["domain", "features", "format"],
  aliases: { Array: ["Arr"], Record: ["Rec"] },
  ignores: [".claude/skills/**", "tools/**", "proofs/**"],
})
