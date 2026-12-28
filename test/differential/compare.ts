import { Effect, Layer, ManagedRuntime, Result } from "effect"
import { zero } from "../../src/domain/Natural.ts"
import { kinds } from "../../src/domain/TerminalAlgebra.ts"
import { eAlgebra, type AlphabetResult } from "../oracle/alphabet.ts"
import type { RKind, Token } from "../oracle/description.ts"
import { difference } from "./difference.ts"
import {
  eCases, familyLengths, fixtureLines, laneCases, readRange, readUtf8, type LaneRange,
} from "./inputs.ts"
import { receiptOf, type Receipt } from "./receipts.ts"
import { buildResult } from "./result.ts"
import { writeCase, writeResult, type CaseLine } from "./wire.ts"

const samples: Record<RKind, Token<RKind>> = {
  a: { kind: "a", payload: zero }, b: { kind: "b", payload: zero },
  c: { kind: "c", payload: zero }, d: { kind: "d", payload: zero },
}

const alphabet = (item: CaseLine) => kinds({
  kinds: item.kinds, samples, kindOf: (token: Token<RKind>) => token.kind,
})

const expected = <K extends RKind>(item: CaseLine<K>, built: AlphabetResult<K>) =>
  Result.gen(function*() {
    const algebra = yield* Result.mapError(built, (error) => `${item.id}: ${JSON.stringify(error)}`)
    return yield* Result.mapError(buildResult(item.id, item.grammar, algebra),
      (error) => `${item.id}: ${JSON.stringify(error)}`)
  })

const mismatch = (item: CaseLine, left: string, right: string, baseline: string, subject: string) =>
  `line differs at ${difference(left, right)} for ${item.id}\n` +
  `case: ${writeCase(item)}\n${baseline}: ${left}\n${subject}: ${right}`

const pinnedResults = ({ family, from, to }: LaneRange) => {
  if (family === "fixture" || family === "escape") {
    const name = family === "fixture" ? "results" : "escape-result"
    return Result.map(fixtureLines(name, familyLengths[family]),
      (lines) => lines.slice(from, to))
  }
  return Result.succeed(undefined)
}

const compareLine = <K extends RKind>(
  item: CaseLine<K>, algebra: AlphabetResult<K>, actual: string, pin: string | undefined,
):
  Result.Result<Receipt, string> => Result.gen(function*() {
  const result = yield* expected(item, algebra)
  const text = writeResult(item.kinds, result)
  if (pin !== undefined && text !== pin) {
    return yield* Result.fail(mismatch(item, pin, text, "fixture", "TypeScript"))
  }
  if (text !== actual) return yield* Result.fail(mismatch(item, text, actual, "TypeScript", "Lean"))
  return receiptOf(result)
})

const compareLines = <K extends RKind>(
  range: LaneRange, cases: ReadonlyArray<CaseLine<K>>,
  algebra: (item: CaseLine<K>) => AlphabetResult<K>, path: string,
):
  Result.Result<ReadonlyArray<Receipt>, string> => Result.gen(function*() {
  if (cases.length !== range.to - range.from) {
    return yield* Result.fail("generator returned the wrong number of cases")
  }
  const pinned = yield* pinnedResults(range)
  const text = yield* readUtf8(path)
  const lines = text.split("\n")
  const trailing = lines.pop()
  const count = cases.length
  if (lines.length < count) {
    return yield* Result.fail(`too few lines: expected ${String(count)}, got ${String(lines.length)} complete lines`)
  }
  if (lines.length > count || trailing !== "") {
    return yield* Result.fail("too many lines")
  }
  const receipts: Array<Receipt> = []
  for (const [index, item] of cases.entries()) {
    const line = lines[index]
    if (line === undefined) return yield* Result.fail(`too few lines, missing ${item.id}`)
    if (line === "") return yield* Result.fail(`empty line for ${item.id}`)
    receipts.push(yield* compareLine(item, algebra(item), line, pinned?.[index]))
  }
  return receipts
})

const [family = "", from = "", to = "", path = "", status = ""] = process.argv.slice(2)
const runtime = ManagedRuntime.make(Layer.empty)
const compared = runtime.runSync(Effect.result(Effect.gen(function*() {
  if (status !== "0") return yield* Effect.fail(`runner exited with status ${status}`)
  const range = yield* Effect.fromResult(readRange(family, from, to))
  if (range.family === "E" || range.family === "D") {
    const cases = yield* Effect.fromResult(eCases(range.family, range.from, range.to))
    return yield* Effect.fromResult(compareLines(range, cases, () => eAlgebra, path))
  }
  const cases = yield* laneCases(range)
  return yield* Effect.fromResult(compareLines(range, cases, alphabet, path))
})))
if (Result.isFailure(compared)) {
  process.stderr.write(`differential: ${compared.failure}\n`)
  process.exitCode = 1
} else {
  process.stdout.write(compared.success.map((entry) => `${JSON.stringify(entry)}\n`).join(""))
}
