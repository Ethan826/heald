import { id } from "./expected.ts"

/** The FIRST and FOLLOW rows of the recursive catalog grammar. */
export const recursiveLookaheads = [
  [id("S"), "(x", "(x)", true],
  [id("S", 0), "(", "(x)", true],
  [id("S", 0, 0), "(", "(x)", false],
  [id("S", 0, 1), "(x)", "(x)", true],
  [id("S", 0, 1, 0), "(x", ")", false],
  [id("S", 0, 1, 1), ")", "(x)", true],
  [id("S", 1), "x", "(x)", true],
  [id("L"), "(x", ")", false],
  [id("L", 0), "(x", ")", false],
  [id("L", 0, 0), "(x", "(x)", false],
  [id("L", 0, 1), "(x", ")", false],
  [id("L", 1), "", ")", false],
] as const
