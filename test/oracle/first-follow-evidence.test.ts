import { Option } from "effect"
import { expect, it } from "vitest"
import { zero } from "../../src/domain/Natural.ts"
import { firstTable } from "../../src/features/first.ts"
import { followTable } from "../../src/features/follow.ts"
import { lower } from "../../src/features/lower.ts"
import { codePointsOf } from "../../src/format/codePoint.ts"
import { codePoints } from "../../src/format/codePoints.ts"
import { id, natural, success } from "../catalog/expected.ts"
import { recursive } from "../catalog/recursive.ts"
import { optionalTail } from "../catalog/optional-tail.ts"
import { derive } from "./derive.ts"
import type { RKind } from "./description.ts"
import { syntacticFirst } from "./first-evidence.ts"
import { compareFirst, compareFollow } from "./first-follow-comparisons.ts"
import { occurrences, prefixGroups } from "./follow-evidence.ts"
import { wordsThrough } from "./inputs.ts"
import {
  algebra, alt, cls, grammar, pureShape, q, ref, row, seq, star, term, tok,
  word,
} from "./span-support.ts"
import { viability } from "./viable.ts"

const s = id("S")
const a = id("A")
const b = id("B")
const d = id("D")
const x = id("X")
const alphabet = [tok("a"), tok("b"), tok("c"), tok("d")]
const kind = (token: typeof alphabet[number]) => token.kind
const look = (endOfInput: boolean, ...kinds: ReadonlyArray<RKind>) =>
  ({ terminalClass: cls(...kinds), endOfInput })

it("FIRST distinguishes nonproductive syntax from language", () => {
  const form = grammar(s, row(s, seq(a, d)), row(a, term("a")),
    row(d, seq(b, d)), row(b, term("b")))
  const starts = syntacticFirst(algebra, form, alphabet)
  const rows = [[s, "a"], [a, "a"], [d, "b"], [b, "b"]] as const
  for (const [node, terminal] of rows) {
    expect([...starts(node)].map(kind)).toEqual([terminal])
    const prefix = word(terminal)
    const possible = viability(form, algebra, prefix)
      .node({ node, offset: zero })
    expect(Option.isSome(possible)).toBe(node === a || node === b)
  }
  expect(compareFirst("nonproductive", algebra, form,
    firstTable(algebra, form), alphabet, kind)).toEqual({
    grammars: 1, rows: 4, open: 0, nonproductive: 1, syntactic: 4, language: 2,
  })
})

it("pure and empty choices have empty syntactic and language FIRST", () => {
  for (const shape of [pureShape, alt()]) {
    const form = grammar(s, row(s, shape))
    expect(syntacticFirst(algebra, form, alphabet)(s).size).toBe(0)
    expect(compareFirst("empty", algebra, form,
      firstTable(algebra, form), alphabet, kind)).toMatchObject({
      grammars: 1, rows: 1, syntactic: 0, language: 0,
    })
  }
})

it("syntactic FIRST exposes terminals past nullable nodes and alternatives",
  () => {
    const empty = id("empty")
    const start = id("start")
    const form = grammar(start, row(start, seq(s, b)),
      row(s, alt(empty, a)), row(empty, pureShape), row(a, term("a")),
      row(b, term("b")))
    const starts = syntacticFirst(algebra, form, alphabet)
    expect([...starts(start)].map(kind).sort()).toEqual(["a", "b"])
    expect([...starts(s)].map(kind)).toEqual(["a"])
    expect(starts(empty).size).toBe(0)
  })

it("K5 compares language FIRST on a wholly productive open form", () => {
  const form = grammar(s, row(s, star(x)))
  expect(compareFirst("open", algebra, form, firstTable(algebra, form),
    alphabet, kind)).toEqual({
    grammars: 1, rows: 1, open: 1, nonproductive: 0, syntactic: 0, language: 0,
  })
})

it("language FIRST has a continuation beyond the short word bound", () => {
  const c = id("C")
  const form = grammar(s, row(s, seq(b, c)), row(b, seq(a, a)),
    row(c, seq(b, b)), row(a, term("a")))
  const found = viability(form, algebra, word("a")).node({
    node: s, offset: zero,
  })
  expect(found).toEqual(Option.some(word("aaaaa")))
  for (const input of wordsThrough(alphabet.slice(0, 1), natural(5))) {
    expect(derive(algebra, form, input).has(q(s, 0, input.length))).toBe(false)
  }
})

it("occurrences include every successful division of two repetitions", () => {
  const form = grammar(s, row(s, seq(a, b)), row(a, star(x)), row(b, star(x)),
    row(x, term("a")))
  const input = word("aa")
  const found = occurrences(derive(algebra, form, input), q(s, 0, 2), input)
  const initial = found.filter(({ query }) =>
    query.node.rule === "A" && query.start === zero)
  expect(initial).toEqual([
    { query: q(a, 0, 0), follower: { _tag: "Token", token: tok("a") } },
    { query: q(a, 0, 1), follower: { _tag: "Token", token: tok("a") } },
    { query: q(a, 0, 2), follower: { _tag: "EndOfInput" } },
  ])
  const tails = found.filter(({ query }) =>
    query.node.rule === "A" && query.start > zero)
  expect(tails).toHaveLength(3)
  expect(tails).toContainEqual({
    query: q(a, 1, 1), follower: { _tag: "Token", token: tok("a") },
  })
  for (const start of [1, 2]) {
    expect(tails).toContainEqual({
      query: q(a, start, 2), follower: { _tag: "EndOfInput" },
    })
  }
})

it("occurrences terminate through recursive and nullable alternatives", () => {
  const loop = grammar(s, row(s, alt(a, b)), row(a, ref(s)), row(b, term("a")))
  const input = word("a")
  expect(occurrences(derive(algebra, loop, input), q(s, 0, 1), input))
    .toEqual([s, a, b].map(node => ({
      query: q(node, 0, 1), follower: { _tag: "EndOfInput" },
    })))
  const nullable = grammar(s, row(s, star(a)), row(a, pureShape))
  expect(occurrences(derive(algebra, nullable, []), q(s, 0, 0), []))
    .toEqual([s, a].map(node => ({
      query: q(node, 0, 0), follower: { _tag: "EndOfInput" },
    })))
})

it("occurrences exclude derivable spans under a failed alternative", () => {
  const form = grammar(s, row(s, alt(d, x)), row(d, seq(a, b)),
    row(a, term("a")), row(b, term("b")), row(x, term("a")))
  const input = word("a")
  expect(occurrences(derive(algebra, form, input), q(s, 0, 1), input)
    .map(({ query }) => query.node)).toEqual([s, x])
})

it("a terminal member read as a longer word's prefix witnesses its own end",
  () => {
    const form = grammar(s, row(s, term("a")))
    const input = word("aaaaa")
    const root = q(s, 0, 1)
    expect(occurrences(derive(algebra, form, input), root, word("a")))
      .toEqual([{ query: root, follower: { _tag: "EndOfInput" } }])
  })

it("recursive catalog member witnesses the inherited closing parenthesis",
  () => {
    const form = lower(success(recursive()))
    const input = success(codePointsOf("(x)"))
    const found = occurrences(derive(codePoints, form, input),
      q(form.start, 0, 3), input)
    expect(found).toContainEqual({
      query: q(id("L", 0, 0), 1, 2),
      follower: { _tag: "Token", token: 41 },
    })
  })

for (const [source, text, count] of [
  [optionalTail, "ab", 63], [recursive, "(x)y", 1_365],
] as const) {
  it(`prefix reuse agrees word by word for the ${text} alphabet`, () => {
    const form = lower(success(source()))
    const tokens = success(codePointsOf(text))
    const groups = prefixGroups(tokens, natural(5))
    const seen = new Set<string>()
    for (const { input, prefixes } of groups) {
      expect(input).toHaveLength(5)
      const reused = derive(codePoints, form, input)
      for (const prefix of prefixes) {
        const key = JSON.stringify(prefix)
        expect(seen.has(key)).toBe(false)
        seen.add(key)
        expect(input.slice(0, prefix.length)).toEqual(prefix)
        const alone = derive(codePoints, form, prefix)
        const whole = q(form.start, 0, prefix.length)
        expect(reused.has(whole)).toBe(alone.has(whole))
        const actual = occurrences(reused, whole, prefix)
        expect(actual).toEqual(occurrences(alone, whole, prefix))
        if (alone.has(whole)) {
          expect(actual).toContainEqual({
            query: whole, follower: { _tag: "EndOfInput" },
          })
        }
      }
    }
    expect(seen.size).toBe(count)
    expect(seen).toEqual(new Set(wordsThrough(tokens, natural(5))
      .map(input => JSON.stringify(input))))
  })
}

it("followers from a reachable branch can survive without a finite member",
  () => {
    const left = id("left")
    const right = id("right")
    const tail = id("tail")
    const form = grammar(s, row(s, alt(left, right)), row(left, seq(a, x)),
      row(right, seq(a, d)), row(a, term("c")), row(x, term("a")),
      row(d, seq(tail, d)), row(tail, term("b")))
    const table = followTable(algebra, form)
    expect(table).toContainEqual([a, look(false, "a", "b")])
    const input = word("ca")
    const member = q(s, 0, 2)
    const spans = derive(algebra, form, input)
    expect(spans.has(member)).toBe(true)
    expect(occurrences(spans, member, input)).toContainEqual({
      query: q(a, 0, 1), follower: { _tag: "Token", token: tok("a") },
    })
    expect(compareFollow("unfinished", algebra, form, table,
      prefixGroups(alphabet, natural(5)), kind).members).toBe(1)
  })
