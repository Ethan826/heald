import { Result, Schema } from "effect"
import { t05EWidth, t05RWidth } from "./differential/population.ts"
import { k6RBatches, k6RBatchName } from "./oracle/k6-r-batch-plan.ts"
import { batchName, familySize, ranges, sampleGroups, widths,
} from "./oracle/populations.ts"
import {
  exhaustiveParts, type Command, type ExhaustivePart,
} from "./suite-parts.ts"
import { fileErrors, selection, type Selection } from "./suite-selection.ts"
import { rBatches, rBatchName } from "./oracle/r-batch-plan.ts"

/** A completed batch is identified by its file and exact registered name. */
export interface Registration {
  readonly file: string
  readonly name: string
}

const oracleFile = (name: string) => `test/oracle/${name}.test.ts`
const differential = "test/differential/families.test.ts"

const workers = (name: string, count: number) => Array.from({ length: count },
  (_, group) => oracleFile(`${name}${String(group)}`))

const registrations = (oracle: string, size: number, width: number,
  files: ReadonlyArray<string>): ReadonlyArray<Registration> =>
  ranges(size, width).map(([from, to], index) => ({
    file: files[index % files.length] ?? "",
    name: batchName(oracle, from, to),
  }))

const workerTotals = (oracle: string, files: ReadonlyArray<string>) =>
  files.map((file, worker) => ({
    file, name: `${oracle} totals ${String(worker)}`,
  }))

const sharedBatches = [
  ...registrations("O3 context", 625, 1, [oracleFile("o3-separators")]),
  ...registrations("O3 differential fixture", 24, 1, [oracleFile("o3-reuse")]),
  ...registrations("O3 differential catalog", 6, 1,
    [oracleFile("oracle-catalog")]),
  ...registrations("R corpus", 2_000, 200, [oracleFile("families-r")]),
  { file: oracleFile("families-r"), name: "R corpus totals" },
  ...registrations("R replay", 2_000, 200, [oracleFile("families-r")]),
  { file: oracleFile("families-r"), name: "R replay order and seeds" },
  ...registrations("K4 E", familySize, widths.k4E, [oracleFile("k4")]),
  ...registrations("K4 R", 2_000, widths.k4R, [oracleFile("k4")]),
  { file: oracleFile("k4"), name: "K4 E totals" },
  { file: oracleFile("k4"), name: "K4 R totals" },
  ...registrations("K5 E", familySize, widths.k5E, [oracleFile("k5")]),
  ...registrations("K5 R", 2_000, widths.k5R, [oracleFile("k5")]),
  { file: oracleFile("k5"), name: "K5 E totals" },
  { file: oracleFile("k5"), name: "K5 R totals" },
  ...registrations("K8 E", familySize, widths.k8E, [oracleFile("k8")]),
  ...registrations("K8 R", 2_000, widths.k8R, [oracleFile("k8")]),
  { file: oracleFile("k8"), name: "K8 E totals" },
  { file: oracleFile("k8"), name: "K8 R totals" },
  ...registrations("K14 E", familySize, widths.k14E, [oracleFile("k14")]),
  ...registrations("K14 R", 2_000, widths.k14R, [oracleFile("k14")]),
  { file: oracleFile("k14"), name: "K14 E totals" },
  { file: oracleFile("k14"), name: "K14 R totals" },
  ...registrations("T05 E", 10_914, t05EWidth, [differential]),
  ...registrations("T05 R", 2_000, t05RWidth, [differential]),
  { file: differential, name: "T05 E totals" },
  { file: differential, name: "T05 R totals" },
  ...registrations("K7 E", familySize, widths.k7E, [oracleFile("k7")]),
  ...registrations("K7 R", 2_000, widths.k7R, [oracleFile("k7")]),
  { file: oracleFile("k7"), name: "K7 E totals" },
  { file: oracleFile("k7"), name: "K7 R totals" },
  ...registrations("O4 E", familySize, widths.o4E, [oracleFile("o4")]),
  ...registrations("O4 R", 2_000, widths.o4R, [oracleFile("o4")]),
  ...registrations("O4 rewriting", 10_914, widths.o4Rewriting, [oracleFile("o4")]),
  { file: oracleFile("o4"), name: "O4 E totals" },
  { file: oracleFile("o4"), name: "O4 R totals" },
  { file: oracleFile("o4"), name: "O4 rewriting totals" },
  ...registrations("O3 rehearsal", 100, 20, [oracleFile("o3-rehearsal")]),
]

const o1Workers = ["a", "b", "c", "d"].map((letter) =>
  oracleFile(`o1-${letter}`))
const k10Workers = workers("k10-e", 8)
const o3Workers = workers("o3-e", 8)
const k6EWorkers = workers("k6-e", 4)
const k6RWorkers = workers("k6-r", 4)
const exhaustiveBatches = [
  ...registrations("O1", familySize, widths.o1, o1Workers),
  ...registrations("K10 E", familySize, widths.k10, k10Workers),
  ...registrations("O3", familySize, widths.o3, o3Workers),
  ...registrations("K6 E", familySize, widths.k6E, k6EWorkers),
  ...workerTotals("K6 E", k6EWorkers),
]

/** R5: the required completed batches, with independently pinned sizes. */
export const expectedBatches = (command: Command):
  ReadonlyArray<Registration> => {
  if (command === "node") return sharedBatches
  const sample = workers("sample-", sampleGroups)
  if (command === "fast") return [
    ...registrations("O1", 10_914, widths.o1, sample),
    ...registrations("K10 E", 10_914, widths.k10, sample),
    ...registrations("O3", 10_914, widths.o3, sample),
    ...registrations("O3 differential", 10_914, widths.differential, sample),
    ...registrations("K6 E", 10_914, widths.k6E, sample),
    ...workerTotals("K6 E sample", sample),
    ...k6RBatches.map(batch => ({
      file: oracleFile(`k6-r${String(batch.ordinal % sampleGroups)}`),
      name: k6RBatchName(batch),
    })),
    ...workerTotals("K6 R", k6RWorkers),
    ...rBatches.map((batch) => ({ file: oracleFile("k10-r"),
      name: rBatchName(batch) })),
    ...sharedBatches,
  ]
  if (command === "exhaustive") return exhaustiveBatches
  return batchesIn(selection()[command])
}

/** Recognize population batch registrations and exclude other unit tests. */
export const isBatch = (name: string): boolean =>
  /^(O1|K10 E|K10 R|O3(?: differential(?: fixture| catalog)?| context)?) \[/
    .test(name) || /^(R corpus|R replay) \[/.test(name) ||
  /^(K(?:[45678]|14) [ER]|O3 rehearsal) \[/.test(name) ||
  /^K(?:[4578]|14) [ER] totals$/.test(name) ||
  /^T05 [ER](?: \[| totals$)/.test(name) ||
  /^O4 (?:[ER]|rewriting)(?: \[| totals$)/.test(name) ||
  /^K6 (E(?: sample)?|R) totals [0-3]$/.test(name) ||
  name === "R corpus totals" || name === "R replay order and seeds"

const key = ({ file, name }: Registration): string => `${file}: ${name}`

/**
 * Every expected registration must have passed once, in its own worker.
 * The reporter sees test identities and outcomes. The batches' own id and
 * count assertions establish which comparisons those tests performed.
 */
export const batchErrors = (command: Command,
  completed: ReadonlyArray<Registration>): ReadonlyArray<string> => {
  const missing = new Set(expectedBatches(command).map(key))
  const errors: Array<string> = []
  for (const batch of completed) {
    const name = key(batch)
    if (!missing.delete(name)) errors.push(`unexpected or repeated: ${name}`)
  }
  for (const name of missing) errors.push(`missing: ${name}`)
  return errors
}

const batchesIn = (files: ReadonlyArray<string>) =>
  exhaustiveBatches.filter(({ file }) => files.includes(file))

// The registration workers define membership independently of Vitest's lists.
const assignedFiles = {
  "exhaustive:o3-a": o3Workers.slice(0, 4),
  "exhaustive:o3-b": o3Workers.slice(4),
  "exhaustive:k10-o1": [...k10Workers, ...o1Workers, ...k6EWorkers],
}

/** Check complete exhaustive coverage and the assignment to each part. */
export const partFileErrors = (selected: Selection): ReadonlyArray<string> => {
  const missing = new Set(selected.exhaustive)
  const errors: Array<string> = []
  for (const file of exhaustiveParts.flatMap((part) => selected[part])) {
    if (!selected.exhaustive.includes(file)) {
      errors.push(`non-exhaustive part file: ${file}`)
    } else if (!missing.delete(file)) {
      errors.push(`repeated exhaustive part file: ${file}`)
    }
  }
  for (const file of missing) {
    errors.push(`missing exhaustive part file: ${file}`)
  }
  for (const part of exhaustiveParts) {
    const files = selected[part]
    if (files.length === 0) errors.push(`empty exhaustive part: ${part}`)
    else if (fileErrors(part, assignedFiles[part], files).length > 0) {
      errors.push(`wrong files for ${part}`)
    }
  }
  return errors
}

/** Verify exhaustive batch coverage and independent worker assignments. */
export const partBatchErrors = (parts: Readonly<
  Record<ExhaustivePart, ReadonlyArray<Registration>>
>): ReadonlyArray<string> => {
  const errors = [...batchErrors("exhaustive",
    exhaustiveParts.flatMap((part) => parts[part]))]
  for (const part of exhaustiveParts) {
    const actual = new Set(parts[part].map(key))
    const expected = batchesIn(assignedFiles[part]).map(key)
    if (actual.size === 0) errors.push(`empty batches for ${part}`)
    else if (fileErrors(part, expected, [...actual]).length > 0) {
      errors.push(`wrong batches for ${part}`)
    }
  }
  return errors
}

/** Exact script names and order required of the workflow's matrix input. */
export const ciParts = [
  "check", "test", "test:exhaustive:o3-a", "test:exhaustive:o3-b",
  "test:exhaustive:k10-o1", "proofs",
]

const json = Schema.decodeUnknownResult(Schema.fromJsonString(Schema.Unknown))
const partList = Schema.decodeUnknownResult(Schema.Array(Schema.String))

/** Refuse malformed JSON or any departure from the required matrix. */
export const partListErrors = (source: string): ReadonlyArray<string> => {
  const parsed = json(source)
  if (Result.isFailure(parsed)) return ["CI parts must be valid JSON"]
  const list = partList(parsed.success)
  if (Result.isSuccess(list) && list.success.length === ciParts.length &&
    list.success.every((part, index) => part === ciParts[index])) return []
  return ["CI parts must match the six ordered scripts"]
}

const packageScripts = Schema.decodeUnknownResult(Schema.fromJsonString(
  Schema.Struct({ scripts: Schema.Record(Schema.String, Schema.String) }),
))

const bunSuite = "bun --bun vitest run --config test/suite.config.ts"
const exhaustive = `${bunSuite} --mode exhaustive`

/** Commands pinned independently of the package scripts that execute them. */
export const scripts = {
  verify: "bun run check && bun run test && bun run test:exhaustive"
    + " && bun run proofs",
  check: "tsc --noEmit && bun run lint && bun run lint:rules"
    + " && bun run recursion && bun run tsdoc && bun run prose"
    + " && bun run baseline && bun run setup-failures",
  test: `${bunSuite} && bun run test:node`,
  "test:node": "node node_modules/vitest/vitest.mjs run"
    + " --config test/suite.config.ts --mode node",
  "test:exhaustive": exhaustive,
  "test:exhaustive:o3-a": `${exhaustive}:o3-a`,
  "test:exhaustive:o3-b": `${exhaustive}:o3-b`,
  "test:exhaustive:k10-o1": `${exhaustive}:k10-o1`,
  proofs: "sh proofs/check.sh",
}

/** Refuse missing or changed commands required by CI and local verification. */
export const scriptErrors = (source: string): ReadonlyArray<string> => {
  const parsed = packageScripts(source)
  if (Result.isFailure(parsed)) return ["invalid package.json scripts"]
  return Object.entries(scripts)
    .filter(([name, command]) => parsed.success.scripts[name] !== command)
    .map(([name]) => `incorrect package script: ${name}`)
}
