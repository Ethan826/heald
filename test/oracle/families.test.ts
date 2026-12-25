import { assert, expect, it } from "@effect/vitest"
import {
  batchErrors, expectedBatches, isBatch, partBatchErrors, type Registration,
} from "../suite-registration.ts"
import { exhaustiveParts, fileErrors, selection } from "../suite-selection.ts"
import { succ, zero } from "../../src/domain/Natural.ts"
import type { RKind, Token } from "./description.ts"
import { familyE } from "./families.ts"
import { expressionsE } from "./exhaustive.ts"
import { frozenTree } from "./frozen.ts"
import { joinTallies } from "./r-tally.ts"

const wordKeys = (words: ReadonlyArray<ReadonlyArray<unknown>>) =>
  words.map((word) => JSON.stringify(word))

const orderedWords = <T>(alphabet: ReadonlyArray<T>, length: number) => {
  const all: Array<ReadonlyArray<T>> = [[]]
  for (let size = 1; size <= length; size += 1) {
    const count = alphabet.length ** size
    for (let ordinal = 0; ordinal < count; ordinal += 1) {
      const word = Array.from({ length: size }, (_, index) =>
        alphabet[Math.floor(ordinal / alphabet.length ** (size - index - 1))
          % alphabet.length])
      all.push(word.filter((token) => token !== undefined))
    }
  }
  return all
}

const tokens = <K extends RKind>(kinds: ReadonlyArray<K>, both: boolean) =>
  kinds.flatMap((kind): ReadonlyArray<Token<K>> => both
    ? [{ kind, payload: zero }, { kind, payload: succ(zero) }]
    : [{ kind, payload: zero }])

it("shares exact E inputs and ordered prefixes on early consumption", () => {
  const iterator = familyE()[Symbol.iterator]()
  const first = iterator.next()
  assert(!first.done)
  const kinds = ["a", "b"] as const
  const kindWords = orderedWords(tokens(kinds, false), 5)
  const payloadWords = orderedWords(tokens(kinds, true), 2)
  expect(first.value.inputs).toEqual([...kindWords, ...payloadWords])
  expect(first.value.prefixes).toEqual(orderedWords(tokens(kinds, false), 4))
  expect(first.value.memberInputs).toEqual([])
  expect(new Set(wordKeys(first.value.inputs)).size).toBe(77)
  expect(first.value.inputs).toHaveLength(84)
  expect(first.value.prefixes).toHaveLength(31)
  expect(Object.isFrozen(first.value)).toBe(true)
  expect(Object.isFrozen(first.value.inputs)).toBe(true)
  expect(frozenTree(first.value)).toBe(true)
  expect(Reflect.set(first.value.grammar, "start", "X")).toBe(false)
  expect(Reflect.set(first.value.inputs, 0, [])).toBe(false)
  expect(Reflect.set({ start: "0" }, "start", "X")).toBe(true)
  const second = iterator.next()
  assert(!second.done)
  expect(second.value.inputs).toBe(first.value.inputs)
  expect(second.value.prefixes).toBe(first.value.prefixes)
})

it("replays each ordered E grammar with unique reconstructible IDs", () => {
  const started = Date.now()
  const expressions = expressionsE(3)
  const indexes = new Map(expressions.map((body, index) =>
    [JSON.stringify(body), index]))
  const replay = familyE()[Symbol.iterator]()
  const seen = new Set<string>()
  let count = 0
  for (const generated of familyE()) {
    const other = replay.next()
    assert(!other.done)
    expect(generated.id).toBe(other.value.id)
    expect(generated.grammar).toEqual(other.value.grammar)
    const bodies = generated.grammar.rules.map(([, body]) =>
      indexes.get(JSON.stringify(body)))
    expect(generated.id).toBe(`E:${String(bodies.length)}:${bodies.join(":")}`)
    seen.add(generated.id)
    count += 1
  }
  expect(replay.next().done).toBe(true)
  expect([count, seen.size]).toEqual([168510, 168510])
  process.stdout.write(`E replay (ms): ${String(Date.now() - started)}\n`)
}, 60_000)

it("joins later R tallies into every field", () => {
  const first = {
    ids: new Set(["R:first"]), counts: new Set([1]), payloads: new Set([0]),
    coverage: new Set(["Term"]), maximum: 1, inputCount: 20, memberCount: 3,
    references: { total: 2, foreign: 0 },
  }
  const later = {
    ids: new Set(["R:later"]), counts: new Set([2]), payloads: new Set([1]),
    coverage: new Set(["Pure"]), maximum: 5, inputCount: 30, memberCount: 5,
    references: { total: 7, foreign: 4 },
  }
  expect(joinTallies([first, later])).toEqual({
    ids: new Set(["R:first", "R:later"]), counts: new Set([1, 2]),
    payloads: new Set([0, 1]), coverage: new Set(["Term", "Pure"]),
    maximum: 5, inputCount: 50, memberCount: 8,
    references: { total: 9, foreign: 4 },
  })
})

const [partA, partB, partK10O1] = exhaustiveParts
const key = ({ file, name }: Registration): string => `${file}: ${name}`
const unexpected = (batch: Registration) =>
  `unexpected or repeated: ${key(batch)}`
const missingError = (batch: Registration) => `missing: ${key(batch)}`

it("joins exhaustive batches once and checks each part's batches", () => {
  const files = selection()[partK10O1]
  const removed = "test/oracle/o1-a.test.ts"
  const label = "reported exhaustive:k10-o1 file"
  expect(fileErrors(label, files, files.filter((file) => file !== removed)))
    .toEqual([`missing ${label}: ${removed}`])
  const batches = expectedBatches(partK10O1)
  const [o1, ...rest] = batches
  assert(o1 !== undefined)
  expect(o1.file).toBe("test/oracle/o1-a.test.ts")
  expect(batchErrors(partK10O1, rest)).toEqual([missingError(o1)])
  expect(batchErrors(partK10O1, [...batches, o1])).toEqual([unexpected(o1)])
  const partBatches = { [partA]: expectedBatches(partA),
    [partB]: expectedBatches(partB), [partK10O1]: batches }
  const [first, ...restA] = partBatches[partA]
  const [second, ...restB] = partBatches[partB]
  assert(first !== undefined && second !== undefined)
  expect(partBatchErrors({ ...partBatches, [partK10O1]: [...batches, o1] }))
    .toEqual([unexpected(o1)])
  expect(partBatchErrors({ ...partBatches, [partA]: [],
    [partB]: [...partBatches[partA], ...partBatches[partB]],
  })).toEqual([`empty batches for ${partA}`, `wrong batches for ${partB}`])
  expect(partBatchErrors({ ...partBatches,
    [partA]: [second, ...restA], [partB]: [first, ...restB],
  })).toEqual([`wrong batches for ${partA}`, `wrong batches for ${partB}`])
})

it("reports missing and repeated family R registrations in Bun and Node",
  () => {
    const file = "test/oracle/families-r.test.ts"
    const replay = "R replay [0, 200)"
    const totals = "R corpus totals"
    const seeds = "R replay order and seeds"
    for (const command of ["fast", "node"] as const) {
      const expected = expectedBatches(command)
      const own = expected.filter((batch) => batch.file === file)
      expect(own).toHaveLength(22)
      expect(own.every(({ name }) => isBatch(name))).toBe(true)
      for (const name of [replay, totals, seeds]) {
        expect(batchErrors(command,
          expected.filter((batch) => batch.name !== name)))
          .toEqual([missingError({ file, name })])
      }
      expect(batchErrors(command, [...expected, { file, name: replay }]))
        .toEqual([unexpected({ file, name: replay })])
    }
  })
