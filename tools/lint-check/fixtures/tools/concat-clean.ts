export const add = (a: number, b: number): number => a + b
export const equal = (a: string, b: string): boolean => a === b
export const subtract = (a: number, b: number): number => a - b
export const multiply = (a: number, b: number): number => {
  a *= b
  return a
}
