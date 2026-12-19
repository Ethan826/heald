import { Result } from "effect"
import { zip } from "../../src/domain/Derived.ts"
import { oneOf, pure } from "../../src/domain/Grammar.ts"
import { fromList } from "../../src/domain/Rules.ts"
import { char } from "../../src/format/chars.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"

/** Design 14.2, with its two rules in the published order. */
export const recursive = () => Result.gen(function*() {
  const opening = yield* char("(")
  const closing = yield* char(")")
  const atom = yield* char("x")
  return fromList<CodePoint, CodePointClass, unknown>(ref => [
    ["S", oneOf<CodePoint, CodePointClass, unknown>(
      zip(opening, zip(ref("L"), closing)), atom,
    )],
    ["L", oneOf<CodePoint, CodePointClass, unknown>(
      zip(ref("S"), ref("L")), pure([]),
    )],
  ], "S")
})

export const recursiveMembers = [
  { text: "x", value: 120 },
  { text: "()", value: [40, [[], 41]] },
  { text: "(x)", value: [40, [[120, []], 41]] },
  { text: "(xx)", value: [40, [[120, [120, []]], 41]] },
]
export const recursiveNonmembers = ["", "xx", "(()"]
