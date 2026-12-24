export const copy = (xs: ReadonlyArray<number>): ReadonlyArray<number> =>
  xs.reduce<ReadonlyArray<number>>((a, b) => [...a, b], [])
