import { Effect, Layer, ManagedRuntime, Result } from "effect"
import { laneCases, readRange } from "./inputs.ts"
import { writeCase } from "./wire.ts"

const [family = "", from = "", to = ""] = process.argv.slice(2)
const runtime = ManagedRuntime.make(Layer.empty)
const cases = runtime.runSync(Effect.fromResult(readRange(family, from, to)).pipe(
  Effect.flatMap(laneCases),
  Effect.result,
))
if (Result.isFailure(cases)) {
  process.stderr.write(`differential: ${cases.failure}\n`)
  process.exitCode = 1
} else {
  process.stdout.write(cases.success.map((item) => `${writeCase(item)}\n`).join(""))
}
