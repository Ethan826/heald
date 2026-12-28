import {
  Match, Predicate, Result, Schema, SchemaAST, type SchemaIssue,
} from "effect"
import { nestsDeeper } from "../support/json-depth.ts"

/** The first failing phase of a wire read. UTF-16 offsets can index or slice the original JavaScript string. */
export type LineRefusal =
  | { readonly _tag: "TooDeep" }
  | { readonly _tag: "LoneSurrogate" }
  | { readonly _tag: "InvalidJson" }
  | { readonly _tag: "Shape"; readonly path: ReadonlyArray<PropertyKey> }
  | { readonly _tag: "Noncanonical"; readonly offset: number }

const maxDepth = 200
const loneSurrogate = /[\uD800-\uDFFF]/u
const possibleEscapedSurrogate = /\\u[dD][89a-fA-F]/
const jsonString = /"(?:[^"\\]|\\.)*"/gs

// Inspect the original string tokens after JSON parsing, including any
// duplicate key's previous value that JSON.parse would discard.
const hasEscapedLoneSurrogate = (line: string): boolean => {
  if (!possibleEscapedSurrogate.test(line)) return false
  for (const [token] of line.matchAll(jsonString)) {
    if (!possibleEscapedSurrogate.test(token)) continue
    const value: unknown = JSON.parse(token)
    if (typeof value === "string" && loneSurrogate.test(value)) return true
  }
  return false
}

const parseLine = (line: string): Result.Result<unknown, LineRefusal> => {
  if (nestsDeeper(line, maxDepth)) return Result.fail({ _tag: "TooDeep" })
  if (loneSurrogate.test(line)) return Result.fail({ _tag: "LoneSurrogate" })
  const parsed = Result.try({
    try: () => {
      const value: unknown = JSON.parse(line)
      return { value, lone: hasEscapedLoneSurrogate(line) }
    },
    catch: (): LineRefusal => ({ _tag: "InvalidJson" }),
  })
  return Result.flatMap(parsed, ({ value, lone }) => lone
    ? Result.fail({ _tag: "LoneSurrogate" }) : Result.succeed(value))
}

type Path = ReadonlyArray<PropertyKey>

interface Location {
  readonly path: Path
  readonly recognized: number
}

const field = (value: unknown, key: PropertyKey): unknown => {
  if (typeof key === "number" && Array.isArray(value)) {
    const entries: ReadonlyArray<unknown> = value
    return Object.hasOwn(entries, key) ? entries[key] : undefined
  }
  return Predicate.isObject(value) && Object.hasOwn(value, key)
    ? value[key] : undefined
}

const paths = (
  issue: SchemaIssue.Issue, path: Path, input: unknown,
): ReadonlyArray<Location> =>
  Match.value(issue).pipe(
    Match.tag("Pointer", (point) => paths(point.issue, [...path, ...point.path], input)),
    Match.tag("Filter", "Encoding", (wrapper) => paths(wrapper.issue, path, input)),
    Match.tag("Composite", "AnyOf", (group) => group.issues.length === 0
      ? [{ path, recognized: 0 }]
      : group.issues.flatMap((child) => paths(child, path, input))),
    Match.tag("UnexpectedKey", ({ ast }) => {
      const parent = path.slice(0, -1).reduce(field, input)
      const recognized = SchemaAST.isObjects(ast) && Predicate.isObject(parent)
        ? ast.propertySignatures.filter(({ name }) => Object.hasOwn(parent, name)).length
        : 0
      return [{ path, recognized }]
    }),
    Match.orElse(() => [{ path, recognized: 0 }]),
  )

const present = (input: unknown, path: Path): number => {
  let current = input
  let count = 0
  for (const part of path) {
    current = field(current, part)
    if (current === undefined) break
    count += 1
  }
  return count
}

// Prefer the path that traverses the most of the actual input. For excess
// keys at the same depth, prefer the variant that recognizes its siblings.
const shapePath = (issue: SchemaIssue.Issue, input: unknown): Path =>
  paths(issue, [], input).reduce<Location>((best, location) => {
    const visits = present(input, location.path)
    const prior = present(input, best.path)
    if (visits !== prior) return visits > prior ? location : best
    if (location.recognized !== best.recognized) {
      return location.recognized > best.recognized ? location : best
    }
    return location.path.length > best.path.length ? location : best
  }, { path: [], recognized: 0 }).path

/** Parse and validate a line before comparing it with its canonical spelling. */
export const readLine = <A, B>(
  line: string, schema: (input: unknown) => Schema.Codec<A, unknown>,
  valueOf: (decoded: A) => B, write: (value: B) => string,
): Result.Result<B, LineRefusal> => Result.gen(function*() {
  const input = yield* parseLine(line)
  const decode = Schema.decodeUnknownResult(schema(input), {
    onExcessProperty: "error",
  })
  const decoded = yield* Result.mapError(decode(input), (error): LineRefusal =>
    ({ _tag: "Shape", path: shapePath(error.issue, input) }))
  const value = valueOf(decoded)
  const text = write(value)
  if (text === line) return value
  let offset = 0
  while (offset < line.length && line[offset] === text[offset]) offset += 1
  return yield* Result.fail<LineRefusal>({ _tag: "Noncanonical", offset })
})
