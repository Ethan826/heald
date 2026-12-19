import { Array as Arr, Effect, Match, Random } from "effect"
import { succ, zero } from "../../src/domain/Natural.ts"
import type {
  Binary, Expr, GrammarDescription, Input, ListAction, ReferenceOwner,
  RKind, Token, Unary, Value,
} from "./description.ts"
import { rKinds } from "./alphabet.ts"

/** Generate an expression with the exact budget (design 11.5). */
export const expressionR = (
  budget: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10,
): Effect.Effect<Expr<RKind>> => expression(budget)

const expression = (budget: number): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    if (budget === 1) return yield* leaf()
    const constructors = ["Map", "Star", "Label", "Alt"] as const
    const selected = yield* (budget === 2
      ? Random.choice(constructors)
      : Random.choice([...constructors, "Seq"] as const))
    const remaining = budget - 1
    return yield* Match.value(selected).pipe(
      Match.when("Map", () => mapped(remaining)),
      Match.when("Star", () => repeated(remaining)),
      Match.when("Label", () => Effect.map(expression(remaining), (source):
        Expr<RKind> => Object.freeze({ _tag: "Label", name: "L", source }))),
      Match.when("Alt", () => alternative(remaining)),
      Match.when("Seq", () => sequence(remaining)),
      Match.exhaustive,
    )
  })

/** One foreign ticket in twenty (design 11.5). */
export const referenceOwner = (): Effect.Effect<ReferenceOwner> =>
  Effect.map(Random.nextIntBetween(1, 20), (draw) => draw === 1 ? 1 : 0)

/** Draw an ordered rule list and a present start (design 11.5). */
export const descriptionR = (): Effect.Effect<GrammarDescription<RKind>> =>
  Effect.gen(function*() {
    const count = yield* Random.nextIntBetween(1, 3)
    const rules = yield* Effect.forEach(Arr.range(0, count - 1),
      (index) => Effect.gen(function*() {
        const budget = yield* Random.nextIntBetween(1, 10)
        const body = yield* expression(budget)
        return Object.freeze<readonly [string, Expr<RKind>]>(
          [String(index), body])
      }))
    const start = String(yield* Random.nextIntBetween(0, count - 1))
    return Object.freeze({ owner: 0, rules: Object.freeze(rules), start })
  })

/** Draw a token word through length twelve (design 11.5). */
export const randomInput = (): Effect.Effect<Input<RKind>> =>
  Effect.gen(function*() {
    const length = yield* Random.nextIntBetween(0, 12)
    const tokens = yield* Effect.forEach(
      Array.from({ length }, () => zero), randomToken)
    return Object.freeze(tokens)
  })

const randomToken = (): Effect.Effect<Token<RKind>> =>
  Effect.gen(function*() {
    const kind = yield* Random.choice(["a", "b", "c", "d"] as const)
    const payload = yield* Random.nextIntBetween(0, 1)
    return Object.freeze({ kind, payload: payload === 0 ? zero : succ(zero) })
  })

const nothing: Value<RKind> = Object.freeze({ _tag: "Null" })
const first: Value<RKind> = Object.freeze({ _tag: "Nat", value: zero })
const second: Value<RKind> = Object.freeze({ _tag: "Nat", value: succ(zero) })
const palette: Arr.NonEmptyReadonlyArray<Value<RKind>> = Object.freeze([
  nothing, first, second,
  Object.freeze({ _tag: "Token", token: Object.freeze({
    kind: "a", payload: succ(zero),
  }) }),
  Object.freeze({ _tag: "Pair", left: first, right: second }),
  Object.freeze({ _tag: "Tag", name: "m", value: first }),
  Object.freeze({ _tag: "List", values: Object.freeze([]) }),
  Object.freeze({ _tag: "List", values: Object.freeze([second, first]) }),
])

const leaf = (): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    const selected = yield* Random.choice(
      ["Term", "Pure", "Ref", "Alt"] as const)
    return yield* Match.value(selected).pipe(
      Match.when("Term", () => randomClass()),
      Match.when("Pure", () => Effect.map(Random.choice(palette), (value):
        Expr<RKind> => Object.freeze({ _tag: "Pure", value }))),
      Match.when("Ref", () => Effect.gen(function*() {
        const name = yield* Random.choice(["0", "1", "2"] as const)
        const owner = yield* referenceOwner()
        return Object.freeze<Expr<RKind>>({ _tag: "Ref", owner, name })
      })),
      Match.when("Alt", () => Effect.succeed(Object.freeze<Expr<RKind>>({
        _tag: "Alt", alternatives: Object.freeze([]),
      }))),
      Match.exhaustive,
    )
  })

const randomClass = (): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    const admitted = yield* Effect.filter(rKinds, () =>
      Effect.map(Random.nextIntBetween(0, 1), (draw) => draw === 1))
    return Object.freeze({ _tag: "Term", kinds: Object.freeze(admitted) })
  })

const unary = (): Effect.Effect<Unary<RKind>> => Effect.gen(function*() {
  const selected = yield* Random.choice(
    ["Id", "Tag", "Fst", "Snd", "Const"] as const)
  return yield* Match.value(selected).pipe(
    Match.when("Id", () => Effect.succeed(Object.freeze<Unary<RKind>>({
      _tag: "Id",
    }))),
    Match.when("Tag", () => Effect.succeed(Object.freeze<Unary<RKind>>({
      _tag: "Tag", name: "m",
    }))),
    Match.when("Fst", () => Effect.succeed(Object.freeze<Unary<RKind>>({
      _tag: "Fst",
    }))),
    Match.when("Snd", () => Effect.succeed(Object.freeze<Unary<RKind>>({
      _tag: "Snd",
    }))),
    Match.when("Const", () => Effect.map(Random.choice(palette), (value) =>
      Object.freeze<Unary<RKind>>({ _tag: "Const", value }))),
    Match.exhaustive,
  )
})

const mapped = (budget: number): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    const action = yield* unary()
    const source = yield* expression(budget)
    return Object.freeze({ _tag: "Map", action, source })
  })

const repeated = (budget: number): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    const action: ListAction = yield* Random.choice(["list", "count"] as const)
    const source = yield* expression(budget)
    return Object.freeze({ _tag: "Star", action, source })
  })

const sequence = (budget: number): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    const split = yield* Random.nextIntBetween(1, budget - 1)
    const action: Binary = yield* Random.choice(
      ["pair", "left", "right"] as const)
    const left = yield* expression(split)
    const right = yield* expression(budget - split)
    return Object.freeze({ _tag: "Seq", action, left, right })
  })

// At each partition step, reserve one constructor for every later child.
const alternative = (budget: number): Effect.Effect<Expr<RKind>> =>
  Effect.gen(function*() {
    const arity = yield* Random.nextIntBetween(1, budget)
    const alternatives: Array<Expr<RKind>> = []
    let remaining = budget
    for (let children = arity; children > 0; children -= 1) {
      const size = children === 1 ? remaining :
        yield* Random.nextIntBetween(1, remaining - children + 1)
      alternatives.push(yield* expression(size))
      remaining -= size
    }
    return Object.freeze({
      _tag: "Alt", alternatives: Object.freeze(alternatives),
    })
  })
