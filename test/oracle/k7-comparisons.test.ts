import { Option, Result } from "effect"
import { assert, expect, it } from "vitest"
import type { NodeId, Shape } from "../../src/domain/Lowered.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { entry, id, natural, success } from "../catalog/expected.ts"
import { eAlgebra, eKinds } from "./alphabet.ts"
import type { EKind, Token } from "./description.ts"
import { compareOutcome } from "./k7-comparisons.ts"
import { compareConflicts } from "./k7-conflicts.ts"
import { kindSamples } from "./lookahead-batches.ts"

type Class = KindClass<EKind>
type Fault = Refusal<Token<EKind>, Class>
type Conflict = Extract<Fault, { _tag: "Conflict" }>
const alphabet = success(eAlgebra)
const samples = kindSamples(eKinds)
const [a, b] = samples
assert(a !== undefined && b !== undefined)
const cls = (...tokens: ReadonlyArray<Token<EKind>>) =>
  alphabet.satisfyKind(kind => tokens.some(token => token.kind === kind))
const s = id("S")
const p = id("P")
const u = id("U")
const row = entry<Class>
const choice = (parent: NodeId, ...bodies: ReadonlyArray<Shape<Class>>) => {
  const ids = bodies.map((_, index) => id(parent.rule, index))
  return [
    row(parent, { _tag: "Alt", children: ids }),
    ...bodies.map((shape, index) => row(id(parent.rule, index), shape)),
  ]
}
const term = (terminalClass: Class): Shape<Class> => ({ _tag: "Term", terminalClass })
const duplicate = (node: NodeId) => choice(node, term(cls(a)), term(cls(a)))
const hint = (terminalClass: Class) => Option.some({
  _tag: "Class", terminalClass,
} satisfies { readonly _tag: "Class"; readonly terminalClass: Class })
const conflict = (node: NodeId): Conflict => ({
  _tag: "Conflict", node, left: natural(0), right: natural(1), kind: "firstFirst",
  shared: { terminalClass: cls(a), endOfInput: false },
  witness: { _tag: "Token", token: a }, hint: hint(cls(a)),
})

const names: ReadonlyArray<Fault> = [
  { _tag: "UndefinedRule", name: "X", site: s },
  { _tag: "ForeignReference", name: "X", site: s },
]
const structure: ReadonlyArray<Fault> = [
  { _tag: "Nonproductive", node: s }, { _tag: "UnreachableRule", name: "U" },
]
const earlierName: Fault = { _tag: "UndefinedRule", name: "Y", site: p }
const earlierStructure: Fault = { _tag: "Nonproductive", node: p }

it.each([
  { name: "stage 1", expected: names, earlier: earlierName },
  { name: "stage 2", expected: structure, earlier: earlierStructure },
])(
  "$name comparison rejects a missing, added or reordered refusal", ({ name, expected, earlier }) => {
    const [first, second] = expected
    assert(first !== undefined && second !== undefined)
    for (const prefix of [[], [earlier]]) {
      const correct = [...prefix, ...expected]
      compareOutcome(name, correct, Result.fail(correct))
      for (const wrong of [[first], [earlier, first, second], [second, first]]) {
        expect(() => compareOutcome(name, correct, Result.fail([...prefix, ...wrong])))
          .toThrow(new RegExp(`${name} refusal row [0-9]+ expected`))
      }
    }
  },
)

const wrongConflicts: ReadonlyArray<{
  label: string; faults: ReadonlyArray<Fault>; message: RegExp
}> = [
  { label: "another refusal kind", faults: [earlierName], message: /case expected a conflict/ },
  { label: "missing pair", faults: [], message: /S.*\(0,1\) expected shared/ },
  {
    label: "shared token missing",
    faults: [{ ...conflict(s), shared: { terminalClass: cls(), endOfInput: false } }],
    message: /S.*\(0,1\) expected shared/,
  },
  {
    label: "shared token added",
    faults: [{ ...conflict(s), shared: { terminalClass: cls(a, b), endOfInput: false } }],
    message: /S.*\(0,1\) expected no shared/,
  },
  {
    label: "end of input added",
    faults: [{ ...conflict(s), shared: { terminalClass: cls(a), endOfInput: true } }],
    message: /S.*\(0,1\) expected no shared.*EndOfInput/,
  },
  {
    label: "first/follow in place of first/first",
    faults: [{ ...conflict(s), kind: "firstFollow" }],
    message: /S.*\(0,1\) expected kind firstFirst/,
  },
  {
    label: "follow/follow in place of first/first",
    faults: [{ ...conflict(s), kind: "followFollow" }],
    message: /S.*\(0,1\) expected kind firstFirst/,
  },
  {
    label: "witness outside the intersection",
    faults: [{ ...conflict(s), witness: { _tag: "Token", token: b } }],
    message: /S.*\(0,1\) expected a witness in the shared set/,
  },
  {
    label: "another hint", faults: [{ ...conflict(s), hint: hint(cls(b)) }],
    message: /S.*\(0,1\) expected the factoring hint/,
  },
]

it.each(wrongConflicts)("conflict comparison rejects $label", ({ faults, message }) => {
  for (const prefix of [[], duplicate(p)]) {
    const form = { start: s, nodes: [...prefix, ...duplicate(s)] }
    const prior = prefix.length === 0 ? [] : [conflict(p)]
    compareConflicts("case", alphabet, form, samples, true, [...prior, conflict(s)])
    expect(() => compareConflicts("case", alphabet, form, samples, true, [...prior, ...faults]))
      .toThrow(message)
  }
})

it("rejects an extra pair on a productive form and accepts it on an unproductive form", () => {
  const third = term(cls(b))
  const extra: Conflict = {
    ...conflict(s), right: natural(2), shared: { terminalClass: cls(b), endOfInput: false },
    witness: { _tag: "Token", token: b }, hint: Option.none(),
  }
  for (const prefix of [[], duplicate(p)]) {
    const form = { start: s, nodes: [...prefix, ...choice(s, term(cls(a)), term(cls(a)), third)] }
    const prior = prefix.length === 0 ? [] : [conflict(p)]
    const supplied = [...prior, conflict(s), extra]
    expect(() => compareConflicts("case", alphabet, form, samples, true, supplied))
      .toThrow(/S.*\(0,2\) expected no shared/)
    const open = { ...form, nodes: [...form.nodes, row(u, { _tag: "Alt", children: [] })] }
    const extraLookahead = { ...conflict(s),
      shared: { terminalClass: cls(a, b), endOfInput: false } }
    expect(compareConflicts("case", alphabet, open, samples, false,
      [...prior, extraLookahead, extra]).conflicts).toBe(prior.length + 2)
  }
})

it("rejects reordered, duplicated, reversed, missing and empty pairs on unproductive forms", () => {
  for (const leading of [[], duplicate(p)]) {
    const before = id("B")
    // The two unproductive productions still have a syntactic shared token.
    const alternatives = choice(s,
      { _tag: "Seq", left: id("L"), right: u },
      { _tag: "Seq", left: id("L"), right: u },
    )
    const synthetic = {
      ...conflict(s), hint: hint(cls(a)),
    }
    const form = { start: before, nodes: [
      ...leading, ...duplicate(before), ...alternatives,
      row(id("L"), term(cls(a))), row(u, { _tag: "Alt", children: [] }),
    ] }
    const prior = leading.length === 0 ? [] : [conflict(p)]
    const correct = [...prior, conflict(before), synthetic]
    compareConflicts("case", alphabet, form, samples, false, correct)
    const cases = [
      { faults: [synthetic, conflict(before)], message: /pair row .* expected/ },
      { faults: [conflict(before), synthetic, synthetic], message: /expected a single conflict/ },
      { faults: [conflict(before), { ...synthetic, left: natural(1), right: natural(0) }],
        message: /expected left below right/ },
      { faults: [conflict(before), synthetic, { ...synthetic, right: natural(9) }],
        message: /expected no pair/ },
      { faults: [conflict(before), { ...synthetic,
        shared: { terminalClass: cls(), endOfInput: false } }],
        message: /expected a nonempty shared set/ },
    ]
    for (const { faults, message } of cases) {
      expect(() => compareConflicts("case", alphabet, form, samples, false, [...prior, ...faults]))
        .toThrow(message)
    }
  }
})

it("rejects a token witness when end is shared and rejects first/first for two nullable sides", () => {
  const start = id("Start")
  const tail = id("Tail")
  const nodes = [
    row(start, { _tag: "Seq", left: s, right: tail }),
    ...choice(s, { _tag: "Pure" }, { _tag: "Pure" }),
    row(tail, { _tag: "Star", child: u }), row(u, term(cls(a))),
  ]
  const correct: Conflict = {
    ...conflict(s), kind: "followFollow", hint: Option.none(),
    shared: { terminalClass: cls(a), endOfInput: true }, witness: { _tag: "EndOfInput" },
  }
  for (const prefix of [[], duplicate(p)]) {
    const form = { start, nodes: [...prefix, ...nodes] }
    const prior = prefix.length === 0 ? [] : [conflict(p)]
    compareConflicts("case", alphabet, form, samples, true, [...prior, correct])
    expect(() => compareConflicts("case", alphabet, form, samples, true,
      [...prior, { ...correct, witness: { _tag: "Token", token: a } }]))
      .toThrow(/expected end of input as witness/)
    expect(() => compareConflicts("case", alphabet, form, samples, true,
      [...prior, { ...correct, kind: "firstFirst" }]))
      .toThrow(/expected kind followFollow/)
    expect(() => compareConflicts("case", alphabet, form, samples, true,
      [...prior, { ...correct, kind: "firstFollow" }]))
      .toThrow(/expected kind followFollow/)
    expect(() => compareConflicts("case", alphabet, form, samples, true,
      [...prior, { ...correct, shared: { terminalClass: cls(a), endOfInput: false } }]))
      .toThrow(/expected shared.*EndOfInput/)
  }
})

it("rejects either other kind for a FIRST/FOLLOW pair", () => {
  const start = id("Start")
  const nodes = [
    row(start, { _tag: "Seq", left: s, right: u }),
    ...choice(s, term(cls(a)), { _tag: "Pure" }),
    row(u, term(cls(a))),
  ]
  const correct: Conflict = { ...conflict(s), kind: "firstFollow", hint: Option.none() }
  const kinds: ReadonlyArray<Conflict["kind"]> = ["firstFirst", "followFollow"]
  for (const prefix of [[], duplicate(p)]) {
    const form = { start, nodes: [...prefix, ...nodes] }
    const prior = prefix.length === 0 ? [] : [conflict(p)]
    compareConflicts("case", alphabet, form, samples, true, [...prior, correct])
    for (const kind of kinds) {
      expect(() => compareConflicts("case", alphabet, form, samples, true,
        [...prior, { ...correct, kind }])).toThrow(/expected kind firstFollow/)
    }
  }
})
