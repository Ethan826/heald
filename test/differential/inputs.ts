import { readFileSync } from "node:fs"
import { Effect, Iterable, Result, Schema } from "effect"
import { TextDecoder } from "node:util"
import { rKinds } from "../oracle/alphabet.ts"
import type { EKind, GrammarDescription } from "../oracle/description.ts"
import { familyE, familyR, randomSeed, type GeneratedCase } from "../oracle/families.ts"
import { familyOrdinals, familySize, idOf, pool, sampleOrdinals } from "../oracle/populations.ts"
import { readCase, type CaseLine } from "./wire.ts"

const directory = "test/differential/fixtures"
const Family = Schema.Literals(["E", "R", "D", "fixture", "escape", "deep"])

export type Family = typeof Family.Type

const decodeFamily = Schema.decodeUnknownResult(Family)
const duplicateOrdinals = sampleOrdinals.filter((ordinal) => ordinal >= pool)

export const familyLengths: Readonly<Record<Family, number>> = {
  E: familySize, R: 2_000, D: duplicateOrdinals.length, fixture: 13, escape: 1, deep: 1,
}

export interface LaneRange {
  readonly family: Family
  readonly from: number
  readonly to: number
}

const isNatural = (value: string) =>
  /^(?:0|[1-9][0-9]*)$/u.test(value) && Number.isSafeInteger(Number(value))

export const readRange = (family: string, from: string, to: string):
  Result.Result<LaneRange, string> => {
  const parsed = decodeFamily(family)
  if (Result.isFailure(parsed) || !isNatural(from) || !isNatural(to)) {
    return Result.fail("expected a family and a half-open natural-number range")
  }
  const start = Number(from)
  const end = Number(to)
  if (start >= end || end > familyLengths[parsed.success]) {
    return Result.fail(`invalid range for ${parsed.success}: [${from}, ${to})`)
  }
  return Result.succeed({ family: parsed.success, from: start, to: end })
}

export const readUtf8 = (path: string): Result.Result<string, string> =>
  Result.try({
    try: () => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(readFileSync(path)),
    catch: (cause) => `cannot read ${path} as UTF-8: ${String(cause)}`,
  })

export const fixtureLines = (name: string, count: number):
  Result.Result<ReadonlyArray<string>, string> => Result.flatMap(
  readUtf8(`${directory}/${name}.jsonl`),
  (text) => {
    const lines = text.split("\n")
    if (lines.pop() !== "" || lines.length !== count || lines.includes("")) {
      return Result.fail(`expected ${String(count)} complete lines in fixture ${name}`)
    }
    return Result.succeed(lines)
  },
)

const fixtures = (family: "fixture" | "escape") => Result.flatMap(
  fixtureLines(family === "fixture" ? "cases" : "escape-case", familyLengths[family]),
  (lines) => Result.all(lines.map((line) => Result.mapError(readCase(line),
    (error) => `fixture case refused: ${JSON.stringify(error)}\n${line}`))),
)

const deepCase = (): CaseLine => {
  const ruleCount = 300
  const rules = Array.from({ length: ruleCount }, (_, index):
    GrammarDescription<EKind>["rules"][number] => [
    String(index), index + 1 === ruleCount ? { _tag: "Pure", value: { _tag: "Null" } } :
      { _tag: "Ref", owner: 0, name: String(index + 1) },
  ])
  return { id: "deep", kinds: rKinds, grammar: { owner: 0, rules, start: "0" } }
}

const duplicate = ({ id, kinds, grammar }: GeneratedCase<EKind>):
  Result.Result<CaseLine<EKind>, string> => {
  const [first, second] = grammar.rules
  if (first === undefined || second === undefined || grammar.rules.length !== 2) {
    return Result.fail(`D:${id} requires two rules`)
  }
  return Result.succeed({
    id: `D:${id}`, kinds,
    grammar: { ...grammar, rules: [first, [first[0], second[1]]] },
  })
}

const duplicates = (from: number, to: number) => {
  const selected = new Set(duplicateOrdinals.slice(from, to))
  const candidates = Iterable.filter(familyE(), (_, ordinal) => selected.has(ordinal))
  return Result.all(Array.from(candidates, duplicate))
}

export const eCases = (family: "E" | "D", from: number, to: number):
  Result.Result<ReadonlyArray<CaseLine<EKind>>, string> =>
  family === "E"
    ? Result.succeed(Array.from(Iterable.take(Iterable.drop(familyE(), from), to - from)))
    : duplicates(from, to)

export const laneCases = ({ family, from, to }: LaneRange):
  Effect.Effect<ReadonlyArray<CaseLine>, string> => {
  switch (family) {
    case "E":
    case "D": return Effect.fromResult(eCases(family, from, to))
    case "R": return Effect.all(
      Array.from(Iterable.take(Iterable.drop(familyR(randomSeed), from), to - from)),
    )
    case "fixture":
    case "escape": return Effect.fromResult(
      Result.map(fixtures(family), (cases) => cases.slice(from, to)),
    )
    case "deep": return Effect.succeed([deepCase()])
  }
}

// The closing step never constructs its expected IDs from the lane plan.
export const expectedIds = (family: Family): Result.Result<ReadonlyArray<string>, string> => {
  switch (family) {
    case "E": return Result.succeed(familyOrdinals.map(idOf))
    case "R": return Result.succeed(Array.from({ length: familyLengths.R }, (_, index) =>
      `R:${String(randomSeed.length)}:${randomSeed}:${String(index)}`))
    case "D": return Result.succeed(duplicateOrdinals.map((ordinal) => `D:${idOf(ordinal)}`))
    case "fixture":
    case "escape": return Result.map(fixtures(family), (cases) => cases.map(({ id }) => id))
    case "deep": return Result.succeed(["deep"])
  }
}
