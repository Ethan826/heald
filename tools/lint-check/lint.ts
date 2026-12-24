// Lints fixtures/ with the reference config and compares the result with
// expected.json. Fails when a fixture is unlisted or listed but missing, when
// a must-fail fixture lacks any expected (rule, message) pair, when an
// expected pair is reported at a severity other than 2 (error), when a native
// method is not reported by name, when a clean control reports anything, when
// an exact must-fail fixture lacks a distinct whole-message match at severity
// 2 or reports an extra message, when
// an expected notice (file, line, whole message) does not match exactly one
// message with no rule, and when any other message with no rule is reported,
// in any file (a parse error, or a notice nobody expected).
// Usage: bun lint.ts <fixtures-dir> <expected.json>
import { readFileSync, realpathSync } from "node:fs"
import { relative } from "node:path"
import { ESLint, type Linter } from "eslint"

const [rootArg, expectedPath] = process.argv.slice(2)
if (!rootArg || !expectedPath) {
  console.error("usage: bun lint.ts <fixtures-dir> <expected.json>")
  process.exit(2)
}
type Pair = [string, string]
type Notice = [number, string]
const expected: {
  nativeMethods: Record<string, string[]>
  mustFail: Record<string, Pair[]>
  exactMustFail: Record<string, Pair[]>
  notices?: Record<string, Notice[]>
  clean: string[]
} = JSON.parse(readFileSync(expectedPath, "utf8"))

const wants: Record<string, Pair[]> = { ...expected.mustFail, ...expected.exactMustFail }
for (const [file, methods] of Object.entries(expected.nativeMethods)) {
  wants[file] = [
    ...(wants[file] ?? []),
    ...methods.map((m): Pair => ["no-restricted-properties", `'${m}' is restricted`]),
  ]
}
const notices: Record<string, Notice[]> = expected.notices ?? {}

// Real paths on both sides: a temporary directory under a symlink (macOS
// /var) would otherwise give paths that do not share a prefix.
const root = realpathSync(rootArg)
const eslint = new ESLint({ cwd: root })
const results = await eslint.lintFiles(["src/**/*.ts", "test/**/*.ts", "tools/**/*.ts"])
const linted = new Map(results.map((r) => [relative(root, realpathSync(r.filePath)), r]))
const problems: string[] = []

const listed = [...Object.keys(wants), ...expected.clean]
const duplicates = listed.filter((f, i) => listed.indexOf(f) !== i)
for (const file of Object.keys(expected.exactMustFail)) {
  if (Object.hasOwn(expected.mustFail, file) || Object.hasOwn(expected.nativeMethods, file)) {
    duplicates.push(file)
  }
}
for (const f of duplicates) problems.push(`listed twice in expected.json: ${f}`)
for (const f of linted.keys()) if (!listed.includes(f)) problems.push(`fixture not in expected.json: ${f}`)
for (const f of listed) if (!linted.has(f)) problems.push(`listed but not linted: ${f}`)

for (const [file, pairs] of Object.entries(wants)) {
  const messages = linted.get(file)?.messages ?? []
  if (Object.hasOwn(expected.exactMustFail, file)) {
    const remaining = messages.slice()
    for (const [rule, text] of pairs) {
      const index = remaining.findIndex((m) => m.ruleId === rule && m.message === text && m.severity === 2)
      if (index < 0) {
        problems.push(`${file}: expected ${rule} "${text}" at severity 2, got ${JSON.stringify(messages)}`)
      } else {
        remaining.splice(index, 1)
      }
    }
    for (const m of remaining) {
      problems.push(`${file}: unexpected report ${m.ruleId}: ${m.message} (line ${m.line})`)
    }
    continue
  }
  for (const [rule, text] of pairs) {
    const found = messages.filter((m) => m.ruleId === rule && m.message.includes(text))
    if (found.length === 0) {
      problems.push(`${file}: expected ${rule} "${text}", got ${JSON.stringify(messages.map((m) => `${m.ruleId}: ${m.message}`))}`)
    } else if (!found.some((m) => m.severity === 2)) {
      problems.push(`${file}: ${rule} "${text}" reported at severity ${found.map((m) => m.severity).join(", ")}, expected 2 (error)`)
    } else if (found.filter((m) => m.severity === 2).length < pairs.filter(([r, t]) => r === rule && t === text).length) {
      problems.push(`${file}: expected multiple ${rule} "${text}" reports at severity 2, got ${found.length}`)
    }
  }
}
for (const file of expected.clean) {
  for (const m of linted.get(file)?.messages ?? []) {
    problems.push(`clean control ${file}: ${m.ruleId}: ${m.message} (line ${m.line})`)
  }
}

// Expected notices: each names a must-fail fixture, a line and the whole
// message, and must claim exactly one message with no rule that no other
// expectation claims. Every unclaimed message with no rule fails below.
const claimed = new Set<Linter.LintMessage>()
for (const [file, list] of Object.entries(notices)) {
  if (!Object.hasOwn(wants, file)) {
    problems.push(`notice expected in ${file}, which is not a must-fail fixture in expected.json`)
  }
  // A fatal message is never a notice: no expectation may claim it, so a
  // parse error always fails below, even when its line and text are expected.
  const nullRule = (linted.get(file)?.messages ?? []).filter((m) => m.ruleId === null && m.fatal !== true)
  for (const notice of list) {
    const [line, text] = notice
    if (!Number.isInteger(line) || line < 1 || typeof text !== "string" || text === "") {
      problems.push(`${file}: malformed notice expectation ${JSON.stringify(notice)}, want [line, whole message]`)
      continue
    }
    const where = `${file} line ${line}: expected notice ${JSON.stringify(text)}`
    const matches = nullRule.filter((m) => m.line === line && m.message === text)
    if (matches.length === 0) {
      problems.push(`${where}, but no message matches; messages with no rule: ${JSON.stringify(nullRule.map((m) => `line ${m.line}: ${m.message}`))}`)
    } else if (matches.length > 1) {
      problems.push(`${where} matches ${matches.length} messages, not one`)
    } else if (claimed.has(matches[0]!)) {
      problems.push(`${where} matches a message that another expectation already claims`)
    } else {
      claimed.add(matches[0]!)
    }
  }
}
for (const [file, r] of linted) {
  for (const m of r.messages) {
    if (m.ruleId === "rigor/no-unbounded-recursion") {
      problems.push(`unexpected recursion diagnostic in ${file}: ${m.message}`)
    } else if (m.fatal === true) {
      problems.push(`parse error in ${file}: ${m.message} (line ${m.line})`)
    } else if (m.ruleId === null && !claimed.has(m)) {
      problems.push(`unexpected notice in ${file} line ${m.line}: ${m.message}`)
    }
  }
}

if (problems.length > 0) {
  for (const p of problems) console.error(p)
  process.exit(1)
}
const nMustFail = Object.keys(wants).length
const nPairs = Object.values(wants).reduce((n, ps) => n + ps.length, 0)
const nNotices = Object.values(notices).reduce((n, ns) => n + ns.length, 0)
console.log(`${nMustFail} must-fail fixtures (${nPairs} expected reports, ${nNotices} expected notices), ${expected.clean.length} clean controls`)
