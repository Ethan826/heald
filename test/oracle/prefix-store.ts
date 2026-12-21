/** Exact prefix cells, by node index and offset (design 11.6, C9). */
export interface PrefixStore<T> {
  readonly get: (node: number, offset: number) => T | undefined
  readonly set: (node: number, offset: number, value: T) => void
}

/** An empty prefix table (C9). */
export const prefixStore = <T>(): PrefixStore<T> => {
  const nodes: Array<Array<T | undefined> | undefined> = []
  return {
    get: (node, offset) => nodes[node]?.[offset],
    set: (node, offset, value) => {
      const row = nodes[node] ?? []
      row[offset] = value
      nodes[node] = row
    },
  }
}
