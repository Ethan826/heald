# Use cases

heddle is general purpose. Its first user is fourth-out, and that use
sets the bar, but nothing in heddle's core may know about baseball.

## First user: fourth-out's raw editor

fourth-out (`~/Desktop/fourth-out`) is a phone-first baseball
scorekeeper. One of its editors takes Retrosheet event lines typed by
hand, such as:

```text
play,3,0,fraza001,31,BBBCX,S8/L8LM.1-2
```

It checks the line while it is typed (its `vision.md`, "The raw
editor"). That needs two grammars:

- The pitch string (`BBBCX`): one character per pitch or marker, with
  markers such as `>` (runner going), `1` (pickoff throw to first) and
  `+` (the next pickoff throw is by the catcher).
- The event field (`S8/L8LM.1-2`): a play code with fielders, then
  modifiers after `/`, then advances after `.`, separated by `;`, with
  nested parameters in parentheses (`BX2(7E4)`, `3-H(E4/TH)(UR)(NR)`).

fourth-out's `docs/references/retrosheet-notes.md` records the codes,
read from Retrosheet's event file page on 2026-12-13. A copy of the
grammar's shape is enough for heddle's tests; heddle never depends on
fourth-out.

What the editor needs from heddle:

| Need | Example |
| --- | --- |
| Where the line went wrong | `S8/L8LM.1-5`: position 11, "5 is not a base" |
| What may come next | after `S8/L8LM.1-`: a base number (`2`, `3`) or `H` |
| Partial input is normal | `S8/L8` is incomplete, which is fine while typing |
| Known quirks accepted with a name | fourth-out's prior art notes that boxball-rs accepts divergences found in real records and gives each one a name |
| Small and fast enough for every keystroke | lines are under 100 characters |

fourth-out's Format layer will take heddle as a dependency, reviewed in
its `docs/dependency-intake.md`. Its backlog records the decision
(`docs/backlog.md`, "Retrosheet parsing").

## Second grammar, to show heddle is general

Proposed, for the owner to choose: JSON (well known, recursive, with a
published grammar to check against) or a small configuration language.
It must need no change to heddle's core.

## Other uses the analysis serves

- Completion in any small language: a command line, a query box, a
  configuration file.
- Help text and syntax diagrams generated from the grammar, as
  optparse-applicative does for command lines.
- Test generation: the analysis can enumerate short valid inputs, which
  property-based tests can use.
