export const product = (xs: ReadonlyArray<number>): number =>
  xs.reduce((a, b) => a * b, 1)
