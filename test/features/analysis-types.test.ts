import type { Equivalence, Option } from "effect"
import { expectTypeOf, it } from "vitest"
import { indexTable, type Table } from "../../src/domain/Checked.ts"
import type {
  Lowered, NodeId, ProductionSymbol,
} from "../../src/domain/Lowered.ts"
import type { Natural } from "../../src/domain/Natural.ts"
import type { TerminalAlgebra } from "../../src/domain/TerminalAlgebra.ts"
import {
  nullable, nullableTable, seqNullable,
} from "../../src/features/nullable.ts"
import {
  productive, productiveTable, seqProductive,
} from "../../src/features/productive.ts"
import { reachable, reachableTable } from "../../src/features/reachable.ts"
import { blank, iterate, nodeOf, rounds } from "../../src/features/support.ts"

type Sequence = <C>(
  test: (node: NodeId) => boolean, rhs: ReadonlyArray<ProductionSymbol<C>>,
) => boolean
type Analyze = <C>(lowered: Lowered<C>) => Table<boolean>
type Query = <C>(lowered: Lowered<C>, node: NodeId) => boolean

it("analysis and lookup exports have their exact generic contracts", () => {
  expectTypeOf(indexTable).toEqualTypeOf<
    <V>(fallback: V, table: Table<V>) => (node: NodeId) => V>()
  expectTypeOf(blank).toEqualTypeOf<
    <C, V>(lowered: Lowered<C>, value: V) => Table<V>>()
  expectTypeOf(rounds).toEqualTypeOf<<C>(lowered: Lowered<C>) => Natural>()
  expectTypeOf(iterate).toEqualTypeOf<<V>(
    step: (value: V) => V, equivalent: Equivalence.Equivalence<V>,
    bound: Natural, initial: V,
  ) => V>()
  expectTypeOf<number>().not.toExtend<Parameters<typeof iterate>[2]>()
  expectTypeOf(nodeOf).toEqualTypeOf<
    <C>(symbol: ProductionSymbol<C>) => Option.Option<NodeId>>()
  expectTypeOf(seqNullable).toEqualTypeOf<Sequence>()
  expectTypeOf(nullableTable).toEqualTypeOf<Analyze>()
  expectTypeOf(nullable).toEqualTypeOf<Query>()
  expectTypeOf(seqProductive).toEqualTypeOf<<T, C>(
    algebra: TerminalAlgebra<T, C>, test: (node: NodeId) => boolean,
    rhs: ReadonlyArray<ProductionSymbol<C>>,
  ) => boolean>()
  expectTypeOf(productiveTable).toEqualTypeOf<<T, C>(
    algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>,
  ) => Table<boolean>>()
  expectTypeOf(productive).toEqualTypeOf<<T, C>(
    algebra: TerminalAlgebra<T, C>, lowered: Lowered<C>, node: NodeId,
  ) => boolean>()
  expectTypeOf(reachableTable).toEqualTypeOf<Analyze>()
  expectTypeOf(reachable).toEqualTypeOf<Query>()
})
