import { identity } from "effect/Function"
import type { GrammarDescription, RKind } from "../oracle/description.ts"
import { caseSchema } from "./case-schema.ts"
import { decodeGrammar, encodeGrammar, orderedMembers } from "./case-values.ts"
import { readLine } from "./read-line.ts"
import {
  resultSchema, type ResultLine, type WireItem, type WireNode, type WireRefusal,
} from "./result-schema.ts"

export type { LineRefusal } from "./read-line.ts"
export type { ResultLine } from "./result-schema.ts"

/** The fields of a case before encoding. */
export interface CaseLine<K extends RKind = RKind> {
  readonly id: string
  readonly kinds: ReadonlyArray<K>
  readonly grammar: GrammarDescription<K>
}

/** Write a case with its classes in case kind order. */
export const writeCase = ({ id, kinds, grammar }: CaseLine): string =>
  JSON.stringify({ id, kinds, grammar: encodeGrammar(kinds, grammar) })

/** Read a canonical case into a description. */
export const readCase = (line: string) =>
  readLine(line, caseSchema, ({ id, kinds, grammar }): CaseLine =>
    ({ id, kinds, grammar: decodeGrammar(grammar) }), writeCase)

type Alphabet = CaseLine["kinds"]

const orderedLookaheads = (
  kinds: Alphabet, set: WireNode["follow"],
): WireNode["follow"] => orderedMembers([null, ...kinds], set)

const orderItem = (kinds: Alphabet, item: WireItem): WireItem =>
  item !== "end" && "cls" in item
    ? { cls: orderedMembers(kinds, item.cls) } : item

const orderRefusal = (kinds: Alphabet, refusal: WireRefusal): WireRefusal => {
  if (!("conflict" in refusal)) return refusal
  const { node, i, j, kind, shared, hint } = refusal.conflict
  return { conflict: {
    node, i, j, kind,
    shared: orderedLookaheads(kinds, shared),
    hint: hint !== null && "cls" in hint
      ? { cls: orderedMembers(kinds, hint.cls) } : hint,
  } }
}

const orderNode = (kinds: Alphabet, node: WireNode): WireNode => ({
  id: node.id,
  nullable: node.nullable,
  productive: node.productive,
  reachable: node.reachable,
  first: orderedMembers(kinds, node.first),
  follow: orderedLookaheads(kinds, node.follow),
  items: node.items.map((item) => orderItem(kinds, item)),
  empty: node.empty,
})

/** Write the result, preserving list order and canonicalizing sets. */
export const writeResult = (kinds: Alphabet, result: ResultLine): string =>
  JSON.stringify({
    id: result.id,
    check: result.check === "ok" ? "ok" : {
      refused: result.check.refused.map((refusal) => orderRefusal(kinds, refusal)),
    },
    nodes: result.nodes.map((node) => orderNode(kinds, node)),
    cycles: result.cycles,
  })

/** Read a canonical result against the corresponding case's kind order. */
export const readResult = (kinds: Alphabet, line: string) =>
  readLine<ResultLine, ResultLine>(line, () => resultSchema(kinds), identity,
    (value) => writeResult(kinds, value))
