/**
 * A table from (node index, start, end) to a value, kept by node, then
 * start, then end, so every key is an exact array index and no arithmetic
 * on the three can round past the safe integers (design 11.6, item 1;
 * C6). Rows are made on first write; a read of an unwritten entry gives
 * undefined. Private to one oracle invocation.
 */
export interface SpanStore<X> {
  /** The value at the key, or undefined when none was written. */
  readonly get: (node: number, start: number, end: number) => X | undefined
  /** Write the value at the key. */
  readonly set: (node: number, start: number, end: number, value: X) => void
}

/** A fresh, empty store. */
export const spanStore = <X>(): SpanStore<X> => {
  const nodes: Array<Array<Array<X | undefined> | undefined> | undefined> =
    []
  return {
    get: (node, start, end) => nodes[node]?.[start]?.[end],
    set: (node, start, end, value) => {
      const byStart = nodes[node] ?? []
      nodes[node] = byStart
      const byEnd = byStart[start] ?? []
      byStart[start] = byEnd
      byEnd[end] = value
    },
  }
}
