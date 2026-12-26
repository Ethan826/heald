import { assert } from "vitest"
import type { Natural } from "../../src/domain/Natural.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import type { TreeEnumeration } from "./source.ts"
import { spanStore } from "./span-store.ts"
import { countStep } from "./work.ts"

/** Exact coordinates of a successful expression-span or node-span fact. */
export interface TreeFact {
  readonly node: Natural
  readonly start: Natural
  readonly end: Natural
}

/** A successful application, retaining every premise and tree constructor. */
export interface TreeApplication<T> {
  readonly dependencies: ReadonlyArray<TreeFact>
  readonly build: (children: ReadonlyArray<Tree<T>>) => Tree<T>
}

/** Return the successful immediate applications of a true fact. */
export type Applications<T> =
  (fact: TreeFact) => ReadonlyArray<TreeApplication<T>>

interface Vertex<T> {
  readonly fact: TreeFact
  readonly applications: Array<Resolved<T>>
  readonly dependents: Array<Vertex<T>>
  remaining: number
  count: bigint
  trees: ReadonlyArray<Tree<T>>
}

interface Resolved<T> {
  readonly premises: ReadonlyArray<Vertex<T>>
  readonly build: TreeApplication<T>["build"]
}

/** The maximum number of trees to materialize (coordinator ruling C10). */
const maximumTrees = 10_000n

/** An exact empty or nonempty enumeration with frozen containers. */
export const finiteTrees = <T>(
  trees: ReadonlyArray<Tree<T>>,
): TreeEnumeration<T> =>
  Object.freeze({ _tag: "Finite", trees: Object.freeze(trees.slice()) })

/**
 * Count/enumerate the successful-span dependency graph (C4, C9, C10).
 * All reached facts have finite witnesses. A reached cycle can be
 * iterated with witnesses for the other premises, adding a wrapper or
 * repetition element each time. Conversely a DAG can only yield finite
 * Cartesian products. Acyclic products count exactly as bigints.
 *
 * Reachability visits each fact once. Dependency ordering consumes each
 * edge once (including repeated premises); every dequeued vertex has all
 * its premises ordered. A residual vertex certifies a reached cycle.
 */
export const enumerateGraph = <T>(
  root: TreeFact, applications: Applications<T>,
): TreeEnumeration<T> => {
  const { top, vertices } = reachable(root, applications)
  const ordered = order(vertices)
  if (ordered.length !== vertices.length) {
    return Object.freeze({ _tag: "Infinite" })
  }
  for (const vertex of ordered) vertex.count = count(vertex.applications)
  if (top.count > maximumTrees) {
    return Object.freeze({ _tag: "TooMany", count: top.count })
  }
  for (const vertex of ordered) {
    vertex.trees = vertex.applications.flatMap(expand)
  }
  return finiteTrees(top.trees)
}

const reachable = <T>(root: TreeFact, applications: Applications<T>) => {
  const table = spanStore<Vertex<T>>()
  const vertices: Array<Vertex<T>> = []
  const intern = (fact: TreeFact): Vertex<T> => {
    const { node, start, end } = fact
    const existing = table.get(node, start, end)
    if (existing !== undefined) return existing
    const vertex: Vertex<T> = {
      fact, applications: [], dependents: [], remaining: 0,
      count: 0n, trees: [],
    }
    table.set(node, start, end, vertex)
    vertices.push(vertex)
    return vertex
  }
  const top = intern(root)
  for (const vertex of vertices) {
    for (const application of applications(vertex.fact)) {
      countStep()
      const premises = application.dependencies.map(intern)
      vertex.applications.push({ premises, build: application.build })
      for (const premise of premises) {
        premise.dependents.push(vertex)
        vertex.remaining += 1
      }
    }
  }
  return { top, vertices }
}

const order = <T>(vertices: ReadonlyArray<Vertex<T>>) => {
  const ready = vertices.filter(vertex => vertex.remaining === 0)
  for (const vertex of ready) {
    for (const dependent of vertex.dependents) {
      dependent.remaining -= 1
      if (dependent.remaining === 0) ready.push(dependent)
    }
  }
  return ready
}

const count = <T>(applications: ReadonlyArray<Resolved<T>>): bigint => {
  let total = 0n
  for (const { premises } of applications) {
    let product = 1n
    for (const premise of premises) product *= premise.count
    total += product
  }
  return total
}

const expand = <T>(
  { premises, build }: Resolved<T>,
): ReadonlyArray<Tree<T>> => {
  let products: ReadonlyArray<ReadonlyArray<Tree<T>>> = [[]]
  for (const premise of premises) {
    assert(premise.trees.length > 0)
    products = products.flatMap(prefix =>
      premise.trees.map(tree => {
        countStep()
        return [...prefix, tree]
      }))
  }
  return products.map(build)
}
