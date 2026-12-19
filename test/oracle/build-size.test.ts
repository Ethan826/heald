import { Match, Option } from "effect"
import { assert, expect, it } from "vitest"
import type { Grammar } from "../../src/domain/Grammar.ts"
import type { KindClass } from "../../src/domain/TerminalAlgebra.ts"
import { build, first, root, second, single } from "./build-support.ts"
import type { EKind, Expr, Token } from "./description.ts"

it("snapshots caller-owned source containers at build time", () => {
  const action = { _tag: "Tag" as const, name: "before" }
  const source: Expr<EKind> = { _tag: "Map", action, source: first }
  const description = single(source)
  const rules = build(description)
  expect(Reflect.set(action, "name", "after")).toBe(true)
  expect(Reflect.set(description, "start", "T")).toBe(true)
  expect(rules.start).toBe("S")
  const candidate = rules.root()
  assert(Option.isSome(candidate))
  Match.value(candidate.value).pipe(
    Match.tag("Map", (node) => { node.open((child, apply) => {
      Match.value(child).pipe(
        Match.tag("Pure", ({ value }) => {
          expect(apply(value)).toEqual({ _tag: "Tag", name: "before", value })
        }),
        Match.orElse(() => expect.unreachable("expected Pure")),
      )
    }) }),
    Match.orElse(() => expect.unreachable("expected Map")),
  )
})

it("builds a million alternatives without a rest argument overflow", () => {
  const started = Date.now()
  const alternatives = Array.from({ length: 1_000_000 }, () => first)
  alternatives[alternatives.length - 1] = second
  const description = single({ _tag: "Alt", alternatives })
  expect(() => build(description)).not.toThrow()
  Match.value(root(description)).pipe(
    Match.tag("OneOf", (node) => {
      expect(node.alternatives).toHaveLength(1_000_000)
      const pureCount = node.alternatives.reduce((count, child) =>
        count + Match.value(child).pipe(
          Match.tag("Pure", () => 1), Match.orElse(() => 0),
        ), 0)
      expect(pureCount + 1).toBe(1_000_001)
      expect(node.alternatives.at(-1)).toEqual(second)
      expect(Object.isFrozen(node.alternatives)).toBe(true)
      expect(Reflect.set(alternatives, 0, second)).toBe(true)
      expect(node.alternatives[0]).toEqual(first)
    }),
    Match.orElse(() => expect.unreachable("expected OneOf")),
  )
  expect(Reflect.set(description, "start", "X")).toBe(true)
  process.stdout.write(`Wide build (ms): ${String(Date.now() - started)}\n`)
}, 30_000)

it("builds one hundred thousand maps without using the call stack", () => {
  const started = Date.now()
  let source: Expr<EKind> = second
  for (let index = 0; index < 100_000; index += 1) {
    source = { _tag: "Map", action: { _tag: "Id" }, source }
  }
  expect(() => build(single(source))).not.toThrow()
  type Node = Grammar<Token<EKind>, KindClass<EKind>, unknown>
  let node: Node = root(single(source))
  let count = 0
  const child = (grammar: Node) =>
    Match.value(grammar).pipe(
      Match.tag("Map", (mapped) => mapped.open((body) => Option.some(body))),
      Match.orElse(() => Option.none()),
    )
  let next = child(node)
  while (Option.isSome(next)) {
    node = next.value
    count += 1
    next = child(node)
  }
  expect(count).toBe(100_000)
  expect(node).toEqual(second)
  process.stdout.write(`Deep build (ms): ${String(Date.now() - started)}\n`)
}, 30_000)
