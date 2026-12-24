import { batchName, ranges } from "./populations.ts"

/**
 * Cases split by input: 917 and 981 exceeded six seconds even in
 * one-case batches (T04s S3), and 1985 took 6.9 seconds in one batch
 * in T04s's landing verify (T08c S3).
 */
export const splitInputs: ReadonlyMap<number, number> =
  new Map([[917, 217], [981, 232], [1985, 243]])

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
