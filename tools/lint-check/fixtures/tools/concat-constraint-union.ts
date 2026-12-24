export const join = <T extends string | number>(a: T, b: any): readonly [T, unknown] => [a, a + b]
