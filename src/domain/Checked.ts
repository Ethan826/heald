import { Array as Arr, Hash, HashMap, Match, MutableList, Option } from "effect"
import { constant, identity } from "effect/Function"
import type { Item } from "./Diagnostic.ts"
import {
  nodeId, nodeIdEquivalence, type Lowered, type NodeId, type Shape,
} from "./Lowered.ts"
import type { RuleSet } from "./Rules.ts"
import type { TerminalAlgebra } from "./TerminalAlgebra.ts"
import type { Tree } from "./Tree.ts"

/** Ordered entries keyed by node id (Lean Table). */
export type Table<V> = ReadonlyArray<readonly [NodeId, V]>

/** Parts supplied by analysis, including its terminal algebra. */
export interface CheckedParts<T, C, A> {
  readonly algebra: TerminalAlgebra<T, C>
  readonly source: RuleSet<T, C, unknown, A>
  readonly lowered: Lowered<C>
  readonly nullable: Table<boolean>
  readonly first: Table<C>
  readonly items: Table<ReadonlyArray<Item<C>>>
  readonly epsilon: Table<Option.Option<Tree<T>>>
}

/** An opaque snapshot of successful analysis (Lean Checked). */
export class Checked<T, C, A> implements CheckedParts<T, C, A> {
  readonly algebra: TerminalAlgebra<T, C>
  readonly #source: RuleSet<T, C, unknown, A>
  readonly lowered: Lowered<C>
  readonly nullable: Table<boolean>
  readonly first: Table<C>
  readonly items: Table<ReadonlyArray<Item<C>>>
  readonly epsilon: Table<Option.Option<Tree<T>>>

  private constructor(parts: CheckedParts<T, C, A>) {
    this.algebra = parts.algebra
    this.#source = parts.source
    this.lowered = freezeLowered(parts.lowered)
    this.nullable = freezeTable(parts.nullable, identity)
    this.first = freezeTable(parts.first, identity)
    this.items = freezeTable(parts.items, freezeItems)
    this.epsilon = freezeTable(parts.epsilon, freezeEpsilon)
    Object.freeze(this)
  }

  /** The original rule snapshot. */
  get source(): RuleSet<T, C, unknown, A> {
    return this.#source
  }

  /** Snapshot the supplied analysis without changing it. */
  static make<T, C, A>(parts: CheckedParts<T, C, A>): Checked<T, C, A> {
    return new Checked(parts)
  }
}

/**
 * Copy and freeze the analysis containers.
 * Preserve the algebra, source, classes and already frozen trees by identity.
 */
export const makeChecked = <T, C, A>(
  parts: CheckedParts<T, C, A>,
): Checked<T, C, A> => Checked.make(parts)

/**
 * Read the first entry with a structurally equal id, or the fallback.
 * @mirrors Heald.Table.valueAt
 */
export const valueAt = <V>(fallback: V, table: Table<V>, node: NodeId): V => {
  const matches = ([id]: readonly [NodeId, V]) => nodeIdEquivalence(id, node)
  const entry = ([, value]: readonly [NodeId, V]) => value
  return Option.getOrElse(
    Option.map(Arr.findFirst(table, matches), entry), constant(fallback),
  )
}

/**
 * Index rows once for repeated reads. This answers as `valueAt` does and
 * is tested equal to it, including absent ids and repeated rows. Hash
 * buckets preserve table order so structural equality still decides a match.
 */
export const indexTable = <V>(
  fallback: V, table: Table<V>,
): (node: NodeId) => V => {
  type Row = Table<V>[number]
  const hashStep = (hash: number, step: number) =>
    Hash.combine(hash, Hash.number(step))
  const key = ({ rule, path }: NodeId) =>
    Arr.reduce(path, Hash.string(rule), hashStep)
  const grouped = HashMap.mutate(
    HashMap.empty<number, MutableList.MutableList<Row>>(), (buckets) => {
      const add = (row: Row): void => {
        const [id] = row
        const hash = key(id)
        const bucket = Option.getOrElse(HashMap.get(buckets, hash), () => {
          const fresh = MutableList.make<Row>()
          HashMap.set(buckets, hash, fresh)
          return fresh
        })
        MutableList.append(bucket, row)
      }
      Arr.forEach(table, add)
    })
  const freezeBucket = (bucket: MutableList.MutableList<Row>): Table<V> =>
    Object.freeze(MutableList.toArray(bucket))
  const buckets = HashMap.map(grouped, freezeBucket)
  return (node) => Option.match(HashMap.get(buckets, key(node)), {
    onNone: constant(fallback),
    onSome: (bucket) => valueAt(fallback, bucket, node),
  })
}

/**
 * Read nullability, defaulting to false when absent.
 * @mirrors Heald.Checked.nullableOf
 */
export const nullableOf = <T, C, A>(
  checked: Checked<T, C, A>, node: NodeId,
): boolean => valueAt(false, checked.nullable, node)

/**
 * Read FIRST, defaulting to the algebra's empty class when absent.
 * @mirrors Heald.Checked.firstOf
 */
export const firstOf = <T, C, A>(
  checked: Checked<T, C, A>, node: NodeId,
): C => valueAt(checked.algebra.empty, checked.first, node)

/**
 * Read expectation items, defaulting to a frozen empty list when absent.
 * @mirrors Heald.Checked.itemsOf
 */
export const itemsOf = <T, C, A>(
  checked: Checked<T, C, A>, node: NodeId,
): ReadonlyArray<Item<C>> =>
  valueAt(Object.freeze(Arr.empty()), checked.items, node)

/**
 * Read the empty derivation, defaulting to none when absent.
 * @mirrors Heald.Checked.epsilonOf
 */
export const epsilonOf = <T, C, A>(
  checked: Checked<T, C, A>, node: NodeId,
): Option.Option<Tree<T>> => valueAt(Option.none(), checked.epsilon, node)

const freezeId = (id: NodeId): NodeId => nodeId(id.rule, id.path)

/** Copy each shape and its child ids. */
const freezeShape = <C>(shape: Shape<C>): Shape<C> =>
  Match.valueTags(shape, {
    Term: (entry) => Object.freeze({ ...entry }),
    Pure: (entry) => Object.freeze({ ...entry }),
    Map: (entry) => Object.freeze({ ...entry, child: freezeId(entry.child) }),
    Seq: (entry) => Object.freeze({
      ...entry, left: freezeId(entry.left), right: freezeId(entry.right),
    }),
    Alt: (entry) => Object.freeze({
      ...entry, children: Object.freeze(Arr.map(entry.children, freezeId)),
    }),
    Star: (entry) => Object.freeze({ ...entry, child: freezeId(entry.child) }),
    Label: (entry) => Object.freeze({ ...entry, child: freezeId(entry.child) }),
    Ref: (entry) => Object.freeze({ ...entry, target: freezeId(entry.target) }),
  })

const freezeLowered = <C>(lowered: Lowered<C>): Lowered<C> => {
  const freezeNode = (entry: Lowered<C>["nodes"][number]) =>
    Object.freeze({ id: freezeId(entry.id), shape: freezeShape(entry.shape) })
  return Object.freeze({
    start: freezeId(lowered.start),
    nodes: Object.freeze(Arr.map(lowered.nodes, freezeNode)),
  })
}

const freezeTable = <V>(table: Table<V>, freezeEntry: (entry: V) => V):
  Table<V> => {
  const freezePair = (
    [id, entry]: readonly [NodeId, V],
  ): readonly [NodeId, V] =>
    Object.freeze([freezeId(id), freezeEntry(entry)])
  return Object.freeze(Arr.map(table, freezePair))
}

const freezeItem = <C>(item: Item<C>): Item<C> => Match.valueTags(item, {
  Class: (entry) => Object.freeze({ ...entry }),
  Label: (entry) => Object.freeze({ ...entry, node: freezeId(entry.node) }),
  EndOfInput: (entry) => Object.freeze({ ...entry }),
})

const freezeItems = <C>(
  items: ReadonlyArray<Item<C>>,
): ReadonlyArray<Item<C>> =>
  Object.freeze(Arr.map(items, freezeItem))

/** Preserve shared trees and Effect's shared none. */
const freezeEpsilon = <T>(
  entry: Option.Option<Tree<T>>,
): Option.Option<Tree<T>> => Option.match(entry, {
  onNone: Option.none,
  onSome: (tree) => Object.freeze(Option.some(tree)),
})

Object.freeze(Checked.prototype)
Object.freeze(Checked)
