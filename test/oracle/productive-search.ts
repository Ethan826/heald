import { Match, Option } from "effect"
import {
  productions, type Lowered, type NodeId, type ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import {
  enumerate, succ, zero, type Natural,
} from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { nodeIndex } from "./node-key.ts"
import { countStep } from "./work.ts"

type Choice = ReadonlyArray<number>

interface Goal {
  readonly choices: ReadonlyArray<Choice>
  readonly answers: Map<Natural, boolean>
}

interface Frame {
  readonly goal: Goal
  readonly height: Natural
  choice: Natural
  child: Natural
}

/** Bounded top-down tree existence through L levels (design 6.5). */
export const productiveSearch = <T, C>(
  grammar: Lowered<C>, algebra: TerminalAlgebra<T, C>,
): ((node: NodeId) => boolean) => {
  const index = nodeIndex()
  for (const { id } of grammar.nodes) index.add(id)
  const choices: Array<Array<Choice>> = grammar.nodes.map(() => [])
  const child = (symbol: ProductionSymbol<C>): Choice | undefined =>
    Match.valueTags(symbol, {
      Class: ({ terminalClass }) =>
        Option.isSome(algebra.witness(terminalClass)) ? [] : undefined,
      Node: ({ node }) => {
        const at = index.get(node)
        return at === undefined ? undefined : [at]
      },
    })
  for (const rule of productions(grammar)) {
    const at = index.get(rule.node)
    if (at === undefined) continue
    const parts = rule.rhs.map(child)
    if (parts.every((part) => part !== undefined)) {
      choices[at]?.push(parts.flat())
    }
  }
  const goals: ReadonlyArray<Goal> = choices.map((ways) =>
    ({ choices: ways, answers: new Map() }))
  const levels = enumerate(grammar.nodes).map(([, height]) => height)
  let limit = zero
  for (const height of levels) limit = succ(height)
  return (node) => {
    const at = index.get(node)
    const goal = at === undefined ? undefined : goals[at]
    if (goal === undefined) return false
    return solve(goal, limit, goals, levels)
  }
}

/** Advance to the next child on success or the next choice on failure. */
const advance = (frame: Frame, holds: boolean): void => {
  if (holds) frame.child = succ(frame.child)
  else {
    frame.choice = succ(frame.choice)
    frame.child = zero
  }
}

/** Depth-first search, with a strictly lower height for every child. */
const solve = (
  root: Goal, height: Natural, goals: ReadonlyArray<Goal>,
  levels: ReadonlyArray<Natural>,
): boolean => {
  const stack: Array<Frame> = []
  const open = (goal: Goal, remaining: Natural) => {
    stack.push({ goal, height: remaining, choice: zero, child: zero })
  }
  if (height === zero) return false
  open(root, height)
  while (stack.length > 0) {
    countStep()
    const frame = stack[stack.length - 1]
    if (frame === undefined) break
    const choice = frame.goal.choices[frame.choice]
    if (choice === undefined || frame.child === choice.length) {
      frame.goal.answers.set(frame.height, choice !== undefined)
      stack.pop()
      continue
    }
    const at = choice[frame.child]
    const goal = at === undefined ? undefined : goals[at]
    const below = levels[frame.height - 1] ?? zero
    if (goal === undefined || below === zero) {
      advance(frame, false)
      continue
    }
    const known = goal.answers.get(below)
    if (known === undefined) open(goal, below)
    else advance(frame, known)
  }
  return root.answers.get(height) === true
}
