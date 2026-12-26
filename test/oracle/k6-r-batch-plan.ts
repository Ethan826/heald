import { batchName, ranges } from "./populations.ts"

const familySize = 2_000
const groupCount = 1_024
const groupWidth = 256
const splitOrdinals = new Set([
  316, 331, 382, 542, 600, 974, 1026, 1075, 1558, 1682, 1944,
])

/** One R grammar, optionally restricted to a consecutive word group range. */
export interface K6RBatch {
  readonly ordinal: number
  readonly words?: readonly [number, number]
}

/** Visit every R grammar, dividing the eleven slowest by word groups. */
export const k6RBatches: ReadonlyArray<K6RBatch> = Array.from(
  { length: familySize }, (_, ordinal): ReadonlyArray<K6RBatch> =>
    splitOrdinals.has(ordinal)
      ? ranges(groupCount, groupWidth).map(words => ({ ordinal, words }))
      : [{ ordinal }],
).flat()

/** The registration and timing name for a K6 R batch. */
export const k6RBatchName = ({ ordinal, words }: K6RBatch): string => {
  const name = batchName("K6 R", ordinal, ordinal + 1)
  return words === undefined ? name : batchName(`${name} words`, ...words)
}

/** Select the word groups this batch visits. */
export const k6RWordGroups = <Group>(
  { words }: K6RBatch, groups: ReadonlyArray<Group>,
): ReadonlyArray<Group> => words === undefined ? groups : groups.slice(...words)
