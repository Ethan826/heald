import { Option, Result } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import {
  isEmpty, type KindClass, kinds, type RepresentativeClass,
} from "../../src/domain/TerminalAlgebra.ts"

type Kind = "word" | "end"
interface Token {
  readonly kind: Kind
}

const word: Token = { kind: "word" }
const end: Token = { kind: "end" }
const kindOf = (token: Token): Kind => token.kind
const samples = { end, word }

const alphabet = <T, E>(result: Result.Result<T, E>): T => {
  assert(Result.isSuccess(result), "expected a valid kind alphabet")
  return result.success
}

it("reports all faults in first-repeat, record, and list order", () => {
  type FaultKind = "a" | "b" | "c" | "f" | "e"
  const classify = (token: FaultKind): FaultKind => token
  const result = kinds({
    kinds: ["c", "a", "b", "b", "a", "a"],
    kindOf: classify,
    samples: { f: "f", e: "e", a: "b", b: "b", c: "a" },
  })
  expect(result).toEqual(Result.fail([
    { _tag: "RepeatedKind", kind: "b" },
    { _tag: "RepeatedKind", kind: "a" },
    { _tag: "MissingKind", kind: "f" },
    { _tag: "MissingKind", kind: "e" },
    { _tag: "WrongSample", kind: "c", sampled: "a" },
    { _tag: "WrongSample", kind: "a", sampled: "b" },
  ]))
  const valid = kinds({ kinds: ["word", "end"], kindOf, samples })
  expect(Result.isSuccess(valid)).toBe(true)
})

it("reads each listed sample once and leaves omitted samples unread", () => {
  const reads = { word: 0, end: 0 }
  const counted = {
    get word() {
      reads.word += 1
      return word
    },
    get end() {
      reads.end += 1
      return end
    },
  }
  const build = (listed: ReadonlyArray<Kind>) =>
    kinds({ kinds: listed, kindOf, samples: counted })
  expect(Result.isFailure(build(["word", "word", "word"]))).toBe(true)
  expect(reads).toEqual({ word: 1, end: 0 })
  const algebra = alphabet(build(["word", "end"]))
  expect(reads).toEqual({ word: 2, end: 1 })
  expect(Option.getOrNull(algebra.witness(algebra.only(word)))).toBe(word)
  expect(Option.getOrNull(algebra.witness(algebra.only(end)))).toBe(end)
  expect(reads).toEqual({ word: 2, end: 1 })
})

it("snapshots the list, samples, and classifier", () => {
  const listed: Array<Kind> = ["word", "end"]
  const supplied = { ...samples }
  const options = { kinds: listed, kindOf, samples: supplied }
  const algebra = alphabet(kinds(options))
  const replacement: Token = { kind: "word" }
  const replacementSamples = { end, word: replacement }
  const classifyAsEnd = (): Kind => "end"
  listed.reverse()
  supplied.word = replacement
  options.kindOf = classifyAsEnd
  options.samples = replacementSamples
  options.kinds = ["end"]
  expect(listed).toEqual(["end", "word"])
  expect(supplied.word).toBe(replacement)
  expect(options.kindOf).toBe(classifyAsEnd)
  expect(options.samples).toBe(replacementSamples)
  expect(options.kinds).toEqual(["end"])
  const all = algebra.satisfyKind(() => true)
  expect(all.kinds).toEqual(["word", "end"])
  expect(algebra.member(algebra.only(word), end)).toBe(false)
  expect(Option.getOrNull(algebra.witness(all))).toBe(word)
})

it("requires total samples", () => {
  const literal: readonly ["word", "end"] = ["word", "end"]
  const widened: ReadonlyArray<Kind> = literal
  const literalCall = kinds({ kinds: ["word", "end"], kindOf, samples })
  const widenedCall = kinds({ kinds: widened, kindOf, samples })
  const explicit = kinds<Token, Kind>
  const explicitCall = explicit({ kinds: widened, kindOf, samples })
  type Input = Parameters<typeof explicit>[0]
  expectTypeOf({ kinds: literal, kindOf, samples: { word } })
    .not.toExtend<Input>()
  expectTypeOf({ kinds: widened, kindOf, samples: { word } })
    .not.toExtend<Input>()
  expectTypeOf({ kinds: widened, kindOf, samples: { end } }).not.toExtend<
    Parameters<typeof kinds<Token, Kind>>[0]
  >()
  expectTypeOf({ kinds: literal, kindOf, samples }).toExtend<Input>()
  expectTypeOf({ kinds: widened, kindOf, samples }).toExtend<Input>()
  expect([literalCall, widenedCall, explicitCall].every(Result.isSuccess))
    .toBe(true)
})

it("rejects structural classes with correctly typed lists", () => {
  const forgedKinds: { readonly kinds: ReadonlyArray<Kind> } = {
    kinds: ["word"],
  }
  const forgedRepresentatives: {
    readonly representatives: ReadonlyArray<Token>
  } = { representatives: [word] }
  expectTypeOf(forgedKinds).not.toExtend<KindClass<Kind>>()
  expectTypeOf(forgedRepresentatives).not.toExtend<RepresentativeClass<Token>>()
})

it("passes only the kind to the predicate once per kind in list order", () => {
  const algebra = alphabet(kinds({ kinds: ["word", "end"], kindOf, samples }))
  const asked: Array<ReadonlyArray<unknown>> = []
  const accept = (...args: [kind: Kind, ...extra: ReadonlyArray<unknown>]) => {
    const [kind] = args
    asked.push(args)
    return kind === "end"
  }
  expect(algebra.satisfyKind(accept).kinds).toEqual(["end"])
  expect(asked).toEqual([["word"], ["end"]])
})

it("builds the empty alphabet and gives it only the empty class", () => {
  const impossible = (token: never): never => token
  const algebra = alphabet(kinds<never, never>({
    kinds: [], kindOf: impossible, samples: {},
  }))
  const asked: Array<never> = []
  const accepts = (kind: never) => asked.push(kind) > 0
  const satisfied = algebra.satisfyKind(accepts)
  expect(asked).toEqual([])
  expect(satisfied.kinds).toEqual([])
  expect(isEmpty(algebra, satisfied)).toBe(true)
  expect(algebra.equivalence(satisfied, algebra.empty)).toBe(true)
})

it("handles own non-enumerable sample fields and undefined tokens", () => {
  const hidden = { end, word }
  Object.defineProperty(hidden, "end", { enumerable: false })
  const omitted = kinds({ kinds: ["word"], kindOf, samples: hidden })
  expect(omitted).toEqual(Result.fail([{ _tag: "MissingKind", kind: "end" }]))
  const noneKind = (): "none" => "none"
  const algebra = alphabet(kinds({
    kinds: ["none"], kindOf: noneKind, samples: { none: undefined },
  }))
  const singleton = algebra.only(undefined)
  expect(algebra.witness(singleton)).toEqual(Option.some(undefined))
})
