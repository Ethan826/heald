import { Option } from "effect"
import { assert, expect, it } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import { derive } from "./derive.ts"
import { compareViability } from "./o3.ts"
import { restrictSpan } from "./span-view.ts"
import { algebra, grammar, pureShape, q, row, word } from "./span-support.ts"
import { abc, a, S, separators } from "./viable-fixtures.ts"
import { viability } from "./viable.ts"
import { natural } from "../catalog/expected.ts"
import { wordsThrough } from "./inputs.ts"
import { checkReuse } from "./reuse-differential.ts"

const key = (input: ReadonlyArray<{ readonly kind: string }>) =>
  input.map((token) => token.kind).join("")

it("the restricted span retains the boundary but excludes later facts", () => {
  const source = grammar(S, row(S, pureShape))
  const full = derive(algebra, source, word("ab"))
  const view = restrictSpan(full, natural(1))
  expect(Object.isFrozen(view)).toBe(true)
  expect(full.has(q(S, 2, 2))).toBe(true)
  expect(view.has(q(S, 2, 2))).toBe(false)
  expect(view.witness(q(S, 2, 2))).toEqual(Option.none())
  expect(view.expansions(q(S, 2, 2))).toEqual([])
  expect(view.has(q(S, 1, 1))).toBe(true)
  expect(view.witness(q(S, 1, 1))).toEqual(full.witness(q(S, 1, 1)))
  expect(view.expansions(q(S, 1, 1))).toEqual(full.expansions(q(S, 1, 1)))
})

it("a reused span supplies the needed fact for ab on abc", () => {
  const full = derive(algebra, abc, word("abc"))
  expect(full.has(q(a, 0, 1))).toBe(true)
  const prefix = word("ab")
  const answer = viability(abc, algebra, prefix,
    restrictSpan(full, natural(2))).node({ node: S, offset: zero })
  expect(answer).toEqual(Option.some(word("c")))
})

it("viability reads the supplied span rather than deriving its own", () => {
  const prefix = word("ab")
  const full = derive(algebra, abc, prefix)
  const truncated = restrictSpan(full, zero)
  const query = { node: S, offset: zero }
  // Deliberately violate the supplied-table precondition to detect reuse.
  expect(full.has(q(a, 0, 1))).toBe(true)
  expect(truncated.has(q(a, 0, 1))).toBe(false)
  expect(viability(abc, algebra, prefix).node(query))
    .toEqual(Option.some(word("c")))
  expect(viability(abc, algebra, prefix, truncated).node(query))
    .toEqual(Option.none())
})

it("O3 routes sparse queries through both reuses with equal witnesses", () => {
  const prefixes = [word("cab"), word("ab"), word("b"), word(""), word("d")]
  const inputs = [word("cab"), word("abc")]
  const direct = new Map<string, unknown>()
  const reused = new Map<string, unknown>()
  let tables = 0
  let directCalls = 0
  let offsets = 0
  let emptySuffix = false
  const reference = compareViability(abc, algebra, prefixes, inputs, key,
    viability, { reuse: false, observe: (prefix, answer) => {
      direct.set(key(prefix), answer)
    } })
  const result = compareViability(abc, algebra, prefixes, inputs, key,
    (source, alg, prefix, table) => {
      if (table !== undefined) tables += 1
      else directCalls += 1
      return viability(source, alg, prefix, table)
    }, { observe: (prefix, answer, offset) => {
      reused.set(key(prefix), answer)
      if (offset > 0) offsets += 1
      if (prefix.length === 0 && offset > 0) emptySuffix = true
    } })
  assert(Option.isSome(reference))
  expect(reused.get("ab")).toEqual(Option.some(word("c")))
  expect(result).toEqual(reference)
  expect(reused).toEqual(direct)
  expect(tables).toBeGreaterThan(0)
  expect(directCalls).toBeGreaterThan(0)
  expect(offsets).toBeGreaterThan(0)
  expect(emptySuffix).toBe(true)
})

for (const [index, [name, source, symbols]] of separators.entries()) {
  it(`O3 differential fixture [${String(index)}, ${String(index + 1)})`, () => {
    const started = Date.now()
    const alphabet = word(symbols)
    checkReuse(source, algebra, wordsThrough(alphabet, natural(4)),
      wordsThrough(alphabet, natural(7)), key)
    process.stdout.write(`O3 differential fixture [${String(index)}, `
      + `${String(index + 1)}): ${name}, ${String(Date.now() - started)} ms\n`)
  }, 60_000)
}
