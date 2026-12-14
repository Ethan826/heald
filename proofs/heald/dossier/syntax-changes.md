# Syntax-only changes to the approved text

The owner approved the Statement blocks of the design's section 10 as
exact text (design ruling 14, design task ruling C14). Task T02a makes
that text elaborate as written. Where Lean needs a change of syntax
only, such as a renamed library function, a `decide`, a termination
hint, an implicit argument made explicit or a Mathlib import, the change
is listed here. A change that alters what a definition computes or what
a statement means is never made; it goes to the owner.

`test/docs/statements.test.ts` reads this file. It applies a
declaration's entries in file order, each within the declaration it
names (for a `mutual` group, within that member alone). It fails on an
entry with no reason, on one whose "after" text equals its "before"
text, on a "before" text that is not in its declaration or matches more
than once there once the entries before it are applied, on an entry
whose "after" text adds or removes a Lean command keyword, `in` or an
attribute, on an entry that is never applied, and on any difference
between approved and Lean text that no entry covers. Its command checks
use a list of command words, so they can only add failures. The
command boundaries that decide are Lean's own: `bun run proofs` parses
each module with Lean's frontend and fails unless its commands are
exactly C2's, so an after text that adds any command fails, whatever
its keyword. Neither check can see whether a change alters meaning:
each reviewer reads every entry, its declaration, and the module's
commands around it.

Each entry is a section headed `### Change <n>`, with these bullets.

- A declaration entry: `Kind: declaration`, `Block`, `Declaration` and
  `Reason`, then the exact text under `Before:` and `After:`, each in a
  fenced `lean` block. The test compares text after collapsing each run
  of whitespace to one space.
- An import entry: `Kind: import`, `Module`, `Line` (one
  `import Mathlib....` line that the module adds) and `Reason`.

## Entries

### Change 1

- Kind: declaration
- Block: 1
- Declaration: `seval`
- Reason: Lean 4.35.0 rejects the pattern `⟨d, _⟩` here with "Invalid
  `⟨...⟩` notation: The expected type of this term could not be
  determined", because it elaborates the function before it learns the
  element type of `ds.attach`. The ascription states that type,
  `{x // x ∈ ds}`, which is the type `List.attach` gives; the function
  and the value it computes are unchanged.

Before:

```lean
fun ⟨d, _⟩ => seval G e d
```

After:

```lean
fun (⟨d, _⟩ : {x // x ∈ ds}) => seval G e d
```

### Change 2

- Kind: declaration
- Block: 2
- Declaration: `eval`
- Reason: the same error and the same ascription as change 1, at the
  same construct in the lowered evaluator.

Before:

```lean
fun ⟨d, _⟩ => eval g m d
```

After:

```lean
fun (⟨d, _⟩ : {x // x ∈ ds}) => eval g m d
```
