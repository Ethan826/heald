// House lint rules. The rules themselves are the reference config vendored
// with the effect-v4 skill (.claude/skills/effect-v4/lint/eslint.rules.js,
// pinned by hash in .claude/skills/VENDORED.json); only the parameters below
// belong to this project. Change a rule in the skills repository and
// re-vendor; never edit the vendored copy or switch a rule off in place.
//
// The layer table is provisional: one core layer until the design sets
// heald's layers (docs/backlog.md, "For the design session").
import { fileURLToPath } from "node:url"
import { buildConfig } from "./.claude/skills/effect-v4/lint/eslint.rules.js"

export default buildConfig({
  tsconfigRootDir: fileURLToPath(new URL(".", import.meta.url)),
  layers: {
    core: [],
  },
  coreLayers: ["core"],
  aliases: { Array: ["Arr"], Record: ["Rec"] },
  ignores: [".claude/skills/**", "tools/**", "proofs/**"],
})
