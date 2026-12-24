export const concat = (xs: ReadonlyArray<string>): string =>
  xs.reduceRight((a, b) => a + b, "")
