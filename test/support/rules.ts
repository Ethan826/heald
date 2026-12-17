import { Match, Option } from "effect"
import type { Grammar } from "../../src/domain/Grammar.ts"
import type { Owner } from "../../src/domain/Owner.ts"
import type { KindClass, Token } from "./source.ts"

/** A grammar over the structured alphabet of design 5.3. */
export type TestGrammar<Value> = Grammar<Token, KindClass, Value>

/** Observe the resolver of a reference in design 5.2. */
export const resolve = <Value>(source: TestGrammar<Value>) =>
  Match.value(source).pipe(
    Match.tag("Ref", (reference) => reference.resolve()),
    Match.orElse(() => Option.none<TestGrammar<Value>>()),
  )

/** Observe the owner of a reference in design 5.2. */
export const referenceOwner = <Value>(source: TestGrammar<Value>) =>
  Match.value(source).pipe(
    Match.tag("Ref", (reference) => Option.some(reference.owner)),
    Match.orElse(() => Option.none<Owner>()),
  )
