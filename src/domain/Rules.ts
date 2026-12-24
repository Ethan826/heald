import { Array as Arr, Option, Record as Rec } from "effect"
import { constant } from "effect/Function"
import { type Grammar, refNode } from "./Grammar.ts"
import { Owner } from "./Owner.ts"

/** A rule name paired with its source grammar (design 5.2). */
export type Rule<T, C, A> = readonly [string, Grammar<T, C, A>]

/** A record whose rule bodies have the declared result types (design 5.2). */
export type RuleRecord<T, C, R> = {
  readonly [K in keyof R]: Grammar<T, C, R[K]>
}

/** A builder's references, typed by their names (design 5.2). */
export interface RecordRefs<T, C, R> {
  readonly ref: <K extends keyof R & string>(name: K) => Grammar<T, C, R[K]>
}

/** Ordered rules with an owner and a typed start rule (design 5.2 and 12). */
export interface RuleSet<T, C, A, S extends A> {
  readonly owner: Owner
  readonly start: string
  readonly root: () => Option.Option<Grammar<T, C, S>>
  readonly lookup: (name: string) => Option.Option<Grammar<T, C, A>>
  readonly rules: ReadonlyArray<Rule<T, C, A>>
}

/** A rule set backed by a private record snapshot (design 5.2). */
export class RecordRules<T, C, R, K extends keyof R & string>
  implements RuleSet<T, C, R[keyof R], R[K]> {
  readonly owner = Owner.make()
  readonly start: K
  readonly #rules = Option.none<RuleRecord<T, C, R>>()

  constructor(
    build: (rules: RecordRefs<T, C, R>) => RuleRecord<T, C, R>,
    start: K,
  ) {
    this.start = start
    const ref: RecordRefs<T, C, R>["ref"] = (name) =>
      refNode(this.owner, name, () => this.#lookupTyped(name))
    this.#rules = Option.some(Object.freeze({ ...build({ ref }) }))
    Object.freeze(this)
  }

  /** Read the start rule at its declared type, if present (design 5.2). */
  readonly root = (): Option.Option<Grammar<T, C, R[K]>> =>
    this.#lookupTyped(this.start)

  /** Read an own rule by name, or return `none` (design 5.2 and 12). */
  readonly lookup = (name: string): Option.Option<Grammar<T, C, R[keyof R]>> => {
    const select = (rules: RuleRecord<T, C, R>) =>
      Rec.get<string, Grammar<T, C, R[keyof R]>>(rules, name)
    return Option.flatMap(this.#rules, select)
  }

  /** Enumerate fresh pairs in JavaScript string-key order (design 5.2). */
  get rules(): ReadonlyArray<Rule<T, C, R[keyof R]>> {
    const entries = Rec.toEntries<string, Grammar<T, C, R[keyof R]>>
    return Option.match(this.#rules, { onNone: constant(Arr.empty()), onSome: entries })
  }

  #lookupTyped<Name extends keyof R & string>(
    name: Name,
  ): Option.Option<Grammar<T, C, R[Name]>> {
    const select = (rules: RuleRecord<T, C, R>) =>
      Rec.get<Name, Grammar<T, C, R[Name]>>(rules, name)
    return Option.flatMap(this.#rules, select)
  }
}

/** A rule set backed by a private list of frozen pairs (design 5.2). */
export class ListRules<T, C, V> implements RuleSet<T, C, V, V> {
  readonly owner = Owner.make()
  readonly start: string
  readonly #rules: ReadonlyArray<Rule<T, C, V>> = Arr.empty()

  constructor(
    build: (
      ref: (name: string) => Grammar<T, C, V>,
    ) => ReadonlyArray<Rule<T, C, V>>,
    start: string,
  ) {
    this.start = start
    const ref = (name: string) =>
      refNode(this.owner, name, () => this.lookup(name))
    this.#rules = Object.freeze(Arr.map(build(ref), copyRule<T, C, V>))
    Object.freeze(this)
  }

  /** Read the first rule with the start name, if present (design 5.2). */
  readonly root = (): Option.Option<Grammar<T, C, V>> =>
    this.lookup(this.start)

  /** Read the first rule with the name, as in Lean's lookup (design 12). */
  readonly lookup = (name: string): Option.Option<Grammar<T, C, V>> => {
    const named = ([key]: Rule<T, C, V>): boolean => key === name
    const grammar = ([, body]: Rule<T, C, V>): Grammar<T, C, V> => body
    return Option.map(Arr.findFirst(this.#rules, named), grammar)
  }

  /** Read the frozen pairs in their original order (design 5.2). */
  get rules(): ReadonlyArray<Rule<T, C, V>> {
    return this.#rules
  }
}

/**
 * Build a record rule set with typed names and an inferred start (design 5.2).
 * Enumeration puts array-index keys first in numeric order, then other
 * string keys in insertion order. Use `fromList` to preserve any order.
 */
export const define = <T, C, R>() => <K extends keyof R & string>(
  build: (rules: RecordRefs<T, C, R>) => RuleRecord<T, C, R>,
  start: K,
): RecordRules<T, C, R, K> => new RecordRules(build, start)

/**
 * Build a list rule set, preserving order and duplicate names (design 5.2).
 * References and the start may name a rule that is absent.
 */
export const fromList = <T, C, V>(
  build: (
    ref: (name: string) => Grammar<T, C, V>,
  ) => ReadonlyArray<Rule<T, C, V>>,
  start: string,
): ListRules<T, C, V> => new ListRules(build, start)

const copyRule = <T, C, V>([name, body]: Rule<T, C, V>): Rule<T, C, V> =>
  Object.freeze([name, body])

Object.freeze(RecordRules.prototype)
Object.freeze(RecordRules)
Object.freeze(ListRules.prototype)
Object.freeze(ListRules)
