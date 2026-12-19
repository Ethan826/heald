import { expect, it } from "vitest"
import { succ, zero } from "../../src/domain/Natural.ts"
import { wordsThrough } from "./inputs.ts"

const two = succ(succ(zero))

it("includes epsilon at zero and over the empty alphabet", () => {
  expect(wordsThrough(["a"], zero)).toEqual([[]])
  expect(wordsThrough([], two)).toEqual([[]])
  expect(wordsThrough(["a"], two)).toEqual([[], ["a"], ["a", "a"]])
})

it("enumerates ordered words at each length and freezes its copies", () => {
  const alphabet = ["a", "b"]
  const words = wordsThrough(alphabet, two)
  expect(words).toEqual([
    [], ["a"], ["b"], ["a", "a"], ["a", "b"], ["b", "a"], ["b", "b"],
  ])
  expect(Object.isFrozen(words)).toBe(true)
  expect(words.every(Object.isFrozen)).toBe(true)
  expect(Reflect.set(alphabet, 0, "c")).toBe(true)
})
