// The readers of the digest stage (task T02c, correction 1), run directly
// on fixture texts, with the rest of the malformed-input cases of task
// T02f's ruling C3 and the comparison of its probe cases_refused (C1).
//
// Facts:
// - Each rule of readTexts, readRequired, readFunctions and applyEdits
//   refuses its input with its own message, asserted whole.
// - The comparison of cases_refused names every wrong row, and fails a
//   dropped row as a wrong count.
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
// - Every probe puts the shared read of Modules.lean before the tool, and
//   only `inventory` compares its read with the search (task T02g, ruling
//   C2).
// - No line of the proofs scripts starts a background job: each `&` is
//   part of `&&` or of a redirection such as `2>&1` (task T02g, ruling C1;
//   probes run only through proofs/probes.sh).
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
  functionsPath,
  orderProblems,
  probeList,
  probeOf,
  readFile,
  readFunctions,
  readRequired,
  readTexts,
  refusedProblems,
  refusedRows,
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

  // Task T02f, ruling C3: each rule's own message, asserted whole, since some
  // rows share a guard and a later rule may refuse the same input otherwise.
  const ok = '{"name":"A","text":"t"}'
  it.each([
    { label: "text that is not JSON", json: "[", names: [], message: "x.json is not valid JSON" },
    { label: "a value that is not an array", json: "{}", names: [], message: "x.json: it is not a JSON array" },
    { label: "an item that is null", json: "[null]", names: ["A"], message: "x.json: item 1 is not an object" },
    { label: "an item that is []", json: "[[]]", names: ["A"], message: "x.json: item 1 is not an object" },
    {
      label: "an extra field",
      json: '[{"name":"A","text":"t","x":1}]',
      names: ["A"],
      message: "x.json: item 1 has the fields [name, text, x]; expected exactly name and text",
    },
    { label: "a missing field", json: '[{"name":"A"}]', names: ["A"], message: "x.json: item 1 has the fields [name]; expected exactly name and text" },
    { label: "a name that is not a string", json: '[{"name":1,"text":"t"}]', names: ["A"], message: "x.json: item 1: its field name is not a string" },
    { label: "a text that is not a string", json: '[{"name":"A","text":1}]', names: ["A"], message: "x.json: item 1: its field text is not a string" },
    // ruling C4: readTexts has no nesting limit, since it never recurses into
    // an item's fields. Ten levels only: the repeated-key scan's cost grows
    // with the square of the depth.
    {
      label: "a text ten levels deep",
      json: `[{"name":"A","text":${"[".repeat(10)}${"]".repeat(10)}}]`,
      names: ["A"],
      message: "x.json: item 1: its field text is not a string",
    },
    { label: "too few texts", json: `[${ok}]`, names: ["A", "B"], message: "x.json: it has 1 texts; expected 2" },
    { label: "too many texts", json: `[${ok},{"name":"B","text":"t"}]`, names: ["A"], message: "x.json: it has 2 texts; expected 1" },
    {
      label: "two names swapped",
      json: '[{"name":"B","text":"t"},{"name":"A","text":"t"}]',
      names: ["A", "B"],
      message: "x.json: item 1 is B; expected A",
    },
  ])("refuses $label with its own message", ({ json, names, message }) => {
    expect(readTexts(json, "x.json", names)).toEqual(Result.fail(message))
  })

  it("reads a well-formed array whole (twin)", () => {
    expect(readTexts('[{"name":"A","text":"t"},{"name":"B","text":"u"}]', "x.json", ["A", "B"])).toEqual(
      Result.succeed([
        { name: "A", text: "t" },
        { name: "B", text: "u" },
      ]),
    )
  })
})

// Task T02f, ruling C3: the required list's rules, each with its own message.
describe("readRequired", () => {
  it.each([
    { label: "an empty file", text: "", message: "x.txt is empty" },
    { label: "no final newline", text: "Heald.a", message: "x.txt: it does not end with a newline" },
    { label: "a blank line", text: "Heald.a\n\nHeald.b\n", message: "x.txt: line 2 is blank" },
    { label: "a -- comment", text: "Heald.a\n-- note\n", message: "x.txt: line 2 is a comment: -- note" },
    { label: "a # comment", text: "Heald.a\n# note\n", message: "x.txt: line 2 is a comment: # note" },
    { label: "a // comment", text: "Heald.a\n// note\n", message: "x.txt: line 2 is a comment: // note" },
    { label: "a name with a space", text: "Heald.a b\n", message: 'x.txt: line 1 is not one plain Lean name: "Heald.a b"' },
    { label: "a name with an empty component", text: "Heald..a\n", message: 'x.txt: line 1 is not one plain Lean name: "Heald..a"' },
    { label: "a name with a non-ASCII letter", text: "Heald.é\n", message: 'x.txt: line 1 is not one plain Lean name: "Heald.é"' },
  ])("refuses $label with its own message", ({ text, message }) => {
    expect(readRequired(text, "x.txt")).toEqual(Result.fail(message))
  })

  it.each([
    { path: requiredPath, count: 65 },
    { path: "proofs/heald/dossier/controls-required.txt", count: 15 },
  ])("reads the committed $path (twin)", ({ path, count }) => {
    const names = Result.flatMap(readFile(path), (text) => readRequired(text, path))
    expect(Result.isSuccess(names) ? names.success.length : names.failure).toBe(count)
  })
})

// Task T02f, ruling C3: the lines of a functions.txt, each with its own message.
describe("readFunctions", () => {
  const digits = (count: number): string => "0123456789abcdef".repeat(5).slice(0, count)
  const badLine = (line: string): string => `x.txt: line 1 is not \`<name> <64 lowercase hex digits>\`: ${line}`

  it.each([
    { label: "no final newline", text: `Heald.a ${digits(64)}`, message: "x.txt: it does not end with a newline" },
    { label: "an empty file", text: "", message: "x.txt: it does not end with a newline" },
    { label: "a line with no digest", text: "Heald.a\n", message: badLine("Heald.a") },
    { label: "63 digits", text: `Heald.a ${digits(63)}\n`, message: badLine(`Heald.a ${digits(63)}`) },
    { label: "65 digits", text: `Heald.a ${digits(65)}\n`, message: badLine(`Heald.a ${digits(65)}`) },
    { label: "an uppercase digit", text: `Heald.a A${digits(63)}\n`, message: badLine(`Heald.a A${digits(63)}`) },
  ])("refuses $label with its own message", ({ text, message }) => {
    expect(readFunctions(text, "x.txt")).toEqual(Result.fail(message))
  })

  it("reads a line of 64 lowercase hex digits (twin)", () => {
    expect(readFunctions(`Heald.a ${digits(64)}\n`, "x.txt")).toEqual(Result.succeed([{ name: "Heald.a", digest: digits(64) }]))
  })

  it("reads the committed functions.txt (twin)", () => {
    const lines = Result.flatMap(readFile(functionsPath), (text) => readFunctions(text, functionsPath))
    expect(Result.isSuccess(lines) ? lines.success.length : lines.failure).toBe(65)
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

  // Task T02f, ruling C3: the committed fixture is a well-formed text array
  // except for one 0xFF byte in its text field, so a replacing decoder would
  // read it as valid JSON.
  it("refuses the committed file with a 0xFF byte, naming the path", () => {
    const path = "test/docs/fixtures/functions/invalid-utf8.json"
    expect(readFile(path)).toEqual(Result.fail(`${path} is not well-formed UTF-8`))
  })
})

describe("applyEdits", () => {
  it("refuses an anchor that starts at two overlapping offsets", () => {
    expect(failureOf(applyEdits("aaa", "f.lean", [{ anchor: "aa", replacement: "b" }]))).toBe(
      'f.lean: the fixture anchor "aa" occurs 2 times; expected once',
    )
  })

  it("refuses an anchor that is absent", () => {
    expect(applyEdits("ab", "f.lean", [{ anchor: "zz", replacement: "b" }])).toEqual(
      Result.fail('f.lean: the fixture anchor "zz" occurs 0 times; expected once'),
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

// Task T02f, ruling C1: the comparison the stage makes on the probe
// cases_refused's JSON.
describe("refusedProblems", () => {
  const arrayOf = (rows: ReadonlyArray<readonly [string, string]>): string => JSON.stringify(rows.map(([name, text]) => ({ name, text })))

  it("finds nothing when every row gives its expected text (twin)", () => {
    expect(refusedProblems(arrayOf(refusedRows), "r.json")).toEqual([])
  })

  it("names both of two wrong rows in one array", () => {
    const rows = refusedRows.map(([name, text]): readonly [string, string] =>
      name === "axiom" ? [name, "accepted"] : name === "fuel" ? [name, "something else"] : [name, text],
    )
    expect(refusedProblems(arrayOf(rows), "r.json")).toEqual([
      'functions: cases_refused: the row axiom gives "accepted"; expected "Heald.Cases.refusedAxiom is an axiom, which the serialization does not handle (ruling C4)"',
      'functions: cases_refused: the row fuel gives "something else"; expected "the traversal ran out of fuel (ruling C2)"',
    ])
  })

  it("fails a dropped row as a wrong count", () => {
    expect(refusedProblems(arrayOf(refusedRows.slice(1)), "r.json")).toEqual([
      `functions: r.json: it has ${String(refusedRows.length - 1)} texts; expected ${String(refusedRows.length)}`,
    ])
  })

  it("lists the 21 rows of ruling C2, the five of T02g's ruling C2 and the four of owner ruling R13", () => {
    expect(refusedRows.length).toBe(30)
    expect(refusedRows.slice(21).map(([name]) => name)).toEqual([
      "read_missing",
      "read_extra",
      "read_wrong_module",
      "read_repeated",
      "read_equal",
      "names_missing",
      "names_extra",
      "names_repeated",
      "names_equal",
    ])
  })
})

describe("the functions probes (task T02g, ruling C2)", () => {
  const checkRead = "(checkRead := true)"
  const texts = probeList().map(([name]): readonly [string, string] => {
    const probe = probeOf(name, "tmp")
    return [name, Result.isSuccess(probe) ? probe.success : `not written: ${failureOf(probe)}`]
  })

  it.each(texts)("%s puts the shared read before the tool", (_name, text) => {
    const modules = text.indexOf("namespace HealdFunctions.Modules\n")
    expect([modules >= 0, text.indexOf("namespace HealdFunctions\n") > modules]).toEqual([true, true])
  })

  it("only inventory compares its read with the search, once", () => {
    expect(texts.map(([name, text]) => [name, text.split(checkRead).length - 1])).toEqual(
      texts.map(([name]) => [name, name === "inventory" ? 1 : 0]),
    )
  })

  // Owner ruling R13: the comparison is an argument of the inventory call
  // itself, so it receives the very list the inventory judges.
  it("gives the comparison to the inventory call itself", () => {
    const inventory = texts.find(([name]) => name === "inventory")?.[1] ?? ""
    const call = inventory.split("\n").filter((line) => line.includes("HealdFunctions.inventory (← Lean.getEnv)"))
    expect(call.map((line) => line.trimStart().startsWith("HealdFunctions.inventory") && line.endsWith(checkRead))).toEqual([true])
  })
})

// Task T02g, ruling C1: every probe runs through proofs/probes.sh, which
// sets the limit with xargs, so no line of the scripts starts a job with a
// single `&`, at its end or anywhere else. The test does not parse the
// shell (review mxq82ic9-gsmi7e F3): it takes out an exact list of forms,
// `&&` where white space comes before it and white space or the line's end
// after it (review mxq8zn56-a1te68 F2: in `echo \&&` the first `&` is
// escaped and the second starts a job), and `2>&1` and `>&2` where white
// space or the line's start comes before them; any `&` left in the line
// fails, whatever escapes it.
describe("the proofs scripts", () => {
  const scripts = ["proofs/check.sh", "proofs/functions.sh", "proofs/controls.sh",
    "proofs/probes.sh", "proofs/compared.sh", "proofs/differential.sh",
    "proofs/examples.sh"]
  const background = (line: string): boolean =>
    line
      .replace(/(?<=\s)&&(?=\s|$)/gu, "")
      .replace(/(^|\s)(?:2>&1|>&2)/gu, "$1")
      .includes("&")

  it.each(scripts)("%s starts no background job", (path) => {
    const text = readText(process.cwd(), path)
    const lines = Result.isSuccess(text) ? text.success.split("\n") : [`unread: ${failureOf(text)} &`]
    expect(lines.filter(background)).toEqual([])
  })

  it.each([
    "cmd &",
    "(cd heald && lake env lean x) >log 2>&1 &",
    "a & b",
    "a &>log",
    "a & # comment",
    ": \\>&",
    "a <&3",
    "a 1>&2",
    "a>&2",
    "a &&& b",
    "echo \\&&",
  ])("finds the job started by %j, or an `&` outside the list (must-fail)", (line) => {
    expect(background(line)).toBe(true)
  })

  it.each(["a && b", "echo x >&2", ">&2 echo x", "a >log 2>&1", "a 2>&1; b >&2", "a || b"])("finds no job in %j (twin)", (line) => {
    expect(background(line)).toBe(false)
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
