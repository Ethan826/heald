export const concat = (xs: ReadonlyArray<string>): string =>
  xs.reduce((a, b) => a + b, ``)
