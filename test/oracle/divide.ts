import { countStep } from "./work.ts"

/**
 * Visit each division of `[start, end)` into `count` consecutive spans,
 * empty spans allowed, in ascending order of its boundaries, where
 * `child(place, a, b)` gives a child for symbol `place` over `[a, b)`
 * (design 11.6, item 1). `visit` receives the children, in a buffer it
 * must copy to keep, and returns whether to go on. With no symbols the
 * only division is of the empty span.
 *
 * Depth-first, on explicit arrays. Every step either advances the
 * candidate end at the current depth, at most `end - start + 1` times
 * per entry, or returns to the depth before, so the search visits a
 * finite tree of depth `count` and branching `end - start + 1`.
 */
export const divide = <X>(
  count: number, start: number, end: number,
  child: (place: number, a: number, b: number) => X | undefined,
  visit: (children: ReadonlyArray<X>) => boolean,
): void => {
  if (count === 0) {
    if (start === end) visit([])
    return
  }
  const bounds: Array<number> = [start]
  const next: Array<number> = [count === 1 ? end : start]
  const picked: Array<X> = []
  let depth = 0
  while (depth >= 0) {
    countStep()
    const from = bounds[depth] ?? end
    const candidate = next[depth] ?? end + 1
    if (candidate > end) {
      depth -= 1
      continue
    }
    next[depth] = candidate + 1
    const found = child(depth, from, candidate)
    if (found === undefined) continue
    picked[depth] = found
    if (depth === count - 1) {
      if (!visit(picked)) return
      continue
    }
    depth += 1
    bounds[depth] = candidate
    next[depth] = depth === count - 1 ? end : candidate
  }
}
