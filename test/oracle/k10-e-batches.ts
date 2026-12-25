import { it } from "vitest"
import { batchName, familySize, ranges, widths } from "./populations.ts"
export const eBatches = ranges(familySize, widths.k10)
export const eGroup = (group: number, size?: ReadonlyArray<number>, workers = 8): void => {
  for (const [index, [from, to]] of ranges(size?.length ?? familySize, widths.k10).entries()) {
    if (index % workers === group) it(batchName("K10 E", from, to), () => {})
  }
}
