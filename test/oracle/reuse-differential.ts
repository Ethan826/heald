import { Option } from "effect"
import { assert, expect } from "vitest"
import type { Lowered } from "../../src/domain/Lowered.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { compareViability } from "./o3.ts"
import { viability } from "./viable.ts"

/** Compare every actual O3 query, including its entire continuation (S2). */
export const checkReuse = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
  prefixes: ReadonlyArray<ReadonlyArray<T>>,
  inputs: ReadonlyArray<ReadonlyArray<T>>,
  key: (input: ReadonlyArray<T>) => string,
): void => {
  const answers = new Map<string, Option.Option<ReadonlyArray<T>>>()
  const direct = compareViability(grammar, algebra, prefixes, inputs, key,
    viability, { reuse: false, observe: (prefix, answer) => {
      answers.set(key(prefix), answer)
    } })
  assert(Option.isSome(direct))
  expect(answers.size).toBe(direct.value.prefixes)
  for (const suffixReuse of [false, true]) {
    const seen = new Set<string>()
    const reused = compareViability(grammar, algebra, prefixes, inputs, key,
      viability, { suffixReuse, observe: (prefix, answer) => {
        const name = key(prefix)
        seen.add(name)
        expect(answer).toEqual(answers.get(name))
      } })
    expect(reused).toEqual(direct)
    expect(seen).toEqual(new Set(answers.keys()))
  }
}
