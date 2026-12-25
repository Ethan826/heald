import { Array as Arr, Match, Option } from "effect"
import type { Grammar } from "../domain/Grammar.ts"
import {
  childOf, nodeId, type Lowered, type NodeId, type Shape,
} from "../domain/Lowered.ts"
import { enumerate, succ, zero, type Natural } from "../domain/Natural.ts"
import type { Rule, RuleSet } from "../domain/Rules.ts"
import { PersistentStack, persistentStack } from "../domain/Stack.ts"

/**
 * Lower every source occurrence in rule order and retain the declared
 * start, even when absent. References are leaves.
 * Sparse arrays and sources whose unfolded occurrences exceed one array
 * or available memory are outside the supported input.
 * @mirrors Heald.lower
 */
export const lower = <T, C, A, S extends A>(
  source: RuleSet<T, C, A, S>,
): Lowered<C> => {
  const ruleNodes = ([name, body]: Rule<T, C, A>) =>
    lowerExpr(name, Arr.empty(), body)
  return Object.freeze({
    start: nodeId(source.start, Arr.empty()),
    nodes: Object.freeze(Arr.flatMap(source.rules, ruleNodes)),
  })
}

/**
 * Emit a source occurrence then its descendants in child order.
 * The work list expands each occurrence once, decreasing the remaining
 * unfolded occurrence count by one. Every top-level function in the
 * Features layer mirrors a Lean definition. The helpers have no Lean
 * counterparts, so they stay local and this function exceeds the usual
 * length and binding budgets.
 * @mirrors Heald.lowerExpr
 */
export const lowerExpr = <T, C, A>(
  rule: string, path: ReadonlyArray<Natural>, source: Grammar<T, C, A>,
): Lowered<C>["nodes"] => {
  type Source = Grammar<T, C, unknown>
  interface Pending { readonly id: NodeId; readonly source: Source }
  type Stack = PersistentStack<Pending>
  type Node = Lowered<C>["nodes"][number]
  interface Expansion {
    readonly shape: Shape<C>
    readonly children: ReadonlyArray<Pending>
  }
  const stack = persistentStack<Pending>()
  const occurrence = (id: NodeId, source: Source): Pending => ({ id, source })
  const leaf = (shape: Shape<C>): Expansion =>
    ({ shape, children: Arr.empty() })
  const mapped = (id: NodeId) => (source: Source): Expansion => {
    const child = childOf(id, zero)
    return { shape: { _tag: "Map", child },
      children: [occurrence(child, source)] }
  }
  const sequence = (id: NodeId) =>
    (left: Source, right: Source): Expansion => {
      const leftId = childOf(id, zero)
      const rightId = childOf(id, succ(zero))
      return {
        shape: { _tag: "Seq", left: leftId, right: rightId },
        children: [occurrence(leftId, left), occurrence(rightId, right)],
      }
    }
  const choice = (id: NodeId, alternatives: ReadonlyArray<Source>):
    Expansion => {
    const indexed = ([source, index]: readonly [Source, Natural]) =>
      occurrence(childOf(id, index), source)
    const children = Arr.map(enumerate(alternatives), indexed)
    const childId = (child: Pending) => child.id
    return {
      shape: {
        _tag: "Alt", children: Object.freeze(Arr.map(children, childId)),
      },
      children,
    }
  }
  const repeated = (id: NodeId) => (source: Source): Expansion => {
    const child = childOf(id, zero)
    return { shape: { _tag: "Star", child },
      children: [occurrence(child, source)] }
  }
  const labelled = (id: NodeId, label: string, source: Source): Expansion => {
    const child = childOf(id, zero)
    return { shape: { _tag: "Label", label, child },
      children: [occurrence(child, source)] }
  }
  const expand = ({ id, source }: Pending): Expansion =>
    Match.valueTags(source, {
      Term: entry => leaf({ _tag: "Term", terminalClass: entry.terminalClass }),
      Pure: () => leaf({ _tag: "Pure" }),
      Map: entry => entry.open(mapped(id)),
      Zip: entry => entry.open(sequence(id)),
      OneOf: entry => choice(id, entry.alternatives),
      Many: entry => entry.open(repeated(id)),
      Label: entry => labelled(id, entry.name, entry.source),
      Ref: entry => leaf({
        _tag: "Ref", owner: entry.owner,
        target: nodeId(entry.name, Arr.empty()),
      }),
    })
  const visit = ([pending, rest]: readonly [Pending, Stack]):
    readonly [Node, Stack] => {
    const expansion = expand(pending)
    const node = Object.freeze({
      id: pending.id, shape: Object.freeze(expansion.shape),
    })
    return [node, Arr.reduceRight(expansion.children, rest, stack.push)]
  }
  const step = (pending: Stack) => Option.map(stack.uncons(pending), visit)
  const initial = stack.push(stack.empty,
    occurrence(nodeId(rule, path), source))
  return Object.freeze(Arr.unfold(initial, step))
}

/**
 * Lower alternatives in order, appending successive indices from the
 * supplied index to the path. An empty list emits no nodes.
 * @mirrors Heald.lowerAlts
 */
export const lowerAlts = <T, C, A>(
  rule: string, path: ReadonlyArray<Natural>, index: Natural,
  alternatives: ReadonlyArray<Grammar<T, C, A>>,
): Lowered<C>["nodes"] => {
  const visit = (index: Natural, source: Grammar<T, C, A>):
    readonly [Natural, Lowered<C>["nodes"]] =>
    [succ(index), lowerExpr(rule, Arr.append(path, index), source)]
  const [, nodes] = Arr.mapAccum(alternatives, index, visit)
  return Object.freeze(Arr.flatten(nodes))
}
