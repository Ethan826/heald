import { Result } from "effect"
import { between, many1, sepBy } from "../../src/domain/Derived.ts"
import { map } from "../../src/domain/Grammar.ts"
import { define } from "../../src/domain/Rules.ts"
import { asciiDigit, char } from "../../src/format/chars.ts"
import { ascii, type CodePoint } from "../../src/format/codePoint.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"

const digitsToNumber = (digits: ReadonlyArray<CodePoint>): number =>
  digits.reduce((value, digit) => value * 10 + digit - ascii.digitZero, 0)

/** Design 5.2, a record with heterogeneous rule result types. */
export const numbers = () => Result.gen(function*() {
  const opening = yield* char("[")
  const closing = yield* char("]")
  const separator = yield* char(",")
  return define<CodePoint, CodePointClass, {
    num: number; list: ReadonlyArray<number>
  }>()(rules => ({
    num: map(many1(asciiDigit), digitsToNumber),
    list: between(opening, closing, sepBy(rules.ref("num"), separator)),
  }), "list")
})

export const numbersMembers = [
  { text: "[]", value: [] },
  { text: "[1]", value: [1] },
  { text: "[1,23]", value: [1, 23] },
]
export const numbersNonmembers = ["[1,]", "[x]"]
