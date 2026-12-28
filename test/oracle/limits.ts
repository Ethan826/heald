/** Measured maxima rounded up to two significant figures, by batch kind. */
export const limits: ReadonlyMap<string, number> = new Map([
  ["O1", 18_000_000], // 17_194_624
  ["K10 E", 14_000_000], // 13_140_388
  ["K10 R", 22_000_000], // 21_347_302
  ["O3", 17_000_000], // 16_650_980
  ["O3 differential", 15_000_000], // 14_012_343
  ["O3 differential fixture", 25_000_000], // 24_789_436
  ["O3 differential catalog", 530_000], // 526_033
  ["O3 context", 1_500_000], // 1_418_753
  ["O3 rehearsal", 7_900_000], // 7_899_171
  ["K4 E", 88_000], // 87_224
  ["K4 R", 38_000], // 37_083
  ["K5 E", 750_000], // 748_957
  ["K5 R", 580_000], // 579_143
  ["K6 E", 13_000_000], // 12_127_828
  ["K6 R", 31_000_000], // 30_720_843
  ["K7 E", 13_000_000], // 12_146_642
  ["K7 R", 6_800_000], // 6_764_313
  ["K8 E", 120_000], // 113_296
  ["K8 R", 48_000], // 47_938
  ["K14 E", 110_000], // 101_686
  ["K14 R", 43_000], // 42_365
  ["T05 E", 18_000], // 17_571
  ["T05 R", 6_900], // 6_825
  ["O4 E", 12_000_000], // 11_715_449
  ["O4 R", 13_000_000], // 12_256_927
  ["O4 rewriting", 1_100_000], // 1_041_437
  ["R corpus", 0], // 0
  ["R replay", 0], // 0
])

/** Closing assertions have no oracle count of their own. */
export const closingTests: ReadonlySet<string> = new Set([
  "K4 E totals", "K4 R totals", "K5 E totals", "K5 R totals",
  "K8 E totals", "K8 R totals",
  "K14 E totals", "K14 R totals",
  "T05 E totals", "T05 R totals",
  "K7 E totals", "K7 R totals",
  "O4 E totals", "O4 R totals", "O4 rewriting totals",
  "K6 E totals 0", "K6 E totals 1", "K6 E totals 2", "K6 E totals 3",
  "K6 E sample totals 0", "K6 E sample totals 1", "K6 E sample totals 2",
  "K6 E sample totals 3",
  "K6 R totals 0", "K6 R totals 1", "K6 R totals 2", "K6 R totals 3",
  "R corpus totals", "R replay order and seeds",
])

/** Read the entire kind before the opening bracket of the first range. */
export const batchKind = (name: string): string | undefined => {
  const end = name.indexOf(" [")
  return end < 0 ? undefined : name.slice(0, end)
}
