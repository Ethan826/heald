import { Option, Predicate } from "effect"
import { assert } from "vitest"
import type {
  Lowered, NodeId, ProductionSymbol, Shape,
} from "../../src/domain/Lowered.ts"
import { enumerate, type Natural } from "../../src/domain/Natural.ts"
import type { KindAlgebra, KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { first } from "../../src/features/first.ts"
import { countStep } from "./work.ts"

type Nullable = (node: NodeId) => boolean
type Hint<C> = Option.Option<ProductionSymbol<C>>
type Find<C> = (node: NodeId, pair: {
  readonly left: Natural; readonly right: Natural
}) => Hint<C>

/** Compare each pair with the oracle's lead walk and check FIRST inclusion. */
export const compareHints = <T, K>(
  name: string, algebra: KindAlgebra<T, K>, form: Lowered<KindClass<K>>,
  nullable: Nullable, find: Find<KindClass<K>>,
) => {
  const shapes = shapeMap(form)
  const firstSets = new Map<string, KindClass<K>>()
  const firstAt = (node: NodeId) => {
    const key = nodeKey(node)
    const earlier = firstSets.get(key)
    if (earlier !== undefined) return earlier
    const value = first(algebra, form, node)
    firstSets.set(key, value)
    return value
  }
  let pairs = 0
  let hints = 0
  for (const { id, shape } of form.nodes) {
    if (!Predicate.isTagged(shape, "Alt")) continue
    const children = enumerate(shape.children)
    for (const [before, left] of children) {
      for (const [after, right] of children.slice(left + 1)) {
        pairs += 1
        const wanted = expectedHint(algebra, shapes, nullable, before, after)
        const found = Option.getOrUndefined(find(id, { left, right }))
        const message = `${name} ${describeNode(id)} pair (${String(left)}, ${String(right)})`
        assert(sameSymbol(algebra, wanted, found),
          `${message} expected ${describeHint(wanted)}, actual ${describeHint(found)}`)
        if (found === undefined) continue
        hints += 1
        const shared = Predicate.isTagged(found, "Class")
          ? found.terminalClass : firstAt(found.node)
        for (const alternative of [before, after]) {
          const starts = firstAt(alternative)
          assert(algebra.equivalence(algebra.intersection(starts, shared), starts),
            `${message} FIRST of ${describeNode(alternative)} exceeds the hint's FIRST`)
        }
      }
    }
  }
  return { pairs, hints }
}

/** Encode a node's rule and path for the independent shape map. */
export const nodeKey = (node: NodeId) => JSON.stringify([node.rule, ...node.path])
/** Name a node and path in an oracle failure. */
export const describeNode = (node: NodeId | undefined) =>
  node === undefined ? "missing row" : [node.rule, ...node.path].join("/")

/** Read the first shape of each node by rule and path. */
export const shapeMap = <C>(form: Lowered<C>): ReadonlyMap<string, Shape<C>> => {
  const shapes = new Map<string, Shape<C>>()
  for (const { id, shape } of form.nodes) {
    const key = nodeKey(id)
    if (!shapes.has(key)) shapes.set(key, shape)
  }
  return shapes
}

const walkLead = <C>(shapes: ReadonlyMap<string, Shape<C>>, root: NodeId):
  ProductionSymbol<C> | undefined => {
  let node = root
  const seen = new Set<string>()
  for (;;) {
    const key = nodeKey(node)
    if (seen.has(key)) return undefined
    seen.add(key)
    countStep()
    const shape = shapes.get(key)
    if (shape === undefined) return undefined
    if (Predicate.isTagged(shape, "Term")) {
      return { _tag: "Class", terminalClass: shape.terminalClass }
    }
    if (Predicate.isTagged(shape, "Ref")) return { _tag: "Node", node: shape.target }
    if (Predicate.isTagged(shape, "Seq")) node = shape.left
    else if (Predicate.isTagged(shape, "Map") || Predicate.isTagged(shape, "Label")) {
      node = shape.child
    } else return undefined
  }
}

const sameSymbol = <T, K>(
  algebra: KindAlgebra<T, K>, left: ProductionSymbol<KindClass<K>> | undefined,
  right: ProductionSymbol<KindClass<K>> | undefined,
): boolean => {
  if (left === undefined || right === undefined) return left === right
  if (Predicate.isTagged(left, "Node") && Predicate.isTagged(right, "Node")) {
    return nodeKey(left.node) === nodeKey(right.node)
  }
  return Predicate.isTagged(left, "Class") && Predicate.isTagged(right, "Class") &&
    algebra.equivalence(left.terminalClass, right.terminalClass)
}

const expectedHint = <T, K>(
  algebra: KindAlgebra<T, K>, shapes: ReadonlyMap<string, Shape<KindClass<K>>>,
  nullable: Nullable, before: NodeId, after: NodeId,
): ProductionSymbol<KindClass<K>> | undefined => {
  const left = walkLead(shapes, before)
  const right = walkLead(shapes, after)
  if (left === undefined || !sameSymbol(algebra, left, right)) return undefined
  return Predicate.isTagged(left, "Node") && nullable(left.node) ? undefined : left
}

const describeHint = <K>(value: ProductionSymbol<KindClass<K>> | undefined) => {
  if (value === undefined) return "none"
  if (Predicate.isTagged(value, "Node")) return `Node ${describeNode(value.node)}`
  return `Class ${value.terminalClass.kinds.join(",")}`
}
