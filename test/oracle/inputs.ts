import type { Natural } from "../../src/domain/Natural.ts"

/** Ordered words through the bound, including epsilon (design 11.5). */
export const wordsThrough = <T>(
  alphabet: ReadonlyArray<T>, maximumLength: Natural,
): ReadonlyArray<ReadonlyArray<T>> => {
  const empty: ReadonlyArray<T> = Object.freeze([])
  const words = [empty]
  let previous = [empty]
  for (let length = 0; length < maximumLength; length += 1) {
    const next = previous.flatMap((word) =>
      alphabet.map((symbol) => Object.freeze([...word, symbol])))
    if (next.length === 0) break
    for (const word of next) words.push(word)
    previous = next
  }
  return Object.freeze(words)
}
