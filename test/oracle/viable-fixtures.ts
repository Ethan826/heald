import { Option } from "effect"
import { assert, expect } from "vitest"
import type { Lowered, NodeId } from "../../src/domain/Lowered.ts"
import { zero } from "../../src/domain/Natural.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { natural } from "../catalog/expected.ts"
import { derive } from "./derive.ts"
import type { RKind, Token } from "./description.ts"
import {
  algebra, alt, grammar, id, pureShape, ref, row, star, term, seq, word, q,
} from "./span-support.ts"
import { productivity, viability } from "./viable.ts"
import { wordsThrough } from "./inputs.ts"

/** The alphabet of the hand-written separating grammars (C7). */
export type Fixture = Lowered<KindClass<RKind>>

/** Start node of most C7 fixtures. */
export const S = id("S")
/** First auxiliary nonterminal of C7 fixtures. */
export const A = id("A")
/** Second auxiliary nonterminal of C7 fixtures. */
export const B = id("B")
/** Third auxiliary nonterminal of C7 fixtures. */
export const C = id("C")
/** Auxiliary nonterminal used for cycles and doubling (C7). */
export const D = id("D")
/** The node for the terminal a (C7). */
export const a = id("a")
/** The node for the terminal b (C7). */
export const b = id("b")
/** The node for the terminal c (C7). */
export const c = id("c")
/** A node for an empty derivation in C7 fixtures. */
export const epsilon = id("epsilon")

/** S derives abc, the O2 separator (design 11.6). */
export const abc = grammar(S, row(S, seq(a, B)), row(B, seq(b, c)),
  row(a, term("a")), row(b, term("b")), row(c, term("c")))

/** S derives sixteen a tokens, beyond the O3 enumeration (C10). */
export const long = grammar(S, row(a, term("a")), row(A, seq(a, a)),
  row(B, seq(A, A)), row(C, seq(B, B)), row(S, seq(C, C)))

/** Separating grammars and their finite alphabets for O3 (C7 and C10). */
export const separators: ReadonlyArray<
  readonly [string, Fixture, string]
> = [
  ["abc", abc, "abc"],
  ["sixteen a tokens", long, "a"],
  ["terminal-leading dead cycle", grammar(S, row(S, seq(a, D)),
    row(D, seq(b, D)), row(a, term("a")), row(b, term("b"))), "ab"],
  ["self cycle", grammar(S, row(S, ref(S))), "ab"],
  ["cycle first", grammar(S, row(S, alt(S, a)), row(a, term("a"))), "ab"],
  ["exit first", grammar(S, row(S, alt(a, S)), row(a, term("a"))), "ab"],
  ["left recursion", grammar(S, row(S, alt(A, epsilon)), row(A, seq(S, a)),
    row(a, term("a")), row(epsilon, pureShape)), "ab"],
  ["nullable star", grammar(S, row(S, star(epsilon)),
    row(epsilon, pureShape)), "ab"],
  ["late shortening", grammar(S, row(S, alt(C, A)), row(C, seq(a, b)),
    row(A, ref(B)), row(B, ref(epsilon)), row(epsilon, pureShape),
    row(a, term("a")), row(b, term("b"))), "ab"],
  ["eight a tokens", grammar(D, row(a, term("a")), row(A, seq(a, a)),
    row(B, seq(A, A)), row(D, seq(B, B))), "ab"],
  ["nullable first", grammar(S, row(S, seq(A, b)),
    row(A, alt(epsilon, a)), row(epsilon, pureShape),
    row(a, term("a")), row(b, term("b"))), "ab"],
  ["longer span", grammar(S, row(S, seq(A, c)), row(A, alt(a, B)),
    row(B, seq(a, b)), row(a, term("a")), row(b, term("b")),
    row(c, term("c"))), "abc"],
  ["dead suffix", grammar(S, row(S, alt(B, b)), row(B, seq(a, D)),
    row(a, term("a")), row(b, term("b")), row(D, ref(D))), "ab"],
  ["optional suffix", grammar(S, row(S, seq(a, A)),
    row(A, alt(epsilon, b)), row(a, term("a")), row(b, term("b")),
    row(epsilon, pureShape)), "ab"],
  ["missing node", grammar(S, row(S, ref(id("missing")))), "ab"],
  ["missing with exit", grammar(S, row(S, alt(id("missing"), epsilon)),
    row(epsilon, pureShape)), "ab"],
  ["empty choice", grammar(S, row(S, alt())), "ab"],
  ["empty class", grammar(S, row(S, term())), "ab"],
  ["pure", grammar(S, row(S, pureShape)), "ab"],
  ["equal length alternatives", grammar(S, row(S, alt(b, a)),
    row(a, term("a")), row(b, term("b"))), "ab"],
  ["early continuation", grammar(S, row(S, alt(B, A)),
    row(A, seq(a, b)), row(B, ref(C)), row(C, ref(a)),
    row(a, term("a")), row(b, term("b"))), "ab"],
  ["unreachable paths", grammar(S, row(S, pureShape),
    row(id("S", 0), term("a")), row(id("S", 1), term("b"))), "ab"],
  ["absent start", grammar(S, row(A, pureShape)), "ab"],
  ["empty grammar", grammar(S), "ab"],
]

/** Read a positive answer and verify its actual span (C7). */
export const accepted = (
  source: Fixture, node: NodeId, prefix: ReadonlyArray<Token<RKind>>,
  answer: Option.Option<ReadonlyArray<Token<RKind>>>,
): ReadonlyArray<Token<RKind>> => {
  assert(Option.isSome(answer))
  const input = [...prefix, ...answer.value]
  expect(derive(algebra, source, input).has(q(node, 0, input.length)))
    .toBe(true)
  expect(Object.isFrozen(answer.value)).toBe(true)
  return answer.value
}

/** Check the shortest length against all shorter words (C7). */
export const shortest = (
  source: Fixture, node: NodeId, expected: string,
  alphabet = word("ab"),
): void => {
  const answer = productivity(source, algebra).node(node)
  expect(accepted(source, node, [], answer)).toEqual(word(expected))
  for (const input of wordsThrough(alphabet, natural(expected.length))) {
    if (input.length >= expected.length) continue
    expect(derive(algebra, source, input).has(q(node, 0, input.length)))
      .toBe(false)
  }
}

/** Check a start prefix against an expected continuation or absence (C4). */
export const continuation = (
  source: Fixture, text: string, expected: string | undefined,
): void => {
  const prefix = word(text)
  const answer = viability(source, algebra, prefix)
    .node({ node: source.start, offset: zero })
  if (expected === undefined) {
    expect(answer).toEqual(Option.none())
    return
  }
  expect(accepted(source, source.start, prefix, answer))
    .toEqual(word(expected))
}
