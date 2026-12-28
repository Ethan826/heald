import { assert, expect, it } from "vitest"
import { batchKind, closingTests, limits } from "./oracle/limits.ts"
import { countErrors } from "./suite-counts.ts"
import { exhaustiveParts, type Command } from "./suite-parts.ts"
import { expectedBatches } from "./suite-registration.ts"

const file = "test/oracle/o1-a.test.ts"
const name = "O1 [0, 250)"
const errorsFor = (steps: unknown) => countErrors([{ file, name, steps }])

it("pins every kind and its rounded limit", () => {
  expect(Object.fromEntries(limits)).toEqual({
    "O1": 18_000_000,
    "K10 E": 14_000_000,
    "K10 R": 22_000_000,
    "O3": 17_000_000,
    "O3 differential": 15_000_000,
    "O3 differential fixture": 25_000_000,
    "O3 differential catalog": 530_000,
    "O3 context": 1_500_000,
    "O3 rehearsal": 7_900_000,
    "K4 E": 88_000,
    "K4 R": 38_000,
    "K5 E": 750_000,
    "K5 R": 580_000,
    "K6 E": 13_000_000,
    "K6 R": 31_000_000,
    "K7 E": 13_000_000,
    "K7 R": 6_800_000,
    "K8 E": 120_000,
    "K8 R": 48_000,
    "K14 E": 110_000,
    "K14 R": 43_000,
    "T05 E": 18_000,
    "T05 R": 6_900,
    "O4 E": 12_000_000,
    "O4 R": 13_000_000,
    "O4 rewriting": 1_100_000,
    "R corpus": 0,
    "R replay": 0,
  })
})

it("accepts the exact limit", () => {
  const limit = limits.get("O1")
  assert(limit !== undefined)
  expect(errorsFor(limit)).toEqual([])
})

it("rejects one step above the limit", () => {
  const limit = limits.get("O1")
  assert(limit !== undefined)
  const steps = limit + 1
  expect(errorsFor(steps)).toEqual([
    `${file}: ${name} (steps ${String(steps)}, limit ${String(limit)}): `
    + "step limit exceeded",
  ])
})

const invalid = [
  { steps: undefined, printed: "undefined", message: "missing step count" },
  { steps: 0, printed: "0", message: "expected at least one step" },
  { steps: -1, printed: "-1", message: "invalid step count" },
  { steps: 0.5, printed: "0.5", message: "invalid step count" },
  { steps: NaN, printed: "NaN", message: "invalid step count" },
  { steps: "5", printed: '"5"', message: "invalid step count" },
]

for (const { steps, printed, message } of invalid) {
  it(`refuses the count ${printed}`, () => {
    expect(errorsFor(steps)).toEqual([
      `${file}: ${name} (steps ${printed}, limit ${String(limits.get("O1"))}): `
      + message,
    ])
  })
}

it("requires zero steps for corpus and replay", () => {
  for (const kind of ["R corpus", "R replay"]) {
    const name = `${kind} [0, 200)`
    expect(countErrors([{ file, name, steps: 0 }])).toEqual([])
    expect(countErrors([{ file, name, steps: 1 }])).toEqual([
      `${file}: ${name} (steps 1, limit 0): step limit exceeded`,
    ])
  }
})

it("reports a kind with no limit, even with a valid count", () => {
  const name = "O3 different [0, 1)"
  expect(countErrors([{ file, name, steps: 1 }])).toEqual([
    `${file}: ${name} (steps 1, limit missing): unknown batch kind`,
  ])
})

const kindsByWorker = [
  { worker: /\/differential\/families\.test\.ts$/, kinds: ["T05 E", "T05 R"] },
  { worker: /\/o1-[abcd]\.test\.ts$/, kinds: ["O1"] },
  { worker: /\/k10-e[0-7]\.test\.ts$/, kinds: ["K10 E"] },
  { worker: /\/k10-r\.test\.ts$/, kinds: ["K10 R"] },
  { worker: /\/o3-e[0-7]\.test\.ts$/, kinds: ["O3"] },
  { worker: /\/o3-reuse\.test\.ts$/, kinds: ["O3 differential fixture"] },
  { worker: /\/oracle-catalog\.test\.ts$/, kinds: ["O3 differential catalog"] },
  { worker: /\/o3-separators\.test\.ts$/, kinds: ["O3 context"] },
  { worker: /\/o3-rehearsal\.test\.ts$/, kinds: ["O3 rehearsal"] },
  { worker: /\/k4\.test\.ts$/, kinds: ["K4 E", "K4 R"] },
  { worker: /\/k5\.test\.ts$/, kinds: ["K5 E", "K5 R"] },
  { worker: /\/k8\.test\.ts$/, kinds: ["K8 E", "K8 R"] },
  { worker: /\/k14\.test\.ts$/, kinds: ["K14 E", "K14 R"] },
  { worker: /\/k7\.test\.ts$/, kinds: ["K7 E", "K7 R"] },
  { worker: /\/o4\.test\.ts$/, kinds: ["O4 E", "O4 R", "O4 rewriting"] },
  { worker: /\/k6-e[0-3]\.test\.ts$/, kinds: ["K6 E"] },
  { worker: /\/k6-r[0-3]\.test\.ts$/, kinds: ["K6 R"] },
  { worker: /\/families-r\.test\.ts$/, kinds: ["R corpus", "R replay"] },
  { worker: /\/sample-[0-3]\.test\.ts$/,
    kinds: ["O1", "K10 E", "O3", "O3 differential", "K6 E"] },
]

const expectedClosing = [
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
]

const expectedKind = (file: string, name: string) =>
  kindsByWorker.find(({ worker }) => worker.test(file))?.kinds.find(kind =>
    name.startsWith(`${kind} [`))

it("classifies every expected registration, including split ranges", () => {
  const commands: ReadonlyArray<Command> =
    ["fast", "node", "exhaustive", ...exhaustiveParts]
  const observedClosing = new Set<string>()
  for (const command of commands) {
    for (const { file, name } of expectedBatches(command)) {
      if (expectedClosing.includes(name)) {
        observedClosing.add(name)
        expect(batchKind(name)).toBeUndefined()
        expect(countErrors([{ file, name, steps: undefined }])).toEqual([])
      } else {
        const kind = expectedKind(file, name)
        expect(kind, name).toBeDefined()
        expect(batchKind(name), name).toBe(kind)
      }
    }
  }
  expect(observedClosing).toEqual(new Set(expectedClosing))
  expect(closingTests).toEqual(observedClosing)
  expect(batchKind("K6 E totals 4")).toBeUndefined()
  expect(closingTests.has("K6 E totals 4")).toBe(false)
  expect(batchKind("K10 R [0, 1) inputs [0, 12)")).toBe("K10 R")
  expect(batchKind("K6 R [0, 1) words [0, 12)")).toBe("K6 R")
})
