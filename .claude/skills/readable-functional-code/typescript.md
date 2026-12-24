# TypeScript house style

Read this when writing or reviewing TypeScript in a project that has
adopted this house style. It applies the rules of SKILL.md to
TypeScript. Effect's API (which combinator replaces a loop, which calls
to ban, how to lift `Option` and `Result`, how to decode) is in the
effect-v4 skill.

## Budgets, file length and line width

Rule 6's per-declaration budgets and rule 7's limits apply to TypeScript
as written: depth 3, 8 branches, 30 lines and 8 local bindings per
top-level declaration, a hard limit of 250 lines per module, and 80
columns. Count `if`, `switch` and conditional expressions where SKILL.md
counts `case`, `if` and guards, and count a declaration's local `const`
bindings where it counts `where` bindings.

## Name what you pass

Rule 2 holds here. First reduce the step to an existing function where
you can, as in "Reduce before you name" below. Give each remaining
lambda passed to `map`, `flatMap`, `filter` or another combinator a
descriptive name, however short it is.

Not this:

```ts
import { Effect, Record, pipe } from "effect"

const readSetting = (key: string) =>
  pipe(
    loadSettings,
    Effect.flatMap((settings) => Effect.fromOption(Record.get(settings, key))),
  )
```

This:

```ts
import { Effect, Record, pipe } from "effect"

const settingIn = (key: string) => (settings: Settings) =>
  Effect.fromOption(Record.get(settings, key))

const readSetting = (key: string) =>
  pipe(loadSettings, Effect.flatMap(settingIn(key)))
```

## Arrow functions

Write every function as an arrow expression, `const total = (lines) =>
...`, never as a `function` declaration or a named function expression.
The lint rules `func-style` (set to `expression`, allowing arrows) and
`prefer-arrow-callback` enforce this. The exception is a generator
passed to `Effect.gen` or `Effect.fn`, because JavaScript has no arrow
generators.

## Document with TSDoc

Every exported declaration gets a TSDoc comment (`/** ... */`) directly
above it. So does a private helper with a rule in it; a one-line adapter
needs none. The comment says what the declaration is or does, its units
and edge cases where they matter, and the reason for the rule it
implements. Readers of exports cannot look up internal records. Omit
citations of rulings or findings and references to tasks. A file-level
`//` comment documents nothing below it, and neither does a line
comment between the TSDoc and the declaration.

Not this:

```ts
// Estimates.
export const estimate = (increases: ReadonlyArray<number>) =>
  Math.max(minEstimatePoints, ...increases)
```

This:

```ts
/**
 * The estimate for a role's next step, in percentage points: the largest
 * recent increase, raised to `minEstimatePoints` if lower, because every
 * reservation reserves at least one point. An empty list gives
 * `minEstimatePoints`.
 */
export const estimate = (increases: ReadonlyArray<number>) =>
  Math.max(minEstimatePoints, ...increases)
```

Check the exports with a gate that reads the syntax tree.
[`tsdoc/tsdoc-gate.ts`](tsdoc/tsdoc-gate.ts) is a reference: copy it
into the project and run it from the check command with a scan minimum,
as in `bun tsdoc-gate.ts --min 60 src`. It needs TypeScript 7.0, whose
parser it reaches through `typescript/unstable/*`. It fails on an export with no
TSDoc, an empty TSDoc, a line comment between the TSDoc and the
declaration, a file that does not parse, and a scan below the minimum.
The top of the file states its blind spots: it sees only that a comment
is there and cannot tell whether the comment is true. It does not check private code,
re-exports or class members. Private helpers rest on review.
`checks/readable-functional-code-tsdoc` in this repository holds the
gate's own must-fail cases and mutants.

## Name the decision when a value may be missing

Rule 4 covers `undefined` and `null` too. A conditional that turns a
possibly missing value into a `Result`, or that hands the value to a
function when it is present, is an eliminator written by hand. Use the
corresponding Effect function, such as `Result.all`,
`Result.fromOption` or `Option.map`. An arm that does work of its own
keeps the conditional, as in rule 4.

Absence in your own data is an `Option`, never `undefined`. Read a native
result that may be missing with `Option.fromNullishOr` where it arrives, and
return an `Option` from a function that may find nothing. To turn the
absence into a failure, use `Result.fromOption` on the `Option`. At a
boundary, a guard on incoming data may use `Predicate.isNullish`, as in
effect-v4.

Not this:

```ts
import { Result } from "effect"

const checkAll = (texts: ReadonlyArray<string>) => {
  const results = texts.map(checkText)
  const failure = results.find(Result.isFailure)
  return failure === undefined
    ? Result.succeed(results.flatMap((result) =>
        Result.isSuccess(result) ? [result.success] : []))
    : Result.fail(failure.failure)
}
```

This:

```ts
import { Array, Result } from "effect"

const checkAll = (texts: ReadonlyArray<string>) =>
  Result.all(Array.map(texts, checkText))
```

Look for the function in Effect before you write or name a helper. Code
that cannot depend on Effect holds a small version with the same name and
behavior, in one module beside the type it works on, and a test compares
it with Effect's. The conditional then appears once, inside that helper.

## Reduce before you name

Before you name a lambda, look for the function it already is.

| Written by hand | When | What it is |
| --- | --- | --- |
| `(value) => check(value)` | `check` is unary and independent of `this` | `check` |
| `(rule) => rule(text)` | `rule` is called with `text` alone | `apply(text)` from `effect/Function` |
| `Option.match(option, { onNone: Option.none, onSome: (a) => Option.some(f(a)) })` | `f` returns a plain value | `Option.map(option, f)` |
| `Option.match(option, { onNone: Option.none, onSome: f })` | `f` returns an `Option`, possibly with a different payload type | `Option.flatMap(option, f)` |
| the same, where `f` returns its argument | the present value is itself an `Option` | `Option.flatten(option)` |
| `Result.match(result, { onFailure: Result.fail, onSuccess: (a) => Result.succeed(f(a)) })` | `f` returns a plain value | `Result.map(result, f)` |
| `Result.match(result, { onFailure: Result.fail, onSuccess: f })` | `f` returns a `Result`, possibly with a different payload type | `Result.flatMap(result, f)` |
| `Option.match` or `Result.match` | the missing or failed arm supplies a fallback value | keep the `match` |
| `Result.flatMap` of a conditional that succeeds or fails | the success value passes through unchanged | `Result.filterOrFail` |

In the map and flatMap rows the missing or failed arm stays as it is.

A wrapper such as the first is often there because a `const` is used
before it is declared. Move the declaration up where reduction is safe.
Replace `(x) => f(x)` with `f` only if `f` is unary, with no optional,
rest or overloaded second parameter, and `f` does not depend on `this`.
Keep `(key) => cache.get(key)` to preserve the receiver of the method.
Keep `(text) => parseInt(text)` and `(n) => String.repeat(n)` in a map.
The map passes an index as a second argument, which `parseInt` takes as
a radix. `String.repeat` is dual, so the second argument makes the call
run at once and throw. See effect-v4's "Argument shape" and its table
of names that changed in 4.2.1.

Stop when TypeScript infers `unknown`, or when the shorter form needs its
types spelled out. That is not simpler.

## Run a value through a pipe

A chain such as `f(a)(g(b)(x))` reads from the inside out. Start from
the value and list the steps in the order they run. Use `flow` when
there is no value yet and the result is a function.

A call directly on the result of another call is a finding, except
where Effect's own signature takes its arguments in two calls. Keep
forms such as `Effect.fn("name")(...)`, `Context.Service<X, S>()(...)`,
`Schema.TaggedError<X>()(...)`, `Schema.TaggedClass<X>()(...)` and
`Schema.decodeUnknownEffect(schema)(input)`. A function built with
`dual` has a data-first form. Applying its data-last form by hand, as in
`Result.mapError(f)(result)`, is a finding. Use `pipe(result,
Result.mapError(f))` or `Result.mapError(result, f)`.

Not this:

```ts
import { Result } from "effect"

const checkShare = (text: string) =>
  Result.mapError(shareFault)(Result.map(textOf)(checkName(text)))
```

This:

```ts
import { pipe, Result } from "effect"

const checkShare = (text: string) =>
  pipe(text, checkName, Result.map(textOf), Result.mapError(shareFault))
```

For code that uses no Effect, a lint can refuse calls on calls with the
syntax selector `CallExpression > CallExpression.callee`. The selector
also matches Effect's allowed two-call signatures, so use review for
Effect code.

## Never switch a lint rule off

No comment may switch a lint rule off, in source or in tests. If a rule
is wrong for a case, raise it so the owner changes the lint.
gate-integrity covers that discipline.

For `rigor/no-unbounded-recursion`, replace recursion with a stack-safe
combinator or obtain a record in the owner-controlled external approval
manifest's `boundedRecursions` array. The owner reviews the proof of a
fixed `maxDepth` of at most 64. A `@recursionBound` tag cannot switch the
check off. Every project check runs the uncached audit as described in
[effect-v4's lint README](../effect-v4/lint/README.md), for example
`bun lint-bundle/recursion.audit.js --root . --source-root src --approvals ../approved.json --min-files 25 --expect-file src/domain/known.ts`,
with the project's reviewed source root, scan floor and named files.
