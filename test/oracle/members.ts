import { Array as Arr, Effect, Match, Option, Random } from "effect"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { Expr, GrammarDescription, Input, RKind } from "./description.ts"

/**
 * Sample a derivation within twelve levels (design 11.5).
 * An unsuccessful attempt yields none; epsilon is a successful empty input.
 */
export const sampleMember = <K extends RKind>(
  description: GrammarDescription<K>,
): Effect.Effect<Option.Option<Input<K>>> =>
  sampleRule(description, description.start, 12)

const failed = Effect.succeed(Option.none())

const empty = <K extends RKind>(): Option.Option<Input<K>> =>
  Option.some(Object.freeze([]))

const sampleRule = <K extends RKind>(
  description: GrammarDescription<K>, name: string, depth: number,
): Effect.Effect<Option.Option<Input<K>>> => {
  const rule = description.rules.find(([target]) => target === name)
  return rule === undefined ? failed : sample(description, rule[1], depth)
}

const terminal = <K extends RKind>(
  kinds: ReadonlyArray<K>,
): Effect.Effect<Option.Option<Input<K>>> => Effect.gen(function*() {
  if (!Arr.isReadonlyArrayNonEmpty(kinds)) return Option.none()
  const kind = yield* Random.choice(kinds)
  const draw = yield* Random.nextIntBetween(0, 1)
  const token = Object.freeze({ kind, payload: draw === 0 ? zero : succ(zero) })
  return Option.some(Object.freeze([token]))
})

const joined = <K extends RKind>(
  left: Effect.Effect<Option.Option<Input<K>>>,
  right: () => Effect.Effect<Option.Option<Input<K>>>,
): Effect.Effect<Option.Option<Input<K>>> => Effect.gen(function*() {
  const first = yield* left
  if (Option.isNone(first)) return Option.none()
  const second = yield* right()
  return Option.map(second, (word) => Object.freeze([...first.value, ...word]))
})

// Each descent spends one level, even the recursive repetition production.
const sample = <K extends RKind>(
  description: GrammarDescription<K>, expression: Expr<K>, depth: number,
): Effect.Effect<Option.Option<Input<K>>> => Effect.suspend(() => {
  if (depth === 0) return failed
  const descend = (source: Expr<K>) => sample(description, source, depth - 1)
  return Match.valueTags(expression, {
    Term: ({ kinds }) => terminal(kinds),
    Pure: () => Effect.succeed(empty<K>()),
    Map: ({ source }) => descend(source),
    Label: ({ source }) => descend(source),
    Seq: ({ left, right }) => joined(descend(left), () => descend(right)),
    Alt: ({ alternatives }) => Arr.isReadonlyArrayNonEmpty(alternatives)
      ? Effect.flatMap(Random.choice(alternatives), descend) : failed,
    Star: ({ source }) => Effect.flatMap(Random.nextIntBetween(0, 1), (draw) =>
      draw === 0 ? Effect.succeed(empty<K>()) :
        joined(descend(source), () => descend(expression))),
    Ref: ({ name }) => sampleRule(description, name, depth - 1),
  })
})
