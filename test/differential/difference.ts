import { Predicate, Result } from "effect"

interface Pair {
  readonly path: string
  readonly expected: unknown
  readonly actual: unknown
}

const parse = (line: string) => Result.try({
  try: (): unknown => JSON.parse(line),
  catch: () => "invalid JSON",
})

const firstIndex = (expected: string, actual: string): number => {
  let index = 0
  while (index < expected.length && expected[index] === actual[index]) index += 1
  return index
}

const children = ({ path, expected, actual }: Pair): ReadonlyArray<Pair> | undefined => {
  if (Array.isArray(expected) && Array.isArray(actual)) {
    const left: ReadonlyArray<unknown> = expected
    const right: ReadonlyArray<unknown> = actual
    return Array.from({ length: Math.max(left.length, right.length) }, (_, index) => ({
      path: `${path}[${String(index)}]`,
      expected: left[index],
      actual: right[index],
    }))
  }
  if (Array.isArray(expected) || Array.isArray(actual) ||
      !Predicate.isObject(expected) || !Predicate.isObject(actual)) return undefined
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
  return keys.map((key) => ({
    path: `${path}.${key}`,
    expected: Object.hasOwn(expected, key) ? expected[key] : undefined,
    actual: Object.hasOwn(actual, key) ? actual[key] : undefined,
  }))
}

// The work list handles result trees deeper than the input validator permits.
const firstField = (expected: unknown, actual: unknown): string | undefined => {
  const work: Array<Pair> = [{ path: "$", expected, actual }]
  let pair = work.pop()
  while (pair !== undefined) {
    if (pair.expected !== pair.actual) {
      const fields = children(pair)
      if (fields === undefined) return pair.path
      for (const field of [...fields].reverse()) work.push(field)
    }
    pair = work.pop()
  }
  return undefined
}

/** Report the first semantic difference, or a UTF-16 index for a text-only difference. */
export const difference = (expected: string, actual: string): string => {
  const left = parse(expected)
  const right = parse(actual)
  const field = Result.isSuccess(left) && Result.isSuccess(right)
    ? firstField(left.success, right.success) : undefined
  return field === undefined ? `index ${String(firstIndex(expected, actual))}` : `field ${field}`
}
