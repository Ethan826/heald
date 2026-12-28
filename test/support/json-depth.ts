/**
 * Check container depth in one pass. Strings and escapes inside them have
 * no effect on depth. The caller checks JSON syntax separately.
 */
export const nestsDeeper = (json: string, limit: number): boolean => {
  let depth = 0
  let inString = false
  let escaped = false
  for (const unit of json) {
    if (inString) {
      if (escaped) escaped = false
      else if (unit === "\\") escaped = true
      else if (unit === '"') inString = false
    } else if (unit === '"') {
      inString = true
    } else if (unit === "[" || unit === "{") {
      depth += 1
      if (depth > limit) return true
    } else if (unit === "]" || unit === "}") {
      depth -= 1
    }
  }
  return false
}
