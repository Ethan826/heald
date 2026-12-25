import { lstatSync, readdirSync } from "node:fs"
import { Result, Schema } from "effect"

const partModes = Schema.Literals([
  "exhaustive:o3-a", "exhaustive:o3-b", "exhaustive:k10-o1",
])

/** The Vitest modes for the three exhaustive parts. */
export const exhaustiveParts = partModes.literals

/** An exhaustive part runs only its own workers. */
export type ExhaustivePart = typeof partModes.Type

/** The test commands understood by the suite reporter. */
export type Command = "fast" | "exhaustive" | "node" | ExhaustivePart

const modes = Schema.Union([Schema.Literals(["exhaustive", "node"]), partModes])

/** Interpret the Vitest mode, including Vitest's default mode of "test". */
export const commandForMode = (mode: string): Result.Result<Command, string> =>
  mode === "test" ? Result.succeed("fast") : Result.mapError(
    Schema.decodeUnknownResult(modes)(mode),
    () => `unknown Vitest mode: ${mode}`,
  )

/** The complete file lists used by Vitest. */
export interface Selection extends
  Readonly<Record<ExhaustivePart, ReadonlyArray<string>>> {
  readonly fast: ReadonlyArray<string>
  readonly exhaustive: ReadonlyArray<string>
  readonly nodeOnly: ReadonlyArray<string>
  readonly nodeExcluded: ReadonlyArray<string>
  readonly node: ReadonlyArray<string>
}

const oracle = (name: string) => `test/oracle/${name}.test.ts`

// R6: each new test file needs an assignment independent of inventory.
const fastFiles = [
  "test/catalog/catalog.test.ts",
  "test/catalog/fixtures.test.ts",
  "test/catalog/lowering.test.ts",
  "test/catalog/occurrences.test.ts",
  "test/catalog/ownership.test.ts",
  "test/catalog/size.test.ts",
  "test/docs/artwork.test.ts",
  "test/docs/axioms.test.ts",
  "test/docs/boundary-review.test.ts",
  "test/docs/controls.test.ts",
  "test/docs/crosscheck.test.ts",
  "test/docs/examples.test.ts",
  "test/docs/functions.test.ts",
  "test/docs/identity.test.ts",
  "test/docs/layers.test.ts",
  "test/docs/source-comments.test.ts",
  "test/docs/statements.test.ts",
  "test/docs/vendored.test.ts",
  "test/docs/witness.test.ts",
  ...[
    "checked-snapshots", "checked", "cursor", "derived", "diagnostic",
    "grammar", "kinds", "lowered", "natural", "refusal", "rules",
    "snapshots", "stack", "terminal-algebra-values", "terminal-algebra", "tree",
  ].map((name) => `test/domain/${name}.test.ts`),
  "test/format/balanced.test.ts",
  "test/format/chars.test.ts",
  "test/format/class-work.test.ts",
  "test/format/codePoint.test.ts",
  "test/format/codePoints.test.ts",
  "test/format/decode.test.ts",
  "test/format/decoding-work.test.ts",
  "test/format/position.test.ts",
  "test/format/sortedSearch.test.ts",
  "test/oracle/alphabet.test.ts",
  "test/oracle/build-size.test.ts",
  "test/oracle/build.test.ts",
  "test/oracle/contracts.test.ts",
  "test/oracle/derive-evidence.test.ts",
  "test/oracle/derive-expansions.test.ts",
  "test/oracle/derive-language.test.ts",
  "test/oracle/exact-keys.test.ts",
  "test/oracle/exhaustive.test.ts",
  "test/oracle/families-r.test.ts",
  "test/oracle/families.test.ts",
  "test/oracle/inputs.test.ts",
  "test/oracle/k10-catalog.test.ts",
  "test/oracle/k10-r.test.ts",
  "test/oracle/k10-rehearsal.test.ts",
  "test/oracle/k10.test.ts",
  "test/oracle/members.test.ts",
  "test/oracle/o1-rehearsal.test.ts",
  "test/oracle/o3-population.test.ts",
  "test/oracle/o3-rehearsal.test.ts",
  "test/oracle/o3-reuse.test.ts",
  "test/oracle/o3-separators.test.ts",
  "test/oracle/oracle-catalog.test.ts",
  "test/oracle/oracle-frozen.test.ts",
  "test/oracle/productivity.test.ts",
  "test/oracle/r-batch-plan.test.ts",
  "test/oracle/random.test.ts",
  "test/oracle/sample-0.test.ts",
  "test/oracle/sample-1.test.ts",
  "test/oracle/sample-2.test.ts",
  "test/oracle/sample-3.test.ts",
  "test/oracle/sample.test.ts",
  "test/oracle/search-height.test.ts",
  "test/oracle/source-boundaries.test.ts",
  "test/oracle/source-exact-keys.test.ts",
  "test/oracle/source.test.ts",
  "test/oracle/tree-count.test.ts",
  "test/oracle/values.test.ts",
  "test/oracle/viability.test.ts",
  "test/oracle/viable-boundaries.test.ts",
  "test/suite-gates.test.ts",
]

/** The exhaustive workers, deliberately named so removal is detectable. */
export const exhaustiveFiles = [
  ...["a", "b", "c", "d"].map((letter) => oracle(`o1-${letter}`)),
  ...Array.from({ length: 8 }, (_, index) => oracle(`k10-e${String(index)}`)),
  ...Array.from({ length: 8 }, (_, index) => oracle(`o3-e${String(index)}`)),
]

const partFiles = {
  "exhaustive:o3-a": ["o3-e0", "o3-e1", "o3-e2", "o3-e3"].map(oracle),
  "exhaustive:o3-b": ["o3-e4", "o3-e5", "o3-e6", "o3-e7"].map(oracle),
  "exhaustive:k10-o1": [
    "k10-e0", "k10-e1", "k10-e2", "k10-e3", "k10-e4", "k10-e5",
    "k10-e6", "k10-e7", "o1-a", "o1-b", "o1-c", "o1-d",
  ].map(oracle),
}

const nodeOnlyFiles = ["test/node/runtime.test.ts"]

// Node runs the fast tests except the five population workers.
const nodeExcludedFiles = [
  oracle("sample-0"), oracle("sample-1"), oracle("sample-2"),
  oracle("sample-3"), oracle("k10-r"),
]

/**
 * Walk regular files recursively, independently of Vitest's glob, so the
 * partition check has its own file inventory. The `include` predicate
 * selects test files by default.
 */
export const inventory = (
  directory: string,
  include = (path: string) => path.endsWith(".test.ts"),
): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    const path = `${directory}/${entry}`
    const stats = lstatSync(path)
    if (stats.isDirectory()) return inventory(path, include)
    return stats.isFile() && include(path) ? [path] : []
  })

/** The commands consume this partition and its Node exclusions. */
export const selection = (): Selection => ({
  ...partFiles,
  fast: fastFiles,
  exhaustive: exhaustiveFiles,
  nodeOnly: nodeOnlyFiles,
  nodeExcluded: nodeExcludedFiles,
  node: [
    ...fastFiles.filter((file) => !nodeExcludedFiles.includes(file)),
    ...nodeOnlyFiles,
  ],
})

const namedFast = [oracle("sample-0"), oracle("sample-1"), oracle("sample-2"),
  oracle("sample-3"), oracle("sample"), oracle("o3-reuse"), oracle("k10-r"),
  oracle("o1-rehearsal"), oracle("k10-rehearsal"), oracle("o3-rehearsal"),
  oracle("oracle-catalog"), oracle("k10-catalog"), oracle("o3-separators"),
  oracle("families-r"), "test/suite-gates.test.ts"]

const namedExhaustive = ["o1-a", "o1-b", "o1-c", "o1-d", "k10-e0",
  "k10-e1", "k10-e2", "k10-e3", "k10-e4", "k10-e5", "k10-e6", "k10-e7",
  "o3-e0", "o3-e1", "o3-e2", "o3-e3", "o3-e4", "o3-e5", "o3-e6", "o3-e7",
].map(oracle)

const namedNode = [
  "test/format/position.test.ts", "test/format/chars.test.ts",
  "test/catalog/size.test.ts", "test/domain/stack.test.ts",
]

/** Compare file identities in both directions, including repeated files. */
export const fileErrors = (label: string, expected: ReadonlyArray<string>,
  actual: ReadonlyArray<string>): ReadonlyArray<string> => {
  const missing = new Set(expected)
  const errors: Array<string> = []
  for (const file of actual) {
    if (!missing.delete(file)) {
      errors.push(`unexpected or repeated ${label}: ${file}`)
    }
  }
  for (const file of missing) errors.push(`missing ${label}: ${file}`)
  return errors
}

/**
 * Report omissions, overlaps, stale paths and named misassignments.
 * This checks the configured partition of regular test files under test/.
 * The reporter checks which modules and population batches ran.
 */
export const partitionErrors = (files: ReadonlyArray<string>,
  { fast, exhaustive, nodeOnly, nodeExcluded, node }: Selection):
  ReadonlyArray<string> => {
  const errors: Array<string> = []
  if (files.length < 93) errors.push("inventory below 93 test files")
  const lists = [
    { name: "fast", list: fast },
    { name: "exhaustive", list: exhaustive },
    { name: "node-only", list: nodeOnly },
  ]
  for (const file of files) {
    const assignments = lists.filter(({ list }) => list.includes(file))
    if (assignments.length === 0) errors.push(`unassigned: ${file}`)
    if (assignments.length > 1) errors.push(`overlap: ${file}`)
  }
  for (const { name, list } of lists) {
    if (new Set(list).size !== list.length) errors.push(`duplicate: ${name}`)
    for (const file of list) {
      if (!files.includes(file)) errors.push(`missing file: ${file}`)
    }
  }
  for (const file of namedFast) {
    if (!fast.includes(file)) errors.push(`named fast: ${file}`)
  }
  for (const file of namedExhaustive) {
    if (!exhaustive.includes(file)) errors.push(`named exhaustive: ${file}`)
  }
  errors.push(...fileErrors("node exclusion", [
    oracle("sample-0"), oracle("sample-1"), oracle("sample-2"),
    oracle("sample-3"), oracle("k10-r"),
  ], nodeExcluded))
  errors.push(...fileErrors("node-only file",
    ["test/node/runtime.test.ts"], nodeOnly))

  const expectedNode = new Set(nodeOnly)
  for (const file of fast) {
    if (!nodeExcluded.includes(file)) expectedNode.add(file)
  }
  errors.push(...fileErrors("node file", [...expectedNode], node))
  for (const file of namedNode) {
    if (!node.includes(file)) errors.push(`named node: ${file}`)
  }
  return errors
}
