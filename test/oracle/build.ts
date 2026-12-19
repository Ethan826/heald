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
  Binary, Expr, GrammarDescription, ListAction, RKind, ReferenceOwner,
  Token, Value,
} from "./description.ts"
import { binaryAction, listAction, tokenValue, unaryAction } from "./values.ts"

/** A uniform Domain grammar (design 11.3). */
export type GeneratedGrammar<K extends RKind> =
  Grammar<Token<K>, KindClass<K>, Value<K>>

/** Ordered uniform Domain rules (design 5.2). */
export type GeneratedRules<K extends RKind> =
  ListRules<Token<K>, KindClass<K>, Value<K>>

/**
 * Build a description with its exact source structure (design 11.3).
 * Keep duplicate rule names, absent targets and foreign references.
 */
export const buildGrammar = <K extends RKind>(
  description: GrammarDescription<K>, algebra: KindAlgebra<Token<K>, K>,
): GeneratedRules<K> => fromList((own) => {
  const rules: Array<GeneratedRules<K>["rules"][number]> = []
  fromList<Token<K>, KindClass<K>, Value<K>>((foreign) => {
    const references = new Map<string, GeneratedGrammar<K>>()
    const foreignRef = (name: string): GeneratedGrammar<K> => {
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

type Reference<K extends RKind> = (name: string) => GeneratedGrammar<K>
type Receive<K extends RKind> = (node: GeneratedGrammar<K>) => void
type Schedule<K extends RKind> = (source: Expr<K>, done: Receive<K>) => void

interface Builder<K extends RKind> {
  readonly algebra: KindAlgebra<Token<K>, K>
  readonly reference: (
    owner: ReferenceOwner, name: string,
  ) => GeneratedGrammar<K>
  readonly schedule: Schedule<K>
  readonly alternatives: (
    sources: ReadonlyArray<Expr<K>>, done: Receive<K>,
  ) => void
}

// Each occurrence schedules one visit and one delivery. Deliveries are jobs
// as well, so a deep unary chain never nests callbacks on the call stack.
const buildBody = <K extends RKind>(
  expression: Expr<K>, algebra: KindAlgebra<Token<K>, K>,
  own: Reference<K>, foreign: Reference<K>, receive: Receive<K>,
): void => {
  const pending: Array<() => void> = []
  const schedule: Schedule<K> = (source, deliver) => {
    pending.push(() => {
      visit(builder, source, (node) => {
        pending.push(() => { deliver(node) })
      })
    })
  }
  const builder: Builder<K> = {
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

const visit = <K extends RKind>(
  builder: Builder<K>, source: Expr<K>, done: Receive<K>,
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

const sequence = <K extends RKind>(
  schedule: Schedule<K>, left: Expr<K>, right: Expr<K>,
  action: Binary, done: Receive<K>,
): void => {
  schedule(left, (first) => {
    schedule(right, (second) => {
      done(zipWith(first, second, binaryAction<K>(action)))
    })
  })
}

const choice = <K extends RKind>(
  alternatives: ReadonlyArray<Expr<K>>,
  schedule: Schedule<K>,
  pending: Array<() => void>,
  done: Receive<K>,
): void => {
  const children: Array<GeneratedGrammar<K>> = []
  const append: Receive<K> = (child) => { children.push(child) }
  pending.push(() => {
    const node: OneOfNode<Token<K>, KindClass<K>, Value<K>> = Object.freeze({
      _tag: "OneOf", alternatives: Object.freeze([...children]),
    })
    done(node)
  })
  for (const alternative of [...alternatives].reverse()) {
    schedule(alternative, append)
  }
}

// The action changes directly on the terminal, preserving its class and path.
const termNode = <K extends RKind>(
  algebra: KindAlgebra<Token<K>, K>, kinds: ReadonlyArray<K>,
): TermNode<Token<K>, KindClass<K>, Value<K>> => {
  const node = terminal<Token<K>, KindClass<K>>(
    algebra.satisfyKind((kind) => kinds.includes(kind)))
  return Object.freeze({ ...node, value: tokenValue })
}

// Compose beneath the existential visitor, retaining the original source.
const starNode = <K extends RKind>(
  source: GeneratedGrammar<K>, action: ListAction,
): ManyNode<Token<K>, KindClass<K>, Value<K>> => {
  const node = many(source)
  const open: ManyNode<Token<K>, KindClass<K>, Value<K>>["open"] =
    (visit) => node.open((child, collect) =>
      visit(child, (values) => listAction<K>(action)(collect(values))))
  return Object.freeze({ _tag: "Many", open })
}
