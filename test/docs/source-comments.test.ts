// This checks TypeScript comments, including private comments. Ordinary
// uses of "design" and "Unicode (15.1)" also fail. Reword them.
// Labels immediately after U+ are allowed, as are shipped names such as
// Rules.ts. Other spellings such as "section 9.3" or "P-a0" can pass.
// The map checks coverage and target existence. Review checks the pairing.
import { expect, it } from "@effect/vitest"
import { Parser } from "commonmark"
import { existsSync, lstatSync, readFileSync } from "node:fs"
import ts from "typescript"
import { inventory } from "../suite-selection.ts"

interface Source { readonly file: string; readonly text: string }

const example = "src/example.ts"
const grammar = "src/domain/Grammar.ts"
const lower = "src/features/lower.ts"
const nested = "src/format/codePoint.ts"
const [minimumFiles, minimumComments] = [21, 150]
const forbidden = [
  /\bdesign\b/i, /(?<!U\+)\b[A-Z]\d{1,3}[a-z]?\d?\b/,
  /\b(?:rulings?|findings?)\b/i, /docs\//, /\(\d+\.\d+/,
]
const sourceFiles = () => inventory("src", (path) => path.endsWith(".ts"))

/** Use token trivia, including punctuation and EOF. Count each span once. */
const commentRanges = (source: ts.SourceFile):
  ReadonlyArray<ts.CommentRange> => {
  const pending: Array<ts.Node> = [source]
  const ranges = new Map<number, ts.CommentRange>()
  for (const node of pending) {
    if (ts.isJSDoc(node)) continue
    if (!ts.isToken(node)) {
      for (const child of node.getChildren(source)) pending.push(child)
      continue
    }
    const before = node.getFullStart()
    for (const range of [
      ...ts.getLeadingCommentRanges(source.text, before) ?? [],
      ...ts.getTrailingCommentRanges(source.text, before) ?? [],
      ...ts.getTrailingCommentRanges(source.text, node.getEnd()) ?? [],
    ]) ranges.set(range.pos, range)
  }
  return [...ranges.values()].sort((left, right) => left.pos - right.pos)
}

const reviewSource = ({ file, text }: Source) => {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const options = { noLib: true, noResolve: true, types: [] }
  const host = ts.createCompilerHost(options)
  host.getSourceFile = (name) => name === file ? source : undefined
  const report = (position: number, message: string) => {
    const line = source.getLineAndCharacterOfPosition(position).line + 1
    return `${file}:${String(line)}: ${message}`
  }
  const diagnostics = ts.createProgram([file], options, host)
    .getSyntacticDiagnostics(source)
  const syntaxError = ({ start, messageText }: ts.DiagnosticWithLocation) =>
    report(start, ts.flattenDiagnosticMessageText(messageText, "\n"))
  if (diagnostics.length > 0) {
    return { count: 0, reports: diagnostics.map(syntaxError) }
  }
  const ranges = commentRanges(source)
  const citations = ({ pos, end }: ts.CommentRange) => {
    const comment = text.slice(pos, end)
    return forbidden.some((pattern) => pattern.test(comment))
      ? [report(pos, comment)] : []
  }
  return { count: ranges.length, reports: ranges.flatMap(citations) }
}

const inspect = (source: Source) => reviewSource(source).reports
const floorError = (minimum: number, count: number, kind: string) =>
  `Expected at least ${String(minimum)} ${kind}, found ${String(count)}`
const scan = (sources: ReadonlyArray<Source>): ReadonlyArray<string> => {
  const checked = sources.map(reviewSource)
  const count = checked.reduce((sum, entry) => sum + entry.count, 0)
  const errors = checked.flatMap((entry) => entry.reports)
  if (sources.length < minimumFiles) {
    errors.push(floorError(minimumFiles, sources.length, "source files"))
  }
  if (count < minimumComments) {
    errors.push(floorError(minimumComments, count, "comments"))
  }
  const present = new Set(sources.map((source) => source.file))
  for (const file of [grammar, lower]) {
    if (!present.has(file)) errors.push(`Missing source file ${file}`)
  }
  return errors
}

const headings = (design: string): ReadonlySet<string> => {
  const walker = new Parser().parse(design).walker()
  const sections = new Set<string>()
  for (let event = walker.next(); event !== null; event = walker.next()) {
    if (event.entering && event.node.type === "heading") {
      const number = /^(\d+(?:\.\d+)*)(?:\.?\s|$)/
      const section = number.exec(walker.next()?.node.literal ?? "")?.[1]
      if (section !== undefined) sections.add(section)
    }
  }
  return sections
}

const mapErrors = (files: ReadonlyArray<string>, map: string,
  design: string, exists: (path: string) => boolean): ReadonlyArray<string> => {
  const sections = headings(design)
  const seen = new Set<string>()
  const errors: Array<string> = []
  const docPath =
    /^docs\/(?:references|plans)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/
  const targetExists = (target: string) =>
    sections.has(target) || (docPath.test(target) && exists(target))
  const cells = /^\| `([^`]+)` \|\s*([^|]*?)\s*\|$/
  for (const raw of map.split("\n")) {
    const line = raw.trim()
    if (!line.startsWith("|") || line === "| Source file | Targets |"
      || line === "| --- | --- |") continue
    const [, file, targets] = cells.exec(line) ?? []
    if (file === undefined || targets === undefined) {
      errors.push(`Invalid source map row ${line}`)
      continue
    }
    if (seen.has(file)) errors.push(`Repeated map row for ${file}`)
    if (!files.includes(file)) errors.push(`Unknown source ${file}`)
    if (!targets.length) errors.push(`No targets for ${file}`)
    else for (const target of targets.split(/,\s*/)) {
      if (!targetExists(target)) {
        errors.push(`${file}: unknown target ${target}`)
      }
    }
    seen.add(file)
  }
  for (const file of files) {
    if (!seen.has(file)) errors.push(`Missing map row for ${file}`)
  }
  return errors
}
const read = (file: string) => readFileSync(file, "utf8")
const readSource = (file: string): Source => ({ file, text: read(file) })
const isFile = (path: string) => existsSync(path) && lstatSync(path).isFile()

it("keeps internal references out of source comments", () => {
  const errors = scan(sourceFiles().map(readSource))
  expect(errors.length, errors.join("\n")).toBe(0)
})

it("maps each source file once and requires every target to exist", () => {
  const design = read("docs/plans/2026-12-13-heald-design.md")
  expect(mapErrors(sourceFiles(), read("docs/source-map.md"),
    design, isFile)).toEqual([])
})

const comments = (text: string) => inspect({ file: example, text })

it.each(["design", "Design", "(9.3)", "ruling", "rulings", "finding",
  "findings", "A1", "C5", "K14b", "T08d", "T04a1", "docs/guide.md",
])("reports the isolated form %s", (form) => {
  expect(comments(`/** ${form} */`)).toEqual([`${example}:1: /** ${form} */`])
  expect(comments("/** A terminal. */")).toEqual([])
})

it.each([
  ["// design\nconst value = 0", 1, "// design"],
  ["const value = 0 // design\nconst next = 1", 1, "// design"],
  ["function empty() {\n  /* design */\n}", 2, "/* design */"],
  ["use(first, /* design */ second)", 1, "/* design */"],
  ['const text = `${1 /* design */}`', 1, "/* design */"],
  ["const value = 0\n\n/* design */", 3, "/* design */"],
])("reports comments in %s", (text, line, comment) => {
  expect(comments(text)).toEqual([`${example}:${String(line)}: ${comment}`])
  expect(comments(text.replace("design", "terminal"))).toEqual([])
})

it("reads only the real comment among identical citation text", () => {
  const inert = 'const text = "// design", template = `// design`\n'
    + 'const pattern = /[// design]/\n'
  expect(comments(`${inert}// design`)).toEqual([`${example}:3: // design`])
  expect(comments(`${inert}// A terminal.`)).toEqual([])
})

it("accepts scalar notation, proof names, and public links", () => {
  expect(comments(`/** U+A1 U+E000 U+10FFFF UTF-16 LL(1) Rules.ts
 * @mirrors Heald.lower
 * https://orlp.net/blog/bitwise-binary-search/
 */`)).toEqual([])
})

it("rejects a parse error", () => {
  expect(comments("const value = ;")).toEqual([
    `${example}:1: Expression expected.`,
  ])
  expect(comments("const value = 0;")).toEqual([])
})

const fixtureSources = [grammar, lower, ...Array.from({ length: 19 },
  (_, ordinal) => `src/item${String(ordinal)}.ts`)].map((file) => ({
  file, text: "// A terminal.\n" + "// A terminal.\n".repeat(6),
}))
const extraComments = { file: grammar, text: "// A terminal.\n".repeat(10) }
const complete = [extraComments, ...fixtureSources.slice(1)]

it("requires both inventory floors and each named source", () => {
  expect(scan(complete)).toEqual([])
  expect(scan([{ ...extraComments, text: extraComments.text.repeat(2) },
    ...complete.slice(1, -1)])).toEqual([
    "Expected at least 21 source files, found 20",
  ])
  expect(scan([extraComments, ...complete.slice(1, -1), {
    file: example, text: "// A terminal.\n".repeat(6),
  }])).toEqual(["Expected at least 150 comments, found 149"])
  expect(scan([])).toEqual([
    "Expected at least 21 source files, found 0",
    "Expected at least 150 comments, found 0",
    `Missing source file ${grammar}`, `Missing source file ${lower}`,
  ])
  const replaceNamed = (file: string) => (source: Source) =>
    source.file === file ? { ...source, file: example } : source
  for (const file of [grammar, lower]) {
    expect(scan(complete.map(replaceNamed(file))))
      .toEqual([`Missing source file ${file}`])
  }
})

it("scans and reports a comment below a nested directory", () => {
  const files = sourceFiles().filter((file) => file === nested)
  expect(files).toEqual([nested])
  const review = (text: string) => (file: string) => inspect({ file, text })
  expect(files.flatMap(review("// design"))).toEqual([`${nested}:1: // design`])
  expect(files.flatMap(review("// A terminal."))).toEqual([])
})

const row = (file: string, targets: string) => `| \`${file}\` | ${targets} |`
const task = "docs/plans/task.md"
const section = row(grammar, "5.1")
const taskRow = row(lower, task)
it.each([
  [[taskRow], `Missing map row for ${grammar}`],
  [[section, section, taskRow], `Repeated map row for ${grammar}`],
  [[section, taskRow, row(example, "5.1")], `Unknown source ${example}`],
  [[row(grammar, ""), taskRow], `No targets for ${grammar}`],
  [[row(grammar, "5.1, 9.3"), taskRow], `${grammar}: unknown target 9.3`],
  [[section, row(lower, "docs/references/missing.md")],
    `${lower}: unknown target docs/references/missing.md`],
])("rejects invalid map rows %j", (rows, problem) => {
  const check = (input: ReadonlyArray<string>) => mapErrors([grammar, lower],
    input.join("\n"), "## 5.1 A heading\n\n```md\n## 9.3 In a fence\n```",
    (path) => path === task)
  expect(check(rows)).toEqual([problem])
  expect(check([section, taskRow])).toEqual([])
})
