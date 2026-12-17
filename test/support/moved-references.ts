import { Option } from "effect"
import { vi } from "vitest"
import { as } from "../../src/domain/Derived.ts"
import { map, pure, terminal } from "../../src/domain/Grammar.ts"
import { define } from "../../src/domain/Rules.ts"
import type { TestGrammar } from "./rules.ts"
import type { KindClass, Token } from "./source.ts"

interface Results { x: number; y: number }
const destination = define<Token, KindClass, { start: number; x: number }>()
const otherBody = as(terminal<Token, KindClass>(["a"]), 1)

/** The source and both destinations in K18, design 5.2 and 15.2. */
export const movedReferences = () => {
  const keep = vi.fn((reference: TestGrammar<number>) => reference)
  const originalBody = pure(0)
  const original = define<Token, KindClass, Results>()((rules) => ({
    x: originalBody, y: map(keep(rules.ref("x")), (value) => value + 1),
  }), "y")
  return Option.map(Option.all({
    bare: Option.map(Option.fromNullishOr(keep.mock.lastCall), ([ref]) => ref),
    mapped: original.root(),
  }), ({ bare, mapped }) => ({
    original, originalBody, otherBody,
    bare: destination(() => ({ start: bare, x: otherBody }), "start"),
    mapped: destination(() => ({ start: mapped, x: otherBody }), "start"),
  }))
}
