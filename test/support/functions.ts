// The digests of the executable definitions (task T02c, rulings C1 to C7).
//
// The Lean tool proofs/tools/Functions.lean derives each entry's text
// from the elaborated kernel declarations and writes the texts as JSON;
// this program writes the probes Lean elaborates, reads the required list
// and the JSON, hashes each text with SHA-256 and renders
// proofs/heald/functions.txt, and makes every comparison the functions
// stage of proofs/functions.sh asserts. It writes no file: each result
// goes to standard output, and the shell redirects it.
//
// Commands (every path is relative to the current directory, the
// repository root, or absolute; <tmp> is the stage's TMPDIR):
//
//   --probes                 prints each probe as `<name> <file> <root>`:
//                            its file and its `--root` directory, relative
//                            to <tmp>, or `-` for no root.
//   --probe <name> <tmp>     prints that probe; it writes
//                            <tmp>/functions-<name>.json.
//   --render <json>          prints functions.txt from the inventory's JSON.
//   --compare <exp> <act>    fails unless the two functions.txt files are
//                            equal byte for byte, naming each entry whose
//                            digest differs.
//   --order <functions.txt>  fails unless its names are the required
//                            list's, line by line (ruling C1).
//   --order-fixture <file>   prints a copy with lines 2 and 3 swapped.
//   --digit-fixture <file>   prints a copy with one hex digit changed in
//                            Heald.shortestCycle's line.
//   --diff <fixture> <tmp>   fails unless the module-copy fixture changes
//                            exactly its expected entries (ruling C6).
//   --twin <tmp>             fails unless the unchanged Analysis.lean
//                            copy's digests equal the committed lines.
//   --case <name> <tmp>      fails unless that controlled case holds.
//   --refused <tmp>          fails unless every row of the probe
//                            cases_refused gives its expected text
//                            (task T02f), naming each row that does not.
//   --sha256 <path>          prints the SHA-256 of a file's bytes.
import { Predicate, Result } from "effect"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { TextDecoder } from "node:util"
import { parseJson } from "./statements.ts"

/** The committed files, relative to the repository root. */
export const requiredPath = "proofs/heald/dossier/functions-required.txt"
export const functionsPath = "proofs/heald/functions.txt"
const toolPath = "proofs/tools/Functions.lean"
/** The shared read of a module's constants (task T02g), which comes before the tool. */
const modulesPath = "proofs/tools/Modules.lean"
const casesPath = "proofs/tools/FunctionsCases.lean"
const modulePaths = { Analysis: "proofs/heald/Heald/Analysis.lean", Grammar: "proofs/heald/Heald/Grammar.lean" } as const
type Module = keyof typeof modulePaths

/**
 * The text that `bytes`, read from `path`, encode as UTF-8. Decoding is
 * fatal (the WHATWG Encoding standard's UTF-8 decoder with `fatal`): bytes
 * that are not well-formed UTF-8 fail closed, naming the path, instead of
 * becoming U+FFFD, which would give a malformed file the digest of a
 * well-formed one. A leading byte order mark is kept as U+FEFF, as
 * Node's own UTF-8 reading keeps it.
 */
export const decodeUtf8 = (bytes: Uint8Array, path: string): Result.Result<string, string> =>
  Result.try({
    try: () => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes),
    catch: () => `${path} is not well-formed UTF-8`,
  })

/** Reads a file as UTF-8 text, failing with a message that names it when it cannot be read or is not well-formed UTF-8. */
export const readFile = (path: string): Result.Result<string, string> =>
  Result.flatMap(
    Result.try({ try: () => readFileSync(path), catch: () => `cannot read ${path}` }),
    (bytes) => decodeUtf8(bytes, path),
  )

/** A plain Lean name, as Identity.lean's `approvedNames` accepts, with no empty component. */
const plainName = /^[A-Za-z0-9_?!']+(?:\.[A-Za-z0-9_?!']+)*$/u

/** Why one line of a required list is refused, or undefined. */
const lineProblem = (path: string, lines: ReadonlyArray<string>, line: string, index: number): string | undefined => {
  const at = `${path}: line ${String(index + 1)}`
  if (line === "") return `${at} is blank`
  if (/^\s*(?:--|#|\/\/)/u.test(line)) return `${at} is a comment: ${line}`
  if (!plainName.test(line)) return `${at} is not one plain Lean name: ${JSON.stringify(line)}`
  const first = lines.indexOf(line)
  return first < index ? `${at} repeats line ${String(first + 1)}: ${line}` : undefined
}

/**
 * The names of a required list (ruling C1): one plain Lean name per line,
 * each line ending with a newline. Fails closed, naming the line, on an
 * empty file, a missing final newline, a blank or comment line, a line
 * that is not one plain name, and a repeated line.
 */
export const readRequired = (text: string, path: string): Result.Result<ReadonlyArray<string>, string> => {
  if (text === "") return Result.fail(`${path} is empty`)
  if (!text.endsWith("\n")) return Result.fail(`${path}: it does not end with a newline`)
  const lines = text.slice(0, -1).split("\n")
  const problem = lines.map((line, index) => lineProblem(path, lines, line, index)).find(Predicate.isNotUndefined)
  return problem === undefined ? Result.succeed(lines) : Result.fail(problem)
}

/** The committed required list. */
const requiredNames = (): Result.Result<ReadonlyArray<string>, string> =>
  Result.flatMap(readFile(requiredPath), (text) => readRequired(text, requiredPath))

/** One text the Lean tool wrote. */
export interface Text {
  readonly name: string
  readonly text: string
}

/** A lone surrogate: with the `u` flag, a surrogate pair is one code point and does not match. */
const loneSurrogate = /[\uD800-\uDFFF]/u

/** Why a string field holds no well-formed Unicode text, or undefined. */
const surrogateProblem = (at: string, field: string, value: string): string | undefined => {
  const offset = value.search(loneSurrogate)
  return offset < 0 ? undefined : `${at}: its field ${field} holds a lone surrogate at UTF-16 offset ${String(offset)}, which no UTF-8 text can carry`
}

/** One item of the tool's JSON, or why it is refused. */
const textItem = (path: string, item: unknown, index: number): Result.Result<Text, string> => {
  const at = `${path}: item ${String(index + 1)}`
  if (!Predicate.isObject(item) || Array.isArray(item)) return Result.fail(`${at} is not an object`)
  const keys = Object.keys(item).sort()
  if (keys.join(",") !== "name,text") return Result.fail(`${at} has the fields [${keys.join(", ")}]; expected exactly name and text`)
  const { name, text } = item
  if (!Predicate.isString(name)) return Result.fail(`${at}: its field name is not a string`)
  if (!Predicate.isString(text)) return Result.fail(`${at}: its field text is not a string`)
  const problem = surrogateProblem(at, "name", name) ?? surrogateProblem(`${at} (${name})`, "text", text)
  return problem === undefined ? Result.succeed({ name, text }) : Result.fail(problem)
}

/** The JSON tokens a duplicate-key scan needs: strings and punctuation. Other characters (white space, numbers, literals) hold neither. */
const jsonTokens = /"(?:[^"\\]|\\.)*"|[[\]{}:,]/gu

/** An open container of the scan: an object with the keys seen so far, or an array. */
interface Open {
  readonly object: boolean
  readonly keys: ReadonlyArray<string>
}

/**
 * The first object in a JSON text that repeats a key, or undefined.
 * `JSON.parse` keeps the last of two equal keys and drops the first, so the
 * check reads the tokens of a text `JSON.parse` has already accepted: a
 * string followed by `:` inside an object is a key. An object that is an
 * item of the top-level array is named by its position among all the
 * array's items, counted from 1 as `readTexts` counts them: each `,`
 * directly inside that array starts the next item, whatever kind of value
 * the items are.
 */
export const duplicateKey = (json: string, path: string): string | undefined => {
  const tokens = json.match(jsonTokens) ?? []
  let stack: ReadonlyArray<Open> = []
  let item = 1
  for (const [index, token] of tokens.entries()) {
    const top = stack[stack.length - 1]
    if (token === "{" || token === "[") {
      stack = [...stack, { object: token === "{", keys: [] }]
    } else if (token === "}" || token === "]") {
      stack = stack.slice(0, -1)
    } else if (token === "," && stack.length === 1 && top?.object === false) {
      item += 1
    } else if (token.startsWith('"') && tokens[index + 1] === ":" && top?.object === true) {
      const key: unknown = JSON.parse(token)
      const name = Predicate.isString(key) ? key : token
      const where =
        stack.length === 2 && stack[0]?.object === false
          ? `${path}: item ${String(item)}`
          : `${path}: an object at depth ${String(stack.length)}`
      if (top.keys.includes(name)) return `${where} repeats the key ${JSON.stringify(name)}; JSON.parse would keep only the last`
      stack = [...stack.slice(0, -1), { object: true, keys: [...top.keys, name] }]
    }
  }
  return undefined
}

/**
 * The texts of the tool's JSON (ruling C3): an array of objects, each with
 * exactly the string fields `name` and `text`, no key repeated, no lone
 * surrogate in either field, whose names are `names` in that order. Fails
 * closed, saying what is wrong, on anything else.
 */
export const readTexts = (json: string, path: string, names: ReadonlyArray<string>): Result.Result<ReadonlyArray<Text>, string> =>
  Result.flatMap(parseJson(json, path), (value) => {
    const repeated = duplicateKey(json, path)
    if (repeated !== undefined) return Result.fail(repeated)
    if (!Array.isArray(value)) return Result.fail(`${path}: it is not a JSON array`)
    const items: ReadonlyArray<unknown> = value
    const read = items.map((item, index) => textItem(path, item, index))
    const failed = read.find(Result.isFailure)
    if (failed !== undefined) return Result.fail(failed.failure)
    const texts = read.flatMap((result) => (Result.isSuccess(result) ? [result.success] : []))
    if (texts.length !== names.length) {
      return Result.fail(`${path}: it has ${String(texts.length)} texts; expected ${String(names.length)}`)
    }
    const wrong = texts.findIndex((text, index) => text.name !== names[index])
    return wrong < 0
      ? Result.succeed(texts)
      : Result.fail(`${path}: item ${String(wrong + 1)} is ${texts[wrong]?.name ?? ""}; expected ${names[wrong] ?? ""}`)
  })

/** Reads and checks the tool's JSON at `path`. */
const textsAt = (path: string, names: ReadonlyArray<string>): Result.Result<ReadonlyArray<Text>, string> =>
  Result.flatMap(readFile(path), (json) => readTexts(json, path, names))

/** SHA-256 of a text's UTF-8 bytes, in lowercase hex. */
export const digestOf = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex")

/** functions.txt for the given texts: `<name> <digest>` per line, in order. */
export const renderFunctions = (texts: ReadonlyArray<Text>): string =>
  texts.map((text) => `${text.name} ${digestOf(text.text)}\n`).join("")

/** One line of functions.txt. */
export interface Digest {
  readonly name: string
  readonly digest: string
}

/** The lines of a functions.txt, each `<name> <64 lowercase hex digits>`, or why it cannot be read. */
export const readFunctions = (text: string, path: string): Result.Result<ReadonlyArray<Digest>, string> => {
  if (!text.endsWith("\n")) return Result.fail(`${path}: it does not end with a newline`)
  const lines = text.slice(0, -1).split("\n")
  const parsed = lines.map((line) => /^(\S+) ([0-9a-f]{64})$/u.exec(line))
  const bad = parsed.findIndex((match) => match === null)
  return bad >= 0
    ? Result.fail(`${path}: line ${String(bad + 1)} is not \`<name> <64 lowercase hex digits>\`: ${lines[bad] ?? ""}`)
    : Result.succeed(parsed.flatMap((match) => (match === null ? [] : [{ name: match[1] ?? "", digest: match[2] ?? "" }])))
}

/**
 * The order check of ruling C1: the names of a functions.txt, line by
 * line, must be the required list's. Each line that differs is named with
 * both entries; each required entry past the file's last line is named as
 * missing, and each line past the required list's last is named as extra.
 */
export const orderProblems = (digests: ReadonlyArray<Digest>, required: ReadonlyArray<string>, path: string): ReadonlyArray<string> => {
  const count =
    digests.length === required.length
      ? []
      : [`${path}: it has ${String(digests.length)} lines; ${requiredPath} has ${String(required.length)}`]
  const lines = digests.flatMap((digest, index) => {
    const expected = required[index]
    if (digest.name === expected) return []
    return expected === undefined
      ? [`${path}: line ${String(index + 1)} is ${digest.name}, an extra line: ${requiredPath} has no line there`]
      : [`${path}: line ${String(index + 1)} is ${digest.name}; ${requiredPath} has ${expected} there`]
  })
  const missing = required
    .slice(digests.length)
    .map((name, offset) => `${path}: line ${String(digests.length + offset + 1)} is missing; ${requiredPath} has ${name} there`)
  return [...count, ...lines, ...missing]
}

/**
 * The comparison of ruling C5: none when `actual` equals `expected` byte
 * for byte; otherwise each entry whose digest differs, by name, and a last
 * line saying the files differ.
 */
export const compareFunctions = (expected: string, actual: string, expectedPath: string, actualPath: string): ReadonlyArray<string> => {
  if (expected === actual) return []
  const differs = `functions: ${actualPath} differs from ${expectedPath}`
  const left = readFunctions(expected, expectedPath)
  const right = readFunctions(actual, actualPath)
  if (Result.isFailure(left)) return [left.failure, differs]
  if (Result.isFailure(right)) return [right.failure, differs]
  const before = new Map(left.success.map((d) => [d.name, d.digest]))
  const after = new Map(right.success.map((d) => [d.name, d.digest]))
  const names = [...new Set([...before.keys(), ...after.keys()])]
  const changed = names
    .filter((name) => before.get(name) !== after.get(name))
    .map(
      (name) =>
        `functions: the digest of ${name} changed: ${expectedPath} has ${before.get(name) ?? "no line"}, ${actualPath} has ${after.get(name) ?? "no line"}`,
    )
  return [...changed, differs]
}

/** The entries declared in Heald/Analysis.lean: probe 5's 41 (ruling C6). */
const analysisEntries: ReadonlySet<string> = new Set([
  "Heald.Expected.union", "Heald.Table.valueAt", "Heald.Lowered.blank", "Heald.Lowered.rounds", "Heald.iterate",
  "Heald.Sym.node?", "Heald.Checked.nullableOf", "Heald.Checked.firstOf", "Heald.Checked.itemsOf",
  "Heald.Checked.epsilonOf", "Heald.seqNullable", "Heald.nullableTable", "Heald.nullable", "Heald.seqProductive",
  "Heald.productiveTable", "Heald.productive", "Heald.reachableTable", "Heald.reachable", "Heald.firstSeq",
  "Heald.firstTable", "Heald.first", "Heald.followOf", "Heald.followTable", "Heald.follow", "Heald.leftHeads",
  "Heald.leftCallsOf", "Heald.leftReach", "Heald.shortestCycle", "Heald.leftCycles", "Heald.itemsSeq",
  "Heald.itemsTable", "Heald.items", "Heald.leads", "Heald.factorHint", "Heald.repeatSteps", "Heald.epsilonStep",
  "Heald.epsilonTable", "Heald.predict", "Heald.conflictKind", "Heald.conflictsOf", "Heald.check",
])

/** The entries declared in Heald/Grammar.lean (ruling C6). */
const grammarEntries: ReadonlySet<string> = new Set(["Heald.Grammar.lookup", "Heald.seval"])

/** The entries a module copy is compared on, in the required order; all must be in the required list. */
const comparedSet = (module: Module, required: ReadonlyArray<string>): Result.Result<ReadonlyArray<string>, string> => {
  const set = module === "Analysis" ? analysisEntries : grammarEntries
  const missing = [...set].filter((name) => !required.includes(name))
  return missing.length === 0
    ? Result.succeed(required.filter((name) => set.has(name)))
    : Result.fail(`${requiredPath} lacks entries of Heald/${module}.lean: ${missing.join(", ")}`)
}

/** One edit of a fixture: `anchor`, which must occur exactly once, becomes `replacement`. */
interface Edit {
  readonly anchor: string
  readonly replacement: string
}

/** The offsets at which `anchor` starts in `source`, overlapping occurrences included; `anchor` is not empty. */
const offsetsOf = (source: string, anchor: string): ReadonlyArray<number> =>
  Array.from({ length: Math.max(0, source.length - anchor.length + 1) }, (_, offset) => offset).filter((offset) =>
    source.startsWith(anchor, offset),
  )

/**
 * Applies each edit in turn, failing closed when an anchor is empty or
 * does not start at exactly one offset of the text. Overlapping
 * occurrences count: `aa` starts twice in `aaa`.
 */
export const applyEdits = (text: string, path: string, edits: ReadonlyArray<Edit>): Result.Result<string, string> =>
  edits.reduce<Result.Result<string, string>>(
    (current, edit) =>
      Result.flatMap(current, (source) => {
        if (edit.anchor === "") return Result.fail(`${path}: a fixture anchor is empty`)
        const offsets = offsetsOf(source, edit.anchor)
        const [offset] = offsets
        return offsets.length === 1 && offset !== undefined
          ? Result.succeed(source.slice(0, offset) + edit.replacement + source.slice(offset + edit.anchor.length))
          : Result.fail(
              `${path}: the fixture anchor ${JSON.stringify(edit.anchor.slice(0, 60))} occurs ${String(offsets.length)} times; expected once`,
            )
      }),
    Result.succeed(text),
  )

const rounds = "@[heald_exec] def Lowered.rounds (g : Lowered T K V) : Nat := g.nodes.length + 1\n"

/**
 * The value a registry holds under `key` as its own property, or undefined.
 * A plain index would also find what every object inherits, such as
 * `toString` or `constructor`, and take it for a fixture.
 */
const own = <V>(registry: Readonly<Record<string, V>>, key: string): V | undefined =>
  Object.hasOwn(registry, key) ? registry[key] : undefined

/** How a module-copy probe runs: digests of the compared set, or ruling C1's inventory restricted to it. */
type CopyRun = "digest" | "inventory"

/** A module-copy probe: its module, its edits, and how it runs. */
interface CopyProbe {
  readonly module: Module
  readonly edits: ReadonlyArray<Edit>
  readonly run: CopyRun
}

/** Each module-copy probe (ruling C6). */
const copyProbes: Readonly<Record<string, CopyProbe>> = {
  analysis_base: { module: "Analysis", edits: [], run: "digest" },
  comment: {
    module: "Analysis",
    edits: [
      {
        anchor: "/-- A shortest left-call cycle through `x`, by breadth-first search over\n",
        replacement: "/-- A shortest cycle of left calls through `x`, found by a breadth-first search over\n",
      },
      { anchor: rounds, replacement: "@[heald_exec] def Lowered.rounds (g : Lowered T K V) : Nat :=\n    g.nodes.length   +   1\n\n\n" },
    ],
    run: "digest",
  },
  go_body: { module: "Analysis", edits: [{ anchor: "acc ++ [path]", replacement: "path :: acc" }], run: "digest" },
  item_reorder: {
    module: "Analysis",
    edits: [
      {
        anchor: "  | cls (c : Finset K)\n  | label (l : String) (n : NodeId)\n  | endOfInput\n",
        replacement: "  | endOfInput\n  | cls (c : Finset K)\n  | label (l : String) (n : NodeId)\n",
      },
    ],
    run: "digest",
  },
  opaque_helper: {
    module: "Analysis",
    edits: [
      {
        anchor: rounds,
        replacement:
          "opaque roundsExtra : Nat → Nat\n\n@[heald_exec] def Lowered.rounds (g : Lowered T K V) : Nat := roundsExtra g.nodes.length + 1\n",
      },
    ],
    run: "digest",
  },
  partial_helper: {
    module: "Analysis",
    edits: [
      {
        anchor: rounds,
        replacement:
          "partial def roundsLoop : Nat → Nat\n  | 0 => 0\n  | n + 1 => roundsLoop n\n\n@[heald_exec] def Lowered.rounds (g : Lowered T K V) : Nat := roundsLoop g.nodes.length + 1\n",
      },
    ],
    run: "digest",
  },
  unreached_auxiliary: {
    module: "Analysis",
    edits: [{ anchor: "\nend Heald\n", replacement: "\n@[heald_exec] def shortestCycle.extra : Nat := 0\n\nend Heald\n" }],
    run: "inventory",
  },
  unreached_twin: { module: "Analysis", edits: [], run: "inventory" },
  grammar_base: { module: "Grammar", edits: [], run: "digest" },
  seval_body: {
    module: "Grammar",
    edits: [
      {
        anchor: "  | .map f e, .one d => (seval G e d).map f\n",
        replacement: "  | .map f e, .one d => (seval G e d).bind (fun v => some (f v))\n",
      },
    ],
    run: "digest",
  },
}

/** Each digest fixture: the unchanged copy it is compared with, and exactly the entries it must change. */
const digestFixtures: Readonly<Record<string, { readonly base: string; readonly changed: ReadonlyArray<string> }>> = {
  comment: { base: "analysis_base", changed: [] },
  go_body: { base: "analysis_base", changed: ["Heald.shortestCycle"] },
  item_reorder: {
    base: "analysis_base",
    changed: [
      "Heald.check", "Heald.Checked.epsilonOf", "Heald.Checked.firstOf", "Heald.Checked.itemsOf", "Heald.Checked.nullableOf",
      "Heald.Expected.union", "Heald.items", "Heald.itemsSeq", "Heald.itemsTable",
    ],
  },
  seval_body: { base: "grammar_base", changed: ["Heald.seval"] },
}

/** Each change to the required list that an inventory fixture runs with on the real build (ruling C6). */
const listFixtures: Readonly<Record<string, (required: ReadonlyArray<string>) => ReadonlyArray<string>>> = {
  inventory_eval_added: (required) => [...required, "Heald.eval"],
  inventory_check_removed: (required) => required.filter((name) => name !== "Heald.check"),
  inventory_unary_added: (required) => [...required, "Heald.seval._unary"],
}

/** The controlled cases' roots, as Lean terms of type `HealdFunctions.Case` (ruling C6). */
const caseRoots: ReadonlyArray<readonly [string, string]> = [
  ["roots.true", "(.expr (.const ``True []))"],
  ["roots.false", "(.expr (.const ``False []))"],
  ["alpha.x", '(.value "Heald.Cases.alphaX")'],
  ["alpha.y", '(.value "Heald.Cases.alphaY")'],
  ["metadata.bare", '(.value "Heald.Cases.alphaX")'],
  ["metadata.wrapped", '(.wrapped "Heald.Cases.alphaX")'],
  ["framing.one", '(.framed [["a\\nb"]])'],
  ["framing.two", '(.framed [["a"], ["b"]])'],
  ["framing.fields", '(.framed [["a", "b"]])'],
  ["inductive_order", '(.const "Heald.Cases.caseEntryT")'],
  ["inductive_fields", '(.const "Heald.Cases.caseEntryF")'],
  ["root.true", '(.const "True")'],
]

/**
 * The roots of the probe cases_quot: a quotient root outside the Heald
 * modules, alone in its probe, so that a refusal of it fails that probe and
 * leaves the other cases to their own assertions.
 */
const quotRoots: ReadonlyArray<readonly [string, string]> = [["root.quot", '(.const "Quot")']]

/**
 * The root of the must-fail probe root_unknown: a constant root absent from
 * the environment, which must fail closed naming it. Its twin is root_true,
 * a constant root outside the Heald modules that is in the environment.
 */
const unknownRoots: ReadonlyArray<readonly [string, string]> = [["root.unknown", '(.const "Heald.Cases.noSuchConstant")']]

/**
 * The root of the must-fail probe expr_unknown: an expression root that
 * references a constant absent from the environment, which must fail
 * closed naming it before the module boundary is applied. The name is a
 * plain quoted name, which Lean does not resolve. Its twin is expr_known,
 * the expression root `True`, which references a constant outside the Heald
 * modules that is in the environment.
 */
const exprUnknownRoots: ReadonlyArray<readonly [string, string]> = [["expr.unknown", "(.expr (.const `Heald.Cases.missing []))"]]

/**
 * The root of the must-fail probe expr_proj_unknown (owner's ruling R16): an
 * expression root whose only absent reference is the structure name of a
 * projection, `Heald.Cases.missing`, on the existing constant `True`. It
 * must fail closed naming that structure, which shows the existence check
 * sees a projection's structure name and not only constant nodes. Its twin
 * is expr_known.
 */
const exprProjUnknownRoots: ReadonlyArray<readonly [string, string]> = [
  ["expr.proj_unknown", "(.expr (.proj `Heald.Cases.missing 0 (.const ``True [])))"],
]

/** The roots a cases probe writes. */
const rootsOf = (probe: string): ReadonlyArray<readonly [string, string]> =>
  probe === "cases_quot"
    ? quotRoots
    : probe === "root_unknown"
      ? unknownRoots
      : probe === "expr_unknown"
        ? exprUnknownRoots
        : probe === "expr_proj_unknown"
          ? exprProjUnknownRoots
          : caseRoots

/** The end of every message by which the serialization refuses something (T02c, ruling C4). */
const unhandled = ", which the serialization does not handle (ruling C4)"

/** The message by which the serialization refuses `Heald.Cases.refusedImplemented`. */
const implementedBy = `Heald.Cases.refusedImplemented has the attribute implemented_by${unhandled}`

/**
 * What each row of the probe cases_refused must give (task T02f, rulings C1
 * and C2), in the probe's order: the exact message, or `accepted`. The list
 * is kept apart from the probe's source (`refusedDeclarations` and
 * `refusedRowsLean`), so a row the probe drops fails as a wrong count.
 * Through `Scope.caseText` unless the name says otherwise: the `refusal_`
 * rows call `refusal` directly, since `constantFields` gives an axiom and an
 * opaque constant the same message; `reached` and `reached_entry` reach an
 * attributed definition from a safe one, the second with it as an entry;
 * `fuel` calls `Scope.walk` with no fuel and one pending name. The `read_`
 * rows (task T02g, ruling C2) call `Modules.readProblems` on two lists of
 * module and name pairs, the search's and a direct read's: a pair only the
 * search holds, a pair only the read holds, the same name in another
 * module (both directions, so a comparison by name alone fails it), a pair
 * the read holds twice, and their twin, the same pairs in another order.
 * The `names_` rows (owner ruling R13) call `Modules.nameProblems` on the
 * search's names and a judged list: a name only the search finds, a name
 * only the judged list holds, a name the judged list holds twice, and
 * their twin, the same names in another order.
 */
export const refusedRows: ReadonlyArray<readonly [string, string]> = [
  ["axiom", `Heald.Cases.refusedAxiom is an axiom${unhandled}`],
  ["opaque", `Heald.Cases.refusedOpaque is an opaque constant${unhandled}`],
  ["partial_recursive", `Heald.Cases.refusedLoop is an opaque constant${unhandled}`],
  ["unsafe", `Heald.Cases.refusedUnsafe is unsafe (a definition)${unhandled}`],
  ["implemented_by", implementedBy],
  ["extern", `Heald.Cases.refusedExtern has the attribute extern${unhandled}`],
  ["refusal_axiom", "Heald.Cases.refusedAxiom is an axiom"],
  ["refusal_opaque", "Heald.Cases.refusedOpaque is an opaque constant"],
  ["reached", implementedBy],
  ["reached_entry", implementedBy],
  ["refusal_quot", "Heald.Cases.synthetic is a quotient"],
  ["refusal_partial", "Heald.Cases.synthetic is a partial definition"],
  ["free_variable", `an expression holds a free variable (y)${unhandled}`],
  ["metavariable", `an expression holds a metavariable (m)${unhandled}`],
  ["level_metavariable", `an expression holds a level metavariable (u)${unhandled}`],
  ["fuel", "the traversal ran out of fuel (ruling C2)"],
  ["plain", "accepted"],
  ["reaches_entry", "accepted"],
  ["partial_plain", "accepted"],
  ["identity", "accepted"],
  ["refusal_safe", "accepted"],
  ["read_missing", "modules: ModA ModA.y is found by the search but not by the direct read"],
  ["read_extra", "modules: ModA ModA.y is found by the direct read but not by the search"],
  [
    "read_wrong_module",
    "modules: ModA ModA.x is found by the search but not by the direct read; modules: ModB ModA.x is found by the direct read but not by the search",
  ],
  ["read_repeated", "modules: ModA ModA.x occurs 2 times in the direct read"],
  ["read_equal", "accepted"],
  ["names_missing", "modules: ModA.y is found by the search but not by the judged list"],
  ["names_extra", "modules: ModA.y is found by the judged list but not by the search"],
  ["names_repeated", "modules: ModA.x occurs 2 times in the judged list"],
  ["names_equal", "accepted"],
]

/**
 * The probe cases_refused's own declarations, under `Heald.Cases`, which
 * count as heald constants in fixture mode. They live here rather than in
 * FunctionsCases.lean, whose other probes must stay free of an `axiom`.
 */
const refusedDeclarations = `import Lean

namespace Heald.Cases

axiom refusedAxiom : Nat

opaque refusedOpaque : Nat

partial def refusedLoop : Nat → Nat
  | 0 => 0
  | n + 1 => refusedLoop n

unsafe def refusedUnsafe : Nat := 0

def refusedImplementation : Nat := 1

@[implemented_by refusedImplementation] def refusedImplemented : Nat := 0

@[extern "heald_refused_extern"] def refusedExtern (n : Nat) : Nat := n

def refusedReached : Nat := refusedImplemented

def acceptedPlain : Nat := 0

def acceptedReaching : Nat := acceptedPlain

partial def acceptedPartial (n : Nat) : Nat := n

end Heald.Cases
`

/**
 * The rows of the probe cases_refused, after the tool: each row's result
 * caught as text, its message or `accepted`, so that no row stops the
 * others. The order is `refusedRows`'.
 */
const refusedRowsLean = `
namespace HealdFunctions.Refused

open Lean HealdFunctions

/-- A result as a row's text: its message, or \`accepted\`. -/
def verdict {α : Type} : Except String α → String
  | .ok _ => "accepted"
  | .error e => e

/-- \`refusal\` on the named constant as a row's text: its reason, or \`accepted\`. -/
def refusalOf (env : Environment) (n : Name) : String :=
  match env.find? n with
  | some ci => (refusal env ci).getD "accepted"
  | none => s!"{n} is not in the environment"

/-- The header of a constant built here, in no environment. -/
def synthetic : ConstantVal := { name := \`Heald.Cases.synthetic, levelParams := [], type := .sort .zero }

/-- A definition built here, with the given safety. -/
def syntheticDefn (safety : DefinitionSafety) : ConstantInfo :=
  .defnInfo { toConstantVal := synthetic, value := .sort .zero, hints := .opaque, safety := safety, all := [\`Heald.Cases.synthetic] }

/-- \`Modules.readProblems\` on two lists of module and name pairs, as a row's text: its problems joined by \`; \`, or \`accepted\` when there are none (task T02g, ruling C2). -/
def readRow (search read : List (Name × Name)) : String :=
  match Modules.readProblems search read with
  | [] => "accepted"
  | problems => "; ".intercalate problems

/-- \`Modules.nameProblems\` on two lists of names, as a row's text: its problems joined by \`; \`, or \`accepted\` when there are none (owner ruling R13). -/
def namesRow (search judged : List Name) : String :=
  match Modules.nameProblems search judged with
  | [] => "accepted"
  | problems => "; ".intercalate problems

/-- Every row, in order: its name and its text. -/
def rows (env : Environment) : List (String × String) :=
  let s := Scope.make env true []
  let implementedEntry := Scope.make env true ["Heald.Cases.refusedImplemented"]
  let plainEntry := Scope.make env true ["Heald.Cases.acceptedPlain"]
  let nat : Expr := .const \`\`Nat []
  [ ("axiom", verdict (s.caseText (.const "Heald.Cases.refusedAxiom"))),
    ("opaque", verdict (s.caseText (.const "Heald.Cases.refusedOpaque"))),
    ("partial_recursive", verdict (s.caseText (.const "Heald.Cases.refusedLoop"))),
    ("unsafe", verdict (s.caseText (.const "Heald.Cases.refusedUnsafe"))),
    ("implemented_by", verdict (s.caseText (.const "Heald.Cases.refusedImplemented"))),
    ("extern", verdict (s.caseText (.const "Heald.Cases.refusedExtern"))),
    ("refusal_axiom", refusalOf env \`Heald.Cases.refusedAxiom),
    ("refusal_opaque", refusalOf env \`Heald.Cases.refusedOpaque),
    ("reached", verdict (s.caseText (.const "Heald.Cases.refusedReached"))),
    ("reached_entry", verdict (implementedEntry.caseText (.const "Heald.Cases.refusedReached"))),
    ("refusal_quot", (refusal env (.quotInfo { toConstantVal := synthetic, kind := .type })).getD "accepted"),
    ("refusal_partial", (refusal env (syntheticDefn .partial)).getD "accepted"),
    ("free_variable", verdict (s.caseText (.expr (.lam \`x nat (.fvar ⟨\`y⟩) .default)))),
    ("metavariable", verdict (s.caseText (.expr (.mvar ⟨\`m⟩)))),
    ("level_metavariable", verdict (s.caseText (.expr (.const \`\`List [.max .zero (.mvar ⟨\`u⟩)])))),
    ("fuel", verdict (s.walk none 0 { Walk.empty with pending := [\`Heald.Cases.acceptedPlain] })),
    ("plain", verdict (s.caseText (.const "Heald.Cases.acceptedPlain"))),
    ("reaches_entry", verdict (plainEntry.caseText (.const "Heald.Cases.acceptedReaching"))),
    ("partial_plain", verdict (s.caseText (.const "Heald.Cases.acceptedPartial"))),
    ("identity", verdict (s.caseText (.expr (.lam \`x nat (.bvar 0) .default)))),
    ("refusal_safe", (refusal env (syntheticDefn .safe)).getD "accepted"),
    ("read_missing", readRow [(\`ModA, \`ModA.x), (\`ModA, \`ModA.y)] [(\`ModA, \`ModA.x)]),
    ("read_extra", readRow [(\`ModA, \`ModA.x)] [(\`ModA, \`ModA.x), (\`ModA, \`ModA.y)]),
    ("read_wrong_module", readRow [(\`ModA, \`ModA.x)] [(\`ModB, \`ModA.x)]),
    ("read_repeated", readRow [(\`ModA, \`ModA.x)] [(\`ModA, \`ModA.x), (\`ModA, \`ModA.x)]),
    ("read_equal", readRow [(\`ModA, \`ModA.x), (\`ModB, \`ModB.y)] [(\`ModB, \`ModB.y), (\`ModA, \`ModA.x)]),
    ("names_missing", namesRow [\`ModA.x, \`ModA.y] [\`ModA.x]),
    ("names_extra", namesRow [\`ModA.x] [\`ModA.x, \`ModA.y]),
    ("names_repeated", namesRow [\`ModA.x] [\`ModA.x, \`ModA.x]),
    ("names_equal", namesRow [\`ModA.x, \`ModB.y] [\`ModB.y, \`ModA.x]) ]

end HealdFunctions.Refused
`

/**
 * The problems of the probe cases_refused's JSON (task T02f, ruling C1),
 * or none: `readTexts`' refusal when its rows are not `refusedRows`' names
 * in order, so a dropped row fails as a wrong count; otherwise one problem
 * for every row whose text is not its expected text, each named.
 */
export const refusedProblems = (json: string, path: string): ReadonlyArray<string> => {
  const texts = readTexts(
    json,
    path,
    refusedRows.map(([name]) => name),
  )
  if (Result.isFailure(texts)) return [`functions: ${texts.failure}`]
  return texts.success.flatMap((row, index) => {
    const expected = refusedRows[index]?.[1] ?? ""
    return row.text === expected
      ? []
      : [`functions: cases_refused: the row ${row.name} gives ${JSON.stringify(row.text)}; expected ${JSON.stringify(expected)}`]
  })
}

/** The edits of the edited cases copy: `CaseT`'s constructors swapped, and `CaseF`'s field types swapped. */
const caseEdits: ReadonlyArray<Edit> = [
  { anchor: "  | a\n  | b\n", replacement: "  | b\n  | a\n" },
  { anchor: "  | a (n : Nat)\n  | b (s : String)\n", replacement: "  | a (n : String)\n  | b (s : Nat)\n" },
]

/** A controlled case that compares two texts: whether they must differ, and which texts. */
interface PairCase {
  readonly kind: "pair"
  readonly differ: boolean
  readonly left: readonly [string, string]
  readonly right: readonly [string, string]
}

/**
 * A controlled case on one root's text, against its root record written
 * out here by hand: with `alone`, the text must be exactly that record (a
 * root outside the Heald modules stops at its name, and an expression
 * root that references only such constants reaches nothing, ruling C2);
 * without, it must start with that record and go on (a heald root's
 * closure follows it).
 */
interface RootCase {
  readonly kind: "root"
  readonly text: readonly [string, string]
  readonly rootRecord: string
  readonly alone: boolean
}

/** Each controlled case (ruling C6, and the corrections' root and framing cases). */
const cases: Readonly<Record<string, PairCase | RootCase>> = {
  roots: { kind: "pair", differ: true, left: ["cases_base", "roots.true"], right: ["cases_base", "roots.false"] },
  alpha: { kind: "pair", differ: false, left: ["cases_base", "alpha.x"], right: ["cases_base", "alpha.y"] },
  metadata: { kind: "pair", differ: false, left: ["cases_base", "metadata.bare"], right: ["cases_base", "metadata.wrapped"] },
  framing: { kind: "pair", differ: true, left: ["cases_base", "framing.one"], right: ["cases_base", "framing.two"] },
  framing_fields: { kind: "pair", differ: true, left: ["cases_base", "framing.one"], right: ["cases_base", "framing.fields"] },
  inductive_order: { kind: "pair", differ: true, left: ["cases_base", "inductive_order"], right: ["cases_edited", "inductive_order"] },
  inductive_fields: { kind: "pair", differ: true, left: ["cases_base", "inductive_fields"], right: ["cases_edited", "inductive_fields"] },
  root_true: { kind: "root", text: ["cases_base", "root.true"], rootRecord: "23:4:root5:const8:as4:True", alone: true },
  root_quot: { kind: "root", text: ["cases_quot", "root.quot"], rootRecord: "23:4:root5:const8:as4:Quot", alone: true },
  expr_known: { kind: "root", text: ["cases_base", "roots.true"], rootRecord: "27:4:root4:expr12:K(as4:True|)", alone: true },
  root_heald: {
    kind: "root",
    text: ["cases_base", "inductive_order"],
    rootRecord: "47:4:root5:const31:as5:Healds5:Casess10:caseEntryT",
    alone: false,
  },
}

/** A Lean list of string literals; every item is a plain name or path, so JSON quoting is Lean quoting. */
const leanStrings = (items: ReadonlyArray<string>): string => `[${items.map((item) => JSON.stringify(item)).join(", ")}]`

/** A tool's code after its `import Lean` line, or a failure. */
const bodyOf = (path: string): Result.Result<string, string> =>
  Result.flatMap(readFile(path), (tool) => {
    const lines = tool.split("\n")
    return lines[0] === "import Lean" ? Result.succeed(lines.slice(1).join("\n")) : Result.fail(`${path}: its first line is not \`import Lean\``)
  })

/** The shared read, then the checking code, each after its `import Lean` line, or a failure. */
const toolBody = (): Result.Result<string, string> =>
  Result.flatMap(bodyOf(modulesPath), (modules) => Result.map(bodyOf(toolPath), (tool) => `${modules}\n${tool}`))

/**
 * The argument by which the inventory also compares the list it judges with
 * the search (task T02g, ruling C2, and owner ruling R13): `inventory`
 * computes that list once and passes it to both. Only the probe
 * `inventory` gives it.
 */
const checkReadArgument = " (checkRead := true)"

/** The `#eval` line that runs `call`. */
const evalLine = (call: string): string => `#eval show Lean.Elab.Command.CommandElabM Unit from do\n  ${call}\n`

/** Where a probe writes its JSON. */
const outPath = (tmp: string, name: string): string => `${tmp}/functions-${name}.json`

/** The inventory call on the real build. */
const inventoryCall = (names: ReadonlyArray<string>, out: string | undefined): string =>
  `HealdFunctions.inventory (← Lean.getEnv) Heald.healdExecAttr false ${leanStrings(names)} ${leanStrings(names)} ${out === undefined ? "none" : `(some ${JSON.stringify(out)})`}`

/** The source of a probe that starts from `head`, with the tool and `call` after it. */
const withTool = (head: string, call: string): Result.Result<string, string> =>
  Result.map(toolBody(), (body) => [head, body, evalLine(call)].join("\n"))

/** A module-copy probe's source. */
const copySource = (name: string, probe: CopyProbe, tmp: string, required: ReadonlyArray<string>): Result.Result<string, string> => {
  const path = modulePaths[probe.module]
  return Result.flatMap(comparedSet(probe.module, required), (compared) =>
    Result.flatMap(readFile(path), (module) =>
      Result.flatMap(applyEdits(module, path, probe.edits), (changed) =>
        withTool(
          changed,
          probe.run === "digest"
            ? `HealdFunctions.digest (← Lean.getEnv) true ${leanStrings(required)} ${leanStrings(compared)} ${JSON.stringify(outPath(tmp, name))}`
            : `HealdFunctions.inventory (← Lean.getEnv) Heald.healdExecAttr true ${leanStrings(required)} ${leanStrings(compared)} none`,
        ),
      ),
    ),
  )
}

/** A cases probe's source, edited or not. */
const casesSource = (name: string, edited: boolean, tmp: string): Result.Result<string, string> =>
  Result.flatMap(readFile(casesPath), (cases) =>
    Result.flatMap(applyEdits(cases, casesPath, edited ? caseEdits : []), (changed) =>
      withTool(
        changed,
        `HealdFunctions.writeCases (← Lean.getEnv) ${JSON.stringify(outPath(tmp, name))} [${rootsOf(name).map(([key, root]) => `(${JSON.stringify(key)}, ${root})`).join(", ")}]`,
      ),
    ),
  )

/** The probe cases_refused's source: its declarations, the tool, its rows, and an `#eval` that writes every row's text. */
const refusedSource = (tmp: string): Result.Result<string, string> =>
  Result.map(toolBody(), (body) =>
    [
      refusedDeclarations,
      body,
      refusedRowsLean,
      evalLine(
        `HealdFunctions.writeTexts ${JSON.stringify(outPath(tmp, "cases_refused"))} ((HealdFunctions.Refused.rows (← Lean.getEnv)).map fun (n, t) => (n, Except.ok t))`,
      ),
    ].join("\n"),
  )

/**
 * The cases-file probes that run ruling C1's inventory in fixture mode,
 * with `Heald.Cases.caseOwner` the one entry. Each appends a tagged
 * `caseOwner.extra` and a tagged `caseOwner` that calls it, so the owner's
 * traversal reaches the helper. `private_auxiliary` makes the helper
 * private: its kernel name is `_private.<module>.0.Heald.Cases.caseOwner.extra`,
 * which no entry's name is a proper prefix of, so it must fail as a tagged
 * constant that is neither an entry nor an auxiliary of one (review
 * mxnw8kec-crjlw2, F1). `public_auxiliary` is its twin and must pass.
 */
const auxiliaryProbes: Readonly<Record<string, { readonly isPrivate: boolean }>> = {
  private_auxiliary: { isPrivate: true },
  public_auxiliary: { isPrivate: false },
}

/** An auxiliary probe's source. */
const auxiliarySource = (probe: { readonly isPrivate: boolean }): Result.Result<string, string> =>
  Result.flatMap(readFile(casesPath), (source) =>
    Result.flatMap(
      applyEdits(source, casesPath, [
        {
          anchor: "\nend Heald.Cases\n",
          replacement: `\n@[heald_exec] ${probe.isPrivate ? "private " : ""}def caseOwner.extra : Nat := 0\n\n@[heald_exec] def caseOwner : Nat := caseOwner.extra\n\nend Heald.Cases\n`,
        },
      ]),
      (changed) =>
        withTool(
          changed,
          'HealdFunctions.inventory (← Lean.getEnv) Heald.healdExecAttr true ["Heald.Cases.caseOwner"] ["Heald.Cases.caseOwner"] none',
        ),
    ),
  )

/** Every probe: its name, its file and its `--root` directory relative to <tmp> (`-` for none). */
export const probeList = (): ReadonlyArray<readonly [string, string, string]> => [
  ["inventory", "Functions.lean", "-"],
  ...Object.keys(listFixtures).map((name) => [name, `Functions_${name}.lean`, "-"] as const),
  ...Object.entries(copyProbes).map(([name, probe]) => [name, `copy-${name}/Heald/${probe.module}.lean`, `copy-${name}`] as const),
  ["cases_base", "FunctionsCases_base.lean", "-"],
  ["cases_edited", "FunctionsCases_edited.lean", "-"],
  ["cases_quot", "FunctionsCases_quot.lean", "-"],
  ["root_unknown", "FunctionsCases_unknown.lean", "-"],
  ["expr_unknown", "FunctionsCases_expr_unknown.lean", "-"],
  ["expr_proj_unknown", "FunctionsCases_expr_proj_unknown.lean", "-"],
  ...Object.keys(auxiliaryProbes).map((name) => [name, `FunctionsCases_${name}.lean`, "-"] as const),
  ["cases_refused", "FunctionsRefused.lean", "-"],
]

/** A probe's source; `tmp` is where its JSON goes. */
export const probeOf = (name: string, tmp: string): Result.Result<string, string> => {
  if (!/^[\w./-]+$/u.test(tmp)) return Result.fail(`the directory ${tmp} is not a plain path`)
  return Result.flatMap(requiredNames(), (required) => {
    if (name === "inventory") {
      return withTool("import Heald\n", `${inventoryCall(required, outPath(tmp, name))}${checkReadArgument}`)
    }
    if (name === "cases_refused") return refusedSource(tmp)
    if (["cases_base", "cases_edited", "cases_quot", "root_unknown", "expr_unknown", "expr_proj_unknown"].includes(name)) return casesSource(name, name === "cases_edited", tmp)
    const list = own(listFixtures, name)
    if (list !== undefined) return withTool("import Heald\n", inventoryCall(list(required), undefined))
    const auxiliary = own(auxiliaryProbes, name)
    if (auxiliary !== undefined) return auxiliarySource(auxiliary)
    const copy = own(copyProbes, name)
    return copy === undefined ? Result.fail(`no probe named ${name}`) : copySource(name, copy, tmp, required)
  })
}

/** The inventory's functions.txt, rendered from its JSON at `path`. */
export const renderAt = (path: string): Result.Result<string, string> =>
  Result.flatMap(requiredNames(), (required) => Result.map(textsAt(path, required), renderFunctions))

/** Whether a digest fixture changed exactly its expected entries; the problems, or none. */
export const diffProblems = (fixture: string, tmp: string): ReadonlyArray<string> => {
  const spec = own(digestFixtures, fixture)
  const probe = own(copyProbes, fixture)
  if (spec === undefined || probe === undefined) return [`functions: no digest fixture named ${fixture}`]
  const result = Result.flatMap(requiredNames(), (required) =>
    Result.flatMap(comparedSet(probe.module, required), (compared) =>
      Result.flatMap(textsAt(outPath(tmp, spec.base), compared), (base) =>
        Result.map(textsAt(outPath(tmp, fixture), compared), (edited) =>
          compared.filter((name, index) => base[index]?.text !== edited[index]?.text),
        ),
      ),
    ),
  )
  if (Result.isFailure(result)) return [result.failure]
  const changed = result.success
  const expected = new Set(spec.changed)
  return changed.length === expected.size && changed.every((name) => expected.has(name))
    ? []
    : [`functions: ${fixture}: the entries that changed are [${changed.join(", ")}]; expected exactly [${spec.changed.join(", ")}]`]
}

/** Whether the unchanged Analysis.lean copy's digests equal the committed lines; the problems, or none. */
export const twinProblems = (tmp: string): ReadonlyArray<string> => {
  const result = Result.flatMap(requiredNames(), (required) =>
    Result.flatMap(comparedSet("Analysis", required), (compared) =>
      Result.flatMap(textsAt(outPath(tmp, "analysis_base"), compared), (texts) =>
        Result.map(
          Result.flatMap(readFile(functionsPath), (text) => readFunctions(text, functionsPath)),
          (committed) => {
            const lines = new Map(committed.map((line) => [line.name, line.digest]))
            return texts.flatMap((text) =>
              lines.get(text.name) === digestOf(text.text)
                ? []
                : [`functions: twin: the unchanged Heald/Analysis.lean copy gives ${text.name} the digest ${digestOf(text.text)}; ${functionsPath} has ${lines.get(text.name) ?? "no line"}`],
            )
          },
        ),
      ),
    ),
  )
  return Result.isFailure(result) ? [result.failure] : result.success
}

/** Whether a controlled case holds; the problems, or none. */
export const caseProblems = (name: string, tmp: string): ReadonlyArray<string> => {
  const spec = own(cases, name)
  if (spec === undefined) return [`functions: no case named ${name}`]
  const textOf = ([probe, key]: readonly [string, string]): Result.Result<string, string> =>
    Result.flatMap(textsAt(outPath(tmp, probe), rootsOf(probe).map(([root]) => root)), (texts) => {
      const found = texts.find((text) => text.name === key)
      return found === undefined ? Result.fail(`functions: ${name}: no text ${key} in ${probe}`) : Result.succeed(found.text)
    })
  if (spec.kind === "root") {
    const text = textOf(spec.text)
    if (Result.isFailure(text)) return [text.failure]
    const holds = spec.alone
      ? text.success === spec.rootRecord
      : text.success.startsWith(spec.rootRecord) && text.success !== spec.rootRecord
    return holds
      ? []
      : [
          `functions: ${name}: the text of ${spec.text.join(" ")} is ${JSON.stringify(text.success.slice(0, 200))}; it must ${spec.alone ? "be exactly" : "start with, and go on after,"} its root record ${JSON.stringify(spec.rootRecord)}`,
        ]
  }
  const left = textOf(spec.left)
  const right = textOf(spec.right)
  if (Result.isFailure(left)) return [left.failure]
  if (Result.isFailure(right)) return [right.failure]
  const differ = left.success !== right.success
  return differ === spec.differ
    ? []
    : [`functions: ${name}: the texts of ${spec.left.join(" ")} and ${spec.right.join(" ")} are ${differ ? "different" : "equal"}; they must be ${spec.differ ? "different" : "equal"}`]
}

/** A copy of a functions.txt with lines 2 and 3 swapped (fixture `order`). */
export const orderFixture = (text: string): string => {
  const lines = text.split("\n")
  return [lines[0] ?? "", lines[2] ?? "", lines[1] ?? "", ...lines.slice(3)].join("\n")
}

/** A copy of a functions.txt with the first hex digit of Heald.shortestCycle's line changed (comparison fixture). */
export const digitFixture = (text: string): Result.Result<string, string> => {
  const lines = text.split("\n")
  const at = lines.findIndex((line) => line.startsWith("Heald.shortestCycle "))
  const line = lines[at]
  if (line === undefined) return Result.fail("functions: no line for Heald.shortestCycle")
  const digit = line.charAt("Heald.shortestCycle ".length)
  const changed = `Heald.shortestCycle ${digit === "0" ? "1" : "0"}${line.slice("Heald.shortestCycle ".length + 1)}`
  return Result.succeed([...lines.slice(0, at), changed, ...lines.slice(at + 1)].join("\n"))
}

/** SHA-256 of a file's bytes, or why it cannot be read. */
const fileDigest = (path: string): Result.Result<string, string> =>
  Result.map(
    Result.try({ try: () => readFileSync(path), catch: () => `cannot read ${path}` }),
    (bytes) => createHash("sha256").update(bytes).digest("hex"),
  )

if (import.meta.main) {
  const [flag = "", first = "", second = ""] = process.argv.slice(2)
  const report = (problems: ReadonlyArray<string>): void => {
    if (problems.length > 0) {
      process.stderr.write(`${problems.join("\n")}\n`)
      process.exitCode = 1
    }
  }
  const print = (result: Result.Result<string, string>): void => {
    if (Result.isSuccess(result)) process.stdout.write(result.success)
    else report([`functions: ${result.failure}`])
  }
  const orderOf = (path: string): ReadonlyArray<string> => {
    const checked = Result.flatMap(requiredNames(), (required) =>
      Result.map(Result.flatMap(readFile(path), (text) => readFunctions(text, path)), (digests) => orderProblems(digests, required, path)),
    )
    return Result.isFailure(checked) ? [checked.failure] : checked.success
  }
  if (flag === "--probes") process.stdout.write(probeList().map((probe) => `${probe.join(" ")}\n`).join(""))
  else if (flag === "--probe") print(probeOf(first, second))
  else if (flag === "--render") print(renderAt(first))
  else if (flag === "--compare") {
    const both = Result.flatMap(readFile(first), (expected) => Result.map(readFile(second), (actual) => compareFunctions(expected, actual, first, second)))
    report(Result.isFailure(both) ? [both.failure] : both.success)
  } else if (flag === "--order") report(orderOf(first))
  else if (flag === "--order-fixture") print(Result.map(readFile(first), orderFixture))
  else if (flag === "--digit-fixture") print(Result.flatMap(readFile(first), digitFixture))
  else if (flag === "--diff") report(diffProblems(first, second))
  else if (flag === "--twin") report(twinProblems(first))
  else if (flag === "--case") report(caseProblems(first, second))
  else if (flag === "--refused") {
    const path = outPath(first, "cases_refused")
    const json = readFile(path)
    report(Result.isFailure(json) ? [`functions: ${json.failure}`] : refusedProblems(json.success, path))
  }
  else if (flag === "--sha256") print(Result.map(fileDigest(first), (digest) => `${digest}\n`))
  else report(["functions: usage: functions.ts --probes | --probe <name> <tmp> | --render <json> | --compare <expected> <actual> | --order <file> | --order-fixture <file> | --digit-fixture <file> | --diff <fixture> <tmp> | --twin <tmp> | --case <name> <tmp> | --refused <tmp> | --sha256 <path>"])
}
