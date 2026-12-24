import {
  Array as Arr, Equivalence, HashMap, Option, Predicate, Result,
} from "effect"

/**
 * The total operations the core needs from an alphabet (design 5.3).
 * Every instance keeps these laws, which K3 tests:
 * - a token is in `union(a, b)` exactly when it is in `a` or in `b`, and
 *   in `intersection(a, b)` exactly when it is in both;
 * - `only(u)` holds exactly the tokens equal to `u`, and no class holds one
 *   of two equal tokens without the other;
 * - `witness(c)` is none exactly when no token is in `c`, and otherwise the
 *   first member of `c` in the instance's witness order.
 */
export interface TerminalAlgebra<T, C> {
  /** Whether the class holds the token. */
  readonly member: (terminals: C, token: T) => boolean
  /** The class of exactly the tokens equal to this one. */
  readonly only: (token: T) => C
  /** The tokens in either class. */
  readonly union: (left: C, right: C) => C
  /** The tokens in both classes. */
  readonly intersection: (left: C, right: C) => C
  /** The class's first member in witness order, or none when it is empty. */
  readonly witness: (terminals: C) => Option.Option<T>
  /** The class with no token. */
  readonly empty: C
  /** Whether two classes hold the same tokens. */
  readonly equivalence: Equivalence.Equivalence<C>
}

/** A class is empty exactly when it has no witness (design 5.3). */
export const isEmpty = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  terminals: C,
): boolean => Option.isNone(algebra.witness(terminals))

/** A frozen set of distinct kinds in alphabet order (design 5.3). */
class KindClass<K> {
  readonly #kinds: ReadonlyArray<K>
  readonly kinds: ReadonlyArray<K>

  constructor(kinds: ReadonlyArray<K>) {
    this.#kinds = Object.freeze(kinds)
    this.kinds = this.#kinds
    Object.freeze(this)
  }
}

/** A class constructed by a kind algebra (design 5.3). */
export type { KindClass }

/**
 * The algebra of tokens equal when their kinds are (design 5.3). Its
 * witness order is the order of the list given to `kinds`, and a class's
 * witness is the sample of its first kind in that order.
 */
export interface KindAlgebra<T, K> extends TerminalAlgebra<T, KindClass<K>> {
  /**
   * The listed kinds the predicate accepts, in list order. The predicate
   * is asked once of each listed kind, with the kind alone.
   */
  readonly satisfyKind: (predicate: (kind: K) => boolean) => KindClass<K>
}

/** Alphabet order, classification, and one sample per kind (design 5.3). */
export interface KindsOptions<T, K extends string> {
  /** Every kind once, in display order, which is also the witness order. */
  readonly kinds: ReadonlyArray<K>
  /** The kind of a token; two tokens are equal when their kinds are. */
  readonly kindOf: (token: T) => K
  /** A token of each kind; `kindOf(samples[k])` must be `k` (owner, 12-17). */
  readonly samples: Readonly<Record<K, T>>
}

/** A fault in the alphabet list or a sample's classification (design 5.3). */
export type KindsProblem<K> =
  | { readonly _tag: "RepeatedKind"; readonly kind: K }
  | { readonly _tag: "MissingKind"; readonly kind: string }
  | { readonly _tag: "WrongSample"; readonly kind: K; readonly sampled: K }

/**
 * Validate and snapshot a finite kind alphabet (design 5.3).
 * Reports repeats in first-repeat order, omitted sample keys in record
 * order, and wrong samples in alphabet order. The empty alphabet is valid.
 * Reads the sample of each distinct listed kind once.
 * A witness is the original sample of the first kind in the class.
 */
export const kinds = <T, K extends string>(
  options: KindsOptions<T, K>,
): Result.Result<
  KindAlgebra<T, K>,
  Arr.NonEmptyReadonlyArray<KindsProblem<K>>
> => {
  const { kinds: listed, kindOf, samples } = options
  const order = Arr.dedupe(listed)
  const sampleAt = (kind: K): readonly [K, T] => [kind, samples[kind]]
  const entries = Arr.map(order, sampleAt)
  const problems = [
    ...repeatedKinds(listed),
    ...missingKinds(order, samples),
    ...wrongSamples(entries, kindOf),
  ]
  if (Arr.isReadonlyArrayNonEmpty(problems)) {
    return Result.fail(problems)
  }
  const snapshot = HashMap.fromIterable(entries)
  return Result.succeed(makeKindAlgebra(order, kindOf, snapshot))
}

/** Report a kind only at its second occurrence, in list order. */
const repeatedKinds = <K extends string>(
  listed: ReadonlyArray<K>,
): ReadonlyArray<KindsProblem<K>> => {
  const isFirstRepeat = (kind: K, index: number) => {
    const same = (earlier: K) => earlier === kind
    return Arr.length(Arr.filter(Arr.take(listed, index), same)) === 1
  }
  const repeated = (kind: K): KindsProblem<K> =>
    ({ _tag: "RepeatedKind", kind })
  return Arr.map(Arr.filter(listed, isFirstRepeat), repeated)
}

/** Report each own sample key whose kind is absent from the list. */
const missingKinds = <T, K extends string>(
  order: ReadonlyArray<K>,
  samples: Readonly<Record<K, T>>,
): ReadonlyArray<KindsProblem<K>> => {
  const omitted = (kind: string) => !Arr.contains(order, kind)
  const missing = (kind: string): KindsProblem<K> =>
    ({ _tag: "MissingKind", kind })
  const ownKinds = Arr.filter(Reflect.ownKeys(samples), Predicate.isString)
  return Arr.map(Arr.filter(ownKinds, omitted), missing)
}

/** Each listed kind's stored sample must classify as that kind. */
const wrongSamples = <T, K extends string>(
  entries: ReadonlyArray<readonly [K, T]>,
  kindOf: (token: T) => K,
): ReadonlyArray<KindsProblem<K>> => {
  const check = (
    [kind, token]: readonly [K, T],
  ): Option.Option<KindsProblem<K>> => {
    const sampled = kindOf(token)
    return sampled === kind
      ? Option.none()
      : Option.some({ _tag: "WrongSample", kind, sampled })
  }
  return Arr.getSomes(Arr.map(entries, check))
}

/** Filter the alphabet order for every class built from a predicate or pair. */
const makeKindAlgebra = <T, K extends string>(
  order: ReadonlyArray<K>,
  kindOf: (token: T) => K,
  samples: HashMap.HashMap<K, T>,
): KindAlgebra<T, K> => {
  const has = (terminals: KindClass<K>, kind: K) =>
    Arr.contains(terminals.kinds, kind)
  const satisfyKind: KindAlgebra<T, K>["satisfyKind"] = (predicate) => {
    const accepts = (kind: K) => predicate(kind)
    return new KindClass(Arr.filter(order, accepts))
  }
  const inEither = (left: KindClass<K>, right: KindClass<K>) => (kind: K) =>
    has(left, kind) || has(right, kind)
  const inBoth = (left: KindClass<K>, right: KindClass<K>) => (kind: K) =>
    has(left, kind) && has(right, kind)
  const sameKinds = Arr.makeEquivalence<K>(Equivalence.String)
  const sample = (kind: K) => HashMap.get(samples, kind)
  return Object.freeze<KindAlgebra<T, K>>({
    empty: new KindClass<K>(Arr.empty()),
    member: (terminals, token) => has(terminals, kindOf(token)),
    only: (token) => new KindClass([kindOf(token)]),
    satisfyKind,
    union: (left, right) => satisfyKind(inEither(left, right)),
    intersection: (left, right) => satisfyKind(inBoth(left, right)),
    witness: (terminals) => Option.flatMap(Arr.head(terminals.kinds), sample),
    equivalence: (left, right) => sameKinds(left.kinds, right.kinds),
  })
}

/** A frozen list of tokens with one representative per class (design 5.3). */
class RepresentativeClass<T> {
  readonly #representatives: ReadonlyArray<T>
  readonly representatives: ReadonlyArray<T>

  constructor(representatives: ReadonlyArray<T>) {
    this.#representatives = Object.freeze(representatives)
    this.representatives = this.#representatives
    Object.freeze(this)
  }
}

/** A class constructed by a representative algebra (design 5.3). */
export type { RepresentativeClass }

/**
 * Build classes of named representatives under the given equivalence
 * (design 5.3). Union keeps left representatives before new right ones.
 * Intersection keeps matching left representatives in their original order.
 * A witness is the first stored token, if any. Equivalent classes can
 * have different orders and witnesses.
 */
export const representatives = <T>(
  equivalence: Equivalence.Equivalence<T>,
): TerminalAlgebra<T, RepresentativeClass<T>> => {
  const contains = Arr.containsWith(equivalence)
  const member = (terminals: RepresentativeClass<T>, token: T) =>
    contains(terminals.representatives, token)
  const inClass = (terminals: RepresentativeClass<T>) => (token: T) =>
    member(terminals, token)
  const includes = (
    left: RepresentativeClass<T>, right: RepresentativeClass<T>,
  ) => Arr.every(right.representatives, inClass(left))
  return Object.freeze<TerminalAlgebra<T, RepresentativeClass<T>>>({
    empty: new RepresentativeClass<T>(Arr.empty()),
    member,
    only: (token) => new RepresentativeClass([token]),
    union: (left, right) => new RepresentativeClass(
      Arr.unionWith(left.representatives, right.representatives, equivalence),
    ),
    intersection: (left, right) => new RepresentativeClass(
      Arr.filter(left.representatives, inClass(right)),
    ),
    witness: (terminals) => Arr.head(terminals.representatives),
    equivalence: (left, right) =>
      includes(left, right) && includes(right, left),
  })
}

Object.freeze(KindClass.prototype)
Object.freeze(KindClass)
Object.freeze(RepresentativeClass.prototype)
Object.freeze(RepresentativeClass)
