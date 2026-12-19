import { Option, Predicate, Result } from "effect"
import { assert, expect } from "vitest"
import {
  type Lowered, type NodeId, type Production, type ProductionSymbol,
  type Shape, ids, shape, shapeProductions, productions,
} from "../../src/domain/Lowered.ts"
import { type Natural, zero, succ } from "../../src/domain/Natural.ts"
import type { RuleSet } from "../../src/domain/Rules.ts"
import { type CodePoint, codePointsOf } from "../../src/format/codePoint.ts"
import { type CodePointClass, codePoints } from "../../src/format/codePoints.ts"

export const success = <A, E>(result: Result.Result<A, E>): A => {
  assert(Result.isSuccess(result))
  return result.success
}

export const natural = (value: number): Natural => {
  let result = zero
  for (let index = 0; index < value; index++) result = succ(result)
  return result
}

export const id = (rule: string, ...path: Array<number>): NodeId =>
  ({ rule, path: path.map(natural) })

export const entry = <C = never>(id: NodeId, shape: Shape<C>):
  Lowered<C>["nodes"][number] => ({ id, shape })

export const symbol = (node: NodeId): ProductionSymbol<never> =>
  ({ _tag: "Node", node })

export const prod = <C = never>(
  node: NodeId, index: number, ...rhs: Array<ProductionSymbol<C>>
): Production<C> => ({ node, index: natural(index), rhs })

export const classOf = (text: string): CodePointClass => {
  const points = success(codePointsOf(text))
  const point = points[0]
  assert(point !== undefined)
  return codePoints.only(point)
}

export const term = (text: string): Shape<CodePointClass> =>
  ({ _tag: "Term", terminalClass: classOf(text) })

export const token = (text: string): ProductionSymbol<CodePointClass> =>
  ({ _tag: "Class", terminalClass: classOf(text) })

export const compareShape = (
  actual: Shape<CodePointClass>, expected: Shape<CodePointClass>,
) => {
  expect(actual).toEqual(expected)
  const isTerm = Predicate.isTagged("Term")
  if (isTerm(actual) && isTerm(expected)) {
    expect(codePoints.equivalence(actual.terminalClass,
      expected.terminalClass)).toBe(true)
  }
  const isRef = Predicate.isTagged("Ref")
  if (isRef(actual) && isRef(expected)) {
    expect(actual.owner).toBe(expected.owner)
  }
}

export const compareProductions = (
  actual: ReadonlyArray<Production<CodePointClass>>,
  expected: ReadonlyArray<Production<CodePointClass>>,
) => {
  expect(actual).toEqual(expected)
  actual.forEach((production, index) => {
    const wanted = expected[index]
    assert(wanted !== undefined)
    production.rhs.forEach((item, position) => {
      const other = wanted.rhs[position]
      const isClass = Predicate.isTagged("Class")
      if (isClass(item) && isClass(other)) {
        expect(codePoints.equivalence(item.terminalClass,
          other.terminalClass)).toBe(true)
      }
    })
  })
}

export const checkCatalog = (
  actual: Lowered<CodePointClass>,
  expected: Lowered<CodePointClass>,
  want: ReadonlyArray<Production<CodePointClass>>,
) => {
  expect(actual.start).toEqual(expected.start)
  expect(actual.nodes).toHaveLength(expected.nodes.length)
  expect(ids(actual)).toEqual(expected.nodes.map(node => node.id))
  actual.nodes.forEach((node, index) => {
    const wanted = expected.nodes[index]
    assert(wanted !== undefined)
    expect(node.id).toEqual(wanted.id)
    compareShape(node.shape, wanted.shape)
    const found = shape(actual, wanted.id)
    assert(Option.isSome(found))
    compareShape(found.value, wanted.shape)
    compareProductions(shapeProductions(wanted.id, node.shape),
      want.filter(production => production.node.rule === wanted.id.rule
        && production.node.path.length === wanted.id.path.length
        && production.node.path.every((part, i) => part === wanted.id.path[i])))
  })
  expect(shape(actual, id("absent"))).toEqual(Option.none())
  compareProductions(productions(actual), want)
}

export const checkLookup = <A, S extends A>(
  source: RuleSet<CodePoint, CodePointClass, A, S>,
) => {
  for (const [name, body] of source.rules) {
    const found = source.lookup(name)
    assert(Option.isSome(found))
    expect(found.value).toBe(body)
  }
  expect(source.lookup("absent")).toEqual(Option.none())
}
