import { Result } from "effect"
import { zipRight } from "../../src/domain/Derived.ts"
import { oneOf, pure, type TermNode } from "../../src/domain/Grammar.ts"
import { fromList } from "../../src/domain/Rules.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"
import { classOf } from "./expected.ts"

/** Examples.lean gAR, retaining its constant terminal action. */
export const optionalTail = () => Result.gen(function*() {
  const a = yield* char("a")
  const b: TermNode<CodePoint, CodePointClass, number> = Object.freeze({
    _tag: "Term", terminalClass: classOf("b"), value: () => 2,
  })
  return fromList<CodePoint, CodePointClass, number>(ref => [
    ["S", zipRight(a, ref("R"))],
    ["R", oneOf(pure(1), b)],
  ], "S")
})

export const tailMembers = [{ text: "a", value: 1 }, { text: "ab", value: 2 }]
export const tailNonmembers = ["", "b", "abb"]
