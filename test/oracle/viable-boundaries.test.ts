import { Option } from "effect"
import { assert, expect, it } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import type { Lowered } from "../../src/domain/Lowered.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { derive } from "./derive.ts"
import { nodeSymbol, classSymbol } from "./evidence-support.ts"
import { divide } from "./divide.ts"
import {
  algebra, cls, grammar, id, ref, row, term, q, word, undefinedAlgebra,
  undefinedGrammar,
} from "./span-support.ts"
import { accepted, S } from "./viable-fixtures.ts"
import { productivity, viability } from "./viable.ts"
import { natural } from "../catalog/expected.ts"
import { prefixStore } from "./prefix-store.ts"

it("prefix cells at the exact-keys.test.ts positions stay distinct", () => {
  const store = prefixStore<string>()
  const last = natural(8192)
  const width = 2 ** 20
  expect(last * width * width).toBe(last * width * width + 1)
  store.set(last, zero, "empty")
  store.set(last, natural(1), "one")
  expect(store.get(last, zero)).toBe("empty")
  expect(store.get(last, natural(1))).toBe("one")
  expect(store.get(natural(8191), zero)).toBeUndefined()
})

it("one prefix position propagates through all L nonterminal levels", () => {
  const names = Array.from({ length: 20 }, (_, index) => id(String(index)))
  const nodes = names.map((name, index) => {
    const next = names[index + 1]
    return row(name, next === undefined ? term("a") : ref(next))
  })
  const start = names[0]
  assert(start !== undefined)
  const source = grammar(start, ...nodes)
  const prefix = word("a")
  expect(accepted(source, start, prefix,
    viability(source, algebra, prefix).node({ node: start, offset: zero })))
    .toEqual([])
})

it("sequence witnesses cover consecutive spans of the supplied prefix", () => {
  const source = grammar(S, row(S, term("a")))
  const prefix = word("ba")
  const symbols = [nodeSymbol(S), classSymbol(cls("b"))]
  const result = viability(source, algebra, prefix)
    .sequence({ symbols, offset: natural(1) })
  assert(Option.isSome(result))
  const input = [...prefix.slice(1), ...result.value]
  const span = derive(algebra, source, input)
  let found = false
  divide(symbols.length, 0, input.length, (index, start, end) => {
    if (index === 0) return span.has(q(S, start, end)) ? true : undefined
    const token = input[start]
    return end === start + 1 && token !== undefined
      && algebra.member(cls("b"), token) ? true : undefined
  }, () => {
    found = true
    return false
  })
  expect(found).toBe(true)
})

it("an undefined token has a productive witness and full span", () => {
  const result = productivity(undefinedGrammar, undefinedAlgebra)
    .node(undefinedGrammar.start)
  assert(Option.isSome(result))
  expect(result.value).toEqual([undefined])
  expect(derive(undefinedAlgebra, undefinedGrammar, result.value)
    .has(q(undefinedGrammar.start, 0, 1))).toBe(true)
})

it("caller token and class objects retain identity and writability", () => {
  const token = { value: "a" }
  type Token = typeof token
  interface Class { tokens: Array<Token> }
  const seenClasses: Array<Class> = []
  const member = (terminals: Class, input: Token) =>
    terminals.tokens.some((sample) => sample.value === input.value)
  const algebra: TerminalAlgebra<Token, Class> = {
    member,
    only: (input) => ({ tokens: [input] }),
    union: (left, right) => ({ tokens: [...left.tokens, ...right.tokens] }),
    intersection: (left, right) =>
      ({ tokens: left.tokens.filter((input) => member(right, input)) }),
    equivalence: (left, right) =>
      left.tokens.every((input) => member(right, input))
      && right.tokens.every((input) => member(left, input)),
    witness: (terminals) => {
      seenClasses.push(terminals)
      const first = terminals.tokens[0]
      return first === undefined ? Option.none() : Option.some(first)
    },
    empty: { tokens: [] },
  }
  const terminalClass = algebra.only(token)
  const source: Lowered<Class> = {
    start: S, nodes: [{ id: S, shape: { _tag: "Term", terminalClass } }],
  }
  const result = productivity(source, algebra)
  const first = result.node(S)
  const second = result.node(id("S"))
  assert(Option.isSome(first) && Option.isSome(second))
  expect(first.value).toBe(second.value)
  expect(first.value[0]).toBe(token)
  expect(seenClasses.length).toBeGreaterThan(0)
  expect(seenClasses.every((entry) => entry === terminalClass)).toBe(true)
  expect(Object.isFrozen(first.value)).toBe(true)
  expect(Object.isFrozen(first)).toBe(true)
  expect(Object.isFrozen(token)).toBe(false)
  expect(Object.isFrozen(terminalClass)).toBe(false)
  expect(Object.isFrozen(algebra)).toBe(false)
  expect(derive(algebra, source, first.value).has(q(S, 0, 1))).toBe(true)
  token.value = "changed"
  terminalClass.tokens.push({ value: "b" })
  expect(first.value[0]?.value).toBe("changed")
  expect(terminalClass.tokens).toHaveLength(2)
})
