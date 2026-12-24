import { Array as Arr, Match, Option } from "effect"
import { enumerate, naturalEquivalence, succ, zero, type Natural } from
  "./Natural.ts"
import type { Owner } from "./Owner.ts"

/** A rule and path from its root (design 5.5, Lean NodeId). */
export interface NodeId {
  readonly rule: string
  readonly path: ReadonlyArray<Natural>
}

/** Build a node id with its own frozen path (design 5.5). */
export const nodeId = (rule: string, path: ReadonlyArray<Natural>): NodeId =>
  Object.freeze({ rule, path: Object.freeze([...path]) })

/** The id of a child (design 5.5). */
export const childOf = (parent: NodeId, index: Natural): NodeId =>
  nodeId(parent.rule, [...parent.path, index])

/** Equality of nodes by rule and ordered path (Lean NodeId). */
export const nodeIdEquivalence = (left: NodeId, right: NodeId): boolean =>
  left.rule === right.rule && samePath(left.path, right.path)

const samePath = Arr.makeEquivalence(naturalEquivalence)

/** Stable alternative identity (design 5.7). */
export interface AlternativeId {
  readonly node: NodeId
  readonly index: Natural
}

/** The eight lowered cases, without value functions (design 5.4–5.5). */
export type Shape<C> =
  | { readonly _tag: "Term"; readonly terminalClass: C }
  | { readonly _tag: "Pure" }
  | { readonly _tag: "Map"; readonly child: NodeId }
  | { readonly _tag: "Seq"; readonly left: NodeId; readonly right: NodeId }
  | { readonly _tag: "Alt"; readonly children: ReadonlyArray<NodeId> }
  | { readonly _tag: "Star"; readonly child: NodeId }
  | { readonly _tag: "Label"; readonly label: string; readonly child: NodeId }
  | { readonly _tag: "Ref"; readonly owner: Owner; readonly target: NodeId }

/** Ordered nodes and start id (design 5.5, Lean Lowered). */
export interface Lowered<C> {
  readonly nodes: ReadonlyArray<{
    readonly id: NodeId
    readonly shape: Shape<C>
  }>
  readonly start: NodeId
}

/** A terminal class or nonterminal node (Lean Sym, design 5.5). */
export type ProductionSymbol<C> =
  | { readonly _tag: "Class"; readonly terminalClass: C }
  | { readonly _tag: "Node"; readonly node: NodeId }

/** A production and its identity (Lean Prod, design 5.5). */
export interface Production<C> extends AlternativeId {
  readonly rhs: ReadonlyArray<ProductionSymbol<C>>
}

/**
 * Node ids in source order, including repeated ids (design 5.5).
 * @mirrors Heald.Lowered.ids
 */
export const ids = <C>(lowered: Lowered<C>): ReadonlyArray<NodeId> => {
  const idOf = (entry: Lowered<C>["nodes"][number]) => entry.id
  return Object.freeze(Arr.map(lowered.nodes, idOf))
}

/**
 * First shape for an equal id, or none if absent (design 5.5).
 * @mirrors Heald.Lowered.shape
 */
export const shape = <C>(
  lowered: Lowered<C>, id: NodeId,
): Option.Option<Shape<C>> => {
  const sameId = (entry: Lowered<C>["nodes"][number]) =>
    nodeIdEquivalence(entry.id, id)
  const shapeOf = (entry: Lowered<C>["nodes"][number]) => entry.shape
  return Option.map(Arr.findFirst(lowered.nodes, sameId), shapeOf)
}

/**
 * Productions in alternative order, including none for an empty choice
 * (design 5.5). A star has stop first and repeat second.
 * @mirrors Heald.Shape.prods
 */
export const shapeProductions = <C>(
  node: NodeId, source: Shape<C>,
): ReadonlyArray<Production<C>> => {
  const single = (rhs: ReadonlyArray<ProductionSymbol<C>>) =>
    [production(node, zero, rhs)]
  const unary = (child: NodeId) => single([nonterminal<C>(child)])
  const terminal = (terminalClass: C) => single([classSymbol(terminalClass)])
  const fromChild = ([child, index]: readonly [NodeId, Natural]) =>
    production(node, index, [nonterminal<C>(child)])
  const alternatives = (children: ReadonlyArray<NodeId>) =>
    Arr.map(enumerate(children), fromChild)
  const repetition = (child: NodeId) => [
    production<C>(node, zero, Arr.empty()),
    production(node, succ(zero), [nonterminal<C>(child), nonterminal<C>(node)]),
  ]
  return Object.freeze(Match.valueTags(source, {
    Term: (entry) => terminal(entry.terminalClass),
    Pure: () => single(Arr.empty()),
    Map: (entry) => unary(entry.child),
    Seq: (entry) => single([
      nonterminal<C>(entry.left), nonterminal<C>(entry.right),
    ]),
    Alt: (entry) => alternatives(entry.children),
    Star: (entry) => repetition(entry.child),
    Label: (entry) => unary(entry.child),
    Ref: (entry) => unary(entry.target),
  }))
}

/**
 * All productions in node and alternative order (design 5.5).
 * @mirrors Heald.Lowered.prods
 */
export const productions = <C>(
  lowered: Lowered<C>,
): ReadonlyArray<Production<C>> => {
  const fromNode = (entry: Lowered<C>["nodes"][number]) =>
    shapeProductions(entry.id, entry.shape)
  return Object.freeze(Arr.flatMap(lowered.nodes, fromNode))
}

const classSymbol = <C>(terminalClass: C): ProductionSymbol<C> =>
  Object.freeze({ _tag: "Class", terminalClass })

const nonterminal = <C>(node: NodeId): ProductionSymbol<C> =>
  Object.freeze({ _tag: "Node", node })

const production = <C>(
  node: NodeId, index: Natural, rhs: ReadonlyArray<ProductionSymbol<C>>,
): Production<C> => Object.freeze({ node, index, rhs: Object.freeze([...rhs]) })
