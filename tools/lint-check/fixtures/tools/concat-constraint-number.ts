export const add = <T extends number>(a: T, b: number): readonly [T, number] => [a, a + b]
