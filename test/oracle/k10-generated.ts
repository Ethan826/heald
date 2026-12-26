import { assert, expect } from "vitest"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { lower } from "../../src/features/lower.ts"
import { buildGrammar } from "./build.ts"
import { derive } from "./derive.ts"
import type { RKind, Token } from "./description.ts"
import type { GeneratedCase } from "./families.ts"
import { compareQuery, distinctIds } from "./k10-compare.ts"
import { prepareSource } from "./source.ts"

/** Counts of all whole-input K10 comparisons (C8, C10). */
export interface Census {
  cases: number
  pairs: number
  finite: number
  tooMany: number
  infinite: number
  nonmembers: number
  outside: number
  sampledMembers: number
}

/** An initially empty batch census. */
export const census = (): Census => ({
  cases: 0, pairs: 0, finite: 0, tooMany: 0, infinite: 0,
  nonmembers: 0, outside: 0, sampledMembers: 0,
})

/**
 * Compare every input of one generated case, reusing the source index
 * and lowered grammar. Every sampled member must be accepted by both
 * interpreters. Distinct-name cases must have distinct lowered ids.
 */
export const compareGenerated = <K extends RKind>(
  generated: GeneratedCase<K>, algebra: KindAlgebra<Token<K>, K>,
  tally: Census,
): void => {
  const source = buildGrammar(generated.grammar, algebra)
  const prepared = prepareSource(algebra, source)
  const lowered = lower(source)
  const distinct = distinctIds(lowered)
  const names = new Set(source.rules.map(([name]) => name))
  assert(names.size === source.rules.length, generated.id)
  assert(distinct, generated.id)
  const eligibility = { idsDistinct: distinct, duplicateNames: false }
  const sampleStart = generated.inputs.length - generated.memberInputs.length
  tally.cases += 1
  for (const [index, input] of generated.inputs.entries()) {
    const oracle = prepared(input)
    const table = derive(algebra, lowered, input)
    const result = compareQuery(oracle, lowered, table, input,
      oracle.start, lowered.start, eligibility)
    tally.pairs += 1
    if (!result.member) tally.nonmembers += 1
    if (result.outcome === "Finite") tally.finite += 1
    if (result.outcome === "Infinite") tally.infinite += 1
    if (result.outcome === "TooMany") tally.tooMany += 1
    if (result.outcome === "DuplicateIds") tally.outside += 1
    if (index >= sampleStart) {
      assert(input === generated.memberInputs[index - sampleStart])
      assert(result.member, `${generated.id}: generated member`)
      tally.sampledMembers += 1
    }
  }
}

/** Assert the accounting partition and format the counts. */
export const checkCensus = (tally: Census): string => {
  expect(tally.finite + tally.tooMany + tally.infinite + tally.outside)
    .toBe(tally.pairs)
  expect(tally.outside).toBe(0)
  return JSON.stringify(tally)
}

/** Assert the accounting partition and print the rehearsal duration. */
export const report = (name: string, tally: Census, started: number): void => {
  process.stdout.write(`K10 ${name}: ${checkCensus(tally)}, `
    + `${String(Date.now() - started)} ms\n`)
}
