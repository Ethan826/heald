export const index = (xs: ReadonlyArray<string>): Readonly<Record<string, string>> =>
  xs.reduce<Readonly<Record<string, string>>>((a, b) => ({ ...a, [b]: b }), {})
