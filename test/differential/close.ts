import { Result } from "effect"
import { randomSeed } from "../oracle/families.ts"
import { expectedIds, readUtf8, type Family } from "./inputs.ts"
import { readReceipt, refusalKinds, type Receipt } from "./receipts.ts"

// Counts are independent of the generator and of the lanes' receipts.
const pins = {
  E: [168_510, 4_033, 164_477, 0, 114, 80_598, 0, 40_893, 72_520, 38_335, 660, 129, 69, 152, 459],
  R: [2_000, 139, 1_861, 0, 431, 124, 0, 1_086, 937, 870, 4, 0, 0, 5, 7],
  D: [10_504, 0, 10_504, 10_504, 5_015, 5_027, 0, 0, 0, 0, 0, 0, 0, 0, 0],
}

const readFile = (path: string): Result.Result<ReadonlyArray<Receipt>, string> =>
  Result.flatMap(readUtf8(path), (text) => {
    const lines = text.split("\n")
    if (lines.pop() !== "") return Result.fail(`incomplete receipts: ${path}`)
    return Result.all(lines.map(readReceipt))
  })

const formatId = (id: string | undefined) => id === undefined ? "end of receipts" : JSON.stringify(id)

const requireIds = (family: Family, entries: ReadonlyArray<Receipt>) =>
  Result.flatMap(expectedIds(family), (ids) => {
    const count = Math.max(entries.length, ids.length)
    for (let index = 0; index < count; index += 1) {
      const expected = ids[index]
      const actual = entries[index]?.[0]
      if (expected !== actual) {
        return Result.fail(`${family} ids differ at index ${String(index)}: ` +
          `expected ${formatId(expected)}, got ${formatId(actual)}`)
      }
    }
    return Result.succeed(entries)
  })

const labels = ["Grammars", "Accepted", "Refused", ...refusalKinds]

const countsOf = (entries: ReadonlyArray<Receipt>): ReadonlyArray<number> => {
  const accepted = entries.filter(([, reasons]) => reasons === null).length
  const refusals = refusalKinds.map((kind) =>
    entries.filter(([, reasons]) => reasons?.includes(kind) === true).length)
  return [entries.length, accepted, entries.length - accepted, ...refusals]
}

const pinnedTotals = (family: keyof typeof pins, entries: ReadonlyArray<Receipt>) => {
  const counts = countsOf(entries)
  const table = labels.map((label, index) =>
    `${label}=${String(counts[index])}`).join(", ")
  if (pins[family].some((count, index) => counts[index] !== count)) {
    return Result.fail(`${family} counts differ from the pins: ${table}`)
  }
  return Result.succeed(`${family}: ${table}`)
}

const close = (family: string, paths: ReadonlyArray<string>) => Result.gen(function*() {
  if (family !== "E" && family !== "R" && family !== "D" && family !== "fixture") {
    return yield* Result.fail("expected E, R, D or fixture in the closing step")
  }
  const lanes = yield* Result.all(paths.map(readFile))
  const entries = yield* requireIds(family, lanes.flat())
  if (family === "fixture") {
    const starts = entries.filter(([, reasons]) => reasons?.includes("UndefinedStart") === true)
    if (starts.length !== 1 || starts[0]?.[0] !== "names") {
      return yield* Result.fail("fixture UndefinedStart must occur in names alone")
    }
    return "fixture: all 13 ids in order; UndefinedStart occurs in names alone"
  }
  return yield* pinnedTotals(family, entries)
})

const [family = "", ...paths] = process.argv.slice(2)
if (family === "R") process.stdout.write(`R seed: ${randomSeed}\n`)
const closed = close(family, paths)
if (Result.isFailure(closed)) {
  process.stderr.write(`differential: ${closed.failure}\n`)
  process.exitCode = 1
} else {
  process.stdout.write(`differential: ${closed.success}\n`)
}
