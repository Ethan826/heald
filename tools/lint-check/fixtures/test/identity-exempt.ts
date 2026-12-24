export const text = ""
export const values: ReadonlyArray<number> = []
export const total = (xs: ReadonlyArray<number>): number => xs.reduce((a, b) => a + b, 0)
