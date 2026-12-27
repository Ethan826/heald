import { Option, Predicate } from "effect"
import { assert, expect } from "vitest"
import { indexTable } from "../../src/domain/Checked.ts"
import { shapeProductions, type Lowered, type Production } from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { Lookahead, Lookaheads, Refusal } from "../../src/domain/Refusal.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { factorHint } from "../../src/features/factorHint.ts"
import { nullableTable } from "../../src/features/nullable.ts"
import { contextOracle } from "./context.ts"
import { derive } from "./derive.ts"
import { syntacticFirst } from "./first-evidence.ts"
import { reachabilityKey } from "./reachability.ts"
import { countStep } from "./work.ts"

type Conflict<T, C> = Extract<Refusal<T, C>, { _tag: "Conflict" }>
const key = <C>(node: Production<C>["node"], left: number, right: number) =>
  `${reachabilityKey(node)} (${String(left)},${String(right)})`

const shares = <T, C>(
  algebra: TerminalAlgebra<T, C>, shared: Lookaheads<C>, lookahead: Lookahead<T>,
) => Predicate.isTagged(lookahead, "Token")
  ? algebra.member(shared.terminalClass, lookahead.token) : shared.endOfInput

/** Compare all possible pairs with the context oracle and validate the evidence. */
export const compareConflicts = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, form: Lowered<C>,
  alphabet: ReadonlyArray<T>, productive: boolean, actual: ReadonlyArray<Refusal<T, C>>,
) => {
  const counts = {
    pairs: 0, questions: 0, shared: 0, conflicts: 0,
    firstFirst: 0, firstFollow: 0, followFollow: 0, hints: 0, endWitness: 0,
  }
  const oracle = contextOracle(algebra, form)
  const empty = derive(algebra, form, [])
  const first = syntacticFirst(algebra, form, alphabet)
  const nullable = indexTable(false, nullableTable(form))
  const lookaheads: ReadonlyArray<Lookahead<T>> = [
    ...alphabet.map((token): Lookahead<T> => ({ _tag: "Token", token })),
    { _tag: "EndOfInput" },
  ]
  const observed = new Map<string, Conflict<T, C>>()
  for (const fault of actual) {
    assert(Predicate.isTagged(fault, "Conflict"), `${name} expected a conflict`)
    const pair = key(fault.node, fault.left, fault.right)
    assert(fault.left < fault.right, `${name} ${pair} expected left below right`)
    assert(!observed.has(pair), `${name} ${pair} expected a single conflict`)
    observed.set(pair, fault)
  }
  const expectedOrder: Array<string> = []
  for (const { id, shape } of form.nodes) {
    const alternatives = shapeProductions(id, shape)
    for (const left of alternatives) {
      for (const right of alternatives) {
        if (left.index >= right.index) continue
        counts.pairs += 1
        const pair = key(id, left.index, right.index)
        const fault = observed.get(pair)
        const label = `${name} ${pair}`
        for (const next of lookaheads) {
          countStep()
          counts.questions += 1
          const both = oracle.predicts(left, next) && oracle.predicts(right, next)
          counts.shared += Number(both)
          const provided = fault !== undefined && shares(algebra, fault.shared, next)
          assert(!both || provided, `${label} expected shared ${JSON.stringify(next)}`)
          assert(!productive || both || !provided,
            `${label} expected no shared ${JSON.stringify(next)}`)
        }
        if (fault === undefined) continue
        expectedOrder.push(pair)
        const derivesEmpty = (production: Production<C>) => production.rhs.every(
          symbol => Predicate.isTagged(symbol, "Node") &&
            empty.has({ node: symbol.node, start: zero, end: zero }),
        )
        const leading = (production: Production<C>) => {
          const result = new Set<T>()
          for (const symbol of production.rhs) {
            if (Predicate.isTagged(symbol, "Class")) {
              for (const token of alphabet) {
                if (algebra.member(symbol.terminalClass, token)) result.add(token)
              }
              break
            }
            for (const token of first(symbol.node)) result.add(token)
            if (!empty.has({ node: symbol.node, start: zero, end: zero })) break
          }
          return result
        }
        const l = derivesEmpty(left)
        const r = derivesEmpty(right)
        const rightFirst = leading(right)
        const overlap = [...leading(left)].some(token => rightFirst.has(token))
        const kind = l && r ? "followFollow" : l === r || overlap ? "firstFirst" : "firstFollow"
        expect(fault.kind, `${label} expected kind ${kind}`).toBe(kind)
        assert(lookaheads.some(next => shares(algebra, fault.shared, next)),
          `${label} expected a nonempty shared set`)
        assert(shares(algebra, fault.shared, fault.witness),
          `${label} expected a witness in the shared set`)
        assert(!fault.shared.endOfInput || Predicate.isTagged(fault.witness, "EndOfInput"),
          `${label} expected end of input as witness`)
        expect(fault.hint, `${label} expected the factoring hint`)
          .toEqual(factorHint(algebra, form, nullable, id, fault))
        counts.conflicts += 1
        counts[kind] += 1
        counts.hints += Number(Option.isSome(fault.hint))
        counts.endWitness += Number(Predicate.isTagged(fault.witness, "EndOfInput"))
      }
    }
  }
  const actualOrder = [...observed.keys()]
  for (let index = 0; index < actualOrder.length; index += 1) {
    const found = actualOrder[index]
    expect(found, `${name} pair row ${String(index)} expected ${expectedOrder[index] ?? "no pair"}`)
      .toBe(expectedOrder[index])
  }
  return counts
}
