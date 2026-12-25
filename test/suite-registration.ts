import { batchName, familySize, ranges, sampleGroups, widths,
} from "./oracle/populations.ts"
import type { Command } from "./suite-selection.ts"
import { rBatches, rBatchName } from "./oracle/r-batch-plan.ts"

/** A completed batch is identified by its file and exact registered name. */
export interface Registration {
  readonly file: string
  readonly name: string
}

const oracleFile = (name: string) => `test/oracle/${name}.test.ts`

const workers = (name: string, count: number) => Array.from({ length: count },
  (_, group) => oracleFile(`${name}${String(group)}`))

const registrations = (oracle: string, size: number, width: number,
  files: ReadonlyArray<string>): ReadonlyArray<Registration> =>
  ranges(size, width).map(([from, to], index) => ({
    file: files[index % files.length] ?? "",
    name: batchName(oracle, from, to),
  }))

const sharedBatches = [
  ...registrations("O3 context", 625, 1, [oracleFile("o3-separators")]),
  ...registrations("O3 differential fixture", 24, 1, [oracleFile("o3-reuse")]),
  ...registrations("O3 differential catalog", 6, 1,
    [oracleFile("oracle-catalog")]),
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
    ...rBatches.map((batch) => ({ file: oracleFile("k10-r"),
      name: rBatchName(batch) })),
    ...sharedBatches,
  ]
  return [
    ...registrations("O1", familySize, widths.o1,
      ["a", "b", "c", "d"].map((letter) => oracleFile(`o1-${letter}`))),
    ...registrations("K10 E", familySize, widths.k10, workers("k10-e", 8)),
    ...registrations("O3", familySize, widths.o3, workers("o3-e", 8)),
  ]
}

/** Recognize population batch registrations and exclude other unit tests. */
export const isBatch = (name: string): boolean =>
  /^(O1|K10 E|K10 R|O3|O3 differential(?: fixture| catalog)?|O3 context) \[/
    .test(name)

const key = ({ file, name }: Registration): string => `${file}: ${name}`

/**
 * Every expected registration must have passed once, in its own worker.
 * The reporter sees test identities and outcomes. The batches' own id and
 * count assertions establish which comparisons those tests performed.
 */
export const batchErrors = (command: Command,
  completed: ReadonlyArray<Registration>,
  files?: ReadonlyArray<string>): ReadonlyArray<string> => {
  const missing = new Set(expectedBatches(command).filter(({ file }) =>
    files === undefined || files.includes(file)).map(key))
  const errors: Array<string> = []
  for (const batch of completed) {
    const name = key(batch)
    if (!missing.delete(name)) errors.push(`unexpected or repeated: ${name}`)
  }
  for (const name of missing) errors.push(`missing: ${name}`)
  return errors
}
