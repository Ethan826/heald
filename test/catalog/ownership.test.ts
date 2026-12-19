import { Option, Predicate } from "effect"
import { assert, expect, it, vi } from "vitest"
import {
  label, map, oneOf, pure, refNode, zipWith,
  type Grammar, type ManyNode, type TermNode,
} from "../../src/domain/Grammar.ts"
import { fromList, type RuleSet } from "../../src/domain/Rules.ts"
import { zero, succ } from "../../src/domain/Natural.ts"
import { lower, lowerAlts, lowerExpr } from "../../src/features/lower.ts"
import { id } from "./expected.ts"

const fixture = () => {
  const terminalClass = { members: ["a"] }
  const value = { number: 1 }
  const terminalAction = vi.fn((token: string) => token)
  const mapAction = vi.fn((token: string) => token.length)
  const seqAction = vi.fn((left: number, right: typeof value) =>
    left + right.number)
  const starAction = vi.fn((values: ReadonlyArray<number>) => values.length)
  const terminal: TermNode<string, typeof terminalClass, string> = {
    _tag: "Term", terminalClass, value: terminalAction,
  }
  const seq = zipWith(map(terminal, mapAction), pure(value), seqAction)
  const star: ManyNode<string, typeof terminalClass, number> = {
    _tag: "Many", open: visit => visit(seq, starAction),
  }
  const base = fromList<string, typeof terminalClass, number>(
    () => [["other", pure(1)]], "other",
  )
  const resolve = vi.fn(() => base.root())
  const reference = refNode(base.owner, "other", resolve)
  const alternatives: Array<Grammar<string, typeof terminalClass, number>> = [
    label(star, "name"), reference, oneOf(),
  ]
  const source = oneOf(...alternatives)
  const root = vi.fn(() => Option.some(source))
  const lookup = vi.fn((name: string) =>
    name === "S" ? Option.some(source) : Option.none())
  const rules: RuleSet<string, typeof terminalClass, number, number> = {
    owner: base.owner, start: "S", root, lookup, rules: [["S", source]],
  }
  return {
    rules, terminalClass, value, alternatives, terminalAction,
    actions: [terminalAction, mapAction, seqAction, starAction,
      resolve, root, lookup],
  }
}

it("invokes no actions, reference resolvers, root or lookup", () => {
  const input = fixture()
  const result = lower(input.rules)
  const tags = [
    "Alt", "Label", "Star", "Seq", "Map", "Term", "Pure", "Ref", "Alt",
  ]
  expect(result.nodes).toHaveLength(tags.length)
  result.nodes.forEach((node, index) => {
    expect(node.shape).toHaveProperty("_tag", tags[index])
  })
  for (const action of input.actions) expect(action).not.toHaveBeenCalled()
})

// A writable control has the same own properties and prototype.
const frozen = (value: object) => {
  const prototype: unknown = Object.getPrototypeOf(value)
  assert(typeof prototype === "object" || typeof prototype === "function")
  const copy: unknown = Array.isArray(value) ? [] : Object.create(prototype)
  assert(typeof copy === "object" && copy !== null)
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    assert(descriptor !== undefined && "value" in descriptor)
    const property: unknown = descriptor.value
    Object.defineProperty(copy, key, {
      value: property, writable: true,
      enumerable: descriptor.enumerable === true,
      configurable: !(Array.isArray(value) && key === "length"),
    })
    expect(Reflect.set(copy, key, property)).toBe(true)
    expect(Reflect.set(value, key, property)).toBe(false)
  }
  expect(Reflect.set(copy, "probe", 1)).toBe(true)
  expect(Reflect.set(value, "probe", 1)).toBe(false)
  expect(Object.isFrozen(value)).toBe(true)
}

const walkOwned = (value: unknown, retained: ReadonlyArray<unknown>): void => {
  if (typeof value !== "object" || value === null || retained.includes(value)) {
    return
  }
  frozen(value)
  for (const key of Object.keys(value)) {
    const child: unknown = Reflect.get(value, key)
    walkOwned(child, retained)
  }
}

it("freezes every owned container and retains writable caller data", () => {
  const input = fixture()
  expect(Reflect.set(input.terminalAction, "probe", 0)).toBe(true)
  const result = lower(input.rules)
  walkOwned(result, [input.terminalClass, input.rules.owner])
  const terminal = result.nodes[5]?.shape
  assert(Predicate.isTagged("Term")(terminal))
  expect(terminal.terminalClass).toBe(input.terminalClass)
  expect(Reflect.set(input.terminalClass, "members", ["b"])).toBe(true)
  expect(Reflect.set(input.value, "number", 2)).toBe(true)
  expect(Reflect.set(input.terminalAction, "probe", 1)).toBe(true)
  expect(Reflect.set(input.alternatives, 0, pure(9))).toBe(true)
  const path = [zero]
  const alts: Array<Grammar<unknown, never, number>> = [pure(1)]
  const expr = lowerExpr("S", path, oneOf(...alts))
  const nodes = lowerAlts("S", path, zero, alts)
  walkOwned(expr, [])
  walkOwned(nodes, [])
  frozen(lowerAlts("S", path, zero, []))
  walkOwned(lower(fromList(() => [], "missing")), [])
  expect(Reflect.set(path, 0, succ(zero))).toBe(true)
  expect(Reflect.set(alts, 0, pure(2))).toBe(true)
  expect(expr.map(node => node.id)).toEqual([id("S", 0), id("S", 0, 0)])
  expect(nodes.map(node => node.id)).toEqual([id("S", 0, 0)])
})
