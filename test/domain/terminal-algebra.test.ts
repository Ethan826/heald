import { Array as Arr, Option, Result } from "effect"
import { assert, describe, expect, it } from "vitest"
import {
  isEmpty, kinds, representatives, type TerminalAlgebra,
} from "../../src/domain/TerminalAlgebra.ts"

type Kind = "number" | "word" | "end"
interface Token {
  readonly kind: Kind
  readonly text: string
}

const number: Token = { kind: "number", text: "1" }
const otherNumber: Token = { kind: "number", text: "2" }
const word: Token = { kind: "word", text: "a" }
const otherWord: Token = { kind: "word", text: "b" }
const end: Token = { kind: "end", text: ";" }
const otherEnd: Token = { kind: "end", text: "." }
const tokens = [number, otherNumber, word, otherWord, end, otherEnd]
const samples = { number, word, end }
const order: ReadonlyArray<Kind> = ["word", "number", "end"]
const kindOf = (token: Token): Kind => token.kind
const sameKind = (left: Token, right: Token): boolean =>
  left.kind === right.kind
const hasKind = (list: ReadonlyArray<Token>, token: Token): boolean =>
  list.some((entry) => entry.kind === token.kind)

const kindAlgebra = () => {
  const result = kinds({ kinds: order, kindOf, samples })
  assert(Result.isSuccess(result), "expected a valid kind alphabet")
  return result.success
}
const representativeAlgebra = () => representatives(sameKind)

const subsets = (): ReadonlyArray<ReadonlyArray<Kind>> => [
  [], ["word"], ["number"], ["end"], ["word", "number"], ["word", "end"],
  ["number", "end"], ["word", "number", "end"],
]

const representativeLists = (): ReadonlyArray<ReadonlyArray<Token>> => {
  const extend = (prefix: ReadonlyArray<Token>) => tokens
    .filter((candidate) => !hasKind(prefix, candidate))
    .map((candidate) => [...prefix, candidate])
  const singles = extend([])
  const pairs = singles.flatMap(extend)
  return [[], ...singles, ...pairs, ...pairs.flatMap(extend)]
}

const named = <C>(
  algebra: TerminalAlgebra<Token, C>, list: ReadonlyArray<Token>,
): C => {
  const add = (left: C, token: Token) =>
    algebra.union(left, algebra.only(token))
  return list.reduce(add, algebra.empty)
}

interface ClassCase<C> {
  readonly terminals: C
  readonly expected: ReadonlyArray<Token>
}

const checkWitness = <T>(
  actual: Option.Option<T>, expected: Option.Option<T>,
) => {
  expect(Option.isSome(actual)).toBe(Option.isSome(expected))
  expect(Option.getOrNull(actual)).toBe(Option.getOrNull(expected))
}

const checkOperations = <C>(
  algebra: TerminalAlgebra<Token, C>, classes: ReadonlyArray<ClassCase<C>>,
) => {
  for (const left of classes) {
    for (const right of classes) {
      const union = algebra.union(left.terminals, right.terminals)
      const intersection = algebra.intersection(left.terminals, right.terminals)
      for (const token of tokens) {
        const inLeft = hasKind(left.expected, token)
        const inRight = hasKind(right.expected, token)
        expect(algebra.member(union, token)).toBe(inLeft || inRight)
        expect(algebra.member(intersection, token)).toBe(inLeft && inRight)
      }
    }
  }
}

const checkOnly = <C>(algebra: TerminalAlgebra<Token, C>) => {
  for (const source of tokens) {
    const singleton = algebra.only(source)
    for (const token of tokens) {
      expect(algebra.member(singleton, token)).toBe(source.kind === token.kind)
    }
  }
}

const checkMembership = <C>(
  algebra: TerminalAlgebra<Token, C>, classes: ReadonlyArray<ClassCase<C>>,
) => {
  for (const { terminals, expected } of classes) {
    for (const token of tokens) {
      expect(algebra.member(terminals, token)).toBe(hasKind(expected, token))
    }
  }
}

const checkEquivalence = <C>(
  algebra: TerminalAlgebra<Token, C>, classes: ReadonlyArray<ClassCase<C>>,
) => {
  for (const left of classes) {
    for (const right of classes) {
      const sameMembership = (token: Token) =>
        hasKind(left.expected, token) === hasKind(right.expected, token)
      const equivalent = tokens.every(sameMembership)
      expect(algebra.equivalence(left.terminals, right.terminals))
        .toBe(equivalent)
      expect(algebra.equivalence(right.terminals, left.terminals))
        .toBe(equivalent)
    }
  }
}

const laws = <C>(
  name: string,
  algebra: () => TerminalAlgebra<Token, C>,
  cases: (instance: TerminalAlgebra<Token, C>) => ReadonlyArray<ClassCase<C>>,
  classCount: number,
) => {
  describe(name, () => {
    const instance = algebra()
    const classes = cases(instance)

    it("checks membership of every union and intersection", () => {
      expect(classes).toHaveLength(classCount)
      checkOperations(instance, classes)
    })

    it("admits exactly equal tokens in only and never separates equals", () => {
      checkOnly(instance)
      checkMembership(instance, classes)
    })

    it("returns the first witness by identity or none for each class", () => {
      for (const { terminals, expected } of classes) {
        const first = Arr.head(expected)
        checkWitness(instance.witness(terminals), first)
        checkWitness(instance.witness(terminals), first)
      }
    })

    it("agrees with membership on equivalence in both operand orders", () => {
      checkEquivalence(instance, classes)
    })
  })
}

const kindCases = <C>(algebra: TerminalAlgebra<Token, C>) =>
  subsets().map((subset) => {
    const expected = subset.map((kind) => samples[kind])
    const terminals = named(algebra, [...expected].reverse())
    return { terminals, expected }
  })

const representativeCases = <C>(algebra: TerminalAlgebra<Token, C>) =>
  representativeLists().map((expected) => ({
    terminals: named(algebra, expected), expected,
  }))

const subsetCount = 8
const representativeListCount = 79
laws("kind algebra", kindAlgebra, kindCases, subsetCount)
laws(
  "representative algebra",
  representativeAlgebra,
  representativeCases,
  representativeListCount,
)

it("derives emptiness from a witness for an opaque class", () => {
  const empty = Symbol("empty")
  const full = Symbol("full")
  const opaque: TerminalAlgebra<number, symbol> = {
    empty, only: () => full,
    member: (value) => value === full,
    union: (left, right) => left === full ? left : right,
    intersection: (left, right) => left === empty ? left : right,
    equivalence: (left, right) => left === right,
    witness: (value) => value === full ? Option.some(1) : Option.none(),
  }
  expect(isEmpty(opaque, full)).toBe(false)
  expect(isEmpty(opaque, empty)).toBe(true)
})

it("keeps undefined as a representative witness", () => {
  const same = (left: string | undefined, right: string | undefined) =>
    left === right
  const algebra = representatives(same)
  const singleton = algebra.only(undefined)
  expect(algebra.witness(singleton)).toEqual(Option.some(undefined))
  expect(isEmpty(algebra, singleton)).toBe(false)
})

const checkListIdentity = <T>(
  actual: ReadonlyArray<T>, expected: ReadonlyArray<T>,
) => {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((token, index) => {
    expect(token).toBe(expected[index])
  })
}

it("keeps left representatives before any new right ones", () => {
  const algebra = representativeAlgebra()
  const { empty, union, intersection } = algebra
  expect(number).not.toBe(otherNumber)
  const left = named(algebra, [word, number])
  const right = named(algebra, [end, otherNumber, otherWord])
  checkListIdentity(union(left, right).representatives, [word, number, end])
  checkListIdentity(intersection(left, right).representatives, [word, number])
  checkListIdentity(
    intersection(right, left).representatives, [otherNumber, otherWord],
  )
  checkListIdentity(union(left, empty).representatives, [word, number])
  checkListIdentity(union(empty, left).representatives, [word, number])
  checkListIdentity(intersection(left, empty).representatives, [])
  checkListIdentity(intersection(empty, right).representatives, [])
})

it("keeps kind classes in alphabet order on every construction path", () => {
  const algebra = kindAlgebra()
  const left = named(algebra, [end, number])
  const right = named(algebra, [end, number, word])
  expect(left.kinds).toEqual(["number", "end"])
  expect(right.kinds).toEqual(order)
  expect(algebra.union(left, right).kinds).toEqual(order)
  expect(algebra.intersection(left, right).kinds).toEqual(["number", "end"])
})
