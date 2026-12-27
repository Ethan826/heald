// The coordinator's adversarial review of the parse boundary (task T02e,
// coordinator ruling R29, correction 10), adopted from the review's test
// file: every item of its reject list fed to `readParses` itself and
// through both of its consumers, the command comparator (`compareJson`)
// and the controls placement (`placementFromJson`). R, S and M items must
// be refused by the boundary and by both consumers; N items, the near
// misses, must be accepted by both.
//
// The genuine parses are Lean's own: test/docs/fixtures/boundary/parsed
// holds the single-file parses the probes of proofs/check.sh write (the
// real files of proofs/heald, each parsed in the environment its own probe
// imports, and the small sources under test/docs/fixtures/boundary, parsed
// in the Examples probe), and `bun run proofs` fails unless each equals
// Lean's output in that run byte for byte. No parse here is written by hand;
// each case edits a genuine one.
//
// Adapted from the review's file: the fixture directory; the reader of the
// sources and of the raw bytes is T02c's fatal one (the consumers read a
// parse's bytes with `readParseFile`, so the byte fixtures 0xFF and
// ED A0 80 are built in memory and given to `readParseBytes`, the function
// it calls); the readers take the exact list of files asked for
// (`onlySource`), so the stage case of item S8 lists its sources rather than
// reading any file; the lines of `lit.lean` are its own; and the record
// lines the review printed for its table are dropped.
import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import { boundaryNames, boundaryParsedDir, compareJson } from "../support/commands.ts"
import { examplesHeader, placementFromJson } from "../support/controls.ts"
import { readFile } from "../support/functions.ts"
import { contextOf, examplesModule, expectedFiles, placedOf, placementPath, plansOf, type Plan, readInputs, rootModule, sources } from "../support/modules.ts"
import { malformedParse, onlySource, rawExcerpt, readParseBytes, readParses, refusal, type Source } from "../support/parse.ts"
import { parseJson } from "../support/statements.ts"

declare const process: { cwd: () => string }

const root = process.cwd()
const J = "proofs/.tmp/parsed.json"
const EX = examplesModule

/** A file's text by T02c's fatal reader, or a failed test. */
const must = (path: string): string => {
  const text = readFile(`${root}/${path}`)
  expect(Result.isSuccess(text) ? "read" : text.failure).toBe("read")
  return Result.isSuccess(text) ? text.success : ""
}

// ---------- C2's real plans, as commands.ts builds them ----------
const inputs = readInputs(root)
const overrides = (() => {
  const parsed = Result.flatMap(inputs.placement, (t) => parseJson(t, placementPath))
  return Object.fromEntries(
    (Result.isSuccess(parsed) ? placedOf(parsed.success) : []).filter((e) => e.source === sources.override).map((e) => [e.name, e.module]),
  )
})()
const plans = (() => {
  const context = contextOf(inputs, overrides)
  return Result.isFailure(context) ? new Map<string, Plan>() : Result.getOrElse(plansOf(context.success), () => new Map<string, Plan>())
})()
const examplesPlan: Plan = plans.get(EX) ?? { imports: ["MISSING PLAN"], commands: [] }

// ---------- genuine material ----------
type Obj = Record<string, unknown>
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value)
/** The JSON value of `raw`, or undefined. */
const valueOf = (raw: string): unknown => {
  const parsed = parseJson(raw, J)
  return Result.isSuccess(parsed) ? parsed.success : undefined
}
const objOf = (value: unknown): Obj => (isObj(value) ? value : {})
const arrOf = (value: unknown): Array<unknown> => {
  if (!Array.isArray(value)) return []
  const items: Array<unknown> = value
  return items
}
const numbersOf = (value: unknown): Array<number> => arrOf(value).map((n) => (typeof n === "number" ? n : Number.NaN))

/** The committed genuine parse of `name`, as raw text. */
const parsedRaw = (name: string): string => must(`${boundaryParsedDir}/${name}.json`)

const exText = must(`proofs/heald/${EX}`)
const exRaw = parsedRaw("Examples")
const entry0 = (): Obj => objOf(arrOf(valueOf(exRaw))[0])
const cmds = (e: Obj): Array<unknown> => arrOf(e.commands)
const cmd = (e: Obj, i: number): Obj => objOf(cmds(e)[i])
const lits = (e: Obj): Array<unknown> => arrOf(e.literals)
const lit0 = (e: Obj): Obj => objOf(lits(e)[0])

/** Slices `text` at a Lean range, counting columns in code points, independently of parse.ts. */
const cpSlice = (text: string, range: ReadonlyArray<number>): string => {
  const lines = text.split("\n").map((l) => Array.from(l))
  const [sl = 0, sc = 0, el = 0, ec = 0] = range
  const out: Array<string> = []
  for (let l = sl; l <= el; l++) {
    const line = lines[l - 1] ?? []
    out.push(line.slice(l === sl ? sc : 0, l === el ? ec : line.length).join(""))
  }
  return out.join("\n")
}
/** The header of the synthetic files under fixtures/boundary. */
const syntheticHeader = "import Heald.Parser"
/** A plan for a synthetic file: its header, and exactly the genuine commands' text, sliced by code points. */
const planFrom = (text: string, entry: Obj): Plan => ({
  imports: [syntheticHeader],
  commands: cmds(entry).map((c) => {
    const want = cpSlice(text, numbersOf(objOf(c).range))
    const kind = String(objOf(c).kind)
    return { label: kind, kind, text: want, matches: (s: string) => s === want }
  }),
})

/** A boundary source's text and a fresh copy of Lean's genuine parse of it, with its path set to Heald/Examples.lean. */
const synth = (name: string): { readonly text: string; readonly entry: Obj } => {
  const text = must(`test/docs/fixtures/boundary/${name}.lean`)
  const entry = objOf(arrOf(valueOf(parsedRaw(`synthetic-${name}`)))[0])
  return { text, entry: { ...entry, path: EX } }
}

// ---------- the boundary and its two consumers ----------
interface Case {
  readonly id: string
  readonly label: string
  readonly raw: string
  readonly text?: string
  readonly plan?: Plan
  readonly path?: string
  /** The header the stage must find; by default that of Heald/Examples.lean. */
  readonly header?: string
  /** The sources the stage's reader asks for; by default the one file. */
  readonly stageSources?: ReadonlyArray<Source>
}
const textOf = (c: Case): string => c.text ?? exText
const pathOf = (c: Case): string => c.path ?? EX
const comparatorOf = (c: Case): ReadonlyArray<string> => compareJson(pathOf(c), textOf(c), c.raw, J, c.plan ?? examplesPlan)
const stageOf = (c: Case): Result.Result<unknown, string> => placementFromJson(textOf(c), pathOf(c), c.raw, J, c.header ?? examplesHeader, c.stageSources ?? onlySource(pathOf(c), textOf(c)))
const boundaryOf = (c: Case): Result.Result<unknown, string> => readParses(c.raw, J, onlySource(pathOf(c), textOf(c)))

/** Each case must be refused by `readParses` itself, with the raw parse in the refusal (item R29-13), and by both consumers. */
const refuseAll = (cases: ReadonlyArray<Case>): void => {
  it.each(cases)("$id $label: the boundary refuses, keeping the raw parse", (c) => {
    const out = boundaryOf(c)
    expect(Result.isFailure(out) ? "refused" : "ACCEPTED at the boundary").toBe("refused")
    expect(Result.isFailure(out) ? out.failure : "").toContain(rawExcerpt(c.raw))
  })
  it.each(cases)("$id $label: the comparator refuses", (c) => {
    expect(comparatorOf(c).length).toBeGreaterThan(0)
  })
  it.each(cases)("$id $label: the stage refuses", (c) => {
    const out = stageOf(c)
    expect(Result.isFailure(out) ? "refused" : "ACCEPTED").toBe("refused")
  })
}
const acceptAll = (cases: ReadonlyArray<Case & { readonly comparatorMay?: ReadonlyArray<string> }>): void => {
  it.each(cases)("$id $label: the boundary accepts", (c) => {
    const out = boundaryOf(c)
    expect(Result.isSuccess(out) ? "accepted" : out.failure).toBe("accepted")
  })
  it.each(cases)("$id $label: the comparator accepts", (c) => {
    expect(comparatorOf(c)).toEqual(c.comparatorMay ?? [])
  })
  it.each(cases)("$id $label: the stage accepts", (c) => {
    const out = stageOf(c)
    expect(Result.isSuccess(out) ? "accepted" : out.failure).toBe("accepted")
  })
}

const str = (v: unknown): string => JSON.stringify(v)
const one = (e: Obj): string => str([e])
/** The genuine raw text with `anchor`, which must occur exactly once, replaced; otherwise a failed test. */
const rawEdit = (anchor: string, by: string): string => {
  expect(exRaw.split(anchor).length, `the anchor ${anchor} must occur once`).toBe(2)
  return exRaw.replace(anchor, by)
}
const withEntry = (edit: (e: Obj) => void): string => {
  const e = entry0()
  edit(e)
  return one(e)
}
const withCmd = (i: number, edit: (c: Obj) => void): string =>
  withEntry((e) => {
    const c = cmds(e)[i]
    expect(isObj(c), `command ${String(i)}`).toBe(true)
    if (isObj(c)) edit(c)
  })
/** Deletes `key` from `x`; whether it was deleted. */
const remove = (x: Obj, key: string): boolean => Reflect.deleteProperty(x, key)
const firstDecl = 1 // abbrev G, line 18
const gR1 = 3 // def gR1, line 25

describe("the genuine material", () => {
  it("lists a committed genuine parse for every file the probes parse alone, and the Examples parse is one entry for Heald/Examples.lean", () => {
    expect(boundaryNames()).toEqual([
      ...expectedFiles.map((path) => (path === rootModule ? "Root" : path.replace(/^Heald\//u, "").replace(/\.lean$/u, "").replaceAll("/", "_"))),
      "synthetic-nonbmp",
      "synthetic-nonl",
      "synthetic-utf16",
      "synthetic-lit",
      "synthetic-types",
    ])
    expect(arrOf(valueOf(exRaw)).map((e) => objOf(e).path)).toEqual([EX])
  })
})

describe("twin: the genuine Examples parse passes the boundary and both consumers", () => {
  acceptAll([{ id: "N1", label: "genuine Heald/Examples.lean", raw: exRaw }])
})

describe("R: raw bytes and text", () => {
  /** The bytes of an ASCII text; a non-ASCII character fails the test. */
  const asciiBytes = (text: string): Array<number> => {
    expect(Array.from(text).every((c) => c.charCodeAt(0) < 0x80)).toBe(true)
    return Array.from(text, (c) => c.charCodeAt(0))
  }
  const anchor = '"path":"Heald/Examples.lean"'
  const at = exRaw.indexOf(anchor) + '"path":"Heald/'.length
  /** The genuine raw parse as bytes, with `inserted` inside the path string. */
  const withBytes = (inserted: ReadonlyArray<number>): Uint8Array => Uint8Array.from([...asciiBytes(exRaw.slice(0, at)), ...inserted, ...asciiBytes(exRaw.slice(at))])

  it.each([
    { label: "a 0xFF byte", bytes: [0xff] },
    { label: "an encoded surrogate, ED A0 80", bytes: [0xed, 0xa0, 0x80] },
  ])("R1 $label: the consumers' byte reader refuses it, naming the file, the byte count and the bytes in hex", ({ bytes }) => {
    expect(exRaw.split(anchor).length).toBe(2)
    const read = readParseBytes(withBytes(bytes), J, onlySource(EX, exText))
    const failure = Result.isFailure(read) ? read.failure : "ACCEPTED"
    expect(failure).toContain(`${J} is not well-formed UTF-8: the first malformed sequence starts at byte ${String(at)}; the raw parse (${String(exRaw.length + bytes.length)} bytes, bytes `)
    expect(failure).toContain(`2f ${bytes.map((b) => b.toString(16)).join(" ")} 45`)
  })

  it("R1 twin: the same reader reads the genuine bytes", () => {
    expect(Result.isSuccess(readParseBytes(Uint8Array.from(asciiBytes(exRaw)), J, onlySource(EX, exText)))).toBe(true)
  })

  refuseAll([
    { id: "R1", label: "an escaped lone surrogate \\ud800 in a literal kind", raw: rawEdit('{"kind":"str","range":[25,38', '{"kind":"str\\ud800","range":[25,38') },
    { id: "R1", label: "an escaped lone surrogate \\udc00 in the path", raw: rawEdit(anchor, '"path":"Heald/Examples.lean\\udc00"') },
    { id: "R1", label: "an escaped lone surrogate in a key", raw: rawEdit('"name":"gR1"', '"name":"gR1","\\ud800":1') },
    { id: "R2", label: "a leading BOM", raw: `${String.fromCharCode(0xfeff)}${exRaw}` },
    { id: "R3", label: "trailing ` x`", raw: `${exRaw.trimEnd()} x` },
    { id: "R3", label: "a second value", raw: `${exRaw.trimEnd()}\n[]` },
    { id: "R3", label: "the output twice", raw: `${exRaw}${exRaw}` },
    { id: "R4", label: "a repeated key at the root entry", raw: rawEdit(anchor, `${anchor},${anchor}`) },
    { id: "R4", label: "a repeated key in the header", raw: rawEdit('"kind":"Lean.Parser.Module.header"', '"kind":"Lean.Parser.Module.header","kind":"Lean.Parser.Module.header"') },
    { id: "R4", label: "a repeated key in a command", raw: rawEdit('"range":[16,0,16,24]', '"range":[16,0,16,24],"range":[16,0,16,24]') },
    { id: "R4", label: "a repeated declaration field", raw: rawEdit('"name":"gR1"', '"name":"gR1","name":"gR1"') },
    { id: "R4", label: "a repeated key in a literal", raw: rawEdit('{"kind":"str","range":[25,38', '{"kind":"str","kind":"str","range":[25,38') },
    { id: "R4", label: "a repeated key spelled with an escape", raw: rawEdit('"name":"gR1"', '"name":"gR1","na\\u006de":"gR1"') },
    { id: "R5", label: "1.0 as a line", raw: rawEdit('"range":[1,0,1,28]', '"range":[1.0,0,1,28]') },
    { id: "R5", label: "1e0 as a line", raw: rawEdit('"range":[1,0,1,28]', '"range":[1e0,0,1,28]') },
    { id: "R5", label: "2.8e1 as a column", raw: rawEdit('"range":[1,0,1,28]', '"range":[1,0,1,2.8e1]') },
    { id: "R5", label: "01 as a line", raw: rawEdit('"range":[1,0,1,28]', '"range":[01,0,1,28]') },
    { id: "R5", label: "-0 as a column", raw: rawEdit('"range":[1,0,1,28]', '"range":[1,-0,1,28]') },
    { id: "R5", label: "1e400 as a column", raw: rawEdit('"range":[1,0,1,28]', '"range":[1,0,1,1e400]') },
    { id: "R5", label: "2^53+1 as a column", raw: rawEdit('"range":[1,0,1,28]', '"range":[1,0,1,9007199254740993]') },
    { id: "R6", label: "null", raw: "null" },
    { id: "R6", label: "a string", raw: '"x"' },
    { id: "R6", label: "a number", raw: "42" },
    { id: "R6", label: "true", raw: "true" },
    { id: "R6", label: "an object", raw: "{}" },
    { id: "R6", label: "an empty file", raw: "" },
    { id: "R6", label: "an empty array", raw: "[]" },
    { id: "R7", label: "__proto__ in the root entry", raw: rawEdit(anchor, `${anchor},"__proto__":{"complete":false}`) },
    { id: "R7", label: "__proto__ in a command", raw: rawEdit('"name":"gR1"', '"name":"gR1","__proto__":{"x":1}') },
  ])

  it("R1: the boundary names a lone surrogate in a message, the one free-text field no other rule reads", () => {
    const raw = rawEdit('"messages":[]', '"messages":["unexpected \\ud800"]')
    expect(readParses(raw, J, onlySource(EX, exText))).toEqual(
      Result.fail(`${J}: the value at $[0].messages[0] holds a lone surrogate at UTF-16 offset 11, which no UTF-8 text can carry; ${rawExcerpt(raw)}`),
    )
    const pair = rawEdit('"messages":[]', '"messages":["unexpected \\ud835\\udd38"]')
    expect(Result.isSuccess(readParses(pair, J, onlySource(EX, exText)))).toBe(true)
  })

  it("R5 twin: 0 and the largest safe integer are plain integers, so only the span checks speak", () => {
    const zero = readParses(rawEdit('"range":[1,0,1,28]', '"range":[1,0,1,9007199254740991]'), J, onlySource(EX, exText))
    expect(Result.isFailure(zero) ? zero.failure : "").toContain("past its 28 code points")
  })

  it("R13: a refusal of a short parse quotes it whole and names its length", () => {
    const out = readParses("null", J, onlySource(EX, exText))
    const failure = Result.isFailure(out) ? out.failure : ""
    expect(failure.startsWith(`${J}: Lean's parse does not have the shape Commands.lean writes: `)).toBe(true)
    expect(failure.endsWith('; the raw parse (4 characters, all shown): "null"')).toBe(true)
  })

  it("R13: a refusal of a long parse quotes its first 600 characters and names its whole length", () => {
    const raw = rawEdit('"range":[1,0,1,28]', '"range":[1.0,0,1,28]')
    const out = readParses(raw, J, onlySource(EX, exText))
    expect(Result.isFailure(out) ? out.failure : "").toContain(`the raw parse (${String(raw.length)} characters, its first 600 shown): ${JSON.stringify(raw.slice(0, 600))}`)
  })
})

describe("S: shape", () => {
  const types = synth("types")
  const objects: ReadonlyArray<{ readonly name: string; readonly pick: (e: Obj) => Obj; readonly fields: ReadonlyArray<string>; readonly types: boolean }> = [
    { name: "entry", pick: (e) => e, fields: ["path", "header", "commands", "literals", "messages", "complete"], types: false },
    { name: "header", pick: (e) => objOf(e.header), fields: ["kind", "range"], types: false },
    { name: "plain command", pick: (e) => cmd(e, 0), fields: ["variant", "kind", "range"], types: false },
    { name: "declaration command", pick: (e) => cmd(e, gR1), fields: ["variant", "kind", "range", "name", "declaration", "id", "value"], types: false },
    { name: "type command", pick: (e) => cmd(e, 1), fields: ["variant", "kind", "range", "declaration"], types: true },
    { name: "literal", pick: (e) => lit0(e), fields: ["kind", "range"], types: false },
  ]
  const base = (onTypes: boolean): { readonly text: string; readonly entry: Obj; readonly plan: Plan; readonly header: string } => {
    const fresh = synth("types")
    return onTypes ? { text: fresh.text, entry: fresh.entry, plan: planFrom(fresh.text, fresh.entry), header: syntheticHeader } : { text: exText, entry: entry0(), plan: examplesPlan, header: examplesHeader }
  }
  const s1: Array<Case> = objects.flatMap((o) =>
    o.fields.flatMap((field) =>
      (
        [
          ["missing", (x: Obj) => remove(x, field)],
          ["null", (x: Obj) => (x[field] = null)],
          ["of the wrong type", (x: Obj) => (x[field] = { wrong: true })],
        ] as const
      ).map(([how, edit]) => {
        const { text, entry, plan, header } = base(o.types)
        edit(o.pick(entry))
        return { id: "S1", label: `${o.name} ${field} ${how}`, raw: one(entry), text, plan, header }
      }),
    ),
  )
  const s2: Array<Case> = objects.map((o) => {
    const { text, entry, plan, header } = base(o.types)
    o.pick(entry).extra = 1
    return { id: "S2", label: `an extra field on the ${o.name}`, raw: one(entry), text, plan, header }
  })
  it("twin: the genuine types.lean parse passes the boundary and both consumers", () => {
    const c: Case = { id: "N", label: "types", raw: one(types.entry), text: types.text, plan: planFrom(types.text, types.entry), header: syntheticHeader }
    expect(Result.isSuccess(boundaryOf(c))).toBe(true)
    expect(comparatorOf(c)).toEqual([])
    expect(Result.isSuccess(stageOf(c))).toBe(true)
    expect(cmd(types.entry, 1).variant).toBe("type")
  })
  refuseAll(s1)
  refuseAll(s2)
  const nonl = synth("nonl")
  refuseAll([
    { id: "S3", label: "a command without its tag", raw: withCmd(0, (c) => remove(c, "variant")) },
    { id: "S3", label: "an unknown tag", raw: withCmd(0, (c) => (c.variant = "other")) },
    { id: "S3", label: "a plain command with declaration fields", raw: withCmd(0, (c) => (c.declaration = "Lean.Parser.Command.theorem")) },
    {
      id: "S3",
      label: "a declaration tag without the declaration fields",
      raw: withCmd(gR1, (c) => {
        for (const k of ["name", "id", "value"]) remove(c, k)
      }),
    },
    { id: "S3", label: "a declaration with its fields tagged type", raw: withCmd(gR1, (c) => (c.variant = "type")) },
    { id: "S4", label: "an unknown plain command kind", raw: withCmd(0, (c) => (c.kind = "Lean.Parser.Command.check")) },
    { id: "S4", label: "an unknown declaration kind", raw: withCmd(gR1, (c) => (c.declaration = "Lean.Parser.Command.instance")) },
    { id: "S4", label: "a declaration tag with an inductive's kind", raw: withCmd(gR1, (c) => (c.declaration = "Lean.Parser.Command.inductive")) },
    { id: "S4", label: "an unknown literal kind", raw: withEntry((e) => (lit0(e).kind = "num")) },
    { id: "S4", label: "an unknown header kind", raw: withEntry((e) => (objOf(e.header).kind = "Lean.Parser.Module.other")) },
    { id: "S5", label: "commands empty for a source with commands", raw: withEntry((e) => (e.commands = [])) },
    { id: "S5", label: "commands empty for a source with commands and no literals (nonl.lean)", raw: one({ ...nonl.entry, commands: [] }), text: nonl.text, plan: planFrom(nonl.text, nonl.entry), header: syntheticHeader },
    { id: "S5", label: "no end command", raw: withEntry((e) => cmds(e).pop()) },
    {
      id: "S5",
      label: "no end command, with the end line removed from the source too, so that no gap holds code",
      raw: withEntry((e) => cmds(e).pop()),
      text: exText.replace("\nend Heald.Examples\n", "\n"),
    },
    { id: "S6", label: "complete false", raw: withEntry((e) => (e.complete = false)) },
    { id: "S6", label: 'complete "true"', raw: withEntry((e) => (e.complete = "true")) },
    { id: "S6", label: "complete 1", raw: withEntry((e) => (e.complete = 1)) },
    { id: "S8", label: "two entries for the same file", raw: str([entry0(), entry0()]) },
    { id: "S8", label: "an entry for a file not asked for", raw: str([entry0(), { ...entry0(), path: "Heald/Other.lean" }]) },
    {
      id: "S8",
      label: "an entry for a file not asked for, which the stage could read",
      raw: str([entry0(), { ...nonl.entry, path: "test/docs/fixtures/boundary/nonl.lean" }]),
      stageSources: onlySource(EX, exText),
    },
    { id: "S8", label: "no entry for the file asked for", raw: str([{ ...entry0(), path: "Heald/Other.lean" }]) },
  ])
  it("S7: a parse with a message is read by the boundary, which leaves the message to the consumers, and both refuse it with the message", () => {
    const message = "Heald/Examples.lean:3:0: error: unexpected token"
    const c: Case = { id: "S7", label: "", raw: withEntry((e) => (e.messages = [message])) }
    expect(Result.isSuccess(boundaryOf(c))).toBe(true)
    expect(comparatorOf(c)).toEqual([`${EX}: Lean's parser: ${message}`])
    expect(stageOf(c)).toEqual(Result.fail(`${EX}: Lean's parser: ${message}`))
  })
  it.each([
    { label: "a literal of kind num", raw: () => withEntry((e) => (lit0(e).kind = "num")) },
    { label: "a header of another kind", raw: () => withEntry((e) => (objOf(e.header).kind = "Lean.Parser.Module.other")) },
  ])("S4: the decode itself refuses $label", ({ raw }) => {
    const out = readParses(raw(), J, onlySource(EX, exText))
    expect(Result.isFailure(out) ? out.failure : "").toMatch(/^proofs\/\.tmp\/parsed\.json: Lean's parse does not have the shape Commands\.lean writes: /u)
  })
  it("S6: the boundary names a parse that stopped early", () => {
    const raw = withEntry((e) => (e.complete = false))
    expect(readParses(raw, J, onlySource(EX, exText))).toEqual(Result.fail(`${J}: Lean's parse of ${EX} did not reach the end of the input; ${rawExcerpt(raw)}`))
  })
  it("S8: the boundary refuses an entry asked for twice, or two files asked for in the other order", () => {
    const two = str([entry0(), { ...nonl.entry, path: "nonl.lean" }])
    expect(Result.isSuccess(readParses(two, J, [{ path: EX, text: exText }, { path: "nonl.lean", text: nonl.text }]))).toBe(true)
    expect(readParses(two, J, [{ path: "nonl.lean", text: nonl.text }, { path: EX, text: exText }])).toEqual(
      Result.fail(`${J}: entry 1 of Lean's parse is for ${EX}; the reader asked for nonl.lean there; ${rawExcerpt(two)}`),
    )
    expect(readParses(exRaw, J, [{ path: EX, text: exText }, { path: EX, text: exText }])).toEqual(
      Result.fail(`${J}: the reader was asked for ${EX} twice; ${rawExcerpt(exRaw)}`),
    )
  })
})

describe("M: meaning against the source", () => {
  const ex = entry0()
  const lineCount = exText.split("\n").length
  const lastIndex = cmds(ex).length - 1
  const endLine = numbersOf(cmd(ex, lastIndex).range)[0] ?? 0
  refuseAll([
    { id: "M1", label: "a command on line 0", raw: withCmd(0, (c) => (c.range = [0, 0, 16, 24])) },
    { id: "M1", label: "a negative line", raw: withCmd(0, (c) => (c.range = [-1, 0, 16, 24])) },
    { id: "M1", label: "a negative column", raw: withCmd(0, (c) => (c.range = [16, -1, 16, 24])) },
    { id: "M2", label: "a line past the last", raw: withCmd(lastIndex, (c) => (c.range = [lineCount + 1, 0, lineCount + 1, 18])) },
    { id: "M2", label: "a column past its line", raw: withCmd(0, (c) => (c.range = [16, 0, 16, 25])) },
    { id: "M3", label: "a start after its end", raw: withCmd(0, (c) => (c.range = [16, 10, 16, 2])) },
    { id: "M3", label: "an empty end command", raw: withCmd(lastIndex, (c) => (c.range = [endLine, 0, endLine, 0])) },
    { id: "M3", label: "an empty namespace command", raw: withCmd(0, (c) => (c.range = [16, 0, 16, 0])) },
    {
      id: "M3",
      label: "an empty literal",
      raw: withEntry((e) => {
        const l = lit0(e)
        const a = numbersOf(l.range)
        l.range = [a[0], a[1], a[0], a[1]]
      }),
    },
    { id: "M3", label: "an empty name", raw: withCmd(gR1, (c) => (c.id = [25, 4, 25, 4])) },
    { id: "M3", label: "an empty value", raw: withCmd(gR1, (c) => (c.value = [25, 86, 25, 86])) },
    { id: "M4", label: "a name outside its declaration", raw: withCmd(gR1, (c) => (c.id = [18, 7, 18, 8])) },
    { id: "M4", label: "a value outside its declaration", raw: withCmd(gR1, (c) => (c.value = [18, 9, 18, 33])) },
    { id: "M4", label: "a literal outside every command", raw: withEntry((e) => (lit0(e).range = [3, 3, 3, 9])) },
    { id: "M4", label: "a literal in the header", raw: withEntry((e) => (lit0(e).range = [1, 0, 1, 6])) },
    { id: "M4", label: "a name after the value inside the declaration", raw: withCmd(gR1, (c) => (c.id = [25, 80, 25, 86])) },
    {
      id: "M5",
      label: "two commands swapped",
      raw: withEntry((e) => {
        const cs = cmds(e)
        const [a, b] = [cs[1], cs[2]]
        cs[1] = b
        cs[2] = a
      }),
    },
    { id: "M5", label: "a command overlapping the one before", raw: withCmd(2, (c) => (c.range = [18, 20, 19, 74])) },
    { id: "M5", label: "the header after the first command", raw: withEntry((e) => (objOf(e.header).range = [17, 0, 17, 0])) },
    { id: "M5", label: "the header overlapping the first command", raw: withEntry((e) => (objOf(e.header).range = [1, 0, 16, 5])) },
    { id: "M6", label: "a middle command with literals dropped (gR1)", raw: withEntry((e) => cmds(e).splice(gR1, 1)) },
    { id: "M6", label: "a middle command without literals dropped (abbrev G)", raw: withEntry((e) => cmds(e).splice(firstDecl, 1)) },
    { id: "M6", label: "the first command dropped (text between header and first command)", raw: withEntry((e) => cmds(e).splice(0, 1)) },
    {
      id: "M6",
      label: "a command with literals shortened, leaving tokens in the gap (gR1)",
      raw: withCmd(gR1, (c) => {
        c.range = [25, 0, 25, 60]
        c.value = [25, 12, 25, 60]
      }),
    },
    {
      id: "M6",
      label: "a command without literals shortened, leaving tokens in the gap (CheckResult)",
      raw: withCmd(2, (c) => {
        c.range = [19, 0, 19, 60]
        c.value = [19, 19, 19, 60]
      }),
    },
    { id: "M6", label: "a command after `end` in the source that the parse lacks", raw: exRaw, text: `${exText}theorem junk : True := trivial\n` },
    { id: "M7", label: "a path that is not the file", raw: withEntry((e) => (e.path = "Heald/Other.lean")) },
    { id: "M7", label: "the same file named another way", raw: withEntry((e) => (e.path = "./Heald/Examples.lean")) },
    { id: "M7", label: "a different file of the same name", raw: withEntry((e) => (e.path = "Heald/Theorems/Examples.lean")) },
    { id: "M9", label: "a str literal over a name", raw: withEntry((e) => (lit0(e).range = [25, 4, 25, 7])) },
    { id: "M9", label: "a char kind on a string literal", raw: withEntry((e) => (lit0(e).kind = "char")) },
    {
      id: "M9",
      label: "a str literal shifted by one column",
      raw: withEntry((e) => {
        const l = lit0(e)
        const a = numbersOf(l.range)
        l.range = [a[0], (a[1] ?? 0) + 1, a[2], (a[3] ?? 0) + 1]
      }),
    },
    { id: "M10", label: "gR1 named gR2", raw: withCmd(gR1, (c) => (c.name = "gR2")) },
    { id: "M10", label: "gR1 named R6_leftRecursion", raw: withCmd(gR1, (c) => (c.name = "R6_leftRecursion")) },
  ])
  it.each([
    { label: "the header", raw: () => withEntry((e) => (objOf(e.header).range = [1, 0, 1, 0])), what: "the header at [1, 0, 1, 0]" },
    { label: "the namespace command", raw: () => withCmd(0, (c) => (c.range = [16, 0, 16, 0])), what: "command 1 at [16, 0, 16, 0]" },
    { label: "gR1's name", raw: () => withCmd(gR1, (c) => (c.id = [25, 4, 25, 4])), what: "the name of command 4 at [25, 4, 25, 4]" },
    {
      label: "the first literal",
      raw: () =>
        withEntry((e) => {
          const a = numbersOf(lit0(e).range)
          lit0(e).range = [a[0], a[1], a[0], a[1]]
        }),
      what: "literal 1 at [25, 38, 25, 38]",
    },
  ])("M3: the boundary names an empty span in $label", ({ raw, what }) => {
    const out = readParses(raw(), J, onlySource(EX, exText))
    expect(Result.isFailure(out) ? out.failure : "").toContain(`${J}: Lean's parse of ${EX} places ${what} with an empty span, which covers no token; `)
  })
  it("M4: the boundary names a value that starts before its name ends, with the name still spelling gR1", () => {
    const raw = withCmd(gR1, (c) => (c.value = [25, 4, 25, 86]))
    expect(readParses(raw, J, onlySource(EX, exText))).toEqual(
      Result.fail(`${J}: Lean's parse of ${EX} places command 4, gR1, with its name at [25, 4, 25, 7] ending after its value at [25, 4, 25, 86] starts; ${rawExcerpt(raw)}`),
    )
    expect(comparatorOf({ id: "M4", label: "", raw }).length).toBeGreaterThan(0)
    expect(Result.isFailure(stageOf({ id: "M4", label: "", raw }))).toBe(true)
  })
  // M8: columns in UTF-16 units on a line with non-BMP characters before the span.
  const utf16 = (name: string, shift: number, line: number, after: number): Case => {
    const { text, entry } = synth(name)
    const plan = planFrom(text, entry)
    const bump = (a: ReadonlyArray<number>): Array<number> => [
      a[0] ?? 0,
      (a[0] === line && (a[1] ?? 0) > after ? shift : 0) + (a[1] ?? 0),
      a[2] ?? 0,
      (a[2] === line && (a[3] ?? 0) > after ? shift : 0) + (a[3] ?? 0),
    ]
    cmds(entry).forEach((c) => {
      const o = objOf(c)
      for (const k of ["range", "id", "value"]) if (Array.isArray(o[k])) o[k] = bump(numbersOf(o[k]))
    })
    lits(entry).forEach((l) => (objOf(l).range = bump(numbersOf(objOf(l).range))))
    return { id: "M8", label: `${name}.lean with UTF-16 columns on line ${String(line)}`, raw: one(entry), text, plan, header: syntheticHeader }
  }
  refuseAll([utf16("nonbmp", 2, 6, 3), utf16("utf16", 2, 5, 3), utf16("lit", 1, 5, 19)])
  it("M8: the gap check alone names a command start at its UTF-16 column, which stays inside its line", () => {
    const { text, entry } = synth("utf16")
    const theorem = cmd(entry, 1)
    const [line = 0, column = 0, ...rest] = numbersOf(theorem.range)
    theorem.range = [line, column + 2, ...rest]
    const raw = one(entry)
    expect(readParses(raw, J, onlySource(EX, text))).toEqual(
      Result.fail(`${J}: Lean's parse of ${EX} places code in no command, between command 1 and command 2: "th"; ${rawExcerpt(raw)}`),
    )
  })
})

// Task T02f, ruling C4: Lean's parse nests five levels at most (the array
// of entries, an entry, its command array, a command, a range), so the
// boundary refuses deeper nesting right after `parseJson` accepts the text
// and before any other scan, which recursed and crashed at 45,000 levels.
// Each refusal is asserted whole, from `readParses` and from both
// consumers. The genuine entry sits at depth 2, so an extra field on it
// holding k nested arrays brings the depth to 2 + k.
describe("C4: nesting deeper than Lean's parse", () => {
  const anchor = '"path":"Heald/Examples.lean"'
  /** The genuine Examples parse with `fields` added to its entry, after its path. */
  const withFields = (fields: string): string => rawEdit(anchor, `${anchor},${fields}`)
  /** `depth` nested arrays, empty at the bottom. */
  const arrays = (depth: number): string => `${"[".repeat(depth)}${"]".repeat(depth)}`
  const nests = `${J}: Lean's parse nests deeper than 5 levels`
  /** `readParses` and both consumers refuse `raw` with exactly `reason`, followed by the raw excerpt. */
  const refusedWith = (raw: string, reason: string): void => {
    const c: Case = { id: "C4", label: "", raw }
    const message = refusal(reason, raw)
    expect(boundaryOf(c)).toEqual(Result.fail(message))
    expect(comparatorOf(c)).toEqual([message])
    expect(stageOf(c)).toEqual(Result.fail(message))
  }

  it.each([
    { label: "45,000 nested arrays", value: arrays(45_000) },
    { label: "45,000 nested objects", value: `${'{"a":'.repeat(45_000)}0${"}".repeat(45_000)}` },
  ])("refuses $label in an extra field by the nesting limit", ({ value }) => {
    refusedWith(withFields(`"extra":${value}`), nests)
  })

  it("refuses an extra field that brings the depth to exactly six by the nesting limit", () => {
    refusedWith(withFields(`"extra":${arrays(4)}`), nests)
  })

  // Each raw text below has a second defect that another scan refuses on
  // its own; the nesting message shows that the limit runs before it.
  it.each([
    { label: "a repeated key", fields: `"extra":${arrays(4)},${anchor}`, alone: `${anchor},${anchor}` },
    { label: "a number written 1.0", fields: `"extra":${arrays(4)},"n":1.0`, alone: `${anchor},"n":1.0` },
    { label: "a lone surrogate", fields: `"extra":${arrays(4)},"s":"\\ud800"`, alone: `${anchor},"s":"\\ud800"` },
  ])("refuses depth six together with $label by the nesting limit, which runs first", ({ fields, alone }) => {
    refusedWith(withFields(fields), nests)
    const out = readParses(rawEdit(anchor, alone), J, onlySource(EX, exText))
    expect(Result.isFailure(out) ? out.failure : "ACCEPTED").not.toContain("nests deeper")
    expect(Result.isFailure(out) ? "refused" : "ACCEPTED").toBe("refused")
  })

  it("refuses an extra field that brings the depth to exactly five by the decode, not the limit", () => {
    refusedWith(withFields(`"extra":${arrays(3)}`), `${malformedParse(J)}: Expected no excess property\n  at [0]["extra"]`)
  })

  // Brackets inside a string are not nesting. The boundary accepts a parse
  // with a message, and both consumers refuse it by that message (S7), so
  // each case asserts the message's diagnostic. In the last case the first
  // message ends in an escaped backslash: a scanner that took its closing
  // quote for an escaped one would read the second message's brackets as
  // nesting.
  it.each([
    { label: "a message of six brackets", messages: ["[[[[[["] },
    { label: "a message with an escaped quote before the brackets", messages: ['a"[[[[[['] },
    { label: "a message that ends in an escaped backslash, then one of brackets", messages: ["[[[[[[\\", "[[[[[["] },
  ])("does not count the brackets in $label", ({ messages }) => {
    const c: Case = { id: "C4", label: "", raw: withEntry((e) => (e.messages = messages)) }
    const out = boundaryOf(c)
    expect(Result.isSuccess(out) ? "accepted" : out.failure).toBe("accepted")
    expect(comparatorOf(c)).toEqual(messages.map((message) => `${EX}: Lean's parser: ${message}`))
    expect(stageOf(c)).toEqual(Result.fail(`${EX}: Lean's parser: ${messages[0] ?? ""}`))
  })

  it("refuses text that is not JSON and nests deeper than five as not JSON", () => {
    refusedWith(`${arrays(8)}]`, `${J} is not valid JSON`)
  })

  // Each committed parse is read as committed, for the path its own entry
  // names: a real file under proofs/heald, or a boundary source.
  it("accepts all 19 committed genuine parses", () => {
    const verdicts = boundaryNames().map((name) => {
      const raw = parsedRaw(name)
      const path = String(objOf(arrOf(valueOf(raw))[0]).path)
      const text = name.startsWith("synthetic-") ? must(`test/docs/fixtures/boundary/${name.replace(/^synthetic-/u, "")}.lean`) : must(`proofs/heald/${path}`)
      const out = readParses(raw, J, onlySource(path, text))
      return [name, Result.isSuccess(out) ? "accepted" : out.failure] as const
    })
    expect(verdicts.length).toBe(19)
    expect(verdicts.filter(([, verdict]) => verdict !== "accepted")).toEqual([])
  })
})

describe("N: near misses that must pass", () => {
  const n = (name: string, comparatorMay?: ReadonlyArray<string>): Case & { readonly comparatorMay?: ReadonlyArray<string> } => {
    const { text, entry } = synth(name)
    return { id: "N", label: name, raw: one(entry), text, plan: planFrom(text, entry), header: syntheticHeader, ...(comparatorMay === undefined ? {} : { comparatorMay }) }
  }
  const reversed = (v: unknown): unknown =>
    Array.isArray(v) ? arrOf(v).map(reversed) : isObj(v) ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reversed(x)])) : v
  acceptAll([
    { ...n("nonl"), id: "N2", label: "no trailing newline (nonl.lean)" },
    { ...n("nonl"), id: "N3", label: "the end span ends at the end of the file (nonl.lean)" },
    { ...n("nonbmp"), id: "N4", label: "non-BMP comment before a span on the same line (nonbmp.lean)" },
    { ...n("utf16"), id: "N4", label: "non-BMP comment before a span, trailing comment (utf16.lean)" },
    {
      ...n("lit", ["Heald/Examples.lean:5: Lean parses a `str` literal other than a double-quoted run of ASCII letters or a single-quoted ASCII letter: `\"𝔸é\"`"]),
      id: "N5",
      label: "Unicode in a string literal (lit.lean; the comparator's ASCII literal rule is not the boundary)",
    },
    { ...n("nonbmp"), id: "N5", label: "ASCII twin, a literal after a non-BMP line (nonbmp.lean)" },
    { id: "N6", label: "comments and blank lines between commands (Examples.lean)", raw: exRaw },
    { id: "N7", label: "every key order reversed", raw: str(reversed(valueOf(exRaw))) },
  ])
  it("N3: nonl.lean has no newline at its end", () => {
    expect(synth("nonl").text.endsWith("\n")).toBe(false)
  })
  it("N4: the stage places the theorem after the non-BMP comment exactly", () => {
    const { text, entry } = synth("nonbmp")
    const p = placementFromJson(text, EX, one(entry), J, syntheticHeader)
    const d = Result.isSuccess(p) ? p.success.declarations.find((x) => x.name === "t") : undefined
    expect(d === undefined ? "none" : text.slice(d.start, d.end)).toBe("theorem t : True := trivial")
    expect(d === undefined ? "none" : text.slice(d.value.start, d.value.end)).toBe(":= trivial")
  })
  // N1: every real file, each parsed alone in the environment its own probe imports.
  const real = expectedFiles.map((path) => [path === rootModule ? "Root" : path.replace(/^Heald\//u, "").replace(/\.lean$/u, "").replaceAll("/", "_"), path] as const)
  it.each(real)("N1 %s: the boundary and the comparator accept the genuine parse with C2's real plan", (name, path) => {
    const text = must(`proofs/heald/${path}`)
    const raw = parsedRaw(name)
    expect(Result.isSuccess(readParses(raw, J, onlySource(path, text)))).toBe(true)
    expect(compareJson(path, text, raw, J, plans.get(path) ?? { imports: [], commands: [] })).toEqual([])
  })
})
