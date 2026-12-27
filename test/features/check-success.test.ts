import { Array as Arr, Option, Predicate, Result } from "effect"
import { assert, expect, expectTypeOf, it } from "vitest"
import type { Checked } from "../../src/domain/Checked.ts"
import {
  map, oneOf, pure, refNode, zipWith, type ManyNode, type TermNode,
} from "../../src/domain/Grammar.ts"
import type { Lowered, NodeId, Production } from "../../src/domain/Lowered.ts"
import { Owner } from "../../src/domain/Owner.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { ConflictKind, Lookaheads, Refusal } from "../../src/domain/Refusal.ts"
import { define, fromList, type RuleSet } from "../../src/domain/Rules.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { one, pick, unit, type Tree } from "../../src/domain/Tree.ts"
import { check, conflictKind, conflictsOf, predict } from "../../src/features/check.ts"
import { codePointsOf, type CodePoint } from "../../src/format/codePoint.ts"
import { codePoints, type CodePointClass } from "../../src/format/codePoints.ts"
import { recursiveAnswers, tailAnswers } from "../catalog/analysis-expected.ts"
import { classOf, natural, success } from "../catalog/expected.ts"
import { factoring } from "../catalog/factoring.ts"
import { recursiveLookaheads } from "../catalog/first-follow-expected.ts"
import { numbers } from "../catalog/numbers.ts"
import { optionalTail } from "../catalog/optional-tail.ts"
import { recursive } from "../catalog/recursive.ts"
import { sharing } from "../catalog/sharing.ts"
import { prepareSource } from "../oracle/source.ts"

const expectChecked = <A>(source: RuleSet<CodePoint, CodePointClass, unknown, A>) =>
  success(check(codePoints, source))

const emptyRows = <A>(checked: Checked<CodePoint, CodePointClass, A>) => {
  const oracle = prepareSource(codePoints, checked.source)([])
  let count = 0
  for (const [node, entry] of checked.epsilon) {
    const found = oracle.trees(node)
    assert(Predicate.isTagged(found, "Finite"))
    expect(found.trees, JSON.stringify(node)).toEqual(Option.toArray(entry))
    if (Option.isSome(entry)) count += 1
  }
  return count
}

it("optional tail and recursive grammar keep the expected tables and original objects", () => {
  const tail = success(optionalTail())
  const recursion = success(recursive())
  const classFrom = (text: string) => Arr.reduce(success(codePointsOf(text)),
    codePoints.empty, (cls, point) => codePoints.union(cls, codePoints.only(point)))
  const tailFirst = ["a", "a", "b", "b", "", "b"]
  const choice = pick(natural(1), unit())
  const tailChoice = pick(zero, unit())
  const yes = Option.some
  const no = Option.none<Tree<CodePoint>>()
  for (const { source, nullable, first, epsilon } of [
    { source: tail, nullable: tailAnswers, first: tailFirst,
      epsilon: [no, no, yes(one(tailChoice)), yes(tailChoice), yes(unit()), no] },
    { source: recursion, nullable: recursiveAnswers,
      first: recursiveLookaheads.map(([, text]) => text),
      epsilon: [no, no, no, no, yes(one(choice)), no, no, yes(choice), no, no,
        yes(one(choice)), yes(unit())] },
  ]) {
    const checked = expectChecked(source)
    expect(checked.source).toBe(source)
    expect(checked.algebra).toBe(codePoints)
    expect(checked.nullable).toEqual(nullable)
    expect(checked.first).toEqual(nullable.map(([node], index) =>
      [node, classFrom(first[index] ?? "")]))
    expect(checked.items).toEqual(nullable.map(([node], index) => [
      node, Array.from(first[index] ?? "", letter => ({
        _tag: "Class", terminalClass: classOf(letter),
      })),
    ]))
    expect(checked.epsilon).toEqual(nullable.map(([node], index) => [node, epsilon[index]]))
    expect(emptyRows(checked)).toBe(nullable.filter(([, value]) => value).length)
  }
})

it("preserves the exact generic signatures and inferred start value", () => {
  interface Tests<C> {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
  }
  interface PredictionTests<C> {
    readonly nullable: (node: NodeId) => boolean
    readonly first: (node: NodeId) => C
    readonly follow: (node: NodeId) => Lookaheads<C>
  }
  type Answer<T, C, A> = Result.Result<
    Checked<T, C, A>, Arr.NonEmptyReadonlyArray<Refusal<T, C>>
  >
  expectTypeOf(check).toEqualTypeOf<<T, C, A>(algebra: TerminalAlgebra<T, C>,
    source: RuleSet<T, C, unknown, A>) => Answer<T, C, A>>()
  expectTypeOf(predict).toEqualTypeOf<<T, C>(algebra: TerminalAlgebra<T, C>,
    tests: PredictionTests<C>, production: Production<C>) => Lookaheads<C>>()
  expectTypeOf(conflictKind).toEqualTypeOf<<T, C>(algebra: TerminalAlgebra<T, C>,
    tests: Tests<C>, left: Production<C>, right: Production<C>) => ConflictKind>()
  expectTypeOf(conflictsOf).toEqualTypeOf<<T, C>(algebra: TerminalAlgebra<T, C>,
    form: Lowered<C>) => ReadonlyArray<Refusal<T, C>>>()
  const record = define<CodePoint, CodePointClass, { S: string; A: number }>()(
    () => ({ S: pure("s"), A: pure(0) }), "S",
  )
  const list = fromList<CodePoint, CodePointClass, number>(() => [["S", pure(0)]], "S")
  expectTypeOf(check(codePoints, record)).toEqualTypeOf<
    Answer<CodePoint, CodePointClass, string>>()
  expectTypeOf(check(codePoints, list)).toEqualTypeOf<
    Answer<CodePoint, CodePointClass, number>>()
})

it("K14a compares each accepted catalog row with its source empty tree", () => {
  const catalog = [
    { source: success(factoring()).factored, rows: 25, trees: 3 },
    { source: success(numbers()), rows: 19, trees: 5 },
    { source: success(optionalTail()), rows: 6, trees: 3 },
    { source: success(recursive()), rows: 12, trees: 4 },
  ]
  for (const { source, rows, trees } of catalog) {
    const checked = expectChecked<unknown>(source)
    expect(checked.epsilon).toHaveLength(rows)
    expect(emptyRows(checked)).toBe(trees)
  }
})

it("never invokes actions, a reference resolver or the rule set's root", () => {
  const calls: Array<string> = []
  const observe = (name: string) => () => { calls.push(name); return 0 }
  const terminal: TermNode<CodePoint, CodePointClass, number> = {
    _tag: "Term", terminalClass: classOf("a"), value: observe("terminal"),
  }
  const repetition: ManyNode<CodePoint, CodePointClass, number> = {
    _tag: "Many", open: visit => visit(terminal, observe("repetition")),
  }
  const owner = Owner.make()
  const body = zipWith(map(terminal, observe("map")), repetition, observe("sequence"))
  const target = refNode(owner, "A", () => {
    calls.push("resolve")
    return Option.some(body)
  })
  const root = () => { calls.push("root"); return Option.some(target) }
  for (const { start, rule, tag } of [
    { start: "S", rule: target, tag: "checked" },
    { start: "missing", rule: target, tag: "UndefinedStart" },
    { start: "S", rule: oneOf(target, oneOf()), tag: "Nonproductive" },
    { start: "S", rule: oneOf(target, target), tag: "Conflict" },
  ]) {
    const source = fromList<CodePoint, CodePointClass, number>(
      () => [["S", rule], ["A", body]], start,
    )
    const observed = { rules: source.rules, start, owner, lookup: source.lookup, root }
    const result = check(codePoints, observed)
    if (tag === "checked") expect(Result.isSuccess(result)).toBe(true)
    else {
      assert(Result.isFailure(result))
      expect(Predicate.isTagged(result.failure[0], tag)).toBe(true)
    }
    expect(calls).toEqual([])
  }
})

const objects = (roots: ReadonlyArray<Tree<CodePoint>>) => {
  const seen = new Set<Tree<CodePoint>>()
  const pending = [...roots]
  for (const tree of pending) {
    if (seen.has(tree)) continue
    seen.add(tree)
    if (Predicate.isTagged(tree, "One") || Predicate.isTagged(tree, "Pick")) {
      pending.push(tree.child)
    }
    if (Predicate.isTagged(tree, "Two")) pending.push(tree.left, tree.right)
    if (Predicate.isTagged(tree, "Many")) pending.push(...tree.children)
  }
  return seen.size
}

it("K14b keeps all 61 shared empty-tree objects, also when starting at A20", () => {
  const checked = expectChecked(sharing())
  expect(checked.epsilon).toHaveLength(61)
  expect(objects(checked.epsilon.flatMap(([, tree]) => Option.toArray(tree))))
    .toBe(61)
  const row = checked.epsilon.find(([node]) => node.rule === "A20" && node.path.length === 0)
  assert(row !== undefined)
  expect(objects(Option.toArray(row[1]))).toBe(61)
})
