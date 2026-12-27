import { Match, Predicate } from "effect"
import {
  productions, type Lowered, type NodeId,
} from "../../src/domain/Lowered.ts"
import type { Lookahead } from "../../src/domain/Refusal.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import { nodeIndex } from "./node-key.ts"
import { countStep } from "./work.ts"

type Form = ReadonlyArray<number>

/** Enumerate sentential forms in breadth-first order within both bounds. */
export const rewriteContexts = <T, C>(
  algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  alphabet: ReadonlyArray<T>,
  limits: { readonly symbols: number; readonly forms: number },
): {
  readonly closed: boolean
  readonly shows: (node: NodeId, lookahead: Lookahead<T>) => boolean
} => {
  const index = nodeIndex()
  const start = index.add(lowered.start)
  const kinds = distinctKinds(algebra, alphabet)
  const rules = new Map<number, Array<Form>>()
  for (const production of productions(lowered)) {
    const head = index.add(production.node)
    const alternatives = rules.get(head) ?? []
    let bodies: ReadonlyArray<Form> = [[]]
    for (const symbol of production.rhs) {
      const choices = Predicate.isTagged(symbol, "Node")
        ? [index.add(symbol.node)]
        : kinds.filter(kind =>
          algebra.member(symbol.terminalClass, kind.sample))
          .map(kind => kind.code)
      bodies = bodies.flatMap(body => choices.map(choice => [...body, choice]))
    }
    for (const body of bodies) alternatives.push(body)
    rules.set(head, alternatives)
  }
  const { closed, shown } = enumerate(rules, start, limits)
  return {
    closed,
    shows: (node, lookahead) => {
      const key = index.get(node)
      if (key === undefined) return false
      const next = Match.valueTags(lookahead, {
        EndOfInput: () => 0,
        Token: ({ token }) =>
          kinds.find(kind => algebra.member(kind.only, token))?.code,
      })
      return next !== undefined && shown.get(key)?.has(next) === true
    },
  }
}

const distinctKinds = <T, C>(
  algebra: TerminalAlgebra<T, C>, alphabet: ReadonlyArray<T>,
) => {
  const kinds: Array<{ code: number; sample: T; only: C }> = []
  for (const sample of alphabet) {
    if (!kinds.some(kind => algebra.member(kind.only, sample))) {
      kinds.push({
        code: -(kinds.length + 1), sample, only: algebra.only(sample),
      })
    }
  }
  return kinds
}

const enumerate = (
  rules: ReadonlyMap<number, ReadonlyArray<Form>>, start: number,
  limits: { readonly symbols: number; readonly forms: number },
) => {
  const queue: Array<Form> = []
  const seen = new Set<string>()
  const shown = new Map<number, Set<number>>()
  let closed = true
  const admit = (form: Form) => {
    const key = form.join(",")
    if (seen.has(key)) return
    if (form.length > limits.symbols || queue.length >= limits.forms) {
      closed = false
      return
    }
    seen.add(key)
    queue.push(form)
  }
  admit([start])
  for (const form of queue) {
    countStep()
    const position = form.findIndex(symbol => symbol >= 0)
    const node = form.at(position)
    if (position >= 0 && node !== undefined &&
      !form.some((symbol, index) => index > position && symbol >= 0)) {
      const following = shown.get(node) ?? new Set<number>()
      following.add(form.at(position + 1) ?? 0)
      shown.set(node, following)
    }
    for (const [position, symbol] of form.entries()) {
      for (const body of rules.get(symbol) ?? []) {
        admit([
          ...form.slice(0, position), ...body, ...form.slice(position + 1),
        ])
      }
    }
  }
  return { closed, shown }
}
