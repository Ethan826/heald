import { Match } from "effect"
import {
  label, many, map, pure, terminal, zipWith, type Grammar, type ManyNode,
  type OneOfNode, type TermNode,
} from "../../src/domain/Grammar.ts"
import { fromList, type ListRules } from "../../src/domain/Rules.ts"
import type {
  KindAlgebra, KindClass,
} from "../../src/domain/TerminalAlgebra.ts"
import type {
  Binary, Expr, GrammarDescription, ListAction, ReferenceOwner,
  Token, Value,
} from "./description.ts"
import { binaryAction, listAction, tokenValue, unaryAction } from "./values.ts"

/** The one operation a build needs, which gives the class of the kinds that
 * the predicate accepts. */
export interface ClassBuilder<K extends string, C> {
  readonly satisfyKind: (predicate: (kind: K) => boolean) => C
}

/** A uniform Domain grammar (design 11.3). */
export type GeneratedGrammar<K extends string, C = KindClass<K>> =
  Grammar<Token<K>, C, Value<K>>

/** Ordered uniform Domain rules (design 5.2). */
export type GeneratedRules<K extends string, C = KindClass<K>> =
  ListRules<Token<K>, C, Value<K>>

/** Build a description over a kind algebra, as `buildOver` does. */
export const buildGrammar = <K extends string>(
  description: GrammarDescription<K>, algebra: KindAlgebra<Token<K>, K>,
): GeneratedRules<K> => buildOver(description, algebra)

/**
 * Build a description with its exact source structure (design 11.3).
 * Keep duplicate rule names, absent targets and foreign references.
 */
export const buildOver = <K extends string, C>(
  description: GrammarDescription<K>, algebra: ClassBuilder<K, C>,
): GeneratedRules<K, C> => fromList((own) => {
  const rules: Array<GeneratedRules<K, C>["rules"][number]> = []
  fromList<Token<K>, C, Value<K>>((foreign) => {
    const references = new Map<string, GeneratedGrammar<K, C>>()
    const foreignRef = (name: string): GeneratedGrammar<K, C> => {
      const existing = references.get(name)
      if (existing !== undefined) return existing
      const node = foreign(name)
      references.set(name, node)
      return node
    }
    for (const [name, expression] of description.rules) {
      buildBody(expression, algebra, own, foreignRef, (body) => {
        rules.push([name, body])
      })
    }
    return [...references]
  }, description.start)
  return rules
}, description.start)

type Reference<K extends string, C> = (name: string) => GeneratedGrammar<K, C>
type Receive<K extends string, C> = (node: GeneratedGrammar<K, C>) => void
type Schedule<K extends string, C> =
  (source: Expr<K>, done: Receive<K, C>) => void

interface Builder<K extends string, C> {
  readonly algebra: ClassBuilder<K, C>
  readonly reference: (
    owner: ReferenceOwner, name: string,
  ) => GeneratedGrammar<K, C>
  readonly schedule: Schedule<K, C>
  readonly alternatives: (
    sources: ReadonlyArray<Expr<K>>, done: Receive<K, C>,
  ) => void
}

// Each occurrence schedules one visit and one delivery. Deliveries are jobs
// as well, so a deep unary chain never nests callbacks on the call stack.
const buildBody = <K extends string, C>(
  expression: Expr<K>, algebra: ClassBuilder<K, C>,
  own: Reference<K, C>, foreign: Reference<K, C>, receive: Receive<K, C>,
): void => {
  const pending: Array<() => void> = []
  const schedule: Schedule<K, C> = (source, deliver) => {
    pending.push(() => {
      visit(builder, source, (node) => {
        pending.push(() => { deliver(node) })
      })
    })
  }
  const builder: Builder<K, C> = {
    algebra, schedule,
    reference: (owner, name) => owner === 0 ? own(name) : foreign(name),
    alternatives: (sources, done) => {
      choice(sources, schedule, pending, done)
    },
  }
  schedule(expression, receive)
  let work = pending.pop()
  while (work !== undefined) {
    work()
    work = pending.pop()
  }
}

const visit = <K extends string, C>(
  builder: Builder<K, C>, source: Expr<K>, done: Receive<K, C>,
): void => {
  const { algebra, schedule, reference, alternatives } = builder
  Match.valueTags(source, {
    Term: ({ kinds }) => { done(termNode(algebra, kinds)) },
    Pure: ({ value }) => { done(pure(value)) },
    Ref: ({ owner, name }) => { done(reference(owner, name)) },
    Map: ({ source, action }) => {
      schedule(source, (child) => { done(map(child, unaryAction(action))) })
    },
    Label: ({ source, name }) => {
      schedule(source, (child) => { done(label(child, name)) })
    },
    Star: ({ source, action }) => {
      schedule(source, (child) => { done(starNode(child, action)) })
    },
    Seq: ({ left, right, action }) => {
      sequence(schedule, left, right, action, done)
    },
    Alt: (node) => { alternatives(node.alternatives, done) },
  })
}

const sequence = <K extends string, C>(
  schedule: Schedule<K, C>, left: Expr<K>, right: Expr<K>,
  action: Binary, done: Receive<K, C>,
): void => {
  schedule(left, (first) => {
    schedule(right, (second) => {
      done(zipWith(first, second, binaryAction<K>(action)))
    })
  })
}

const choice = <K extends string, C>(
  alternatives: ReadonlyArray<Expr<K>>,
  schedule: Schedule<K, C>,
  pending: Array<() => void>,
  done: Receive<K, C>,
): void => {
  const children: Array<GeneratedGrammar<K, C>> = []
  const append: Receive<K, C> = (child) => { children.push(child) }
  pending.push(() => {
    const node: OneOfNode<Token<K>, C, Value<K>> = Object.freeze({
      _tag: "OneOf", alternatives: Object.freeze([...children]),
    })
    done(node)
  })
  for (const alternative of [...alternatives].reverse()) {
    schedule(alternative, append)
  }
}

// The action changes directly on the terminal, preserving its class and path.
const termNode = <K extends string, C>(
  algebra: ClassBuilder<K, C>, kinds: ReadonlyArray<K>,
): TermNode<Token<K>, C, Value<K>> => {
  const node = terminal<Token<K>, C>(
    algebra.satisfyKind((kind) => kinds.includes(kind)))
  return Object.freeze({ ...node, value: tokenValue })
}

// Compose beneath the existential visitor, retaining the original source.
const starNode = <K extends string, C>(
  source: GeneratedGrammar<K, C>, action: ListAction,
): ManyNode<Token<K>, C, Value<K>> => {
  const node = many(source)
  const open: ManyNode<Token<K>, C, Value<K>>["open"] =
    (visit) => node.open((child, collect) =>
      visit(child, (values) => listAction<K>(action)(collect(values))))
  return Object.freeze({ _tag: "Many", open })
}
