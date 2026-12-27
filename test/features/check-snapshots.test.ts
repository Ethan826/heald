import { Option, Predicate, Result } from "effect"
import { assert, expect, it } from "vitest"
import { oneOf, pure, refNode, type TermNode } from "../../src/domain/Grammar.ts"
import { zero } from "../../src/domain/Natural.ts"
import { Owner } from "../../src/domain/Owner.ts"
import type { Refusal } from "../../src/domain/Refusal.ts"
import { define, fromList, type RuleSet } from "../../src/domain/Rules.ts"
import { representatives, type TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { check, predict } from "../../src/features/check.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { classOf, id, success } from "../catalog/expected.ts"
import { optionalTail } from "../catalog/optional-tail.ts"

const a = success(char("a"))
const b = success(char("b"))
const expectChecked = <A>(source: RuleSet<CodePoint, CodePointClass, unknown, A>) =>
  success(check(codePoints, source))

it.each(["record", "list", "pair"])("K20 keeps a snapshot after changing the caller's %s", kind => {
  const record = { S: a }
  const pair: [string, typeof a] = ["S", a]
  const list = [pair]
  const source = kind === "record"
    ? define<CodePoint, CodePointClass, { S: CodePoint }>()(() => record, "S")
    : fromList<CodePoint, CodePointClass, CodePoint>(() => list, "S")
  const old = expectChecked(source)
  if (kind === "record") record.S = b
  if (kind === "list") list[0] = ["S", b]
  if (kind === "pair") pair[1] = b
  const found = source.lookup("S")
  assert(Option.isSome(found))
  expect(found.value).toBe(a)
  expect(old.first).toEqual([[id("S"), classOf("a")]])
  const fresh = expectChecked(source)
  expect(fresh.first).toEqual(old.first)
  expect(fresh.nullable).toEqual(old.nullable)
  expect(fresh.epsilon).toEqual(old.epsilon)
  expect(fresh.items).toEqual(old.items)
})

it("K20 rejects each write to Checked data fields and its analysis containers", () => {
  const fresh = () => expectChecked(success(optionalTail()))
  for (const key of ["algebra", "lowered", "nullable", "first", "items", "epsilon"]) {
    const result = fresh()
    const writable = Object.assign({}, result)
    expect(Reflect.set(result, key, null), key).toBe(false)
    expect(Reflect.set(writable, key, null), key).toBe(true)
    expect(Reflect.get(result, key), key).not.toBe(null)
  }
  const nodes = fresh().lowered.nodes
  const first = fresh().first
  const pair = fresh().first[0]
  assert(pair !== undefined)
  for (const target of [nodes, first, pair]) {
    const original = target[0]
    expect(Reflect.set(target, "0", null)).toBe(false)
    expect(Reflect.set([...target], "0", null)).toBe(true)
    expect(target[0]).toBe(original)
  }
  const pairWithClass = fresh().first[0]
  assert(pairWithClass !== undefined)
  const copy = [...pairWithClass]
  expect(Reflect.set(pairWithClass, "1", codePoints.empty)).toBe(false)
  expect(Reflect.set(copy, "1", codePoints.empty)).toBe(true)
  expect(pairWithClass[1]).toEqual(classOf("a"))
  // The getter also refuses the write on an unfrozen object.
  const result = fresh()
  const getter = { get source() { return result.source } }
  expect(Reflect.set(result, "source", null)).toBe(false)
  expect(Reflect.set(getter, "source", null)).toBe(false)
})

it("freezes the output list and all newly made parts of eight refusals", () => {
  const rules = fromList<CodePoint, CodePointClass, unknown>
  const foreign = refNode<CodePoint, CodePointClass, unknown>(
    Owner.make(), "X", () => Option.none(),
  )
  const named = rules(ref => [
    ["S", ref("X")], ["S", a], ["W", foreign],
  ], "missing")
  const structural = rules(ref => [
    ["S", oneOf(a, ref("D"))], ["D", ref("D")], ["W", a],
  ], "S")
  const conflicting = rules(() => [["S", oneOf(a, a)]], "S")
  const outputs: Array<Refusal<CodePoint, CodePointClass>> = []
  for (const source of [named, structural, conflicting]) {
    const answer = check(codePoints, source)
    assert(Result.isFailure(answer))
    expect(Object.isFrozen(answer.failure)).toBe(true)
    for (const fault of answer.failure) {
      outputs.push(fault)
      expect(Object.isFrozen(fault)).toBe(true)
      if (Predicate.isTagged(fault, "DuplicateRule")) expect(Object.isFrozen(fault.positions)).toBe(true)
      if (Predicate.isTagged(fault, "LeftRecursion")) expect(Object.isFrozen(fault.cycle)).toBe(true)
      if (Predicate.isTagged(fault, "Conflict")) {
        expect(Object.isFrozen(fault.shared)).toBe(true)
        expect(Object.isFrozen(fault.witness)).toBe(true)
        assert(Option.isSome(fault.hint))
        expect(Object.isFrozen(fault.hint)).toBe(true)
        expect(Object.isFrozen(fault.hint.value)).toBe(true)
      }
    }
  }
  const expectedTags = [
    "DuplicateRule", "UndefinedRule", "ForeignReference", "UndefinedStart",
    "Nonproductive", "UnreachableRule", "LeftRecursion", "Conflict",
  ]
  for (const tag of expectedTags) {
    expect(outputs.some(fault => Predicate.isTagged(fault, tag)), tag).toBe(true)
  }
})

it("leaves caller tokens, classes, lists and FOLLOW entries writable", () => {
  const token = { letter: "a" }
  const empty = { tokens: Array<typeof token>() }
  const cls = { tokens: [token] }
  const base = representatives<typeof token>((l, r) => l.letter === r.letter)
  const convert = (value: typeof cls) => value.tokens.reduce((found, next) =>
    base.union(found, base.only(next)), base.empty)
  const algebra: TerminalAlgebra<typeof token, typeof cls> = {
    empty, only: next => ({ tokens: [next] }),
    member: (value, next) => base.member(convert(value), next),
    union: (l, r) => ({ tokens: [...base.union(convert(l), convert(r)).representatives] }),
    intersection: (l, r) => ({
      tokens: [...base.intersection(convert(l), convert(r)).representatives],
    }),
    witness: value => base.witness(convert(value)),
    equivalence: (l, r) => base.equivalence(convert(l), convert(r)),
  }
  const atom: TermNode<typeof token, typeof cls, typeof token> = {
    _tag: "Term", terminalClass: cls, value: value => value,
  }
  const pair: [string, typeof atom] = ["S", atom]
  const list = [pair]
  const source = fromList(() => list, "S")
  expect(Result.isSuccess(check(algebra, source))).toBe(true)
  const conflict = check(algebra, fromList(() => [["S", oneOf(atom, atom)]], "S"))
  assert(Result.isFailure(conflict))
  const [fault] = conflict.failure
  assert(Predicate.isTagged(fault, "Conflict"))
  assert(Predicate.isTagged(fault.witness, "Token"))
  assert(Option.isSome(fault.hint) && Predicate.isTagged(fault.hint.value, "Class"))
  expect(fault.witness.token).toBe(token)
  expect(fault.hint.value.terminalClass).toBe(cls)
  const follow = { terminalClass: cls, endOfInput: true }
  const prediction = predict(algebra, {
    nullable: () => true, first: () => empty, follow: () => follow,
  }, { node: id("S"), index: zero, rhs: [] })
  expect(Object.isFrozen(prediction)).toBe(true)
  expect(Reflect.set(fault.shared.terminalClass, "tokens", [])).toBe(true)
  expect(Reflect.set(token, "letter", "b")).toBe(true)
  expect(Reflect.set(cls, "tokens", [])).toBe(true)
  expect(Reflect.set(list, "0", pair)).toBe(true)
  expect(Reflect.set(follow, "endOfInput", false)).toBe(true)
})

it("freezes the prediction for a nonnullable production", () => {
  const prediction = predict(codePoints, {
    nullable: () => false, first: () => codePoints.empty,
    follow: () => ({ terminalClass: codePoints.empty, endOfInput: true }),
  }, { node: id("S"), index: zero, rhs: [{ _tag: "Class", terminalClass: classOf("a") }] })
  expect(Object.isFrozen(prediction)).toBe(true)
})

it("freezes an end-of-input conflict witness", () => {
  const source = fromList<CodePoint, CodePointClass, number>(
    () => [["S", oneOf(pure(1), pure(2))]], "S",
  )
  const answer = check(codePoints, source)
  assert(Result.isFailure(answer))
  const [fault] = answer.failure
  assert(Predicate.isTagged(fault, "Conflict"))
  expect(fault.witness).toEqual({ _tag: "EndOfInput" })
  expect(Object.isFrozen(fault.witness)).toBe(true)
})
