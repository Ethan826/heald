// The reference config with the example parameters the fixtures are written
// against. run.sh copies the verified runtime bundle beside this directory.
import { fileURLToPath } from "node:url"
import { buildConfig } from "../bundle/eslint.rules.js"

export default [
  ...buildConfig({
    tsconfigRootDir: fileURLToPath(new URL(".", import.meta.url)),
    layers: {
      domain: [],
      features: ["domain"],
      format: ["domain"],
      runtime: ["domain"],
      program: ["domain", "features", "format", "runtime"],
      facade: ["domain", "features", "format", "program"],
    },
    coreLayers: ["domain", "features", "format"],
    vocabularies: [
      { constant: "Channel", module: "src/domain/channels.ts", names: ["email", "sms"] },
      { constant: "Priority", module: "src/domain/priorities.ts", names: ["low", "normal", "urgent"] },
      { constant: "Kind", module: "src/format/kinds.ts", names: ["result", "failure"] },
      { constant: "Source", module: "src/format/sources.ts", names: ["file", "pipe"] },
      { constant: "Widget", module: "src/domain/identity-vocabulary.ts", names: ["widget"] },
    ],
    aliases: { Array: ["Arr"], Iterable: ["Iter"], Record: ["Rec"], Schema: ["S"] },
    testFiles: ["test/**/*.ts", "tools/fixtures-data/**/*.ts"],
  }),
  {
    files: ["tools/concat-mixed-off.ts"],
    rules: { "@typescript-eslint/restrict-plus-operands": "off" },
  },
]
