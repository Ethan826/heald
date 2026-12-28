import { Result } from "effect"
import { agreedAxioms } from "../support/axioms.ts"
import { readUtf8 } from "./inputs.ts"

const names = ["tail", "duplicate"].flatMap((grammar) =>
  ["nullable", "first", "follow", "items"].map((table) => `Runner.Kernel.${grammar}_${table}`))

const probe = ["import Runner.Kernel", ...names.map((name) => `#print axioms ${name}`)]

const permits = (name: string, line: string | undefined): boolean => {
  const prefix = `'${name}'`
  if (line === `${prefix} does not depend on any axioms`) return true
  const dependency = `${prefix} depends on axioms: [`
  if (line === undefined || !line.startsWith(dependency) || !line.endsWith("]")) return false
  return line.slice(dependency.length, -1).split(", ").every((axiom) =>
    agreedAxioms.includes(axiom))
}

const check = (path: string) => Result.gen(function*() {
  const report = yield* readUtf8(path)
  const lines = report.split("\n")
  if (lines.pop() !== "" || lines.length !== names.length) {
    return yield* Result.fail("kernel axioms: expected exactly eight complete entries")
  }
  const problem = names.find((name, index) => !permits(name, lines[index]))
  if (problem !== undefined) {
    return yield* Result.fail(`kernel axioms: unexpected report for ${problem}\n${report}`)
  }
  return "kernel controls: eight theorems within the agreed axioms"
})

const [command, path = ""] = process.argv.slice(2)
if (command === "--probe") {
  process.stdout.write(`${probe.join("\n")}\n`)
} else {
  const verdict = check(path)
  if (Result.isFailure(verdict)) {
    process.stderr.write(`differential: ${verdict.failure}\n`)
    process.exitCode = 1
  } else {
    process.stdout.write(`${verdict.success}\n`)
  }
}
