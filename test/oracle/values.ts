import { Match } from "effect"
import { succ, zero } from "../../src/domain/Natural.ts"
import type {
  Binary, ListAction, RKind, Token, Unary, Value,
} from "./description.ts"

/** Wrap the actual token, keeping its identity (design 11.3). */
export const tokenValue = <K extends RKind>(token: Token<K>): Value<K> =>
  Object.freeze({ _tag: "Token", token })

const nullValue: Value<never> = Object.freeze({ _tag: "Null" })

const first = <K extends RKind>(value: Value<K>): Value<K> =>
  Match.value(value).pipe(
    Match.tag("Pair", ({ left }) => left),
    Match.orElse(() => nullValue),
  )

const second = <K extends RKind>(value: Value<K>): Value<K> =>
  Match.value(value).pipe(
    Match.tag("Pair", ({ right }) => right),
    Match.orElse(() => nullValue),
  )

/** Capture a named unary action; project Null from non-pairs (design 11.3). */
export const unaryAction = <K extends RKind>(name: Unary<K>):
  (value: Value<K>) => Value<K> =>
  Match.value(name).pipe(
    Match.withReturnType<(value: Value<K>) => Value<K>>(),
    Match.tags({
      Id: () => (value) => value,
      Tag: ({ name }) => (value) => Object.freeze({ _tag: "Tag", name, value }),
      Fst: () => first<K>,
      Snd: () => second<K>,
      Const: ({ value }) => () => value,
    }),
    Match.exhaustive,
  )

/** Pair arguments in order or return a selected argument (design 11.3). */
export const binaryAction = <K extends RKind>(name: Binary) =>
  (left: Value<K>, right: Value<K>): Value<K> => Match.value(name).pipe(
    Match.withReturnType<Value<K>>(),
    Match.when("pair", () => Object.freeze({ _tag: "Pair", left, right })),
    Match.when("left", () => left),
    Match.when("right", () => right),
    Match.exhaustive,
  )

/** Copy an ordered list, or count its entries from zero (design 11.3). */
export const listAction = <K extends RKind>(name: ListAction) =>
  (values: ReadonlyArray<Value<K>>): Value<K> => Match.value(name).pipe(
    Match.withReturnType<Value<K>>(),
    Match.when("list", () =>
      Object.freeze({ _tag: "List", values: Object.freeze([...values]) })),
    Match.when("count", () =>
      Object.freeze({ _tag: "Nat", value: values.reduce(succ, zero) })),
    Match.exhaustive,
  )
