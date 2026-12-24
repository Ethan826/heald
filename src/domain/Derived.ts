import { Array as Arr, Option } from "effect"
import { constant } from "effect/Function"
import { type Grammar, many, map, oneOf, pure, zipWith } from "./Grammar.ts"

/** The empty choice, which has no matches (design 5.1). */
export const fail: Grammar<unknown, never, never> = oneOf()

/** Match two sources in order and yield their values as a pair (design 5.1). */
export const zip = <T, C, A, B>(
  left: Grammar<T, C, A>,
  right: Grammar<T, C, B>,
) => zipWith(left, right, pair<A, B>)

/** Match a function and then its argument, and apply it (design 5.1). */
export const ap = <T, C, A, B>(
  action: Grammar<T, C, (value: A) => B>,
  argument: Grammar<T, C, A>,
) => zipWith(action, argument, apply<A, B>)

/** Replace each match's value with a constant (design 5.1). */
export const as = <T, C, A, B>(source: Grammar<T, C, A>, value: B) =>
  map(source, constant(value))

/** Match two sources in order and keep the left value (design 5.1). */
export const zipLeft = <T, C, A, B>(
  left: Grammar<T, C, A>,
  right: Grammar<T, C, B>,
) => zipWith(left, right, keepLeft<A>)

/** Match two sources in order and keep the right value (design 5.1). */
export const zipRight = <T, C, A, B>(
  left: Grammar<T, C, A>,
  right: Grammar<T, C, B>,
) => zipWith(left, right, keepRight<B>)

/** Offer the source value or an empty match yielding `none` (design 5.1). */
export const optional = <T, C, A>(source: Grammar<T, C, A>) =>
  oneOf<T, C, Option.Option<A>>(map(source, Option.some), pure(Option.none()))

/** Match at least one item and yield all values in order (design 5.1). */
export const many1 = <T, C, A>(source: Grammar<T, C, A>) =>
  zipWith(source, many(source), cons<A>)

/** Match at least one item, with separators only between items (design 5.1). */
export const sepBy1 = <T, C, A, B>(
  source: Grammar<T, C, A>,
  separator: Grammar<T, C, B>,
) => zipWith(source, many(zipRight(separator, source)), cons<A>)

/** Match zero or more items separated by delimiters (design 5.1). */
export const sepBy = <T, C, A, B>(
  source: Grammar<T, C, A>,
  separator: Grammar<T, C, B>,
) => map(optional(sepBy1(source, separator)), toArray<A>)

/** Fold operator and operand pairs from the left (design 5.1). */
export const chainLeft = <T, C, A>(
  source: Grammar<T, C, A>,
  operator: Grammar<T, C, Operator<A>>,
) => zipWith(source, many(zip(operator, source)), foldLeft<A>)

/** Fold operator and operand pairs from the right (design 5.1). */
export const chainRight = <T, C, A>(
  source: Grammar<T, C, A>,
  operator: Grammar<T, C, Operator<A>>,
) => zipWith(source, many(zip(operator, source)), foldRight<A>)

/** Match delimiters and yield the value between them (design 5.1). */
export const between = <T, C, Opening, Closing, A>(
  opening: Grammar<T, C, Opening>,
  closing: Grammar<T, C, Closing>,
  source: Grammar<T, C, A>,
) => zipRight(opening, zipLeft(source, closing))

type Operator<A> = (left: A, right: A) => A
type Operation<A> = readonly [Operator<A>, A]

const pair = <A, B>(left: A, right: B): readonly [A, B] => [left, right]
const apply = <A, B>(action: (value: A) => B, value: A): B => action(value)
const keepLeft = <A>(left: A): A => left
const keepRight = <A>(...[, right]: readonly [unknown, A]): A => right

const cons = <A>(
  head: A, tail: ReadonlyArray<A>,
): Arr.NonEmptyReadonlyArray<A> => [head, ...tail]

const toArray = <A>(
  values: Option.Option<ReadonlyArray<A>>,
): ReadonlyArray<A> => Option.getOrElse(values, constant(Arr.empty()))

const foldLeft = <A>(first: A, operations: ReadonlyArray<Operation<A>>): A => {
  const step = (left: A, [operator, right]: Operation<A>): A =>
    operator(left, right)
  return Arr.reduce(operations, first, step)
}

/** Keep the next operator with the already grouped suffix (design 5.1). */
const foldRight = <A>(first: A, operations: ReadonlyArray<Operation<A>>): A => {
  const finish = (left: A, suffix: Option.Option<Operation<A>>): A => {
    const combine = ([operator, right]: Operation<A>): A =>
      operator(left, right)
    return Option.match(suffix, { onNone: constant(left), onSome: combine })
  }
  const step = (
    suffix: Option.Option<Operation<A>>,
    [operator, operand]: Operation<A>,
  ): Option.Option<Operation<A>> =>
    Option.some([operator, finish(operand, suffix)])
  return finish(first, Arr.reduceRight(operations, Option.none(), step))
}
