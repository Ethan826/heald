// The readers of the digest stage (task T02c, correction 1), run directly
// on fixture texts. T02f adds the rest of the malformed-input cases here.
//
// Facts:
// - The tool's JSON is refused, naming the item, when an object repeats a
//   key (JSON.parse would keep only the last) or a field holds a lone
//   surrogate (UTF-8 conversion would turn it into U+FFFD).
// - A file the readers read is refused, naming its path, when its bytes
//   are not well-formed UTF-8 (a replacing decoder would turn them into
//   U+FFFD and give them the digest of a well-formed U+FFFD).
// - A fixture anchor is refused when it is empty or starts at more than
//   one offset, overlapping occurrences included.
// - The order check names each required entry that is missing past the
//   file's last line, and each extra line.
// - A probe, digest fixture or case named by a property every object
//   inherits is refused as unknown, naming it.
//
// Each must-fail fixture asserts its own message beside a passing twin.
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import {
  applyEdits,
  caseProblems,
  decodeUtf8,
  diffProblems,
  digestOf,
  orderProblems,
  probeOf,
  readFile,
  readRequired,
  readTexts,
  requiredPath,
} from "../support/functions.ts"
import { readText } from "../support/statements.ts"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** The failure of a result, or the empty string when it succeeded. */
const failureOf = <A>(result: Result.Result<A, string>): string => (Result.isFailure(result) ? result.failure : "")

describe("readTexts", () => {
  it("refuses an object that repeats a key, naming the item and the key", () => {
    const json = '[{"name":"A","text":"t"},{"name":"A","name":"B","text":"t"}]'
    expect(failureOf(readTexts(json, "x.json", ["A", "B"]))).toBe(
      'x.json: item 2 repeats the key "name"; JSON.parse would keep only the last',
    )
  })

  // Items are counted from 1, as readTexts names them, and every item of the
  // top-level array counts, whatever kind of value it is.
  it("names the duplicate's actual item when an earlier item is not an object", () => {
    const json = '[null,{"name":"A","name":"B","text":"t"}]'
    expect(failureOf(readTexts(json, "x.json", ["A", "B"]))).toBe(
      'x.json: item 2 repeats the key "name"; JSON.parse would keep only the last',
    )
  })

  it("names item 1 when the first item repeats a key (twin)", () => {
    const json = '[{"name":"A","name":"B","text":"t"},null]'
    expect(failureOf(readTexts(json, "x.json", ["A", "B"]))).toBe(
      'x.json: item 1 repeats the key "name"; JSON.parse would keep only the last',
    )
  })

  it("does not count the commas inside an earlier item", () => {
    const json = '[[1,2,3],"a,b",{"name":"A","name":"B","text":"t"}]'
    expect(failureOf(readTexts(json, "x.json", ["A", "B", "C"]))).toBe(
      'x.json: item 3 repeats the key "name"; JSON.parse would keep only the last',
    )
  })

  it("names a duplicate in an object under a top-level object by depth, not as an item", () => {
    const json = '{"a":{"name":"A","name":"B"}}'
    expect(failureOf(readTexts(json, "x.json", []))).toBe(
      'x.json: an object at depth 2 repeats the key "name"; JSON.parse would keep only the last',
    )
  })

  it("accepts the same items with no key repeated (twin)", () => {
    const json = '[{"name":"A","text":"t"},{"name":"B","text":"t"}]'
    expect(Result.isSuccess(readTexts(json, "x.json", ["A", "B"]))).toBe(true)
  })

  it("refuses a lone surrogate in a text, naming the item", () => {
    const json = String.raw`[{"name":"A","text":"x\ud800"}]`
    expect(failureOf(readTexts(json, "x.json", ["A"]))).toBe(
      "x.json: item 1 (A): its field text holds a lone surrogate at UTF-16 offset 1, which no UTF-8 text can carry",
    )
  })

  it("refuses a lone surrogate in a name, naming the item", () => {
    const json = String.raw`[{"name":"A\udc00","text":"t"}]`
    expect(failureOf(readTexts(json, "x.json", ["A\udc00"]))).toBe(
      "x.json: item 1: its field name holds a lone surrogate at UTF-16 offset 1, which no UTF-8 text can carry",
    )
  })

  it("accepts a surrogate pair (twin)", () => {
    const json = String.raw`[{"name":"A","text":"x😀"}]`
    const read = readTexts(json, "x.json", ["A"])
    expect(Result.isSuccess(read) ? read.success.map((text) => text.text) : []).toEqual(["x\u{1F600}"])
  })
})

describe("decodeUtf8", () => {
  /** The bytes of an ASCII string, one per character. */
  const ascii = (text: string): ReadonlyArray<number> => Array.from(text, (char) => char.charCodeAt(0))
  /** A one-item JSON array of the tool's shape whose text field holds `x`, then `inner`, as raw bytes. */
  const fileWith = (inner: ReadonlyArray<number>): Uint8Array =>
    new Uint8Array([...ascii('[{"name":"A","text":"x'), ...inner, ...ascii('"}]')])
  const read = (bytes: Uint8Array) =>
    Result.flatMap(decodeUtf8(bytes, "x.json"), (json) => readTexts(json, "x.json", ["A"]))

  it("refuses an invalid 0xFF byte inside a text field, naming the path", () => {
    expect(failureOf(read(fileWith([0xff])))).toBe("x.json is not well-formed UTF-8")
  })

  it("refuses an encoded surrogate, which the replacing decoder would also turn into U+FFFD", () => {
    expect(failureOf(read(fileWith([0xed, 0xa0, 0x80])))).toBe("x.json is not well-formed UTF-8")
  })

  it("accepts a well-formed U+FFFD and digests it as that code point (twin)", () => {
    const texts = read(fileWith([0xef, 0xbf, 0xbd]))
    expect(Result.isSuccess(texts) ? texts.success.map((text) => digestOf(text.text)) : []).toEqual([digestOf("x\uFFFD")])
  })

  it("keeps a leading byte order mark as U+FEFF", () => {
    const decoded = decodeUtf8(new Uint8Array([0xef, 0xbb, 0xbf, 0x61]), "x.txt")
    expect(Result.isSuccess(decoded) ? decoded.success : "").toBe("\uFEFFa")
  })
})

describe("readFile", () => {
  it("reads a committed file through the fatal decoder (twin)", () => {
    const text = readFile(requiredPath)
    expect(Result.isSuccess(text) ? text.success.split("\n")[0] : "").toBe("Heald.lower")
  })

  it("refuses a file it cannot read, naming the path", () => {
    expect(failureOf(readFile("proofs/heald/dossier/no-such-file.txt"))).toBe("cannot read proofs/heald/dossier/no-such-file.txt")
  })
})

describe("applyEdits", () => {
  it("refuses an anchor that starts at two overlapping offsets", () => {
    expect(failureOf(applyEdits("aaa", "f.lean", [{ anchor: "aa", replacement: "b" }]))).toBe(
      'f.lean: the fixture anchor "aa" occurs 2 times; expected once',
    )
  })

  it("refuses an empty anchor", () => {
    expect(failureOf(applyEdits("ab", "f.lean", [{ anchor: "", replacement: "b" }]))).toBe("f.lean: a fixture anchor is empty")
  })

  it("applies an anchor that starts at exactly one offset (twin)", () => {
    const edited = applyEdits("aab", "f.lean", [{ anchor: "ab", replacement: "X" }])
    expect(Result.isSuccess(edited) ? edited.success : "").toBe("aX")
  })
})

// The registries of probes, digest fixtures and cases are read by own
// property (review mxnw8kec-crjlw2, F2): a name every object inherits,
// such as `toString` or `constructor`, is an unknown fixture, refused by
// name, and never taken for a registry entry.
describe("the fixture registries", () => {
  const inherited = ["toString", "constructor", "hasOwnProperty", "__proto__"]

  it.each(inherited)("refuses the probe %s as unknown, naming it", (name) => {
    expect(failureOf(probeOf(name, "tmp"))).toBe(`no probe named ${name}`)
  })

  it("writes a registered probe (twin)", () => {
    const probe = probeOf("go_body", "tmp")
    expect(Result.isSuccess(probe) && probe.success.includes("path :: acc")).toBe(true)
  })

  it.each(inherited)("refuses the digest fixture %s as unknown, naming it", (name) => {
    expect(diffProblems(name, "tmp")).toEqual([`functions: no digest fixture named ${name}`])
  })

  it.each(inherited)("refuses the case %s as unknown, naming it", (name) => {
    expect(caseProblems(name, "tmp")).toEqual([`functions: no case named ${name}`])
  })

  it("looks a registered digest fixture and case up, and reads their missing texts (twin)", () => {
    expect(diffProblems("go_body", "no-such-tmp")).toEqual(["cannot read no-such-tmp/functions-analysis_base.json"])
    expect(caseProblems("roots", "no-such-tmp")).toEqual(["cannot read no-such-tmp/functions-cases_base.json"])
  })
})

describe("orderProblems", () => {
  const listText = readText(process.cwd(), requiredPath)
  const required = Result.isSuccess(listText) ? readRequired(listText.success, requiredPath) : Result.fail("unread")
  const names = Result.isSuccess(required) ? required.success : []
  const digestsOf = (list: ReadonlyArray<string>) => list.map((name) => ({ name, digest: "0".repeat(64) }))

  it("reads the committed required list", () => {
    expect(names.length).toBe(65)
  })

  it("names the missing last entry", () => {
    expect(orderProblems(digestsOf(names.slice(0, -1)), names, "f.txt")).toEqual([
      `f.txt: it has 64 lines; ${requiredPath} has 65`,
      `f.txt: line 65 is missing; ${requiredPath} has Heald.fuelFor there`,
    ])
  })

  it("names an extra line", () => {
    expect(orderProblems(digestsOf([...names, "Heald.extra"]), names, "f.txt")).toEqual([
      `f.txt: it has 66 lines; ${requiredPath} has 65`,
      `f.txt: line 66 is Heald.extra, an extra line: ${requiredPath} has no line there`,
    ])
  })

  it("finds nothing in the required order (twin)", () => {
    expect(orderProblems(digestsOf(names), names, "f.txt")).toEqual([])
  })
})
