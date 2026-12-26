import { Match } from "effect"
import type { Lowered, NodeId, Shape } from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import type { SpanQuery } from "./derive.ts"
import { cellsOf, nodeIndex } from "./node-key.ts"
import { countStep } from "./work.ts"

/** The bounded top-down derivation search of O1 (design 15.2). */
export interface SpanSearch {
  /** Whether the node derives the span, under O1's limit `L · (m + 1)`. */
  readonly derives: (query: SpanQuery) => boolean
  /**
   * Whether some derivation of the span has height at most `height`,
   * counted in lowered node occurrences along a path. Height zero permits
   * no node; a terminal, pure or repetition stop needs one.
   */
  readonly withinHeight: (query: SpanQuery, height: Natural) => boolean
}

// One way to derive a span: the child goals `[node, start, end, ...]`
// that must all hold at one less height. An empty way holds at once.
type Way = ReadonlyArray<number>

// The ways one row offers over `[i, j)`, appended to `out`.
type Offer = (i: number, j: number, out: Array<Way>) => void

// One defined node over one span: its ways, which do not depend on height,
// and its completed answers by height.
interface Goal {
  readonly ways: ReadonlyArray<Way>
  readonly answers: Map<number, boolean>
}

interface Frame {
  readonly goal: Goal
  readonly height: number
  way: number
  part: number
}

/**
 * Search derivations top-down over the lowered rows themselves, every row
 * with a matching id taking part (design 15.2, O1; C2, C5). Each shape is
 * read from `lowered.nodes` directly: a terminal matches one admitted
 * token; pure the empty span; map, label and reference their child or
 * target over the same span; a choice each child; a sequence each
 * division; a repetition its stop or each division into child then
 * itself. Every child goal gets one less height.
 *
 * `derives` uses O1's limit `H = L · (m + 1)` for `L` rows, repeated ids
 * included, and `m` tokens; a derivation with the fewest nodes repeats
 * no pair (node, span) on a path, so the limit is conclusive.
 *
 * The search runs on an explicit stack of frames, each trying its ways
 * in order; a child goal at height `h - 1` is pushed only when not yet
 * memoized, and a frame returns once a way holds or none is left. Heights
 * strictly decrease from parent to child, so the stack never exceeds the
 * height and the search tree is finite.
 *
 * Cost, for `R` rows (empty choices included), `P` productions, `m`
 * tokens, `S` spans, `B` node and span facts and height bound `H`:
 * - Setup copies the input, indexes the `R` ids and builds one offer per
 *   row, looking up every child or target id, each alternative of a
 *   choice included: `O(m + R + P)` lookups, each one map read per path
 *   element of its id.
 * - Goals are kept by node, then start, then end, so every key is exact.
 *   At most `B` goals exist; making one calls every row of its node once,
 *   empty choices too, for `R · S` row calls in all, even when `P = 0`.
 * - A goal keeps its ways: a production over `[i, j)` gives at most
 *   `j - i + 1` ways of at most six numbers, so all goals together hold
 *   `O(P · S · (m + 1))` ways, retained for the oracle's lifetime.
 * - Each goal keeps one completed answer per height, so at most
 *   `(H + 1) · B` answers in all. An absent node or span gets no goal.
 * - A frame is opened only for a (goal, height) with no answer yet, and
 *   heights strictly decrease along the stack, so each pair is opened at
 *   most once: at most `(H + 1) · B` frames, each opened, answered and
 *   popped in constant time. This term remains when `P = 0`, as for an
 *   empty choice queried at many heights.
 * - Across those frames each way's parts are checked once, for
 *   `O((H + 1) · P · S · (m + 1))` checks.
 * - In all, `O(m + R + P + R · S + (H + 1) · (B + P · S · (m + 1)))`
 *   steps, with lookup and membership costs on top.
 * - The stack holds at most `H` frames of constant size.
 */
export const search = <T, C>(
  algebra: TerminalAlgebra<T, C>,
  lowered: Lowered<C>,
  input: ReadonlyArray<T>,
): SpanSearch => {
  const cells = cellsOf(input)
  const width = cells.length + 1
  const indexOf = nodeIndex()
  for (const { id } of lowered.nodes) indexOf.add(id)
  const goal = (node: NodeId) => indexOf.get(node) ?? -1
  const offer = (self: number, shape: Shape<C>): Offer =>
    Match.valueTags(shape, {
      Term: ({ terminalClass }): Offer => (i, j, out) => {
        const token = cells[i]
        if (j === i + 1 && token !== undefined
          && algebra.member(terminalClass, token.token)) out.push([])
      },
      Pure: (): Offer => (i, j, out) => { if (i === j) out.push([]) },
      Map: ({ child }) => unary(goal(child)),
      Label: ({ child }) => unary(goal(child)),
      Ref: ({ target }) => unary(goal(target)),
      Alt: ({ children }): Offer => {
        const goals = children.map(goal).filter((node) => node >= 0)
        return (i, j, out) => {
          for (const node of goals) out.push([node, i, j])
        }
      },
      Seq: ({ left, right }) => binary(goal(left), goal(right), false),
      Star: ({ child }) => binary(goal(child), self, true),
    })
  const offers: Array<Array<Offer>> =
    Array.from({ length: indexOf.size() }, () => [])
  for (const { id, shape } of lowered.nodes) {
    const self = goal(id)
    offers[self]?.push(offer(self, shape))
  }
  // Goals by node, then start, then end: each key is an exact index, with
  // no arithmetic that could round (F1). A goal is made on first use.
  const goals: Array<Array<Array<Goal | undefined> | undefined>> = []
  const goalOf = (node: number, i: number, j: number): Goal => {
    const byStart = goals[node] ?? []
    goals[node] = byStart
    const byEnd = byStart[i] ?? []
    byStart[i] = byEnd
    const known = byEnd[j]
    if (known !== undefined) return known
    const ways: Array<Way> = []
    for (const make of offers[node] ?? []) make(i, j, ways)
    const made: Goal = { ways, answers: new Map() }
    byEnd[j] = made
    return made
  }
  const solve = (start: Goal, height: number) => {
    const stack: Array<Frame> = []
    const open = (goal: Goal, h: number) => {
      stack.push({ goal, height: h, way: 0, part: 0 })
    }
    open(start, height)
    let answer = false
    while (stack.length > 0) {
      countStep()
      const frame = stack[stack.length - 1]
      if (frame === undefined) break
      const way = frame.goal.ways[frame.way]
      if (way === undefined || frame.part >= way.length) {
        answer = way !== undefined
        frame.goal.answers.set(frame.height, answer)
        stack.pop()
        const parent = stack[stack.length - 1]
        if (parent !== undefined) advance(parent, answer)
        continue
      }
      const goalNode = way[frame.part] ?? -1
      const a = way[frame.part + 1] ?? -1
      const b = way[frame.part + 2] ?? -1
      const below = frame.height - 1
      if (below === 0) {
        advance(frame, false)
        continue
      }
      const child = goalOf(goalNode, a, b)
      const known = child.answers.get(below)
      if (known === undefined) open(child, below)
      else advance(frame, known)
    }
    return answer
  }
  // The height is an ordinary count here; it is never returned (C6).
  const decide = (query: SpanQuery, height: number) => {
    const node = indexOf.get(query.node)
    const { start, end } = query
    const valid = Number.isSafeInteger(start) && Number.isSafeInteger(end)
      && start >= 0 && start <= end && end < width
    if (node === undefined || !valid || height <= 0) return false
    const goal = goalOf(node, start, end)
    return goal.answers.get(height) ?? solve(goal, height)
  }
  const limit = lowered.nodes.length * width
  return Object.freeze({
    withinHeight: (query: SpanQuery, height: Natural) =>
      decide(query, height),
    derives: (query: SpanQuery) => decide(query, limit),
  })
}

// A satisfied goal moves to the way's next goal; a failed one to the
// next way.
const advance = (frame: Frame, holds: boolean) => {
  if (holds) {
    frame.part += 3
  } else {
    frame.way += 1
    frame.part = 0
  }
}

// A unary shape offers its one child over the same span, if defined.
const unary = (child: number): Offer => (i, j, out) => {
  if (child >= 0) out.push([child, i, j])
}

// A sequence, or a repetition's repeat, offers each division into its
// first symbol then its second; a repetition also offers its stop.
const binary = (first: number, second: number, stop: boolean): Offer =>
  (i, j, out) => {
    if (stop && i === j) out.push([])
    if (first < 0 || second < 0) return
    for (let k = i; k <= j; k += 1) {
      countStep()
      out.push([first, i, k, second, k, j])
    }
  }
