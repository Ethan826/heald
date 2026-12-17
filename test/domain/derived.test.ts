import { Match, Option } from "effect"
import { expect, it } from "vitest"
import {
  ap, as, between, chainLeft, chainRight, fail, many1, optional,
  sepBy, sepBy1, zip, zipLeft, zipRight,
} from "../../src/domain/Derived.ts"
import {
  type Grammar, map, terminal,
} from "../../src/domain/Grammar.ts"
import { type KindClass, read, type Token, token } from "../support/source.ts"

type Source = Grammar<Token, KindClass, unknown>
type Shape = string | ReadonlyArray<Shape>
type Outcome = readonly [value: unknown, consumed: number]
type Sample = readonly [input: ReadonlyArray<Token>, ...matches: Array<Outcome>]

const shape = (node: Source): Shape => Match.value(node).pipe(
  Match.tag("Term", ({ terminalClass }) => ["Term", ...terminalClass]),
  Match.tag("Pure", () => "Pure"),
  Match.tag("Map", ({ open }) => open((child) => ["Map", shape(child)])),
  Match.tag("Zip", ({ open }) => open((left, right) =>
    ["Zip", shape(left), shape(right)])),
  Match.tag("OneOf", ({ alternatives }) => [
    "OneOf", ...alternatives.map(shape),
  ]),
  Match.tag("Many", ({ open }) => open((child) => ["Many", shape(child)])),
  Match.tag("Label", ({ source }) => ["Label", shape(source)]),
  Match.tag("Ref", ({ name }) => ["Ref", name]),
  Match.exhaustive,
)

const verify = (
  source: Source, expectedShape: Shape, ...samples: ReadonlyArray<Sample>
) => {
  expect(shape(source)).toEqual(expectedShape)
  const verifySample = ([input, ...outcomes]: Sample) => {
    const remaining = ([value, consumed]: Outcome) => ({
      value, left: input.slice(consumed),
    })
    expect(read(source, input)).toEqual(Option.some(outcomes.map(remaining)))
  }
  samples.forEach(verifySample)
}

const a = token("a", "first")
const nextA = token("a", "second")
const b = token("b", "next")
const separator = token(",")
const open = token("[")
const close = token("]")
const accepts = (kind: string) => terminal<Token, KindClass>([kind])
const first = accepts("a")
const second = accepts("b")
const comma = accepts(",")
const firstShape = ["Term", "a"]
const secondShape = ["Term", "b"]
const pairShape = ["Zip", firstShape, secondShape]
const separatedShape = [
  "Zip", firstShape, ["Many", ["Zip", ["Term", ","], firstShape]],
]

it("K1 fail is empty choice", () => {
  verify(fail, ["OneOf"], [[]], [[a]], [[a, b]])
})

it("K1 zip pairs the left value with the right value", () => {
  verify(zip(first, second), pairShape, [[]], [[a]], [[a, b, a], [[a, b], 2]])
})

it("K1 ap applies a matched function to the matched argument", () => {
  const fromPrefix = (prefix: Token) => (value: Token) =>
    prefix.text + value.text
  const applied = ap(map(first, fromPrefix), second)
  verify(applied, ["Zip", ["Map", firstShape], secondShape],
    [[]], [[b]], [[a, b, a], ["firstnext", 2]])
})

it("K1 as consumes its source and replaces its value", () => {
  verify(as(first, "fixed"), ["Map", firstShape],
    [[]], [[a], ["fixed", 1]], [[nextA, b], ["fixed", 1]])
})

it("K1 zipLeft consumes both sides and keeps the left value", () => {
  verify(zipLeft(first, second), pairShape, [[]], [[a]], [[a, b, a], [a, 2]])
})

it("K1 zipRight consumes both sides and keeps the right value", () => {
  verify(zipRight(first, second), pairShape, [[]], [[b]], [[a, b, a], [b, 2]])
})

it("K1 optional offers both the present and absent matches", () => {
  const absent = Option.none()
  verify(optional(first), ["OneOf", ["Map", firstShape], "Pure"],
    [[], [absent, 0]], [[a], [Option.some(a), 1], [absent, 0]],
    [[nextA, b], [Option.some(nextA), 1], [absent, 0]])
})

it("K1 many1 requires one item and keeps repetition order", () => {
  verify(many1(first), ["Zip", firstShape, ["Many", firstShape]],
    [[]], [[a], [[a], 1]], [[a, nextA, b], [[a], 1], [[a, nextA], 2]])
})

it("K1 sepBy1 requires one item and matches only complete pairs", () => {
  verify(sepBy1(first, comma), separatedShape, [[]], [[a], [[a], 1]],
    [[a, separator, nextA, separator], [[a], 1], [[a, nextA], 3]])
})

it("K1 sepBy allows zero items and leaves a trailing separator", () => {
  const shape = ["Map", ["OneOf", ["Map", separatedShape], "Pure"]]
  verify(sepBy(first, comma), shape,
    [[], [[], 0]], [[a], [[a], 1], [[], 0]],
    [[a, separator, nextA, separator], [[a], 1], [[a, nextA], 3], [[], 0]])
})

const digit = (text: string) => token("number", text)
const numbers = map(accepts("number"), ({ text }) => Number(text))
const minus = token("-")
const slash = token("/")
const subtract = (left: number, right: number) => left - right
const divide = (left: number, right: number) => left / right
const operators = map(terminal<Token, KindClass>(["-", "/"]),
  ({ kind }) => kind === "-" ? subtract : divide)
const numberShape = ["Map", ["Term", "number"]]
const chainShape = ["Zip", numberShape, ["Many", ["Zip",
  ["Map", ["Term", "-", "/"]], numberShape,
]]]
const ten = 10
const seven = 7
const eight = 8
const five = 5
const four = 4
const nine = 9
const subtraction = [digit("10"), minus, digit("3"), minus, digit("2")]
const mixed = [digit("8"), slash, digit("4"), minus, digit("2")]
const single: Sample = [[digit("2")], [2, 1]]

it("K1 chainLeft groups left and pairs operators with operands", () => {
  verify(chainLeft(numbers, operators), chainShape, [[]], single,
    [subtraction, [ten, 1], [seven, 3], [five, 5]],
    [mixed, [eight, 1], [2, 3], [0, 5]])
})

it("K1 chainRight groups right and pairs operators with operands", () => {
  verify(chainRight(numbers, operators), chainShape, [[]], single,
    [subtraction, [ten, 1], [seven, 3], [nine, 5]],
    [mixed, [eight, 1], [2, 3], [four, 5]])
})

it("K1 between requires both delimiters and keeps the inner value", () => {
  verify(between(accepts("["), accepts("]"), first),
    ["Zip", ["Term", "["], ["Zip", firstShape, ["Term", "]"]]],
    [[]], [[a]], [[open, a]], [[open, a, close, b], [a, 3]])
})
