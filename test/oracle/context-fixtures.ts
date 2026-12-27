import type { RKind } from "./description.ts"
import {
  alt, grammar, id, pureShape, ref, row, seq, star, term,
} from "./span-support.ts"

const S = id("S")
const N = id("N")
const A = id("A")
const B = id("B")
const C = id("C")
const D = id("D")
const E = id("E")
const R = id("R")
const X = id("X")

const empty = row(N, pureShape)
const dead = row(D, ref(D))
const a = row(A, term("a"))
const b = row(B, term("b"))
const repeated = grammar(S, row(S, seq(R, B)), row(R, star(N)),
  row(N, term("a")), b)
const suffix = grammar(S, row(S, seq(N, E)), empty, row(E, term("a")))
const extended = { ...id("N"), extra: true }

const times = (count: number, tail: ReturnType<typeof id>) =>
  Array.from({ length: count }, (_, index) => row(id("prefix", index),
    seq(A, index + 1 === count ? tail : id("prefix", index + 1))))

const longPrefix = grammar(id("prefix", 0), ...times(13, X),
  row(X, seq(N, R)), row(R, seq(B, C)), a, b, row(C, term("c")), empty)
const lateHole = id("H")
const lateCycleRows = (tail: ReturnType<typeof id>) => [row(S, ref(id("T1"))),
  ...Array.from({ length: 9 }, (_, index) =>
    row(id(`T${String(index + 1)}`), ref(id(`T${String(index + 2)}`)))),
  row(id("T10"), alt(E, R)), row(E, pureShape), row(R, seq(id("T1"), tail)),
]
const lateCycle = grammar(S, ...lateCycleRows(lateHole))

type Fixture = readonly [
  string, ReturnType<typeof grammar>, ReturnType<typeof id>,
  ReadonlyArray<RKind | "end">,
]
export const followCases: ReadonlyArray<Fixture> = [
  ["long prefix before the immediate token", longPrefix, N, ["b"]],
  ["context inherited across a nullable suffix", grammar(S, row(S, seq(X, B)),
    row(X, seq(N, E)), row(N, term("a")), row(E, pureShape), b), N, ["b"]],
  ["unproductive prefix", grammar(S, row(S, seq(D, N)), dead, empty), N, []],
  ["empty class prefix", grammar(S, row(S, seq(E, N)), row(E, term()), empty),
    N, []],
  ["unproductive suffix after the token", grammar(S, row(S, seq(N, R)),
    row(R, seq(B, D)), b, dead, empty), N, []],
  ["empty class after the token", grammar(S, row(S, seq(N, R)),
    row(R, seq(B, E)), b, row(E, term()), empty), N, []],
  ["unproductive marked node", grammar(S, row(S, seq(N, B)), row(N, ref(N)), b),
    N, ["b"]],
  ["two unproductive occurrences", grammar(S, row(S, seq(N, R)),
    row(R, seq(N, B)), row(N, ref(N)), b), N, []],
  ["ordinary productions survive marking", grammar(S, row(S, seq(N, N)),
    row(N, term("a"))), N, ["a", "end"]],
  ["recursive start", grammar(S, row(S, ref(S))), S, ["end"]],
  ["all members of a class", grammar(S, row(S, seq(N, E)), empty,
    row(E, term("a", "b"))), N, ["a", "b"]],
  ["undefined target", grammar(S, row(S, ref(X))), X, ["end"]],
  ["unknown node", grammar(S, row(S, ref(X))), id("Z"), []],
  ["unreachable empty node", grammar(S, row(S, term("a")), empty), N, []],
  ["unreachable empty choice", grammar(S, row(S, term("a")), row(N, alt())),
    N, []],
  ["repetition alone", grammar(S, row(S, star(N)), row(N, term("a"))),
    N, ["a", "end"]],
  ["repetition before a terminal", repeated, N, ["a", "b"]],
  ["marking the entire repetition", repeated, R, ["b"]],
  ["repetition of an unproductive node", grammar(S, row(S, seq(R, B)),
    row(R, star(N)), row(N, ref(N)), b), N, ["b"]],
  ["repetition of an undefined node", grammar(S, row(S, star(X))), X, ["end"]],
  ["more rounds than rows", lateCycle, lateHole, ["end"]],
  ["absent start", grammar(S, row(A, pureShape)), S, ["end"]],
  ["extra fields on a fresh id", suffix, extended, ["a"]],
  ["different path in the same rule", suffix, id("N", 0), []],
]

export {
  S, N, A, B, C, D, E, R, X, a, b, empty, dead, suffix, times, lateCycleRows,
}
