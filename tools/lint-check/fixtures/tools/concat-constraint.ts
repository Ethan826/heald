export const join = <T extends string>(a: T, b: number): readonly [T, string] => [a, a + b]
