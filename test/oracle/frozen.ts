import { Predicate } from "effect"

/** Check every owned container, visiting shared objects once (design 5.6). */
export const frozenTree = (root: unknown): boolean => {
  const pending: Array<unknown> = [root]
  const visited = new Set<object>()
  for (const value of pending) {
    if (!Predicate.isObjectOrArray(value) || visited.has(value)) continue
    visited.add(value)
    if (!Object.isFrozen(value)) return false
    for (const child of Object.values<unknown>(value)) pending.push(child)
  }
  return true
}
