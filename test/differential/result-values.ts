import { Match, Option } from "effect"
import type { Item } from "../../src/domain/Diagnostic.ts"
import type { NodeId, ProductionSymbol } from "../../src/domain/Lowered.ts"
import type { Lookaheads, Refusal } from "../../src/domain/Refusal.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import type { Tree } from "../../src/domain/Tree.ts"
import type { RKind, Token } from "../oracle/description.ts"
import type {
  WireHint, WireItem, WireNodeId, WireRefusal, WireTree,
} from "./result-schema.ts"

/** Encode a lowered node's identity. */
export const wireId = ({ rule, path }: NodeId): WireNodeId => [rule, path]

/** Encode the terminal members and the end of input, when present. */
export const wireLookaheads = <K extends RKind>(
  { terminalClass, endOfInput }: Lookaheads<KindClass<K>>,
): ReadonlyArray<RKind | null> => endOfInput
  ? [null, ...terminalClass.kinds] : terminalClass.kinds

/** Encode one item without changing its position in the list. */
export const wireItem = <K extends RKind>(item: Item<KindClass<K>>): WireItem =>
  Match.value(item).pipe(
    Match.withReturnType<WireItem>(),
    Match.tags({
      Class: ({ terminalClass }) => ({ cls: terminalClass.kinds }),
      Label: ({ label, node }) => ({ label: [label, wireId(node)] }),
      EndOfInput: () => "end",
    }),
    Match.exhaustive,
  )

const wireHint = <K extends RKind>(
  hint: ProductionSymbol<KindClass<K>>,
): WireHint => Match.valueTags(hint, {
  Class: ({ terminalClass }) => ({ cls: terminalClass.kinds }),
  Node: ({ node }) => ({ node: wireId(node) }),
})

/** Project a refusal onto the fields shared with Lean. */
export const wireRefusal = <K extends RKind>(
  refusal: Refusal<Token<K>, KindClass<K>>,
): WireRefusal => Match.value(refusal).pipe(
  Match.withReturnType<WireRefusal>(),
  Match.tags({
    DuplicateRule: ({ name }) => ({ duplicateRule: name }),
    UndefinedRule: ({ name, site }) => ({ undefinedRule: [name, wireId(site)] }),
    ForeignReference: ({ name, site }) =>
      ({ foreignReference: [name, wireId(site)] }),
    UndefinedStart: ({ name }) => ({ undefinedStart: name }),
    Nonproductive: ({ node }) => ({ nonproductive: wireId(node) }),
    UnreachableRule: ({ name }) => ({ unreachableRule: name }),
    LeftRecursion: ({ cycle }) => ({ leftRecursion: cycle.map(wireId) }),
    Conflict: ({ node, left, right, kind, shared, hint }) => ({
      conflict: {
        node: wireId(node), i: left, j: right, kind,
        shared: wireLookaheads(shared),
        hint: Option.getOrNull(Option.map(hint, wireHint)),
      },
    }),
  }),
  Match.exhaustive,
)

/** Encode tree children in their original order. */
export const wireTree = (tree: Tree<Token<RKind>>): WireTree =>
  Match.value(tree).pipe(
    Match.withReturnType<WireTree>(),
    Match.tags({
      Tok: ({ token }) => ({ tok: [token.kind, token.payload] }),
      Unit: () => "unit",
      One: ({ child }) => ({ one: wireTree(child) }),
      Two: ({ left, right }) => ({ two: [wireTree(left), wireTree(right)] }),
      Pick: ({ index, child }) => ({ pick: [index, wireTree(child)] }),
      Many: ({ children }) => ({ many: children.map(wireTree) }),
    }),
    Match.exhaustive,
  )
