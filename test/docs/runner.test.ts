import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import { inventory } from "../suite-selection.ts"

const approvedModules = [
  "Runner.Read", "Runner.Model", "Runner.Write", "Runner.Result", "Runner.Kernel",
]

const approvedImport = (name: string): boolean =>
  name === "Heald.Analysis" || approvedModules.includes(name) ||
  /^(?:Lean|Mathlib)(?:\.|$)/u.test(name)

// This source check runs without Lean. Treat even comment or string tokens
// with these spellings as violations so a parser fallback cannot hide code.
const forbidden = /\b(?:sorry|admit|axiom|native_decide|partial|unsafe|implemented_by|extern)\b/gu
const loopToken = /\b(?:while|repeat)\b/gu
const runnerRoot = "proofs/heald/Runner.lean"
// Pin the opening of Runner.run in the outer Runner namespace. Only the
// loop header at this position is excluded from the lexical token scan.
const standardInputLoop = new RegExp([
  String.raw`^((?:import [\w.]+\n)*\n?namespace Runner`,
  String.raw`(?:(?![^\n]*\b(?:namespace|section|end)\b)[^\n]*\n)*?def run \(input output : IO\.FS\.Stream\) : IO UInt32 := do`,
  String.raw`  let mut line := 1`,
  String.raw`  let mut bytes := ByteArray\.empty`,
  String.raw`  )while true do(?=\n)`,
].join("\n"), "u")
const importToken = /\bimport\b(?:\s+([A-Za-z_][A-Za-z_0-9.]*)\b(?=\s|$))?/gu
const imports = (source: string): ReadonlyArray<string | undefined> =>
  Array.from(source.matchAll(importToken), ([, name]) => name)

const unexpectedImport = (name: string | undefined): string =>
  name === undefined ? "unreadable import" : `import ${name}`

const unexpectedLoops = (source: string, path: string | undefined): ReadonlyArray<string> => {
  const checked = path === runnerRoot ? source.replace(standardInputLoop, "$1") : source
  return Array.from(checked.matchAll(loopToken), ([word]) => word)
}

const runnerProblems = (source: string, path?: string): ReadonlyArray<string> => [
  ...imports(source)
    .filter((name) => name === undefined || !approvedImport(name)).map(unexpectedImport),
  ...Array.from(source.matchAll(forbidden), ([word]) => word),
  ...unexpectedLoops(source, path),
]

const backImports = (source: string) =>
  imports(source)
    .filter((name) => name === undefined || /^Runner(?:\.|$)/u.test(name))
    .map(unexpectedImport)

const leanFiles = (directory: string) => inventory(directory, (path) => path.endsWith(".lean"))

it("checks the runner inventory and every module's imports and declarations", () => {
  const root = "proofs/heald"
  const modules = leanFiles(`${root}/Runner`)
  expect([...modules].sort()).toEqual(approvedModules.map((name) =>
    `${root}/${name.replace(".", "/")}.lean`).sort())
  for (const path of [runnerRoot, ...modules]) {
    expect(runnerProblems(readFileSync(path, "utf8"), path), path).toEqual([])
  }
  expect(backImports(readFileSync(`${root}/Heald.lean`, "utf8"))).toEqual([])
  for (const path of leanFiles(`${root}/Heald`)) {
    expect(backImports(readFileSync(path, "utf8")), path).toEqual([])
  }
})

it.each([
  "sorry", "admit", "axiom", "native_decide", "partial", "unsafe", "implemented_by", "extern",
])("rejects the forbidden token %s", (word) => {
  expect(runnerProblems(`import Lean\n${word} def example := 0\n`)).toEqual([word])
})

it("rejects unapproved imports in either direction", () => {
  expect(runnerProblems("meta import\n Heald.Grammar\nimport Runner.Unknown\nimport Other\n"))
    .toEqual(["import Heald.Grammar", "import Runner.Unknown", "import Other"])
  expect(backImports("public import Runner.Result\n")).toEqual(["import Runner.Result"])
  expect(runnerProblems("import Heald.Analysis\nimport Runner.Read\nimport Lean.Data.Json\n"))
    .toEqual([])
  expect(backImports("import Heald.Analysis\n")).toEqual([])
})

it("rejects import tokens the source check cannot read", () => {
  expect(runnerProblems("import/- internal note -/ Heald.Grammar\n"))
    .toEqual(["unreadable import"])
  expect(backImports("import «Runner».Result\n")).toEqual(["unreadable import"])
})

const streamLoop = `def run (input output : IO.FS.Stream) : IO UInt32 := do
  let mut line := 1
  let mut bytes := ByteArray.empty
  while true do
    return 0
`

it.each(["while", "repeat"])("rejects %s outside the standard input loop", (word) => {
  expect(runnerProblems(`def other := do\n  ${word}\n`)).toEqual([word])
  expect(runnerProblems(`namespace Runner\n${streamLoop}  ${word}\nend Runner\n`, runnerRoot))
    .toEqual([word])
})

it("permits the standard input loop only in Runner.run", () => {
  const source = `namespace Runner\n${streamLoop}end Runner\n`
  expect(runnerProblems(source, runnerRoot)).toEqual([])
  expect(runnerProblems(source)).toEqual(["while"])
  expect(runnerProblems(source.replace("def run", "def other"), runnerRoot)).toEqual(["while"])
  expect(runnerProblems(source.replace("namespace Runner", "namespace Other"), runnerRoot))
    .toEqual(["while"])
})
