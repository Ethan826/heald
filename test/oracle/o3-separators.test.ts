import { Option } from "effect"
import { assert, expect, it } from "vitest"
import type { Lowered } from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import {
  representatives, type RepresentativeClass,
} from "../../src/domain/TerminalAlgebra.ts"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import { wordsThrough } from "./inputs.ts"
import { compareViability } from "./o3.ts"
import { algebra, id, word } from "./span-support.ts"
import { separators } from "./viable-fixtures.ts"
import { viability } from "./viable.ts"

for (const [name, grammar, symbols] of separators) {
  it(`O3 separating grammar: ${name}`, () => {
    const alphabet = word(symbols)
    const prefixes = wordsThrough(alphabet, natural(4))
    const inputs = wordsThrough(alphabet, natural(7))
    const result = compareViability(grammar, algebra, prefixes, inputs,
      (input) => input.map((token) => token.kind).join(""))
    assert(Option.isSome(result))
    expect(result.value.initial).toBe(prefixes.length)
    expect(result.value.members).toBe(inputs.length)
    expect(result.value.productive).toBe(grammar.nodes.length)
    process.stdout.write(`O3 separator ${name}: `
      + JSON.stringify(result.value) + "\n")
  }, 60_000)
}

const contexts = () => {
  const algebra = representatives<string>((left, right) => left === right)
  const start = id("S")
  const a = id("a")
  const b = id("b")
  const c = id("c")
  const x = id("x")
  const y = id("y")
  const A = id("A")
  const empty = id("epsilon")
  const xb = id("xAb")
  const yc = id("yAc")
  const Ab = id("Ab")
  const Ac = id("Ac")
  const alphabet = ["a", "b", "c", "x", "y"]
  type ContextRow = Lowered<RepresentativeClass<string>>["nodes"][number]
  const grammar: Lowered<RepresentativeClass<string>> = {
    start, nodes: [
      { id: start, shape: { _tag: "Alt", children: [xb, yc] } },
      { id: xb, shape: { _tag: "Seq", left: x, right: Ab } },
      { id: yc, shape: { _tag: "Seq", left: y, right: Ac } },
      { id: Ab, shape: { _tag: "Seq", left: A, right: b } },
      { id: Ac, shape: { _tag: "Seq", left: A, right: c } },
      { id: A, shape: { _tag: "Alt", children: [a, empty] } },
      { id: empty, shape: { _tag: "Pure" } },
      ...alphabet.map((token): ContextRow => ({
        id: id(token),
        shape: { _tag: "Term", terminalClass: algebra.only(token) },
      })),
    ],
  }
  return { algebra, grammar, start, alphabet }
}

const { algebra: contextAlgebra, grammar: contextGrammar, start, alphabet } =
  contexts()

it("exact next terminals in the two distinct contexts", () => {
  const offered = alphabet.filter((token) => {
    const input = ["x", token]
    const answer = viability(contextGrammar, contextAlgebra, input)
      .node({ node: start, offset: zero })
    if (Option.isNone(answer)) return false
    const full = [...input, ...answer.value]
    expect(derive(contextAlgebra, contextGrammar, full).has({
      node: start, start: zero, end: natural(full.length),
    })).toBe(true)
    return true
  })
  expect(offered).toEqual(["a", "b"])
  expect(derive(contextAlgebra, contextGrammar, ["x"]).has({
    node: start, start: zero, end: natural(1),
  })).toBe(false)
})

// Assign each word to its length-four prefix, padding shorter words with
// a. Each batch owns complete families of extensions of its anchors.
// This preserves all 781 initial prefixes and all 97,656 input words
// while allowing every batch to run with a fresh comparison.
const prefixes = wordsThrough(alphabet, natural(4))
const inputs = wordsThrough(alphabet, natural(7))
const anchor = (input: ReadonlyArray<string>): string =>
  input.slice(0, 4).join("").padEnd(4, "a")
const anchors = prefixes.filter((prefix) => prefix.length === 4).map(anchor)
const contextBatchSize = 1
const contextBatches = Array.from(
  { length: Math.ceil(anchors.length / contextBatchSize) }, (_, index) => ({
    prefixes: new Array<ReadonlyArray<string>>(),
    inputs: new Array<ReadonlyArray<string>>(),
    anchors: anchors.slice(index * contextBatchSize,
      (index + 1) * contextBatchSize),
  }))
const byAnchor = new Map(contextBatches.flatMap((batch) =>
  batch.anchors.map((name) => [name, batch] as const)))
for (const prefix of prefixes) {
  const batch = byAnchor.get(anchor(prefix))
  assert(batch !== undefined)
  batch.prefixes.push(prefix)
}
for (const input of inputs) {
  const batch = byAnchor.get(anchor(input))
  assert(batch !== undefined)
  batch.inputs.push(input)
}

it("O3 context batches partition the pinned populations", () => {
  const assignedPrefixes = contextBatches.flatMap((batch) => batch.prefixes)
  const assignedInputs = contextBatches.flatMap((batch) => batch.inputs)
  expect(assignedPrefixes.length).toBe(781)
  expect(new Set(assignedPrefixes.map((input) => input.join(""))).size)
    .toBe(781)
  expect(assignedInputs.length).toBe(97_656)
  expect(new Set(assignedInputs.map((input) => input.join(""))).size)
    .toBe(97_656)
})

for (const [index, batch] of contextBatches.entries()) {
  it(`O3 context [${String(index)}, ${String(index + 1)})`, () => {
    const started = Date.now()
    const result = compareViability(contextGrammar, contextAlgebra,
      batch.prefixes, batch.inputs, (input) => input.join(""))
    assert(Option.isSome(result))
    expect(result.value.initial).toBe(batch.prefixes.length)
    expect(result.value.members).toBe(batch.inputs.length)
    expect(result.value.productive).toBe(contextGrammar.nodes.length)
    expect(result.value.prefixes).toBeGreaterThanOrEqual(batch.prefixes.length)
    process.stdout.write(`O3 context [${String(index)}, ${String(index + 1)}): `
      + JSON.stringify(result.value)
      + `, ${String(Date.now() - started)} ms\n`)
  }, 60_000)
}
