import { expect, it } from "vitest"
import { lower } from "../../src/features/lower.ts"
import { recursive } from "./recursive.ts"
import { optionalTail } from "./optional-tail.ts"
import {
  checkCatalog, checkLookup, entry, id, prod, success, symbol, term, token,
} from "./expected.ts"

it("K19 preserves the twelve recursive nodes and fourteen productions", () => {
  const source = success(recursive())
  const s = id("S")
  const s0 = id("S", 0)
  const s00 = id("S", 0, 0)
  const s01 = id("S", 0, 1)
  const s010 = id("S", 0, 1, 0)
  const s011 = id("S", 0, 1, 1)
  const s1 = id("S", 1)
  const l = id("L")
  const l0 = id("L", 0)
  const l00 = id("L", 0, 0)
  const l01 = id("L", 0, 1)
  const l1 = id("L", 1)
  const nodes = [
    entry(s, { _tag: "Alt", children: [s0, s1] }),
    entry(s0, { _tag: "Seq", left: s00, right: s01 }),
    entry(s00, term("(")),
    entry(s01, { _tag: "Seq", left: s010, right: s011 }),
    entry(s010, { _tag: "Ref", owner: source.owner, target: l }),
    entry(s011, term(")")),
    entry(s1, term("x")),
    entry(l, { _tag: "Alt", children: [l0, l1] }),
    entry(l0, { _tag: "Seq", left: l00, right: l01 }),
    entry(l00, { _tag: "Ref", owner: source.owner, target: s }),
    entry(l01, { _tag: "Ref", owner: source.owner, target: l }),
    entry(l1, { _tag: "Pure" }),
  ]
  const want = [
    prod(s, 0, symbol(s0)), prod(s, 1, symbol(s1)),
    prod(s0, 0, symbol(s00), symbol(s01)),
    prod(s00, 0, token("(")),
    prod(s01, 0, symbol(s010), symbol(s011)),
    prod(s010, 0, symbol(l)), prod(s011, 0, token(")")),
    prod(s1, 0, token("x")),
    prod(l, 0, symbol(l0)), prod(l, 1, symbol(l1)),
    prod(l0, 0, symbol(l00), symbol(l01)),
    prod(l00, 0, symbol(s)), prod(l01, 0, symbol(l)),
    prod(l1, 0),
  ]
  expect(want).toHaveLength(14)
  checkCatalog(lower(source), { start: s, nodes }, want)
})

it("K19 preserves the six optional-tail nodes and seven productions", () => {
  const source = success(optionalTail())
  const s = id("S")
  const s0 = id("S", 0)
  const s1 = id("S", 1)
  const r = id("R")
  const r0 = id("R", 0)
  const r1 = id("R", 1)
  checkCatalog(lower(source), { start: s, nodes: [
    entry(s, { _tag: "Seq", left: s0, right: s1 }),
    entry(s0, term("a")),
    entry(s1, { _tag: "Ref", owner: source.owner, target: r }),
    entry(r, { _tag: "Alt", children: [r0, r1] }),
    entry(r0, { _tag: "Pure" }),
    entry(r1, term("b")),
  ] }, [
    prod(s, 0, symbol(s0), symbol(s1)), prod(s0, 0, token("a")),
    prod(s1, 0, symbol(r)), prod(r, 0, symbol(r0)),
    prod(r, 1, symbol(r1)), prod(r0, 0), prod(r1, 0, token("b")),
  ])
})

it("M62 looks up every named catalog body by identity and refuses absence",
  () => {
    checkLookup(success(recursive()))
    checkLookup(success(optionalTail()))
  })
