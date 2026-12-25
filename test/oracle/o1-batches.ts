import { it } from "vitest"
import { batchName, familySize, ranges, widths } from "./populations.ts"
export const eBatches = ranges(familySize, widths.k10)
export const o1Group = (group: number, size?: ReadonlyArray<number>, workers = 4): void => {
  for (const [index, [from, to]] of ranges(size?.length ?? familySize, widths.o1).entries()) {
    if (index % workers === group) it(batchName("O1", from, to), () => {})
  }
}
