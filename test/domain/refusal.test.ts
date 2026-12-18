import type { Option } from "effect"
import { expect, expectTypeOf, it } from "vitest"
import type { Natural } from "../../src/domain/Natural.ts"
import type { AlternativeId, NodeId, ProductionSymbol } from
  "../../src/domain/Lowered.ts"
import {
  ConflictKinds, type ConflictKind, type Lookahead, type Lookaheads,
  type Refusal,
} from "../../src/domain/Refusal.ts"

it("has all three conflict kinds in a frozen vocabulary", () => {
  expect(ConflictKinds).toEqual({
    FirstFirst: "firstFirst", FirstFollow: "firstFollow",
    FollowFollow: "followFollow",
  })
  expect(Reflect.set({ ...ConflictKinds }, "FirstFirst", "other")).toBe(true)
  expect(Reflect.set(ConflictKinds, "FirstFirst", "other")).toBe(false)
  expect(Object.isFrozen(ConflictKinds)).toBe(true)
  expectTypeOf<ConflictKind>()
    .toEqualTypeOf<"firstFirst" | "firstFollow" | "followFollow">()
})

it("gives alternatives a node and a natural index", () => {
  expectTypeOf<AlternativeId>().toEqualTypeOf<{
    readonly node: NodeId; readonly index: Natural
  }>()
})

it("represents concrete witnesses and classes with an end flag", () => {
  expectTypeOf<Lookahead<string>>().toEqualTypeOf<
    | { readonly _tag: "EndOfInput" }
    | { readonly _tag: "Token"; readonly token: string }
  >()
  expectTypeOf<Lookaheads<boolean>>().toEqualTypeOf<{
    readonly terminalClass: boolean; readonly endOfInput: boolean
  }>()
})

it("has exactly the eight refusal cases with their fields", () => {
  type Cases =
    | { readonly _tag: "DuplicateRule"; readonly name: string;
        readonly positions: readonly [Natural, Natural, ...Array<Natural>] }
    | { readonly _tag: "UndefinedRule"; readonly name: string;
        readonly site: NodeId }
    | { readonly _tag: "ForeignReference"; readonly name: string;
        readonly site: NodeId }
    | { readonly _tag: "UndefinedStart"; readonly name: string }
    | { readonly _tag: "Nonproductive"; readonly node: NodeId }
    | { readonly _tag: "UnreachableRule"; readonly name: string }
    | { readonly _tag: "LeftRecursion"; readonly cycle: ReadonlyArray<NodeId> }
    | { readonly _tag: "Conflict"; readonly node: NodeId;
        readonly left: Natural; readonly right: Natural;
        readonly kind: ConflictKind; readonly shared: Lookaheads<boolean>;
        readonly witness: Lookahead<string>;
        readonly hint: Option.Option<ProductionSymbol<boolean>> }
  expectTypeOf<Refusal<string, boolean>>().toEqualTypeOf<Cases>()
})

it("rejects duplicate-rule refusals with fewer than two positions", () => {
  interface Single {
    readonly _tag: "DuplicateRule"; readonly name: string;
    readonly positions: readonly [Natural]
  }
  expectTypeOf<Single>().not.toExtend<Refusal<string, boolean>>()
})
