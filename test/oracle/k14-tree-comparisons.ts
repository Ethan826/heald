import { Match, Option, Predicate } from "effect"
import { assert } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import {
  nodeIdEquivalence, type Lowered, type NodeId, type Shape,
} from "../../src/domain/Lowered.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import { describeNode, nodeKey, shapeMap } from "./k14-comparisons.ts"
import { countStep } from "./work.ts"

type Nullable = (node: NodeId) => boolean
type Empty = Tree<never>
type Trees = Table<Option.Option<Empty>>

/** Compare every tree with the shape and oracle nullability at its node. */
export const compareTrees = <C>(
  name: string, form: Lowered<C>, actual: Trees,
  nullable: Nullable, acyclic: boolean,
) => {
  const shapes = shapeMap(form)
  const seen = new WeakMap<Empty, Set<string>>()
  let nullableRows = 0
  let missing = 0
  const length = Math.max(form.nodes.length, actual.length)
  for (let index = 0; index < length; index += 1) {
    const expected = form.nodes[index]
    const row = actual[index]
    const message = `${name} row ${String(index)}`
    assert(row !== undefined && expected !== undefined &&
      nodeIdEquivalence(row[0], expected.id),
    `${message} expected ${describeNode(expected?.id)}, actual ${describeNode(row?.[0])}`)
    const [node, entry] = row
    if (!nullable(node)) {
      assert(Option.isNone(entry), `${message} nonnullable node has a tree`)
      continue
    }
    nullableRows += 1
    if (Option.isNone(entry)) {
      assert(!acyclic, `${message} nullable node has no tree`)
      missing += 1
      continue
    }
    checkDerivation(message, node, entry.value, shapes, nullable, seen)
  }
  return { nullableRows, missing }
}

/** Compare full-round and early-stop tables by content, preserving DAG work. */
export const compareTreeTables = (name: string, expected: Trees, actual: Trees): void => {
  const seen = new WeakMap<Empty, WeakSet<Empty>>()
  const length = Math.max(expected.length, actual.length)
  for (let index = 0; index < length; index += 1) {
    const wanted = expected[index]
    const found = actual[index]
    const message = `${name} row ${String(index)} full rounds`
    assert(wanted !== undefined && found !== undefined &&
      nodeIdEquivalence(wanted[0], found[0]), `${message} ids differ`)
    if (Option.isNone(wanted[1])) {
      assert(Option.isNone(found[1]), `${message} expected no tree`)
    } else {
      assert(Option.isSome(found[1]), `${message} expected a tree`)
      compareContent(message, wanted[1].value, found[1].value, seen)
    }
  }
}

type Derivation = readonly [NodeId, Empty]

const checkDerivation = <C>(
  message: string, root: NodeId, tree: Empty,
  shapes: ReadonlyMap<string, Shape<C>>, nullable: Nullable,
  seen: WeakMap<Empty, Set<string>>,
): void => {
  const pending: Array<Derivation> = [[root, tree]]
  for (const [node, current] of pending) {
    const key = nodeKey(node)
    const visited = seen.get(current) ?? new Set<string>()
    if (visited.has(key)) continue
    countStep()
    const shape = shapes.get(key)
    const location = `${message} at ${describeNode(node)}`
    assert(shape !== undefined, `${location} has no shape`)
    pending.push(...derivationChildren(location, shape, current, nullable))
    visited.add(key)
    seen.set(current, visited)
  }
}

const derivationChildren = <C>(
  message: string, shape: Shape<C>, tree: Empty, nullable: Nullable,
): ReadonlyArray<Derivation> => {
  const unary = (child: NodeId): ReadonlyArray<Derivation> => {
    assert(Predicate.isTagged(tree, "One"), `${message} expected One`)
    return [[child, tree.child]]
  }
  return Match.valueTags(shape, {
    Pure: () => {
      assert(Predicate.isTagged(tree, "Unit"), `${message} expected Unit`)
      return []
    },
    Map: ({ child }) => unary(child),
    Label: ({ child }) => unary(child),
    Ref: ({ target }) => unary(target),
    Seq: ({ left, right }): ReadonlyArray<Derivation> => {
      assert(Predicate.isTagged(tree, "Two"), `${message} expected Two`)
      return [[left, tree.left], [right, tree.right]]
    },
    Alt: ({ children }): ReadonlyArray<Derivation> => {
      assert(Predicate.isTagged(tree, "Pick"), `${message} expected Pick`)
      const chosen = children.findIndex(nullable)
      const child = children[chosen]
      assert(child !== undefined && chosen === tree.index,
        `${message} expected first nullable position ${String(chosen)}, actual ${String(tree.index)}`)
      return [[child, tree.child]]
    },
    Star: () => {
      assert(Predicate.isTagged(tree, "Many") && tree.children.length === 0,
        `${message} expected empty Many`)
      return []
    },
    Term: () => assert.fail(`${message} has a terminal shape`),
  })
}

type TreePair = readonly [Empty, Empty]

const compareContent = (
  message: string, expected: Empty, actual: Empty,
  seen: WeakMap<Empty, WeakSet<Empty>>,
): void => {
  const pending: Array<TreePair> = [[expected, actual]]
  for (const [wanted, found] of pending) {
    const mates = seen.get(wanted) ?? new WeakSet<Empty>()
    if (mates.has(found)) continue
    countStep()
    pending.push(...matchingChildren(message, wanted, found))
    mates.add(found)
    seen.set(wanted, mates)
  }
}

const matchingChildren = (
  message: string, wanted: Empty, found: Empty,
): ReadonlyArray<TreePair> => {
  return Match.valueTags(wanted, {
    Unit: () => {
      assert(Predicate.isTagged(found, "Unit"), `${message} expected Unit`)
      return []
    },
    One: ({ child }): ReadonlyArray<TreePair> => {
      assert(Predicate.isTagged(found, "One"), `${message} expected One`)
      return [[child, found.child]]
    },
    Two: ({ left, right }): ReadonlyArray<TreePair> => {
      assert(Predicate.isTagged(found, "Two"), `${message} expected Two`)
      return [[left, found.left], [right, found.right]]
    },
    Pick: ({ index, child }): ReadonlyArray<TreePair> => {
      assert(Predicate.isTagged(found, "Pick"), `${message} expected Pick`)
      assert(index === found.index, `${message} choice positions differ`)
      return [[child, found.child]]
    },
    Many: ({ children }) => {
      assert(Predicate.isTagged(found, "Many"), `${message} expected Many`)
      assert(children.length === found.children.length, `${message} repetition lengths differ`)
      return children.map((child, index): TreePair => {
        const other = found.children[index]
        assert(other !== undefined, `${message} missing repetition child`)
        return [child, other]
      })
    },
    Tok: () => assert.fail(`${message} unexpected token in an empty tree`),
  })
}
