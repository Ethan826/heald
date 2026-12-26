import { expect } from "vitest"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { nullable, nullableTable } from "../../src/features/nullable.ts"
import { productive, productiveTable } from "../../src/features/productive.ts"
import { reachable, reachableTable } from "../../src/features/reachable.ts"
import { id } from "../catalog/expected.ts"
import { analyses, type Tables } from "../oracle/k4-compare.ts"

export const tablesOf = <T, C>(
  algebra: TerminalAlgebra<T, C>, source: Lowered<C>,
): Tables => ({
  nullable: nullableTable(source),
  productive: productiveTable(algebra, source),
  reachable: reachableTable(source),
})

export const queries = <T, C>(
  algebra: TerminalAlgebra<T, C>, source: Lowered<C>, node: NodeId,
) => ({
  nullable: nullable(source, node),
  productive: productive(algebra, source, node),
  reachable: reachable(source, node),
})

export const checkTables = <C>(
  source: Lowered<C>, actual: Tables, expected: Tables,
): void => {
  for (const analysis of analyses) {
    const table = actual[analysis]
    expect(table, analysis).toEqual(expected[analysis])
    expect(Object.isFrozen(table), analysis).toBe(true)
    expect(Reflect.set([...table], 0, undefined), analysis).toBe(true)
    expect(Reflect.set(table, 0, undefined), analysis).toBe(false)
    table.forEach((pair, index) => {
      expect(pair[0]).toBe(source.nodes[index]?.id)
      expect(Object.isFrozen(pair)).toBe(true)
      expect(Reflect.set([...pair], 1, undefined)).toBe(true)
      expect(Reflect.set(pair, 1, undefined)).toBe(false)
    })
  }
}

export const checkQueries = <T, C>(
  algebra: TerminalAlgebra<T, C>, source: Lowered<C>, expected: Tables,
): void => {
  const nodes = expected.nullable.map(([node]) => id(node.rule, ...node.path))
  nodes.forEach((node, index) => {
    const actual = queries(algebra, source, node)
    for (const analysis of analyses) {
      expect(actual[analysis], JSON.stringify({ analysis, node }))
        .toBe(expected[analysis][index]?.[1])
    }
  })
}

export type Answers = readonly [boolean, boolean, boolean]
type Row = readonly [NodeId, Answers]

export const all = [true, true, true] as const
export const consumes = [false, true, true] as const
export const reached = [false, false, true] as const
export const absent = [false, false, false] as const
export const unreachedPure = [true, true, false] as const

export const expectedOf = (rows: ReadonlyArray<Row>): Tables => ({
  nullable: rows.map(([node, answers]) => [node, answers[0]]),
  productive: rows.map(([node, answers]) => [node, answers[1]]),
  reachable: rows.map(([node, answers]) => [node, answers[2]]),
})
