import { Array as Arr, Iterable, Option, Predicate, Record as Rec, Result }
  from "effect"
import { indexTable, makeChecked, type Checked } from "../domain/Checked.ts"
import { nodeId, shapeProductions, type Lowered, type NodeId, type Production }
  from "../domain/Lowered.ts"
import { enumerate, type Natural } from "../domain/Natural.ts"
import {
  ConflictKinds, type ConflictKind, type Lookahead, type Lookaheads,
  type Refusal,
} from "../domain/Refusal.ts"
import type { RuleSet } from "../domain/Rules.ts"
import { isEmpty, type TerminalAlgebra } from "../domain/TerminalAlgebra.ts"
import { epsilonTable } from "./epsilon.ts"
import { factorHint } from "./factorHint.ts"
import { firstSeq, firstTable } from "./first.ts"
import { followTable } from "./follow.ts"
import { itemsTable } from "./items.ts"
import { leftCycles } from "./leftCycles.ts"
import { lower } from "./lower.ts"
import { nullableTable, seqNullable } from "./nullable.ts"
import { productiveTable } from "./productive.ts"
import { reachableTable } from "./reachable.ts"

/**
 * Give FIRST of the right-hand side and, when it can match empty input,
 * join FOLLOW at the production's node, including its end-of-input flag.
 * @mirrors Heald.predict
 */
export const predict = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  tests: {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
    readonly follow: (node: NodeId) => Lookaheads<C>
  },
  { node, rhs }: Production<C>,
): Lookaheads<C> => {
  const first = firstSeq(algebra, tests.nullable, tests.first, rhs)
  if (!seqNullable(tests.nullable, rhs)) {
    return Object.freeze({ terminalClass: first, endOfInput: false })
  }
  const follow = tests.follow(node)
  return Object.freeze({
    terminalClass: algebra.union(first, follow.terminalClass),
    endOfInput: follow.endOfInput,
  })
}

/**
 * Classify a pair by nullability and FIRST overlap. Two nullable
 * productions always give follow/follow, even when their FIRST classes meet.
 * @mirrors Heald.conflictKind
 */
export const conflictKind = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  tests: {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
  },
  left: Production<C>, right: Production<C>,
): ConflictKind => {
  const leftNullable = seqNullable(tests.nullable, left.rhs)
  const rightNullable = seqNullable(tests.nullable, right.rhs)
  if (leftNullable && rightNullable) return ConflictKinds.FollowFollow
  if (!leftNullable && !rightNullable) return ConflictKinds.FirstFirst
  const first = ({ rhs }: Production<C>) =>
    firstSeq(algebra, tests.nullable, tests.first, rhs)
  const common = algebra.intersection(first(left), first(right))
  return isEmpty(algebra, common)
    ? ConflictKinds.FirstFollow : ConflictKinds.FirstFirst
}

/**
 * Return every shared prediction in row order and then alternative order.
 * Each row supplies its own productions, even when another row has its id.
 * End of input takes precedence as a witness. The lowered form and the
 * resulting list must each fit in one array.
 * @mirrors Heald.conflictsOf
 */
export const conflictsOf = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
): ReadonlyArray<Refusal<T, C>> => {
  const empty = Object.freeze({
    terminalClass: algebra.empty, endOfInput: false,
  })
  const nullable = indexTable(false, nullableTable(lowered))
  const first = indexTable(algebra.empty, firstTable(algebra, lowered))
  const follow = indexTable<Lookaheads<C>>(empty, followTable(algebra, lowered))
  const tests = { nullable, first, follow }
  type Prediction = readonly [Production<C>, Lookaheads<C>]
  const prediction = (production: Production<C>): Prediction =>
    [production, predict(algebra, tests, production)]
  const witnessOf = (shared: Lookaheads<C>): Option.Option<Lookahead<T>> => {
    const tokenWitness = (token: T): Lookahead<T> =>
      Object.freeze({ _tag: "Token", token })
    return shared.endOfInput
      ? Option.some(Object.freeze({ _tag: "EndOfInput" }))
      : Option.map(algebra.witness(shared.terminalClass), tokenWitness)
  }
  const pair = ([left, before]: Prediction, [right, after]: Prediction):
    Option.Option<Refusal<T, C>> => {
    if (left.index >= right.index) return Option.none()
    const terminalClass = algebra.intersection(
      before.terminalClass, after.terminalClass,
    )
    const shared = Object.freeze({
      terminalClass,
      endOfInput: before.endOfInput && after.endOfInput,
    })
    const indices = { left: left.index, right: right.index }
    const refusal = (witness: Lookahead<T>): Refusal<T, C> => Object.freeze({
      _tag: "Conflict", node: left.node, ...indices, shared, witness,
      kind: conflictKind(algebra, tests, left, right),
      hint: factorHint(algebra, lowered, nullable, left.node, indices),
    })
    return Option.map(witnessOf(shared), refusal)
  }
  const inRow = ({ id, shape }: Lowered<C>["nodes"][number]) => {
    const alternatives = Arr.map(shapeProductions(id, shape), prediction)
    const after = (left: Prediction) =>
      Iterable.getSomes(Iterable.map(alternatives, right => pair(left, right)))
    return Iterable.flatMap(alternatives, after)
  }
  // Each iterator consumes a finite row or alternative list.
  return Object.freeze(Arr.fromIterable(Iterable.flatMap(lowered.nodes, inRow)))
}

/**
 * Check names, then structure, then conflicts. Report every problem from
 * the first stage that has any. On success, retain the original source with
 * its analysis tables. Checking calls no action, resolver or source root.
 * The lowered form and refusal list must each fit in one array.
 * @mirrors Heald.check
 */
export const check = <T, C, A>(
  algebra: TerminalAlgebra<T, C>, source: RuleSet<T, C, unknown, A>,
): Result.Result<
  Checked<T, C, A>, Arr.NonEmptyReadonlyArray<Refusal<T, C>>
> => {
  type Fault = Refusal<T, C>
  type Row = Lowered<C>["nodes"][number]
  const lowered = lower(source)
  const names = Arr.map(source.rules, ([name]) => name)
  const nameRefusals = (): ReadonlyArray<Fault> => {
    type NamedPosition = readonly [string, Natural]
    type Duplicate = Extract<Fault, { _tag: "DuplicateRule" }>
    const indexed = enumerate(names)
    const groups = Arr.groupBy(indexed, ([name]) => name)
    const duplicate = ([name, position]: NamedPosition):
      Option.Option<Fault> => {
      const atFirst = (entries: Arr.NonEmptyArray<NamedPosition>) => {
        const [[, first]] = entries
        if (position !== first) return Option.none<Fault>()
        const rest = Arr.tailNonEmpty(entries)
        if (!Arr.isReadonlyArrayNonEmpty(rest)) {
          return Option.none<Fault>()
        }
        const later = Arr.map(rest, ([, index]) => index)
        const positions: Duplicate["positions"] =
          Object.freeze([first, ...later])
        return Option.some<Fault>(
          Object.freeze({ _tag: "DuplicateRule", name, positions }),
        )
      }
      return Option.flatMap(Rec.get(groups, name), atFirst)
    }
    const undefinedRule = ({ id: site, shape }: Row): Option.Option<Fault> => {
      if (!Predicate.isTagged(shape, "Ref")) return Option.none()
      const name = shape.target.rule
      return Option.isNone(source.lookup(name))
        ? Option.some(Object.freeze({ _tag: "UndefinedRule", name, site }))
        : Option.none()
    }
    const foreign = ({ id: site, shape }: Row): Option.Option<Fault> =>
      Predicate.isTagged(shape, "Ref") && !source.owner.same(shape.owner)
        ? Option.some(Object.freeze({
          _tag: "ForeignReference", name: shape.target.rule, site,
        }))
        : Option.none()
    const start: ReadonlyArray<Fault> =
      Option.isNone(source.lookup(source.start))
        ? [Object.freeze({ _tag: "UndefinedStart", name: source.start })]
        : Arr.empty()
    // Visit duplicates in rule order independently of record key order.
    return [
      ...Arr.getSomes(Iterable.map(indexed, duplicate)),
      ...Arr.getSomes(Iterable.map(lowered.nodes, undefinedRule)),
      ...Arr.getSomes(Iterable.map(lowered.nodes, foreign)),
      ...start,
    ]
  }
  const structureRefusals = (): ReadonlyArray<Fault> => {
    const productive = indexTable(false, productiveTable(algebra, lowered))
    const reachable = indexTable(false, reachableTable(lowered))
    const parentProductive = ({ rule, path }: NodeId) =>
      Arr.isReadonlyArrayEmpty(path)
      || productive(nodeId(rule, Arr.dropRight(path, 1)))
    const nonproductive = ({ id }: Row): Option.Option<Fault> =>
      !productive(id) && parentProductive(id)
        ? Option.some(Object.freeze({ _tag: "Nonproductive", node: id }))
        : Option.none()
    const unreachable = (name: string): Option.Option<Fault> =>
      reachable(nodeId(name, Arr.empty())) ? Option.none()
        : Option.some(Object.freeze({ _tag: "UnreachableRule", name }))
    const leftRecursion = (cycle: ReadonlyArray<NodeId>): Fault =>
      Object.freeze({ _tag: "LeftRecursion", cycle })
    return [
      ...Arr.getSomes(Iterable.map(lowered.nodes, nonproductive)),
      ...Arr.getSomes(Iterable.map(names, unreachable)),
      ...Arr.map(leftCycles(lowered), leftRecursion),
    ]
  }
  const naming = nameRefusals()
  if (Arr.isReadonlyArrayNonEmpty(naming)) {
    return Result.fail(Object.freeze(naming))
  }
  const structure = structureRefusals()
  if (Arr.isReadonlyArrayNonEmpty(structure)) {
    return Result.fail(Object.freeze(structure))
  }
  const conflicts = conflictsOf(algebra, lowered)
  if (Arr.isReadonlyArrayNonEmpty(conflicts)) return Result.fail(conflicts)
  return Result.succeed(makeChecked({
    algebra, source, lowered,
    nullable: nullableTable(lowered), first: firstTable(algebra, lowered),
    items: itemsTable(algebra, lowered), epsilon: epsilonTable(lowered),
  }))
}
