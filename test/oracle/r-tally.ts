import { Number, Reducer } from "effect"

/** Coverage and counts accumulated while checking a slice of family R. */
export interface RTally {
  readonly ids: ReadonlySet<string>
  readonly counts: ReadonlySet<number>
  readonly payloads: ReadonlySet<number>
  readonly coverage: ReadonlySet<string>
  readonly maximum: number
  readonly inputCount: number
  readonly memberCount: number
  readonly references: { readonly total: number; readonly foreign: number }
}

const maximumSize = Reducer.make(Math.max, 0)

/** Union the observed values, sum the counts, and keep the largest size. */
export const joinTallies = (tallies: ReadonlyArray<RTally>): RTally => ({
  ids: new Set(tallies.flatMap(({ ids }) => [...ids])),
  counts: new Set(tallies.flatMap(({ counts }) => [...counts])),
  payloads: new Set(tallies.flatMap(({ payloads }) => [...payloads])),
  coverage: new Set(tallies.flatMap(({ coverage }) => [...coverage])),
  maximum: maximumSize.combineAll(tallies.map(({ maximum }) => maximum)),
  inputCount: Number.ReducerSum.combineAll(tallies.map(
    ({ inputCount }) => inputCount)),
  memberCount: Number.ReducerSum.combineAll(tallies.map(
    ({ memberCount }) => memberCount)),
  references: {
    total: Number.ReducerSum.combineAll(tallies.map(
      ({ references }) => references.total)),
    foreign: Number.ReducerSum.combineAll(tallies.map(
      ({ references }) => references.foreign)),
  },
})
