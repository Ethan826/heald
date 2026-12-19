import type { Array as Arr, Effect, Option, Result } from "effect"
import { expectTypeOf, it } from "vitest"
import type { Grammar } from "../../src/domain/Grammar.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { ListRules } from "../../src/domain/Rules.ts"
import type {
  KindAlgebra, KindClass, KindsProblem,
} from "../../src/domain/TerminalAlgebra.ts"
import { eAlgebra, eKinds, rAlgebra, rKinds } from "./alphabet.ts"
import {
  buildGrammar, type GeneratedGrammar, type GeneratedRules,
} from "./build.ts"
import type {
  Binary, EKind, Expr, GrammarDescription, Input, ListAction,
  ReferenceOwner, RKind, Token, Unary, Value,
} from "./description.ts"
import { exceptionalDescriptions } from "./exceptional.ts"
import { descriptionsE, expressionsE, type EBound } from "./exhaustive.ts"
import { familyE, familyR, randomSeed, type GeneratedCase } from "./families.ts"
import { wordsThrough } from "./inputs.ts"
import { sampleMember } from "./members.ts"
import {
  binaryAction, listAction, tokenValue, unaryAction,
} from "./values.ts"

it("keeps the exact vocabulary and natural token payload", () => {
  expectTypeOf<EKind>().toEqualTypeOf<"a" | "b">()
  expectTypeOf<RKind>().toEqualTypeOf<"a" | "b" | "c" | "d">()
  expectTypeOf<ReferenceOwner>().toEqualTypeOf<0 | 1>()
  expectTypeOf<Token<EKind>>().toEqualTypeOf<{
    readonly kind: EKind; readonly payload: Natural
  }>()
  expectTypeOf<Input<EKind>>().toEqualTypeOf<ReadonlyArray<Token<EKind>>>()
  expectTypeOf<Value<EKind>>().toEqualTypeOf<
    | { readonly _tag: "Null" }
    | { readonly _tag: "Nat"; readonly value: Natural }
    | { readonly _tag: "Token"; readonly token: Token<EKind> }
    | { readonly _tag: "Pair";
        readonly left: Value<EKind>; readonly right: Value<EKind> }
    | { readonly _tag: "Tag";
        readonly name: string; readonly value: Value<EKind> }
    | { readonly _tag: "List"; readonly values: ReadonlyArray<Value<EKind>> }
  >()
  expectTypeOf<Unary<EKind>>().toEqualTypeOf<
    | { readonly _tag: "Id" }
    | { readonly _tag: "Tag"; readonly name: string }
    | { readonly _tag: "Fst" }
    | { readonly _tag: "Snd" }
    | { readonly _tag: "Const"; readonly value: Value<EKind> }
  >()
  expectTypeOf<Binary>().toEqualTypeOf<"pair" | "left" | "right">()
  expectTypeOf<ListAction>().toEqualTypeOf<"list" | "count">()
  expectTypeOf<Expr<EKind>>().toEqualTypeOf<
    | { readonly _tag: "Term"; readonly kinds: ReadonlyArray<EKind> }
    | { readonly _tag: "Pure"; readonly value: Value<EKind> }
    | { readonly _tag: "Map";
        readonly action: Unary<EKind>; readonly source: Expr<EKind> }
    | { readonly _tag: "Seq"; readonly action: Binary;
        readonly left: Expr<EKind>; readonly right: Expr<EKind> }
    | { readonly _tag: "Alt";
        readonly alternatives: ReadonlyArray<Expr<EKind>> }
    | { readonly _tag: "Star";
        readonly action: ListAction; readonly source: Expr<EKind> }
    | { readonly _tag: "Label";
        readonly name: string; readonly source: Expr<EKind> }
    | { readonly _tag: "Ref";
        readonly owner: ReferenceOwner; readonly name: string }
  >()
  expectTypeOf<GrammarDescription<EKind>>().toEqualTypeOf<{
    readonly owner: 0
    readonly rules: ReadonlyArray<readonly [string, Expr<EKind>]>
    readonly start: string
  }>()
})

it("keeps the named action and builder result types uniform", () => {
  expectTypeOf(tokenValue<EKind>)
    .toEqualTypeOf<(token: Token<EKind>) => Value<EKind>>()
  expectTypeOf(unaryAction<EKind>).toEqualTypeOf<
    (name: Unary<EKind>) => (value: Value<EKind>) => Value<EKind>
  >()
  expectTypeOf(binaryAction<EKind>).toEqualTypeOf<
    (name: Binary) => (left: Value<EKind>, right: Value<EKind>) => Value<EKind>
  >()
  expectTypeOf(listAction<EKind>).toEqualTypeOf<
    (name: ListAction) => (values: ReadonlyArray<Value<EKind>>) => Value<EKind>
  >()
  expectTypeOf<GeneratedGrammar<EKind>>().toEqualTypeOf<
    Grammar<Token<EKind>, KindClass<EKind>, Value<EKind>>
  >()
  expectTypeOf<GeneratedRules<EKind>>().toEqualTypeOf<
    ListRules<Token<EKind>, KindClass<EKind>, Value<EKind>>
  >()
  expectTypeOf(buildGrammar<EKind>).toEqualTypeOf<
    (description: GrammarDescription<EKind>,
      algebra: KindAlgebra<Token<EKind>, EKind>) => GeneratedRules<EKind>
  >()
})

it("keeps validated alphabets and case entry points exact", () => {
  expectTypeOf(eKinds).toEqualTypeOf<ReadonlyArray<EKind>>()
  expectTypeOf(rKinds).toEqualTypeOf<ReadonlyArray<RKind>>()
  expectTypeOf(eAlgebra).toEqualTypeOf<Result.Result<
    KindAlgebra<Token<EKind>, EKind>,
    Arr.NonEmptyReadonlyArray<KindsProblem<EKind>>
  >>()
  expectTypeOf(rAlgebra).toEqualTypeOf<Result.Result<
    KindAlgebra<Token<RKind>, RKind>,
    Arr.NonEmptyReadonlyArray<KindsProblem<RKind>>
  >>()
  expectTypeOf<GeneratedCase<EKind>>().toEqualTypeOf<{
    readonly id: string
    readonly kinds: ReadonlyArray<EKind>
    readonly grammar: GrammarDescription<EKind>
    readonly inputs: ReadonlyArray<Input<EKind>>
    readonly memberInputs: ReadonlyArray<Input<EKind>>
    readonly prefixes: ReadonlyArray<Input<EKind>>
  }>()
  expectTypeOf(familyE)
    .toEqualTypeOf<() => Iterable<GeneratedCase<EKind>>>()
  expectTypeOf(randomSeed).toEqualTypeOf<string>()
  expectTypeOf(familyR).toEqualTypeOf<
    (seed: string) => Iterable<Effect.Effect<GeneratedCase<RKind>>>
  >()
  expectTypeOf<EBound>().toEqualTypeOf<3 | 4>()
  expectTypeOf(expressionsE)
    .toEqualTypeOf<(maximum: EBound) => ReadonlyArray<Expr<EKind>>>()
  expectTypeOf(descriptionsE)
    .toEqualTypeOf<(maximum: EBound) => Iterable<GrammarDescription<EKind>>>()
  expectTypeOf(wordsThrough<EKind>).toEqualTypeOf<
    (alphabet: ReadonlyArray<EKind>, maximumLength: Natural) =>
      ReadonlyArray<ReadonlyArray<EKind>>
  >()
  expectTypeOf(sampleMember<EKind>).toEqualTypeOf<
    (description: GrammarDescription<EKind>) =>
      Effect.Effect<Option.Option<Input<EKind>>>
  >()
  expectTypeOf(exceptionalDescriptions).toEqualTypeOf<ReadonlyArray<{
    readonly name: string; readonly description: GrammarDescription<EKind>
  }>>()
})
