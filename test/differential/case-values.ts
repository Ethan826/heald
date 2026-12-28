import { Array as Arr, Match } from "effect"
import type {
  Expr, GrammarDescription, RKind, Unary, Value,
} from "../oracle/description.ts"
import type {
  EncodedCase, WireExpr, WireUnary, WireValue,
} from "./case-schema.ts"

type Alphabet = ReadonlyArray<RKind>

/** Order known members first and retain other members so validation can report them. */
export const orderedMembers = <A extends RKind | null>(
  order: ReadonlyArray<A>, members: ReadonlyArray<A>,
): ReadonlyArray<A> => Arr.dedupe([
  ...Arr.filter(order, (member) => Arr.contains(members, member)),
  ...Arr.filter(members, (member) => !Arr.contains(order, member)),
])

// The reader checks the 200-container bound before visiting these values.
// Both conversions descend to a proper child on every recursive call.
const encodeValue = (value: Value<RKind>): WireValue =>
  Match.value(value).pipe(
    Match.withReturnType<WireValue>(),
    Match.tags({
      Null: () => null,
      Nat: ({ value }) => value,
      Token: ({ token }) => ({ tok: [token.kind, token.payload] }),
      Pair: ({ left, right }) => [encodeValue(left), encodeValue(right)],
      Tag: ({ name, value }) => ({ tag: [name, encodeValue(value)] }),
      List: ({ values }) => ({ list: values.map(encodeValue) }),
    }),
    Match.exhaustive,
  )

const encodeUnary = (action: Unary<RKind>): WireUnary =>
  Match.value(action).pipe(
    Match.withReturnType<WireUnary>(),
    Match.tags({
      Id: () => "id",
      Fst: () => "fst",
      Snd: () => "snd",
      Tag: ({ name }) => ({ tag: name }),
      Const: ({ value }) => ({ const: encodeValue(value) }),
    }),
    Match.exhaustive,
  )

const encodeExpr = (kinds: Alphabet, expr: Expr<RKind>): WireExpr => {
  const child = (expr: Expr<RKind>) => encodeExpr(kinds, expr)
  return Match.value(expr).pipe(
    Match.withReturnType<WireExpr>(),
    Match.tags({
      Term: (term) => ({ term: orderedMembers(kinds, term.kinds) }),
      Pure: ({ value }) => ({ pure: encodeValue(value) }),
      Map: ({ action, source }) =>
        ({ map: [encodeUnary(action), child(source)] }),
      Seq: ({ action, left, right }) =>
        ({ seq: [action, child(left), child(right)] }),
      Alt: ({ alternatives }) => ({ alt: alternatives.map(child) }),
      Star: ({ action, source }) => ({ star: [action, child(source)] }),
      Label: ({ name, source }) => ({ label: [name, child(source)] }),
      Ref: ({ owner, name }) => ({ ref: [owner, name] }),
    }),
    Match.exhaustive,
  )
}

/** Convert descriptions to the wire vocabulary and order classes. */
export const encodeGrammar = (
  kinds: Alphabet, grammar: GrammarDescription<RKind>,
): EncodedCase["grammar"] => ({
  owner: grammar.owner,
  rules: grammar.rules.map(([name, expr]) => [name, encodeExpr(kinds, expr)]),
  start: grammar.start,
})

const decodeValue = (value: WireValue): Value<RKind> => {
  if (value === null) return { _tag: "Null" }
  if (typeof value === "number") return { _tag: "Nat", value }
  if ("tok" in value) {
    const [kind, payload] = value.tok
    return { _tag: "Token", token: { kind, payload } }
  }
  if ("tag" in value) {
    const [name, child] = value.tag
    return { _tag: "Tag", name, value: decodeValue(child) }
  }
  if ("list" in value) return { _tag: "List", values: value.list.map(decodeValue) }
  const [left, right] = value
  return { _tag: "Pair", left: decodeValue(left), right: decodeValue(right) }
}

const decodeUnary = (action: WireUnary): Unary<RKind> => {
  if (action === "id") return { _tag: "Id" }
  if (action === "fst") return { _tag: "Fst" }
  if (action === "snd") return { _tag: "Snd" }
  if ("tag" in action) return { _tag: "Tag", name: action.tag }
  return { _tag: "Const", value: decodeValue(action.const) }
}

const decodeExpr = (expr: WireExpr): Expr<RKind> => {
  if ("term" in expr) return { _tag: "Term", kinds: expr.term }
  if ("pure" in expr) return { _tag: "Pure", value: decodeValue(expr.pure) }
  if ("map" in expr) {
    const [action, source] = expr.map
    return { _tag: "Map", action: decodeUnary(action), source: decodeExpr(source) }
  }
  if ("seq" in expr) {
    const [action, left, right] = expr.seq
    return { _tag: "Seq", action, left: decodeExpr(left), right: decodeExpr(right) }
  }
  if ("alt" in expr) {
    return { _tag: "Alt", alternatives: expr.alt.map(decodeExpr) }
  }
  if ("star" in expr) {
    const [action, source] = expr.star
    return { _tag: "Star", action, source: decodeExpr(source) }
  }
  if ("label" in expr) {
    const [name, source] = expr.label
    return { _tag: "Label", name, source: decodeExpr(source) }
  }
  const [owner, name] = expr.ref
  return { _tag: "Ref", owner, name }
}

/** Recover a description without constructing any Domain grammar. */
export const decodeGrammar = (
  grammar: EncodedCase["grammar"],
): GrammarDescription<RKind> => ({
  owner: grammar.owner,
  rules: grammar.rules.map(([name, expr]) => [name, decodeExpr(expr)]),
  start: grammar.start,
})
