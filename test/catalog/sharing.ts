import { zip } from "../../src/domain/Derived.ts"
import { pure, type Grammar } from "../../src/domain/Grammar.ts"
import { fromList, type Rule } from "../../src/domain/Rules.ts"
import type { CodePoint } from "../../src/format/codePoint.ts"
import type { CodePointClass } from "../../src/format/codePoints.ts"

/** The deepest level of K14b's grammar (design 15.2). */
export const sharingDepth = 20

/** The rule name of level `i` (design 15.2, K14b). */
export const sharingRule = (level: number): string => `A${String(level)}`

/**
 * K14b's grammar (design 15.2): `A0 = pure(0)` and
 * `Ai = zip(ref(Ai-1), ref(Ai-1))` for `i` from 1 to 20, start `A20`.
 * It lowers to 61 nodes, one for `A0` and three for each other level.
 */
export const sharing = () =>
  fromList<CodePoint, CodePointClass, unknown>(ref => {
    const rules: Array<Rule<CodePoint, CodePointClass, unknown>> = [
      [sharingRule(0), pure(0)],
    ]
    for (let level = 1; level <= sharingDepth; level += 1) {
      const below: Grammar<CodePoint, CodePointClass, unknown> =
        ref(sharingRule(level - 1))
      rules.push([sharingRule(level), zip(below, below)])
    }
    return rules
  }, sharingRule(sharingDepth))

/** The grammar's only member, the empty text (design 15.2, K14b). */
export const sharingMembers = [""]

/** Texts outside its language, written by hand. */
export const sharingNonmembers = ["0", "a", "00"]
