/** The number of distinct rules in family E's pool. */
export const pool = 410

/** The complete family E, including all ordered pairs. */
export const familySize = pool + pool * pool

/** Family E's id for an ordinal, in generator order. */
export const idOf = (ordinal: number): string => ordinal < pool
  ? `E:1:${String(ordinal)}`
  : `E:2:${String(Math.floor((ordinal - pool) / pool))}:`
    + String((ordinal - pool) % pool)

/** All family E ordinals in generator order. */
export const familyOrdinals = Array.from({ length: familySize },
  (_, ordinal) => ordinal)

/** The owner's fixed stratified sample (S1, R4). */
export const sampleOrdinals = familyOrdinals.filter((ordinal) => {
  if (ordinal < pool) return true
  const pair = ordinal - pool
  return (Math.floor(pair / pool) + pair % pool) % 16 === 0
})

/** Batch widths sized for the six-second margin in CI. */
export const widths = {
  o1: 250, k10: 50, o3: 10, differential: 2, k4E: 1_000, k4R: 200,
  k5E: 1_000, k5R: 200, k6E: 100, k8E: 1_000, k8R: 200,
  k14E: 1_000, k14R: 200,
  k7E: 1_000, k7R: 200,
  o4E: 1_000, o4R: 200, o4Rewriting: 200,
}

/** Consecutive half-open ranges, including a possibly short last batch. */
export const ranges = (count: number, width: number): ReadonlyArray<
  readonly [number, number]
> => Array.from({ length: Math.ceil(count / width) }, (_, index) =>
  [index * width, Math.min(count, (index + 1) * width)])

/** The four sample workers share each oracle by batch residue. */
export const sampleGroups = 4

/** A range name shared by registration and the completed-run gate. */
export const batchName = (oracle: string, from: number, to: number): string =>
  `${oracle} [${String(from)}, ${String(to)})`
