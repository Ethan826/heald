import { readFileSync, readdirSync } from "node:fs"
import { Parser } from "commonmark"
import { Result, String } from "effect"
import { proofModules } from "./proofs.ts"

const plans = "docs/plans"
const dossierDirectory = "proofs/heald/dossier"
const witnessFile = /^.*-witnesses\.lean$/u
const inventoryPath = /^docs\/plans\/[A-Za-z0-9_.-]*-witnesses\.lean$/u
const moduleName = /^[A-Za-z][A-Za-z0-9_]*$/u
const positiveCount = /^[1-9][0-9]*$/u
const gateCall = "  examples_stage examples.sh || return 1"
const controlsCheck = '  if [ "$(tail -n 1 "$TMPDIR/controls-stage.log")"'
const fixturesCall = "  examples_gate_fixtures || return 1"

/** The three inventories and the proof gate source. */
export interface ExampleInputs {
  readonly list: string
  readonly files: ReadonlyArray<string>
  readonly dossier: string
  readonly gate: string
}

/** Read the checked inputs relative to the given repository root. */
export const readExampleInputs = (root: string): ExampleInputs => ({
  list: readFileSync(`${root}/${dossierDirectory}/example-files.txt`, "utf8"),
  files: readdirSync(`${root}/${plans}`)
    .filter((name) => witnessFile.test(name))
    .map((name) => `${plans}/${name}`),
  dossier: readFileSync(`${root}/${dossierDirectory}/README.md`, "utf8"),
  gate: readFileSync(`${root}/proofs/check.sh`, "utf8"),
})

/** Check the inventory shape before comparing the two independent sources. */
export const inventoryErrors = (
  inputs: ExampleInputs,
): ReadonlyArray<string> => Result.match(readRows(inputs.list), {
  onFailure: (error) => [error],
  onSuccess: (rows) => compareInventories(inputs, rows),
})

/** Check the stage's placement and the fixture call inside heald_stage. */
export const checkCallErrors = (gate: string): ReadonlyArray<string> => {
  const lines = gate.split("\n")
  return [...stageCallErrors(lines), ...fixtureCallErrors(lines)]
}

const stageCallErrors = (
  lines: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const calls = lines.filter((line) => line === gateCall)
  const controls = lines.findIndex((line) => line.startsWith(controlsCheck))
  const end = lines.indexOf("  fi", controls)
  return calls.length === 1 && controls >= 0 && end >= 0 &&
      lines[end + 1] === gateCall
    ? []
    : ["proof gate must call the examples stage once after controls"]
}

const fixtureCallErrors = (
  lines: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const start = lines.indexOf("heald_stage() {")
  const end = lines.indexOf("}", start + 1)
  const call = lines.indexOf(fixturesCall)
  return start >= 0 && call > start && call < end &&
      call === lines.lastIndexOf(fixturesCall)
    ? []
    : ["heald_stage must call the example gate fixtures once"]
}

interface ExampleRow {
  readonly path: string
  readonly count: bigint
}

const readRows = (list: string): Result.Result<Array<ExampleRow>, string> => {
  if (list === String.empty) return Result.fail("inventory: empty list")
  const lines = list.replace(/\n$/u, String.empty).split("\n")
  const rows: Array<ExampleRow> = []
  const seen = new Set<string>()
  for (const line of lines) {
    const row = readRow(line)
    if (Result.isFailure(row)) return Result.fail(row.failure)
    if (seen.has(row.success.path)) {
      return Result.fail(`inventory: repeated path ${row.success.path}`)
    }
    seen.add(row.success.path)
    rows.push(row.success)
  }
  return Result.succeed(rows)
}

const readRow = (line: string): Result.Result<ExampleRow, string> => {
  const [path, module, count, extra] = line.split(" ")
  if (path === undefined || module === undefined || count === undefined ||
      extra !== undefined || !inventoryPath.test(path) ||
      !moduleName.test(module) || !positiveCount.test(count)) {
    return Result.fail(`inventory: malformed row ${JSON.stringify(line)}`)
  }
  const known = proofModules.some(
    (entry) => entry.module === `Heald.Theorems.${module}`,
  )
  if (!known) {
    return Result.fail(`inventory: unknown module ${module}`)
  }
  return Result.succeed({ path, count: BigInt(count) })
}

const compareInventories = (
  inputs: ExampleInputs,
  rows: ReadonlyArray<ExampleRow>,
): ReadonlyArray<string> => {
  const paths = rows.map((row) => row.path)
  const total = rows.reduce((sum, row) => sum + row.count, 0n)
  const files = rows.length.toString()
  const summary =
    `proofs: examples OK: ${files} files, ${total.toString()} examples`
  const expected = `examples_ok="${summary}"`
  const totals = inputs.gate.split("\n")
    .filter((line) => line.startsWith("examples_ok="))
  return [
    ...setErrors(paths, inputs.files, "folder"),
    ...setErrors(paths, dossierLinks(inputs.dossier), "dossier links"),
    ...(totals.length === 1 && totals[0] === expected
      ? []
      : ["proof gate total differs from the inventory"]),
  ]
}

const setErrors = (
  paths: ReadonlyArray<string>,
  other: ReadonlyArray<string>,
  source: string,
): ReadonlyArray<string> => {
  const actual = new Set(other)
  const expected = new Set(paths)
  const matches = actual.size === expected.size &&
    paths.every((path) => actual.has(path))
  return matches
    ? []
    : [`inventory paths differ from the ${source}`]
}

const dossierLinks = (text: string): ReadonlyArray<string> => {
  const walker = new Parser().parse(text).walker()
  const paths: Array<string> = []
  // The walker visits a finite tree and returns null after its last event.
  for (let event = walker.next(); event !== null; event = walker.next()) {
    const { type, destination } = event.node
    if (!event.entering || type !== "link" || destination === null) continue
    const [, path] =
      /^\.\.\/\.\.\/\.\.\/(docs\/plans\/[^/]+-witnesses\.lean)$/u
        .exec(destination) ?? []
    if (path !== undefined) paths.push(path)
  }
  return paths
}
