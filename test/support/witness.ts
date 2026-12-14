// The witness of the gate's clean (task T02b, ruling C2).
//
// proofs/check.sh runs the axioms gate on proofs/heald. The vendored gate
// (skills v2.2.0) removes heald's own build, .lake/build, and keeps every
// dependency's; a bare `lake clean` would delete Mathlib's build too. This
// program gives check.sh what it needs to see that on every run:
//
//   --inventory <dir>        prints one JSON line per entry under <dir>,
//                            found without following symbolic links and
//                            sorted by path: the path relative to <dir>,
//                            the type (file, directory or symlink), and for
//                            a file its size and its modification time in
//                            whole nanoseconds, as a decimal string, for a
//                            symlink its target text. Anything else under
//                            <dir> (a socket, a device) fails the run.
//   --compare <before> <after>
//                            compares two inventories and, if they differ,
//                            names each removed, added and changed entry.
//                            Each line must first be one of the three
//                            record shapes --inventory writes, with no
//                            repeated path; any other line fails, so two
//                            equal malformed inventories never pass.
//   --newer <file> <marker>  succeeds only when <file> is a regular file
//                            whose modification time is later than that of
//                            <marker>, a regular file.
//
// Its limit: the inventory compares metadata, so a rewrite that keeps a
// file's size and restores its modification time passes. Hashing the 7.2
// GB of staged packages on every run is out of proportion to the defect
// the witness guards against, a clean that deletes dependency builds.
// Times are whole nanoseconds: a float of milliseconds can round two
// different times to one value (review finding mxnha8iq-a9bb1l:F4).
import { Result } from "effect"
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs"

/** What `lstat` says about a path, or why it could not be read. */
const statOf = (path: string) =>
  Result.try({ try: () => lstatSync(path, { bigint: true }), catch: () => `cannot read ${path}` })

/** One inventory line: a JSON array whose first element is the entry's path. */
interface Line {
  readonly path: string
  readonly type: string
  readonly text: string
}

/**
 * The inventory of every entry under `root`, sorted by path, or every
 * entry that could not be read. `root` itself must be a directory and not
 * a symbolic link. The walk never follows a link, so it ends: each call
 * descends one level into a finite tree.
 */
export const inventoryOf = (root: string): Result.Result<ReadonlyArray<string>, ReadonlyArray<string>> => {
  const lines: Array<Line> = []
  const errors: Array<string> = []
  const visit = (path: string): void => {
    const full = path === "" ? root : `${root}/${path}`
    const stats = statOf(full)
    if (Result.isFailure(stats)) {
      errors.push(stats.failure)
      return
    }
    const entry = stats.success
    if (entry.isSymbolicLink()) {
      if (path === "") {
        errors.push(`${root} is a symbolic link; the inventory needs the directory itself`)
        return
      }
      const target = Result.try({ try: () => readlinkSync(full), catch: () => `cannot read the link ${full}` })
      if (Result.isFailure(target)) errors.push(target.failure)
      else lines.push({ path, type: "symlink", text: JSON.stringify([path, "symlink", target.success]) })
    } else if (entry.isFile()) {
      if (path === "") {
        errors.push(`${root} is a file; the inventory needs a directory`)
        return
      }
      lines.push({
        path,
        type: "file",
        text: JSON.stringify([path, "file", entry.size.toString(), entry.mtimeNs.toString()]),
      })
    } else if (entry.isDirectory()) {
      if (path !== "") lines.push({ path, type: "directory", text: JSON.stringify([path, "directory"]) })
      const names = Result.try({ try: () => readdirSync(full), catch: () => `cannot list ${full}` })
      if (Result.isFailure(names)) errors.push(names.failure)
      else
        names.success.forEach((name) => {
          visit(path === "" ? name : `${path}/${name}`)
        })
    } else {
      errors.push(`${full} is neither a file, a directory nor a symbolic link`)
    }
  }
  visit("")
  if (errors.length > 0) return Result.fail(errors)
  return Result.succeed(
    [...lines].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)).map((line) => line.text),
  )
}

/** Whether a value is a natural number written in decimal, as the inventory writes sizes and nanosecond times. */
const isNatural = (value: unknown): boolean => typeof value === "string" && /^(0|[1-9][0-9]*)$/u.test(value)

/**
 * The entry a parsed line records, when it has one of the three shapes
 * the inventory writes and nothing else: `[path, "file", size, mtime]`
 * with a size and a nanosecond time, each a natural number in decimal,
 * `[path, "directory"]`, or `[path, "symlink", target]` with a string
 * target; the path is a nonempty string. Anything else (a missing or
 * extra element, a numeric target, another type) has none.
 */
const recordOf = (value: unknown, text: string): Line | undefined => {
  if (!Array.isArray(value)) return undefined
  const fields: ReadonlyArray<unknown> = value
  const [path, type, third, fourth] = fields
  if (typeof path !== "string" || path === "") return undefined
  const shaped =
    (type === "file" && value.length === 4 && isNatural(third) && isNatural(fourth)) ||
    (type === "directory" && value.length === 2) ||
    (type === "symlink" && value.length === 3 && typeof third === "string")
  return shaped ? { path, type, text } : undefined
}

/** The entries of an inventory's text, keyed by path, or why a line cannot be read. */
const entriesOfText = (text: string, label: string): Result.Result<ReadonlyMap<string, Line>, string> => {
  if (text !== "" && !text.endsWith("\n")) return Result.fail(`${label}: it does not end with a newline`)
  const entries = new Map<string, Line>()
  const bad = text
    .split("\n")
    .slice(0, -1)
    .find((text) => {
      const parsed = Result.try({ try: (): unknown => JSON.parse(text), catch: () => undefined })
      const record = Result.isSuccess(parsed) ? recordOf(parsed.success, text) : undefined
      if (record === undefined || entries.has(record.path)) return true
      entries.set(record.path, record)
      return false
    })
  return bad === undefined
    ? Result.succeed(entries)
    : Result.fail(`${label}: a line that is not a file, directory or symlink record of the permitted shape, or repeats a path: ${bad.slice(0, 120)}`)
}

/** Every difference between two inventories: each removed, added and changed entry, by path. */
export const compareInventories = (before: string, after: string): ReadonlyArray<string> => {
  const old = entriesOfText(before, "the inventory before the gate")
  const now = entriesOfText(after, "the inventory after the gate")
  if (Result.isFailure(old) || Result.isFailure(now)) {
    return [...(Result.isFailure(old) ? [old.failure] : []), ...(Result.isFailure(now) ? [now.failure] : [])]
  }
  const removed = [...old.success.values()]
    .filter((line) => !now.success.has(line.path))
    .map((line) => `removed ${line.type} ${line.path}`)
  const added = [...now.success.values()]
    .filter((line) => !old.success.has(line.path))
    .map((line) => `added ${line.type} ${line.path}`)
  const changed = [...old.success.values()].flatMap((line) => {
    const other = now.success.get(line.path)
    return other === undefined || other.text === line.text ? [] : [`changed ${line.path}: ${line.text} became ${other.text}`]
  })
  return [...removed, ...added, ...changed]
}

/** Whether `file` is a regular file modified after `marker`, or why not. */
export const newerThan = (file: string, marker: string): Result.Result<void, string> => {
  const stats = statOf(file)
  const mark = statOf(marker)
  if (Result.isFailure(mark) || !mark.success.isFile()) return Result.fail(`the marker ${marker} is not a regular file`)
  if (Result.isFailure(stats)) return Result.fail(`${file} is missing`)
  if (!stats.success.isFile()) return Result.fail(`${file} is not a regular file`)
  return stats.success.mtimeNs > mark.success.mtimeNs
    ? Result.succeed(undefined)
    : Result.fail(`${file} is not newer than the marker written before the gate`)
}

/** Reads a whole file as text, or why it cannot be read. */
const readAll = (path: string): Result.Result<string, string> =>
  Result.try({ try: () => readFileSync(path, "utf8"), catch: () => `cannot read ${path}` })

if (import.meta.main) {
  const [flag, first = "", second = ""] = process.argv.slice(2)
  const fail = (problems: ReadonlyArray<string>): void => {
    process.stderr.write(`witness: ${problems.join("\nwitness: ")}\n`)
    process.exitCode = 1
  }
  if (flag === "--inventory") {
    const inventory = inventoryOf(first)
    if (Result.isSuccess(inventory)) process.stdout.write(inventory.success.map((line) => `${line}\n`).join(""))
    else fail(inventory.failure)
  } else if (flag === "--compare") {
    const before = readAll(first)
    const after = readAll(second)
    if (Result.isFailure(before) || Result.isFailure(after)) {
      fail([...(Result.isFailure(before) ? [before.failure] : []), ...(Result.isFailure(after) ? [after.failure] : [])])
    } else {
      const differences = compareInventories(before.success, after.success)
      if (differences.length > 0) fail(differences)
    }
  } else if (flag === "--newer") {
    const newer = newerThan(first, second)
    if (Result.isFailure(newer)) fail([newer.failure])
  } else {
    fail(["usage: witness.ts --inventory <dir> | --compare <before> <after> | --newer <file> <marker>"])
  }
}
