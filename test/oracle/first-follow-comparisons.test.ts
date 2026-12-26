import { expect, it } from "vitest"
import type { Table } from "../../src/domain/Checked.ts"
import type { Lookaheads } from "../../src/domain/Refusal.ts"
import { id, natural } from "../catalog/expected.ts"
import type { RKind } from "./description.ts"
import { compareFirst, compareFollow } from "./first-follow-comparisons.ts"
import { prefixGroups } from "./follow-evidence.ts"
import { algebra, cls, grammar, pureShape, row, seq, term, tok } from
  "./span-support.ts"

type Class = ReturnType<typeof cls>
const s = id("S")
const a = id("A")
const b = id("B")
const d = id("D")
const x = id("X")
const alphabet = [tok("a"), tok("b"), tok("c"), tok("d")]
const kind = (token: typeof alphabet[number]) => token.kind
const look = (endOfInput: boolean, ...kinds: ReadonlyArray<RKind>) =>
  ({ terminalClass: cls(...kinds), endOfInput })

it("K5 rejects omitted and swapped empty rows and missing and extra kinds",
  () => {
    const form = grammar(s, row(s, term("a")), row(a, pureShape),
      row(b, pureShape))
    const compare = (table: Table<Class>) =>
      compareFirst("first planted", algebra, form, table, alphabet, kind)
    expect(() => compare([[s, cls("a")], [b, cls()]]))
      .toThrow(/first planted.*row 1.*A.*B/)
    expect(() => compare([[s, cls("a")], [b, cls()], [a, cls()]]))
      .toThrow(/first planted.*row 1.*A.*B/)
    expect(() => compare([[s, cls()], [a, cls()], [b, cls()]]))
      .toThrow(/first planted.*S.*a/)
    expect(() => compare([[s, cls("a", "b")], [a, cls()], [b, cls()]]))
      .toThrow(/first planted.*S.*b/)
  })

it("K5 rejects a missing syntactic kind on a nonproductive node", () => {
  const form = grammar(s, row(s, seq(a, d)), row(d, seq(b, d)),
    row(a, term("a")), row(b, term("b")))
  const table: Table<Class> = [[s, cls("a")], [d, cls()],
    [a, cls("a")], [b, cls("b")]]
  expect(() => compareFirst("missing syntactic FIRST", algebra, form,
    table, alphabet, kind)).toThrow(/missing syntactic FIRST node D kind b:/)
})

it("K5 rejects an extra syntactic kind on a nonproductive node", () => {
  const form = grammar(s, row(s, seq(a, d)), row(d, seq(b, d)),
    row(a, term("a")), row(b, term("b")))
  const table: Table<Class> = [[s, cls("a")], [d, cls("b", "c")],
    [a, cls("a")], [b, cls("b")]]
  expect(() => compareFirst("extra syntactic FIRST", algebra, form,
    table, alphabet, kind)).toThrow(/extra syntactic FIRST node D kind c:/)
})

it("K6 rejects omitted and swapped empty rows and missing followers", () => {
  const form = grammar(s, row(s, seq(a, b)), row(a, term("a")),
    row(b, term("b")), row(d, pureShape), row(x, pureShape))
  const compare = (table: Table<Lookaheads<Class>>) =>
    compareFollow("follow planted", algebra, form, table,
      prefixGroups(alphabet.slice(0, 2), natural(5)), kind)
  const complete = [[s, look(true)], [a, look(false, "b")], [b, look(true)],
    [d, look(false)], [x, look(false)]] as const
  expect(() => compare([...complete.slice(0, 3), [x, look(false)]]))
    .toThrow(/follow planted.*row 3.*D.*X/)
  expect(() => compare([...complete.slice(0, 3),
    [x, look(false)], [d, look(false)]]))
    .toThrow(/follow planted.*row 3.*D.*X/)
  expect(() => compare([
    [s, look(true)], [a, look(false)], ...complete.slice(2),
  ]))
    .toThrow(/follow planted.*ab.*A.*b/)
  expect(() => compare([[s, look(false)], ...complete.slice(1)]))
    .toThrow(/follow planted.*ab.*S.*end/)
})
