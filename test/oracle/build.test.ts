import { Match, Option } from "effect"
import { assert, expect, it } from "vitest"
import type { Grammar, RefNode } from "../../src/domain/Grammar.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import type { GeneratedGrammar } from "./build.ts"
import {
  build, classMembership, first, root, second, single,
} from "./build-support.ts"
import type {
  EKind, Expr, GrammarDescription, Token, Unary, Value,
} from "./description.ts"
import { exceptionalDescriptions } from "./exceptional.ts"
import { expressionsE } from "./exhaustive.ts"
import { frozenTree } from "./frozen.ts"

const structure = <A>(
  grammar: Grammar<Token<EKind>, KindClass<EKind>, A>,
): unknown =>
  Match.valueTags(grammar, {
    Term: ({ terminalClass }) =>
      ["Term", terminalClass.kinds, classMembership(terminalClass)],
    Pure: ({ value }) => ["Pure", value],
    Ref: ({ name }) => ["Ref", name],
    Label: ({ name, source }) => ["Label", name, structure(source)],
    OneOf: ({ alternatives }) => ["Alt", alternatives.map(structure)],
    Map: (node) => node.open((source) => ["Map", structure(source)]),
    Many: (node) => node.open((source) => ["Star", structure(source)]),
    Zip: (node) => node.open((left, right) =>
      ["Seq", structure(left), structure(right)]),
  })

const expectedStructure = (expression: Expr<EKind>): unknown =>
  Match.valueTags(expression, {
    Term: ({ kinds }) => ["Term", kinds, [
      kinds.includes("a"), kinds.includes("a"),
      kinds.includes("b"), kinds.includes("b"),
    ]],
    Pure: ({ value }) => ["Pure", value],
    Ref: ({ name }) => ["Ref", name],
    Label: ({ name, source }) => ["Label", name, expectedStructure(source)],
    Alt: ({ alternatives }) => ["Alt", alternatives.map(expectedStructure)],
    Map: ({ source }) => ["Map", expectedStructure(source)],
    Star: ({ source }) => ["Star", expectedStructure(source)],
    Seq: ({ left, right }) =>
      ["Seq", expectedStructure(left), expectedStructure(right)],
  })

it("preserves each exhaustive source constructor and child order", () => {
  const started = Date.now()
  const expressions = expressionsE(3)
  expect(expressions).toHaveLength(410)
  for (const expression of expressions) {
    expect(structure(root(single(expression))))
      .toEqual(expectedStructure(expression))
  }
  process.stdout.write(`E build (ms): ${String(Date.now() - started)}\n`)
})

it("adapts terminal and repetition actions at the original nodes", () => {
  const grammar = root(single({ _tag: "Term", kinds: ["a"] }))
  const token: Token<EKind> = { kind: "a", payload: succ(zero) }
  Match.value(grammar).pipe(
    Match.tag("Term", (node) => {
      expect(node.value(token)).toEqual({ _tag: "Token", token })
      expect(Object.isFrozen(node)).toBe(true)
      expect(Match.value(node.value(token)).pipe(
        Match.tag("Token", (value) => value.token),
        Match.orElse(() => undefined),
      )).toBe(token)
    }),
    Match.orElse(() => expect.unreachable("expected Term")),
  )
  for (const action of ["list", "count"] as const) {
    const repeated = root(single({ _tag: "Star", action, source: second }))
    Match.value(repeated).pipe(
      Match.tag("Many", (node) => { node.open((source, apply) => {
        expect(Object.isFrozen(node)).toBe(true)
        Match.value(source).pipe(
          Match.tag("Pure", ({ value }) => {
            expect(apply([value, value])).toEqual(action === "list"
              ? { _tag: "List", values: [value, value] }
              : { _tag: "Nat", value: succ(succ(zero)) })
            expect(apply([])).toEqual(action === "list"
              ? { _tag: "List", values: [] }
              : { _tag: "Nat", value: zero })
          }),
          Match.orElse(() => expect.unreachable("expected Pure")),
        )
      }) }),
      Match.orElse(() => expect.unreachable("expected Many")),
    )
  }
})

const pureValue = <T, C, A>(node: Grammar<T, C, A>): A =>
  Match.value(node).pipe(
    Match.tag("Pure", ({ value }) => ({ value })),
    Match.orElse(() => expect.unreachable("expected Pure")),
  ).value

it("opens the named map and zip actions at their original nodes", () => {
  const a: Value<EKind> = { _tag: "Nat", value: zero }
  const b: Value<EKind> = { _tag: "Nat", value: succ(zero) }
  const pair: Value<EKind> = { _tag: "Pair", left: a, right: b }
  const actions: ReadonlyArray<readonly [Unary<EKind>, Value<EKind>]> = [
    [{ _tag: "Id" }, pair],
    [{ _tag: "Tag", name: "m" }, { _tag: "Tag", name: "m", value: pair }],
    [{ _tag: "Fst" }, a],
    [{ _tag: "Snd" }, b],
    [{ _tag: "Const", value: b }, b],
  ]
  for (const [action, expected] of actions) {
    const source = root(single({
      _tag: "Map", action, source: { _tag: "Pure", value: pair },
    }))
    Match.value(source).pipe(
      Match.tag("Map", (node) => { node.open((body, apply) => {
        expect(apply(pureValue(body))).toEqual(expected)
      }) }),
      Match.orElse(() => expect.unreachable("expected Map")),
    )
  }
  for (const action of ["pair", "left", "right"] as const) {
    const source = root(single({
      _tag: "Seq", action, left: first, right: second,
    }))
    Match.value(source).pipe(
      Match.tag("Zip", (node) => { node.open((left, right, apply) => {
        const expected = { pair, left: a, right: b }[action]
        expect(apply(pureValue(left), pureValue(right))).toEqual(expected)
      }) }),
      Match.orElse(() => expect.unreachable("expected Zip")),
    )
  }
})

const ref = (grammar: GeneratedGrammar<EKind>):
  RefNode<Token<EKind>, KindClass<EKind>, Value<EKind>> => {
  const result = Match.value(grammar).pipe(
    Match.withReturnType<Option.Option<
      RefNode<Token<EKind>, KindClass<EKind>, Value<EKind>>
    >>(),
    Match.tag("Ref", (node) => Option.some(node)),
    Match.orElse(() => Option.none<
      RefNode<Token<EKind>, KindClass<EKind>, Value<EKind>>
    >()),
  )
  assert(Option.isSome(result))
  return result.value
}

it("preserves reference owner identities in a frozen choice", () => {
  const description: GrammarDescription<EKind> = {
    owner: 0, start: "0", rules: [
      ["0", { _tag: "Alt", alternatives: [
        { _tag: "Ref", owner: 0, name: "1" },
        { _tag: "Ref", owner: 1, name: "1" },
        { _tag: "Ref", owner: 1, name: "0" },
      ] }],
      ["1", second],
    ],
  }
  const rules = build(description)
  const rebuilt = build(description)
  const candidate = rules.root()
  assert(Option.isSome(candidate))
  Match.value(candidate.value).pipe(
    Match.tag("OneOf", (node) => {
      expect(Object.isFrozen(node)).toBe(true)
      expect(Reflect.set({ ...node }, "alternatives", [])).toBe(true)
      expect(Reflect.set(node, "alternatives", [])).toBe(false)
      const { alternatives } = node
      const [own, foreign, other] = alternatives.map(ref)
      assert(own && foreign && other)
      expect(own.owner).toBe(rules.owner)
      expect(Option.getOrNull(own.resolve())).toBe(
        Option.getOrNull(rules.lookup("1")))
      expect(foreign.owner).not.toBe(rules.owner)
      expect(foreign.owner).toBe(other.owner)
      expect(foreign.name).toBe("1")
      expect(other.name).toBe("0")
      const again = rebuilt.root()
      assert(Option.isSome(again))
      Match.value(again.value).pipe(
        Match.tag("OneOf", (node) => {
          const candidate = node.alternatives[1]
          assert(candidate)
          expect(ref(candidate).owner).not.toBe(foreign.owner)
        }),
        Match.orElse(() => expect.unreachable("expected OneOf")),
      )
    }),
    Match.orElse(() => expect.unreachable("expected OneOf")),
  )
  expect(rebuilt.owner).not.toBe(rules.owner)
})

it("keeps the seven exceptional descriptions and their structure", () => {
  expect(exceptionalDescriptions).toHaveLength(7)
  expect(frozenTree(exceptionalDescriptions)).toBe(true)
  const sets = exceptionalDescriptions.map(({ description }) => {
    const rules = build(description)
    expect(rules.start).toBe(description.start)
    expect(rules.rules.map(([name, body]) => [name, structure(body)]))
      .toEqual(description.rules.map(([name, body]) =>
        [name, expectedStructure(body)]))
    return rules
  })
  expect(sets[0]?.rules.map(([, body]) => structure(body)))
    .toEqual([["Term", [], [false, false, false, false]]])
  expect(sets[1]?.rules.map(([name]) => name)).toEqual(["S", "S"])
  expect(sets[1]?.rules.map(([, body]) => body)).toEqual([first, second])
  expect(sets[1]?.root()).toEqual(Option.some(first))
  expect(sets[2]?.start).toBe("T")
  expect(sets[2]?.root()).toEqual(Option.none())
  expect(sets[3]?.rules.map(([, body]) => structure(body))).toEqual([
    ["Alt", [
      ["Term", ["a"], [true, true, false, false]],
      ["Term", ["b"], [false, false, true, true]],
      ["Term", ["a", "b"], [true, true, true, true]],
    ]],
  ])
  expect(sets[4]?.start).toBe("T")
  expect(sets[4]?.root()).toEqual(sets[4]?.lookup("T"))
  expect(sets[4]?.root()).toEqual(Option.some(second))
  expect(sets[5]?.lookup("X")).toEqual(Option.none())
  const missing = sets[5]?.root()
  assert(missing && Option.isSome(missing))
  Match.value(missing.value).pipe(
    Match.tag("Many", (node) => { node.open((source) => {
      Match.value(source).pipe(
        Match.tag("Ref", (reference) => {
          expect(reference.name).toBe("X")
          expect(reference.resolve()).toEqual(Option.none())
        }),
        Match.orElse(() => expect.unreachable("expected Ref")),
      )
    }) }),
    Match.orElse(() => expect.unreachable("expected Many")),
  )
  const foreign = sets[6]?.root()
  assert(foreign && Option.isSome(foreign))
  const reference = ref(foreign.value)
  expect(reference.name).toBe("T")
  expect(reference.owner).not.toBe(sets[6]?.owner)
  expect(sets[6]?.lookup("T")).toEqual(Option.some(second))
})

