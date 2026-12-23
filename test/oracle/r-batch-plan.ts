import { batchName, ranges } from "./populations.ts"

/** Two cases exceeded six seconds even in one-case batches (S3). */
export const splitInputs: ReadonlyMap<number, number> =
  new Map([[917, 217], [981, 232]])

/** One R case, or a consecutive range of its pinned input population. */
export interface RBatch {
  readonly ordinal: number
  readonly input?: readonly [number, number]
}

const inputWidth = 10

/** Visit every R case; subdivide the measured expensive cases by input. */
export const rBatches: ReadonlyArray<RBatch> = Array.from({ length: 2_000 },
  (_, ordinal): ReadonlyArray<RBatch> => {
    const count = splitInputs.get(ordinal)
    return count === undefined ? [{ ordinal }] : ranges(count, inputWidth)
      .map((input) => ({ ordinal, input }))
  }).flat()

/** A registration and timing label identifying the case and its input range. */
export const rBatchName = ({ ordinal, input }: RBatch): string => {
  const name = batchName("K10 R", ordinal, ordinal + 1)
  return input === undefined ? name : `${name} inputs `
    + `[${String(input[0])}, ${String(input[1])})`
}
