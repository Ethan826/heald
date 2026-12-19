import { Effect, Option } from "effect"
import { expect, it } from "@effect/vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import { controlled } from "./controlled.ts"
import type { EKind, Expr, GrammarDescription } from "./description.ts"
import { sampleMember } from "./members.ts"

const a: Expr<EKind> = { _tag: "Term", kinds: ["a"] }
const b: Expr<EKind> = { _tag: "Term", kinds: ["b"] }
const pure: Expr<EKind> = { _tag: "Pure", value: { _tag: "Null" } }
const token = (kind: EKind, nonzero = false) =>
  ({ kind, payload: nonzero ? succ(zero) : zero })
const single = (body: Expr<EKind>): GrammarDescription<EKind> =>
  ({ owner: 0, rules: [["S", body]], start: "S" })
const seq = (left: Expr<EKind>, right: Expr<EKind>): Expr<EKind> =>
  ({ _tag: "Seq", action: "pair", left, right })
const ref = (name: string, owner: 0 | 1 = 0): Expr<EKind> =>
  ({ _tag: "Ref", name, owner })

it.effect("samples terminal payloads, pure, sequence and both alternatives",
  () => Effect.gen(function*() {
    expect(yield* controlled(sampleMember(single(a)), [0, 0]))
      .toEqual(Option.some([token("a")]))
    expect(yield* controlled(sampleMember(single(a)), [0, 0.9]))
      .toEqual(Option.some([token("a", true)]))
    expect(yield* controlled(sampleMember(single({
      _tag: "Term", kinds: ["a", "b"],
    })), [0.9, 0.9])).toEqual(Option.some([token("b", true)]))
    expect(yield* controlled(sampleMember(single(pure)), []))
      .toEqual(Option.some([]))
    expect(yield* controlled(sampleMember(single(seq(a, b))), [0, 0, 0, 0]))
      .toEqual(Option.some([token("a"), token("b")]))
    const choice = single({ _tag: "Alt", alternatives: [a, b] })
    expect(yield* controlled(sampleMember(choice), [0, 0, 0]))
      .toEqual(Option.some([token("a")]))
    expect(yield* controlled(sampleMember(choice), [0.9, 0, 0]))
      .toEqual(Option.some([token("b")]))
  }))

it.effect("samples stop, one iteration and repeated more productions",
  () => Effect.gen(function*() {
    const star = single({ _tag: "Star", action: "list", source: a })
    expect(yield* controlled(sampleMember(star), [0]))
      .toEqual(Option.some([]))
    expect(yield* controlled(sampleMember(star), [0.9, 0, 0, 0]))
      .toEqual(Option.some([token("a")]))
    expect(yield* controlled(sampleMember(star), [
      0.9, 0, 0, 0.9, 0, 0.9, 0.9, 0, 0, 0,
    ])).toEqual(Option.some([token("a"), token("a", true), token("a")]))
  }))

it.effect("passes map and label and follows the first named rule",
  () => Effect.gen(function*() {
    const description: GrammarDescription<EKind> = {
      owner: 0, start: "T", rules: [
        ["S", b], ["S", a],
        ["T", { _tag: "Map", action: { _tag: "Id" }, source: {
          _tag: "Label", name: "L", source: ref("S", 1),
        } }],
      ],
    }
    expect(yield* controlled(sampleMember(description), [0, 0]))
      .toEqual(Option.some([token("b")]))
  }))

it.effect("gives none for missing or impossible productions",
  () => Effect.gen(function*() {
    const impossible: ReadonlyArray<Expr<EKind>> = [
      { _tag: "Alt", alternatives: [] }, { _tag: "Term", kinds: [] },
      ref("X"), ref("S"), seq(pure, ref("X")), seq(ref("X"), a),
    ]
    // The pure control rules out treating all attempts as failures.
    expect(yield* controlled(sampleMember(single(pure)), []))
      .toEqual(Option.some([]))
    for (const body of impossible) {
      expect(yield* controlled(sampleMember(single(body)), []))
        .toEqual(Option.none())
    }
    expect(yield* controlled(sampleMember({
      ...single(a), start: "X",
    }), [])).toEqual(Option.none())
  }))

it.effect("counts each expression toward the twelve-level boundary",
  () => Effect.gen(function*() {
    let source: Expr<EKind> = a
    for (let level = 1; level < 12; level += 1) {
      source = { _tag: "Label", name: "L", source }
    }
    expect(yield* controlled(sampleMember(single(source)), [0, 0]))
      .toEqual(Option.some([token("a")]))
    expect(yield* controlled(sampleMember(single({
      _tag: "Label", name: "L", source,
    })), [])).toEqual(Option.none())
    const chain = (length: number): GrammarDescription<EKind> => ({
      owner: 0, start: "0", rules: Array.from({ length }, (_, index) =>
        [String(index), index === length - 1 ? a : ref(String(index + 1))]),
    })
    expect(yield* controlled(sampleMember(chain(12)), [0, 0]))
      .toEqual(Option.some([token("a")]))
    expect(yield* controlled(sampleMember(chain(13)), []))
      .toEqual(Option.none())
  }))

it.effect("can produce sixteen tokens within the derivation depth bound",
  () => Effect.gen(function*() {
    const four = (name: string) =>
      seq(seq(ref(name), ref(name)), seq(ref(name), ref(name)))
    const description: GrammarDescription<EKind> = {
      owner: 0, start: "0", rules: [
        ["0", four("1")], ["1", four("2")], ["2", a],
      ],
    }
    expect(yield* controlled(sampleMember(description), Array(32).fill(0)))
      .toEqual(Option.some(Array.from({ length: 16 }, () => token("a"))))
  }))
