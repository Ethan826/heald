import { Predicate } from "effect"
import {
  productions, type Lowered, type NodeId, type Production,
} from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { derive } from "./derive.ts"
import { nodeIndex } from "./node-key.ts"

/**
 * Search the leading nodes of each production for terminal kinds. A
 * preceding node must derive the empty span before the scan can pass it.
 */
export const syntacticFirst = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  alphabet: ReadonlyArray<T>,
): ((node: NodeId) => ReadonlySet<T>) => {
  const index = nodeIndex()
  for (const { id } of lowered.nodes) index.add(id)
  const rules = new Map<number, Array<Production<C>>>()
  for (const rule of productions(lowered)) {
    const key = index.get(rule.node)
    if (key === undefined) continue
    const alternatives = rules.get(key) ?? []
    alternatives.push(rule)
    rules.set(key, alternatives)
  }
  const empty = derive(algebra, lowered, [])
  const isClass = Predicate.isTagged("Class")
  return (root) => {
    const found = new Set<T>()
    const first = index.get(root)
    if (first === undefined) return found
    const visited = new Set([first])
    const pending = [first]
    const visit = (node: NodeId) => {
      const key = index.get(node)
      if (key === undefined || visited.has(key)) return
      visited.add(key)
      pending.push(key)
    }
    // Queue each defined node once. Revisiting it exposes the same rules.
    for (const key of pending) {
      for (const { rhs } of rules.get(key) ?? []) {
        for (const symbol of rhs) {
          if (isClass(symbol)) {
            for (const token of alphabet) {
              if (algebra.member(symbol.terminalClass, token)) found.add(token)
            }
            break
          }
          visit(symbol.node)
          if (!empty.has({ node: symbol.node, start: zero, end: zero })) break
        }
      }
    }
    return found
  }
}
