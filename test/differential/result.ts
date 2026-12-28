import { Option, Result } from "effect"
import { nodeIdEquivalence } from "../../src/domain/Lowered.ts"
import type { KindAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { check } from "../../src/features/check.ts"
import { epsilonTable } from "../../src/features/epsilon.ts"
import { firstTable } from "../../src/features/first.ts"
import { followTable } from "../../src/features/follow.ts"
import { itemsTable } from "../../src/features/items.ts"
import { leftCycles } from "../../src/features/leftCycles.ts"
import { lower } from "../../src/features/lower.ts"
import { nullableTable } from "../../src/features/nullable.ts"
import { productiveTable } from "../../src/features/productive.ts"
import { reachableTable } from "../../src/features/reachable.ts"
import { buildGrammar } from "../oracle/build.ts"
import type { GrammarDescription, RKind, Token } from "../oracle/description.ts"
import type { ResultLine, WireNode } from "./result-schema.ts"
import {
  wireId, wireItem, wireLookaheads, wireRefusal, wireTree,
} from "./result-values.ts"

interface RowError {
  readonly _tag: "MissingAnalysisRow" | "WrongAnalysisRow" | "ExtraAnalysisRow"
  readonly index: number
}

/** Analyze every lowered occurrence, including those of a refused grammar. */
export const buildResult = <K extends RKind>(
  id: string, grammar: GrammarDescription<K>, algebra: KindAlgebra<Token<K>, K>,
): Result.Result<ResultLine, RowError> => {
  const source = buildGrammar(grammar, algebra)
  const lowered = lower(source)
  const nullable = nullableTable(lowered)
  const productive = productiveTable(algebra, lowered)
  const reachable = reachableTable(lowered)
  const first = firstTable(algebra, lowered)
  const follow = followTable(algebra, lowered)
  const items = itemsTable(algebra, lowered)
  const empty = epsilonTable(lowered)
  const tables = [nullable, productive, reachable, first, follow, items, empty]
  const count = lowered.nodes.length
  if (tables.some((table) => table.length > count)) {
    return Result.fail({ _tag: "ExtraAnalysisRow", index: count })
  }
  const nodeAt = ({ id }: typeof lowered.nodes[number], index: number):
    Result.Result<WireNode, RowError> => {
    const nullability = nullable[index]
    const productivity = productive[index]
    const reachability = reachable[index]
    const starts = first[index]
    const follows = follow[index]
    const expected = items[index]
    const tree = empty[index]
    if (nullability === undefined || productivity === undefined ||
        reachability === undefined || starts === undefined ||
        follows === undefined || expected === undefined || tree === undefined) {
      return Result.fail({ _tag: "MissingAnalysisRow", index })
    }
    const rows = [nullability, productivity, reachability, starts, follows, expected, tree]
    if (rows.some(([rowId]) => !nodeIdEquivalence(id, rowId))) {
      return Result.fail({ _tag: "WrongAnalysisRow", index })
    }
    return Result.succeed({
      id: wireId(id),
      nullable: nullability[1],
      productive: productivity[1],
      reachable: reachability[1],
      first: starts[1].kinds,
      follow: wireLookaheads(follows[1]),
      items: expected[1].map(wireItem),
      empty: Option.getOrNull(Option.map(tree[1], wireTree)),
    })
  }
  return Result.map(Result.all(lowered.nodes.map(nodeAt)), (nodes) => ({
    id,
    check: Result.match(check(algebra, source), {
      onSuccess: (): "ok" => "ok",
      onFailure: (refusals) => ({ refused: refusals.map(wireRefusal) }),
    }),
    nodes,
    cycles: leftCycles(lowered).map((cycle) => cycle.map(wireId)),
  }))
}
