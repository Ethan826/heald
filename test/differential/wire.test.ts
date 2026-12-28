import { Result } from "effect"
import { assert, expect, it } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { RKind } from "../oracle/description.ts"
import type { WireNode, WireRefusal } from "./result-schema.ts"
import {
  readCase, readResult, writeCase, writeResult, type LineRefusal,
} from "./wire.ts"

const emptyCase = {
  id: "empty", kinds: [],
  grammar: { owner: 0, rules: [], start: "" },
} satisfies Parameters<typeof writeCase>[0]

const text = '{"id":"empty","kinds":[],"grammar":{"owner":0,"rules":[],"start":""}}'

it("writes and reads the ordered case fields", () => {
  expect(writeCase(emptyCase)).toBe(text)
  expect(readCase(text)).toEqual(Result.succeed(emptyCase))
})

it("refuses text with a second spelling of the same value", () => {
  expect(readCase(` ${text}`))
    .toEqual(Result.fail({ _tag: "Noncanonical", offset: 0 }))
})

it("counts a supplementary scalar as two UTF-16 code units before a difference", () => {
  const prefix = '{"id":"𐐀",'
  const fields = '"kinds":[],"grammar":{"owner":0,"rules":[],"start":""}}'
  expect(readCase(prefix + fields)).toEqual(Result.succeed({ ...emptyCase, id: "𐐀" }))
  expect(readCase(prefix + " " + fields))
    .toEqual(Result.fail({ _tag: "Noncanonical", offset: 11 }))
})

it("refuses a line 100,000 levels deep before reading its value", () => {
  expect(readCase("[".repeat(100_000) + "]".repeat(100_000)))
    .toEqual(Result.fail({ _tag: "TooDeep" }))
})

const caseStart = '{"id":"nested","kinds":["a","b"],"grammar":{"owner":0,"rules":[["S",'
const caseEnd = ']],"start":"S"}}'
const body = (expr: string): string => caseStart + expr + caseEnd
const pure = (value: string): string => body('{"pure":' + value + '}')
const expression = ["grammar", "rules", 0, 1]

const expectRefusal = (line: string, refusal: LineRefusal): void => {
  expect(readCase(line), line).toEqual(Result.fail(refusal))
}

it("refuses malformed JSON and lone surrogates at the top and in nested strings", () => {
  for (const line of ["{", pure("[1,]")]) {
    expectRefusal(line, { _tag: "InvalidJson" })
  }
  const lone = String.fromCharCode(0xd800)
  const raw = '"' + lone + '"'
  const escaped = '"\\ud800"'
  for (const line of [
    raw, escaped, pure(raw), pure(escaped),
    text.replace('"empty"', '"' + lone + '"'),
    text.replace('"empty"', '"\\udfff"'),
    text.replace('"id":"empty"', '"id":"\\ud800","id":"empty"'),
    body('{"\\ud800":null}'),
  ]) {
    expectRefusal(line, { _tag: "LoneSurrogate" })
  }
})

it("reports exact paths for missing and extra keys, variants and tuple lengths", () => {
  const faults: ReadonlyArray<readonly [string, ReadonlyArray<PropertyKey>]> = [
    [text.replace('"id":"empty",', ""), ["id"]],
    [text.replace(',"kinds"', ',"extra":false,"kinds"'), ["extra"]],
    ["[]", []],
    [pure("[null]"), [...expression, "pure", 1]],
    [pure("[null,null,null]"), [...expression, "pure", 2]],
    [body('{"ref":[2,"S"]}'), [...expression, "ref", 0]],
    [body('{"term":["c"]}'), [...expression, "term", 0]],
    [body('{"term":["a"],"extra":false}'), [...expression, "extra"]],
    [body('{"pure":null,"extra":false}'), [...expression, "extra"]],
    [text.replace('"owner":0', '"owner":1'), ["grammar", "owner"]],
    [text.replace(',"start":""', ""), ["grammar", "start"]],
    [pure("9007199254740992"), [...expression, "pure"]],
    [pure("-1"), [...expression, "pure"]],
    [text.replace('"rules":[]', '"rules":[["S"]]'), ["grammar", "rules", 0, 1]],
    [text.replace('"rules":[]', '"rules":[["S",{"pure":null},null]]'),
      ["grammar", "rules", 0, 2]],
  ]
  for (const [line, path] of faults) expectRefusal(line, { _tag: "Shape", path })
})

it("reports the first UTF-16 difference for alternate JSON spellings", () => {
  const pureStart = caseStart + '{"pure":'
  const termStart = caseStart + '{"term":["'
  const probes: ReadonlyArray<readonly [string, string, string, number]> = [
    ["{", ' "id":"empty"', ',"kinds":[],"grammar":{"owner":0,"rules":[],"start":""}}', 0],
    ['{"', 'kinds":[],"id":"empty"', ',"grammar":{"owner":0,"rules":[],"start":""}}', 0],
    ['{"id":"empty","', 'id":"empty","', 'kinds":[],"grammar":{"owner":0,"rules":[],"start":""}}', 0],
    ['{"id":"', '\\u0065mpty', '","kinds":[],"grammar":{"owner":0,"rules":[],"start":""}}', 0],
    ['{"id":"empty","kinds":[],"grammar":{"owner":', "-0", ',"rules":[],"start":""}}', 0],
    [pureStart, " 1", "}" + caseEnd, 0],
    [pureStart, "1.0", "}" + caseEnd, 1],
    [pureStart, "1e0", "}" + caseEnd, 1],
    [pureStart, "-0", "}" + caseEnd, 0],
    [pureStart + '{"tag":["', '\\/', '",null]}' + "}" + caseEnd, 0],
    [caseStart + '{"', 'pure":1,"pure":1', "}" + caseEnd, 7],
    [termStart, 'b","a', '"]}' + caseEnd, 0],
    [termStart + 'a"', ',"a"', "]}" + caseEnd, 0],
  ]
  for (const [prefix, alternate, suffix, index] of probes) {
    expectRefusal(prefix + alternate + suffix,
      { _tag: "Noncanonical", offset: prefix.length + index })
  }
})

it("accepts depth 200 and refuses depth 201", () => {
  const pairs = (layers: number) => pure("[null,".repeat(layers)
    + "null" + "]".repeat(layers))
  const limit = 195 // Five enclosing containers precede the value.
  const text = pairs(limit)
  const value = readCase(text)
  assert(Result.isSuccess(value), JSON.stringify(value))
  expect(writeCase(value.success)).toBe(text)
  expectRefusal(pairs(limit + 1), { _tag: "TooDeep" })
})

it("accepts the largest safe integer and strings that resemble JSON", () => {
  const cases = [
    pure("9007199254740991"),
    pure('{"tag":["9007199254740993",null]}'),
    pure('{"tag":["\\"id\\": [[{{\\\\",null]}'),
  ]
  for (const line of cases) {
    const read = readCase(line)
    assert(Result.isSuccess(read), JSON.stringify(read))
    expect(writeCase(read.success)).toBe(line)
  }
})

it("pins the spelling of each required scalar in a name", () => {
  const escapes: ReadonlyArray<string> = [
    "\\u0000", "\\u0001", "\\u0002", "\\u0003", "\\u0004", "\\u0005",
    "\\u0006", "\\u0007", "\\b", "\\t", "\\n", "\\u000b", "\\f", "\\r",
    "\\u000e", "\\u000f", "\\u0010", "\\u0011", "\\u0012", "\\u0013",
    "\\u0014", "\\u0015", "\\u0016", "\\u0017", "\\u0018", "\\u0019",
    "\\u001a", "\\u001b", "\\u001c", "\\u001d", "\\u001e", "\\u001f",
  ]
  const probes: ReadonlyArray<readonly [string, string]> = [
    ...escapes.map((escape, scalar): readonly [string, string] =>
      [String.fromCharCode(scalar), escape]),
    ['"', '\\"'], ["\\", "\\\\"], ["/", "/"],
    ["\u007f", "\u007f"], ["\u0085", "\u0085"],
    ["\u2028", "\u2028"], ["\u2029", "\u2029"], ["é", "é"], ["𐐀", "𐐀"],
  ]
  for (const [name, escaped] of probes) {
    const value = {
      id: "escapes", kinds: [],
      grammar: { owner: 0, rules: [[name, { _tag: "Pure", value: { _tag: "Null" } }]], start: name },
    } satisfies Parameters<typeof writeCase>[0]
    const expected = '{"id":"escapes","kinds":[],"grammar":{"owner":0,"rules":[["'
      + escaped + '",{"pure":null}]],"start":"' + escaped + '"}}'
    expect(writeCase(value), escaped).toBe(expected)
    expect(readCase(expected), escaped).toEqual(Result.succeed(value))
  }
  expectRefusal(text.replace('"empty"', '"\\u000B"'),
    { _tag: "Noncanonical", offset: '{"id":"\\u000'.length })
  expectRefusal(text.replace('"empty"', '"\\/"'),
    { _tag: "Noncanonical", offset: '{"id":"'.length })
})

it("checks result shape, membership and canonical order against the case", () => {
  const start = '{"id":"result","check":"ok","nodes":[{"id":["S",[]],'
    + '"nullable":false,"productive":true,"reachable":true,"first":'
  const end = ',"items":[],"empty":null}],"cycles":[]}'
  const first = '["b","a"]'
  const follow = ',"follow":[null,"b","a"]'
  const read = (first: string, follow: string) =>
    readResult(["b", "a"], start + first + follow + end)
  expect(Result.isSuccess(read(first, follow))).toBe(true)
  expect(read('["b","c"]', follow)).toEqual(
    Result.fail({ _tag: "Shape", path: ["nodes", 0, "first", 1] }))
  expect(read(first, ',"follow":["b","a",null]')).toEqual(
    Result.fail({ _tag: "Noncanonical", offset: (start + first + ',"follow":[').length }))
  expect(read('["a","b"]', follow)).toEqual(
    Result.fail({ _tag: "Noncanonical", offset: start.length + 2 }))
  expect(read(first, follow + ',"unlisted":true')).toEqual(
    Result.fail({ _tag: "Shape", path: ["nodes", 0, "unlisted"] }))
})

const alphabet: ReadonlyArray<RKind> = ["b", "a"]
const members: ReadonlyArray<RKind> = ["d", "a", "c", "d", "b", "a"]
const lookaheads: WireNode["follow"] = [...members, null, null]

it("keeps foreign members in a case class for the reader to refuse", () => {
  const line = writeCase({
    ...emptyCase,
    kinds: alphabet,
    grammar: {
      owner: 0, start: "S", rules: [["S", { _tag: "Term", kinds: members }]],
    },
  })
  expect(line).toContain('"term":["b","a","d","c"]')
  expectRefusal(line, { _tag: "Shape", path: [...expression, "term", 2] })
})

const node: WireNode = {
  id: ["S", []], nullable: false, productive: true, reachable: true,
  first: ["b"], follow: [null], items: [], empty: null,
}

const nodeFaults: ReadonlyArray<readonly [
  string, Partial<WireNode>, string, ReadonlyArray<PropertyKey>,
]> = [
  ["FIRST", { first: members }, '"first":["b","a","d","c"]', ["first", 2]],
  ["FOLLOW", { follow: lookaheads }, '"follow":[null,"b","a","d","c"]', ["follow", 3]],
  ["class item", { items: [{ cls: members }] }, '"items":[{"cls":["b","a","d","c"]}]',
    ["items", 0, "cls", 2]],
]

it.each(nodeFaults)("keeps foreign members in %s for the reader to refuse",
  (_field, change, ordered, path) => {
    const line = writeResult(alphabet, {
      id: "result", check: "ok", nodes: [{ ...node, ...change }], cycles: [],
    })
    expect(line).toContain(ordered)
    expect(readResult(alphabet, line))
      .toEqual(Result.fail({ _tag: "Shape", path: ["nodes", 0, ...path] }))
  })

type Conflict = Extract<WireRefusal, { readonly conflict: unknown }>["conflict"]

const conflictFaults: ReadonlyArray<readonly [
  string, Partial<Conflict>, string, ReadonlyArray<PropertyKey>,
]> = [
  ["a shared set", { shared: lookaheads }, '"shared":[null,"b","a","d","c"]',
    ["shared", 3]],
  ["a class hint", { hint: { cls: members } }, '"hint":{"cls":["b","a","d","c"]}',
    ["hint", "cls", 2]],
]

it.each(conflictFaults)("keeps foreign members in %s for the reader to refuse",
  (_field, change, ordered, path) => {
    const conflict: Conflict = {
      node: node.id, i: zero, j: succ(zero), kind: "firstFirst", shared: ["b"], hint: null,
      ...change,
    }
    const line = writeResult(alphabet, {
      id: "result", check: { refused: [{ conflict }] }, nodes: [node], cycles: [],
    })
    expect(line).toContain(ordered)
    expect(readResult(alphabet, line))
      .toEqual(Result.fail({ _tag: "Shape", path: ["check", "refused", 0, "conflict", ...path] }))
  })
