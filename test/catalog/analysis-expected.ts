import type { Table } from "../../src/domain/Checked.ts"
import { id } from "./expected.ts"

export const recursiveAnswers = [
  [id("S"), false], [id("S", 0), false], [id("S", 0, 0), false],
  [id("S", 0, 1), false], [id("S", 0, 1, 0), true],
  [id("S", 0, 1, 1), false], [id("S", 1), false],
  [id("L"), true], [id("L", 0), false], [id("L", 0, 0), false],
  [id("L", 0, 1), true], [id("L", 1), true],
] satisfies Table<boolean>

export const tailAnswers = [
  [id("S"), false], [id("S", 0), false], [id("S", 1), true],
  [id("R"), true], [id("R", 0), true], [id("R", 1), false],
] satisfies Table<boolean>
