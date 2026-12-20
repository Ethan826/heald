import { Array as Arr, Match, Option } from "effect"
import type { Grammar } from "../../src/domain/Grammar.ts"
import type { Rule } from "../../src/domain/Rules.ts"

/** The structured alphabet used by the Domain tests in design 5.3. */
export interface Token {
  readonly kind: string
  readonly text: string
}

/** A class is a list of admitted kinds, as in design 5.3. */
export type KindClass = ReadonlyArray<string>

/** A token for design 5.3 tests whose text defaults to its kind. */
export const token = (kind: string, text = kind): Token => ({ kind, text })

/** An observable prefix match from design 5.1 and Lean's `SSem`. */
export interface Prefix<T = Token> {
  readonly value: unknown
  readonly left: ReadonlyArray<T>
}

type Matches<T> = Option.Option<ReadonlyArray<Prefix<T>>>

const collect = <T, Value>(
  items: ReadonlyArray<Value>,
  visit: (item: Value) => Matches<T>,
): Matches<T> => Option.map(Option.all(Arr.map(items, visit)), Arr.flatten)

/**
 * Invoke a stored source action after name lookup erased its input type.
 * This untyped boundary is confined to test interpreters of Lean seval;
 * callers supply the values of the referenced rules in the value domain.
 */
export const invoke = (
  action: (...args: ReadonlyArray<never>) => unknown,
  args: ReadonlyArray<unknown>,
): unknown => Reflect.apply(action, undefined, args)

const transform = <T>(
  matches: Matches<T>,
  action: (match: Prefix<T>) => unknown,
): Matches<T> => {
  const yieldValue = (match: Prefix<T>): Prefix<T> => ({
    value: action(match), left: match.left,
  })
  return Option.map(matches, Arr.map(yieldValue))
}

/**
 * Read small grammars by 5.1 and Lean's `SValid` and `seval`. Each path
 * has a reference budget. A nullable repetition or exhausted budget
 * gives `none`. A finished search with no matches gives `some([])`.
 *
 * Looking up a rule by name loses its result type. The reader avoids
 * `resolve` so it can check name lookup independently of the resolver.
 * It therefore calls stored actions with values whose types the compiler
 * has not checked against the action parameters.
 */
export const readWith = <T, C>(
  member: (terminals: C, token: T) => boolean,
  source: Grammar<T, C, unknown>,
  input: ReadonlyArray<T>,
  rules: ReadonlyArray<Rule<T, C, unknown>> = [],
  references = 0,
): Matches<T> => {
  type Source = Grammar<T, C, unknown>
  type Input = ReadonlyArray<T>
  const completed = (...matches: ReadonlyArray<Prefix<T>>): Matches<T> =>
    Option.some(matches)
  const visit = (grammar: Source, left: Input, budget: number): Matches<T> => {
    const descend = (child: Source): Matches<T> => visit(child, left, budget)
    return Match.value(grammar).pipe(
      Match.tag("Term", (node) => {
        const consume = (head: T): Matches<T> =>
          member(node.terminalClass, head)
            ? completed({ value: node.value(head), left: left.slice(1) })
            : completed()
        return Option.match(Arr.head(left), {
          onNone: completed, onSome: consume,
        })
      }),
      Match.tag("Pure", (node) => completed({ value: node.value, left })),
      Match.tag("Map", (node) => node.open((child, action) => {
        const apply = (match: Prefix<T>) => invoke(action, [match.value])
        return transform(descend(child), apply)
      })),
      Match.tag("Zip", (node) => node.open((first, second, action) => {
        const pair = (head: Prefix<T>): Matches<T> => {
          const apply = (tail: Prefix<T>) =>
            invoke(action, [head.value, tail.value])
          return transform(visit(second, head.left, budget), apply)
        }
        const combine = (matches: ReadonlyArray<Prefix<T>>) =>
          collect(matches, pair)
        return Option.flatMap(descend(first), combine)
      })),
      Match.tag("OneOf", (node) => collect(node.alternatives, descend)),
      Match.tag("Many", (node) => node.open((child, action) => {
        const repeat = (
          rest: Input, values: ReadonlyArray<unknown>,
        ): Matches<T> => {
          const more = (match: Prefix<T>): Matches<T> =>
            match.left.length < rest.length
              ? repeat(match.left, [...values, match.value])
              : Option.none()
          const extend = (matches: ReadonlyArray<Prefix<T>>) =>
            collect(matches, more)
          const stop = (longer: ReadonlyArray<Prefix<T>>) => [
            { value: invoke(action, [values]), left: rest }, ...longer,
          ]
          const longer = Option.flatMap(visit(child, rest, budget), extend)
          return Option.map(longer, stop)
        }
        return repeat(left, [])
      })),
      Match.tag("Label", (node) => descend(node.source)),
      Match.tag("Ref", (node) => {
        const named = ([name]: Rule<T, C, unknown>) =>
          name === node.name
        const follow = ([, child]: Rule<T, C, unknown>): Matches<T> =>
          budget > 0 ? visit(child, left, budget - 1) : Option.none()
        return Option.match(Arr.findFirst(rules, named), {
          onNone: completed, onSome: follow,
        })
      }),
      Match.exhaustive,
    )
  }
  return visit(source, input, references)
}

/** Read a grammar of the structured test alphabet (design 5.3). */
export const read = (
  source: Grammar<Token, KindClass, unknown>,
  input: ReadonlyArray<Token>,
  rules: ReadonlyArray<Rule<Token, KindClass, unknown>> = [],
  references = 0,
): Matches<Token> => {
  const member = (terminals: KindClass, head: Token) =>
    terminals.includes(head.kind)
  return readWith(member, source, input, rules, references)
}
