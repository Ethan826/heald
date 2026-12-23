import { familyE, type GeneratedCase } from "./families.ts"
import type { EKind } from "./description.ts"
import { ranges } from "./populations.ts"

/** Generate once and retain only the batches assigned to this worker. */
export const assignedBatches = (
  ordinals: ReadonlyArray<number>, width: number, group: number, groups: number,
): ReadonlyArray<{
  readonly range: readonly [number, number]
  readonly ordinals: ReadonlyArray<number>
  readonly cases: ReadonlyArray<GeneratedCase<EKind>>
}> => {
  const assigned = ranges(ordinals.length, width).filter((_, index) =>
    index % groups === group)
  const needed = new Set(assigned.flatMap(([from, to]) =>
    ordinals.slice(from, to)))
  const cases: Array<GeneratedCase<EKind>> = []
  let ordinal = 0
  for (const item of familyE()) {
    if (needed.has(ordinal)) cases.push(item)
    ordinal += 1
  }
  let offset = 0
  return assigned.map((range) => {
    const [from, to] = range
    const items = cases.slice(offset, offset + to - from)
    offset += to - from
    return { range, ordinals: ordinals.slice(from, to), cases: items }
  })
}
