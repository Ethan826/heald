import { Option } from "effect"
import { assert } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { derive } from "./derive.ts"
import { shapeGraph } from "./reachability.ts"
import { productivity } from "./viable.ts"

export const analyses = ["nullable", "productive", "reachable"] as const
export type Tables = Readonly<Record<typeof analyses[number], Table<boolean>>>

export interface Counts {
  grammars: number
  rows: number
  nullable: number
  productive: number
  reachable: number
  open: number
}

export const counts = (): Counts =>
  ({ grammars: 0, rows: 0, nullable: 0, productive: 0, reachable: 0, open: 0 })

export const addCounts = (total: Counts, part: Counts): void => {
  total.grammars += part.grammars
  total.rows += part.rows
  for (const analysis of analyses) total[analysis] += part[analysis]
  total.open += part.open
}

/** Compute expectations from independent oracles and shape edges. */
export const expectedTables = <T, C>(
  name: string, algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): { readonly tables: Tables; readonly closed: boolean } => {
  const graph = shapeGraph(lowered)
  assert(graph.distinct, `${name} repeats a node id`)
  const spans = derive(algebra, lowered, [])
  const witnesses = productivity(lowered, algebra)
  return {
    closed: graph.closed,
    tables: {
      nullable: lowered.nodes.map(({ id: node }) => [
        node, spans.has({ node, start: zero, end: zero }),
      ]),
      productive: lowered.nodes.map(({ id }) => [
        id, Option.isSome(witnesses.node(id)),
      ]),
      reachable: lowered.nodes.map(({ id }) => [id, graph.reaches(id)]),
    },
  }
}

const sameId = (left: NodeId, right: NodeId): boolean =>
  left.rule === right.rule && left.path.length === right.path.length &&
  left.path.every((step, index) => step === right.path[index])

type Row = Table<boolean>[number]

const describe = (row: Row | undefined): string =>
  row === undefined ? "missing row" : JSON.stringify(row)

/** Compare every ordered row, naming the first mismatch in each case. */
export const compareTables = (
  name: string, actual: Tables, expected: Tables,
): void => {
  for (const analysis of analyses) {
    const found = actual[analysis]
    const wanted = expected[analysis]
    const limit = Math.max(found.length, wanted.length)
    for (let index = 0; index < limit; index += 1) {
      const left = found[index]
      const right = wanted[index]
      if (left === undefined || right === undefined ||
        !sameId(left[0], right[0]) || left[1] !== right[1]) {
        assert.fail(`${name} ${analysis} row ${String(index)} expected `
          + `${describe(right)}, actual ${describe(left)}`)
      }
    }
  }
}
