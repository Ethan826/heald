# T02d: the CommonMark cross-check of the approved Statement blocks

## Task

The owner approved the design's 13 Statement blocks at commit `273371e`.
`test/support/statements.ts` is the only reader of that approved text
(T02a's task, `docs/plans/2026-12-13-t02-lean-statements-task.md`,
criterion C4). It tracks fences by hand (`statements.ts:119-185`) and
holds the design to the Markdown subset the design uses: no control byte
but LF (ruling R14, `statements.ts:37-41`), no HTML comment or line that
could open an HTML block (R10, `statements.ts:30-36`), one fence shape and
no unusual Unicode (R16, `statements.ts:42-50`). Five of T02a's reviews
each found a new way to hide or forge a Statement block through Markdown
structure; the fixtures for them are in `test/docs/statements.test.ts`,
lines 247 to 492. What converged was refusing input outside the subset.

The owner ruled on 2026-12-14 (`docs/backlog.md:155-159`) that a pinned
CommonMark reference parser cross-checks the 13 blocks, their count and
their contents, after a dependency-intake review. The backlog and T02b's
task (`docs/plans/2026-12-14-t02b-axioms-gate-task.md:19`) placed this in
T02c; it is now its own tranche, T02d. T02d adds a check that parses the
design with `commonmark` 0.31.2, finds every Statement code block the
parser sees, and fails unless there are exactly the 13 the extractor
verified, each in the approved shape and with the same content. It must
catch each hiding case by itself, with the extractor's result held
fixed, so that it is a second line of defense and not a copy of the
first.

Read AGENTS.md, T02a's C4, `test/support/statements.ts`,
`test/docs/statements.test.ts`, `test/support/node.d.ts`, the
`commonmark` entry in `docs/dependency-intake.md`, and the skills
`gate-integrity` (sections 2, 3 and 7) and `test-first`. The parser's
source is in `node_modules/commonmark/lib/`; `blocks.js` and `node.js`
are the parts this task cites.

## Input domain

- The design, `docs/plans/2026-12-13-heald-design.md`, read through
  `readText` and `designPath` from `test/support/statements.ts`.
- The extractor's verified blocks for the same tree, from
  `readVerifiedBlocks` in `test/support/statements.ts`.
- `commonmark` 0.31.2 and its three dependencies, installed from
  `bun.lock` (C1). It ships no types; C2 declares the part this task
  uses.
- The node types the parser produces for the design at the session's
  base commit (C5). The coordinator's census, by `grep` and not by the
  parser, expects `document`, `heading`, `paragraph`, `text`,
  `softbreak`, `code`, `list`, `item` and `code_block`, and no block
  quote, HTML, link, image, emphasis or thematic break. The design has
  31 fenced code blocks, all opened at column 0: 13 `lean`, 10 `ts`, 6
  `text`, 1 `json` and 1 `toml`.

Outside the domain, the check fails with a message that names what it
found and its line:
- any node type outside C5's accepted set;
- any `-- Statement.` text in an HTML node or in a code block anywhere
  but the first line of a Statement code block (C4);
- a parse that throws (the check wraps it; C4).

The cross-check does not look at prose, code spans, control bytes,
Unicode categories or fence shapes that hold no marker. Those stay the
extractor's (R14, R16). Its header says so (C9).

## Rulings (coordinator, 2026-12-14; all settled)

### C1. The dependency is committed already

Before this session the coordinator ran `bun add -E -d
commonmark@0.31.2`, which pins it exactly as a devDependency, and
committed `package.json`, `bun.lock` and the intake entry in
`docs/dependency-intake.md`. The installed tree in `node_modules` matches
that lockfile. Never change the pin, never run `bun add`, `bun install`,
`bun update` or `npm`, and never fetch anything: the sandbox has no
network. Never edit the intake entry; a fact it gets wrong goes in the
handoff.

### C2. A declaration file, one reviewed member at a time

The project installs no type package it has not reviewed, and
`@types/commonmark` (0.27.10) was written for an older version. Write
`test/support/commonmark.d.ts`, in the style of `test/support/node.d.ts`:
a header saying why it exists, then `declare module "commonmark"` with
exactly these declarations, each with a one-line TSDoc comment that says
what the runtime does:

- `type Position = readonly [number, number]`: a 1-based line and
  column.
- `interface Node`, with exactly:
  - `readonly type: string`. A string and not a union, so a type the
    check does not know reaches its fail-closed branch.
  - `readonly parent: Node | null`, null only for the document.
  - `readonly literal: string | null`.
  - `readonly info: string | null`. It is a string for a fenced code
    block and null for every other node, an indented code block
    included: the `Node` constructor sets `_info` to null
    (`lib/node.js:81`), and only the fenced branch of `code_block`'s
    `finalize` sets it (`lib/blocks.js:436-444`).
  - `readonly sourcepos: readonly [Position, Position] | undefined`.
    Block nodes have it; inline nodes are built without it
    (`lib/inlines.js`, every `new Node(...)`), so it is `undefined`
    there.
  - `walker(): NodeWalker`.
- `interface NodeWalkerEvent` with `readonly entering: boolean` and
  `readonly node: Node`.
- `interface NodeWalker` with `next(): NodeWalkerEvent | null`.
- `class Parser` with a constructor that takes no argument and
  `parse(input: string): Node`. A class, so the type checker requires
  `new`: `Parser` reads `this.doc` (`lib/blocks.js:983-1017`), which
  throws when it is called without `new` in a module.

0.31.2 has no public `isFenced`, `fenceChar`, `fenceLength` or
`fenceOffset`; those exist only as the private fields `_isFenced` and so
on (`lib/node.js`, `lib/blocks.js:559-563`). Declare no member whose
name starts with `_`, and read none. C4 tells fenced from indented by
`info` and checks the delimiters through `sourcepos`.

The file name differs from C4's module on purpose: beside a
`commonmark.ts`, TypeScript would take `commonmark.d.ts` as that
module's declaration and drop the ambient module.

### C3. The declaration is checked against the installed package

A contract test in `test/docs/crosscheck.test.ts` (skill
`gate-integrity`, section 7) fails unless:

- `package.json` lists `commonmark` under `devDependencies` as exactly
  `0.31.2`, and `node_modules/commonmark/package.json` has `version`
  `0.31.2`. Read both with `readText` and `parseJson`.
- The runtime module's export names, read with `import * as` and
  sorted, are exactly `HtmlRenderer`, `Node`, `Parser`, `Renderer` and
  `XmlRenderer` (`lib/index.js`).
- On the parsed design, every node the walker visits has each declared
  member with its declared runtime type: `type` a string; `parent` a
  node, or null for the document alone; `literal` and `info` each a
  string or null; `sourcepos` `undefined` or two pairs of positive
  integers; `walker` a function. Each event has a boolean `entering` and
  a node. Read each member into a value typed `unknown` before testing
  it, so the test checks the runtime value and the linter does not call
  the test unnecessary. The test asserts it visited at least as many
  nodes as C8's floor.
- The members the test checks are exactly the members the declaration
  file declares, both ways. Read `test/support/commonmark.d.ts` with the
  TypeScript compiler's parser (`createSourceFile` from `typescript`,
  already a devDependency) and compare each declaration's name and each
  interface's or class's member names with the test's own table. Text
  matching does not count.

### C4. The cross-check

Write `test/support/crosscheck.ts`. It exports one function,
`crossCheck(design: string, verified: ReadonlyArray<Block>):
ReadonlyArray<string>`, which returns findings and never text, so
nothing can take approved text from it. It imports the `Block` type
from `test/support/statements.ts` and nothing else of the extractor.

It parses with `new Parser()` inside `Result.try`; a throw is the
finding `commonmark could not parse the design`. It walks the document
with `walker()`, takes each node once on its entering event, and
classifies it. Lines are 1-based, as CommonMark counts them: LF, CR LF
and a bare CR each end a line (`lib/blocks.js:54`). A block node's line
is its `sourcepos` start line. An inline node's line is that of its
nearest ancestor that has a `sourcepos`. Where the check reads a line of
the design itself, it splits the text with that same pattern, so its
line numbers agree with the parser's.

Definitions:
- The marker is `-- Statement.`.
- A marker line is a line of a code block's `literal` that, after any
  leading spaces, starts with the marker.
- A Statement code block is a `code_block` whose `literal`'s first line
  starts with the marker, at its first character.

Findings, with their exact text (`N` is a line, `K` a position among the
Statement code blocks in document order, from 1):
1. Census: `commonmark line N: a <type> node, which the cross-check does
   not accept` for each node whose type is outside C5's set.
2. HTML: `commonmark line N: a <type> node whose text holds "-- Statement."`
   for each `html_block` or `html_inline` whose `literal` contains the
   marker anywhere.
3. Stray marker: `commonmark line N: a code block with a "-- Statement."
   line that is not the first line of a Statement code block`, once per
   code block, for any marker line in a code block that is not a
   Statement code block, and for any marker line after the first in one
   that is.
4. Shape, for each Statement code block, in this order:
   - `Statement code block K (commonmark line N): it sits inside a
     <type>; a Statement block is top-level` when its parent is not the document;
   - `Statement code block K (commonmark line N): it is an indented code
     block; a Statement block is fenced` when `info` is null, and then no further
     shape finding for it;
   - `Statement code block K (commonmark line N): its info string is
     "<info>"; a Statement block's is "lean"` when `info` is not exactly `lean`;
   - `Statement code block K (commonmark line N): its opening line is not
     exactly "```lean"` when the design's line at its `sourcepos` start
     line is not exactly that text;
   - `Statement code block K (commonmark line N): its closing line is not
     exactly "```"` when the design's line at its `sourcepos` end line is
     not exactly that text. A closing fence ends its block on the fence's
     own line (`lib/blocks.js:409-413`). A block that ends without one
     ends on the line before its container closes, or on the document's
     last line (`:204`, `:967`), and `finalize` records that line as the
     end (`:903-906`). That line is content, never a lone "```" (which
     would have closed the block), so this finding catches a missing
     closing fence.
5. Count: when the parser finds a number of Statement code blocks other
   than `verified.length`, one finding: `the parser finds C Statement
   code blocks, at commonmark lines L1, L2, ...; the extractor verified
   E`. Positions mean nothing then, so no content finding follows.
6. Content: when the counts agree, for each K whose block's `literal` is
   not equal to `verified[K-1].text`:
   `Statement code block K (commonmark line N): its content differs from
   verified block K`.

Findings come in the order of this list; within a kind, in document
order.

### C5. The accepted node types are the ones the design uses

Before writing the check, run the pinned parser on the design and count
each node type, with a throwaway `bun -e` script or test that you do not
commit. Put that census in the header of
`test/support/crosscheck.ts`, and make the accepted set exactly the
types it found: a constant in the module. C8 tests the set both ways.

The coordinator ran this census on 2026-12-14, with commonmark 0.31.2
on the design at `7d41c52`: `document` 1, `heading` 104, `paragraph`
506, `text` 7366, `softbreak` 2450, `code` 3442, `list` 48, `item` 178,
`code_block` 31 (`lean` 13, `ts` 10, `text` 6, `json` 1, `toml` 1), and
13 code blocks whose content starts `-- Statement.`. Your census must
reproduce it.

If the census differs from the Input domain's list only by inline types
among `emph`, `strong` and `linebreak`, accept them and say so in the
handoff. If it holds `block_quote`, `html_block`, `html_inline`,
`custom_block`, `custom_inline`, `link`, `image` or `thematic_break`, or
a fenced-block count other than the Input domain's, stop and report it:
the design differs from what this task was written against.

### C6. What "the same content" means

`Block.text` is the text between the two fence lines, each line followed
by LF, delimiters excluded (`statements.ts:70` and `:234`). For a fenced
block, the parser's `literal` is the content lines after the opening
line, each followed by LF, with up to the opening fence's indentation
removed from each (`lib/blocks.js:92`, `:416-421`, `:436-444`). A fence
at column 0 removes nothing. So the comparison is JavaScript string
equality of `literal` and `text`, with no normalization. The delimiter
lines are not in either string; C4's opening-line and closing-line
findings check them against the design's own lines.

The corresponding block is the one at the same position: the K-th
Statement code block in document order, the walker's order, against
`verified[K-1]`. Never match by header.

### C7. The fixtures hold the extractor's result fixed

Put the check's tests in a new file, `test/docs/crosscheck.test.ts`.
`statements.test.ts` runs its fixtures through `checkProject`, which
runs the extractor, so a fixture there cannot show that the parser alone
catches a case, and its fixtures are not to be edited. Read the approved
blocks once with `readVerifiedBlocks` on the unedited tree, and fail the
file if that read fails. Each fixture then calls
`crossCheck(editedDesign, approved)`, or for the rows marked "extractor"
`crossCheck(design, editedBlocks)`, and asserts the exact list of
findings with `toEqual`, lines computed from the edited text with C4's
line split, never written as numbers. Each must-fail fixture is
rebuilt here from the edit `statements.test.ts` makes, at the line
given; do not import from that file.

Must fail, with the findings the coordinator predicts from reading
`lib/blocks.js` (not from running it; see C10):

| Fixture | Source | Predicted findings |
| --- | --- | --- |
| An added block at the end | `statements.test.ts:262` | count |
| Added in four backticks | `:282` | count; 14 opening, closing |
| Added in tildes | `:282` | count; 14 opening, closing |
| Added in a fence indented three spaces, with text after `lean` | `:282` | count; 14 info, opening, closing |
| Added with a longer closing fence | `:282` | count; 14 closing |
| Added and never closed | `:292` | count; 14 closing |
| Added in a block quote | `:297` | census `block_quote`; count; 14 top level, opening, closing |
| Block 6 with one space before every line | `:302` | 6 opening, closing (content equal) |
| Block 6 in an HTML comment | `:311` | census `html_block`; HTML; count |
| An HTML comment alone | `:319` | census `html_block` |
| Block 6 in `<pre>` | `:325` | census `html_block`; HTML; count |
| Bare CR before `<pre>` and `</pre>` | `:339` | as the `<pre>` row, at CommonMark lines |
| A tab inside block 6 | `:368` | content 6 |
| Each of the six HTML openers | `:374` | census `html_block` |
| Tilde fence with U+2028 around the last block | `:415` | stray marker; count |
| List item with `  ~~~`, then `<pre>`, before the last block | `:433` | census `html_block`; HTML; count |
| Block 9 removed | `:471` | count |
| Block 6 duplicated | `:476` | count |
| Blocks 6 and 7 swapped | `:484` | content 6, 7 |
| Whitespace edit in block 6 | `:248` | content 6 |
| Body edit in block 13 | `:255` | content 13 |
| An added Statement block in a list item, indented two spaces | new | count; 14 top level (`item`), opening, closing |
| An added Statement block as indented code, before the design's first line | new | count; 1 indented |
| `<span title="-- Statement. ...">here</span>` in a paragraph | new | census `html_inline` twice; HTML once |
| A `text` fence whose second line starts with the marker | new | stray marker |
| A `lean` fence whose first line is blank and second the marker | new | stray marker |
| Extractor: block 6's text with one space added | new | content 6 |
| Extractor: block 13 left out | new | count |
| Extractor: blocks 6 and 7 swapped | new | content 6, 7 |

The design ends inside a list item whose content is indented two
spaces. A line appended after it with that indentation or more continues
the item, so the indented-code fixture goes before the design's first
line, where it is block 1. The list-item fixture's `- item` joins the
design's last list as a new item; its block's parent is still an
`item`.

Must pass, each asserting `[]` (near-miss twins):
- the design as it is;
- `<pre>` inside a `text` fence, and `    <pre> as indented code`
  (`statements.test.ts:381`);
- a four-backtick `lean` fence holding `-- Sketch.` (`:386`), and a
  four-backtick `text` fence holding a `lean` fence (`:391`). The
  extractor rejects both by shape; neither holds the marker, so the
  cross-check passes them;
- the `c++-17` fence (`:396`);
- an indented backtick `text` fence (`:446`), which the extractor
  rejects by shape;
- a `text` fence whose first line is `-- Statements are approved in 10.8`;
- a paragraph with a code span that holds the marker, mid-line.

### C8. The scan is not vacuous

On the design as it is, the test asserts: the parser finds exactly 31
fenced code blocks and the indented-block count the census found; their
info strings are 13 `lean`, 10 `ts`, 6 `text`, 1 `json` and 1 `toml`;
there are exactly 13 Statement code blocks, and the 13th's first line is
`-- Statement. Heald/Parser.lean.`; the extractor verified exactly 13
blocks. It asserts that the census of the design equals the accepted
set exactly: each accepted type occurs, and no other does.

### C9. The header and the records

`test/support/crosscheck.ts` opens with a header in the style of
`statements.ts`: what it checks, citing this task's rulings; the census
(C5); and its blind spots, which are: text and code-span nodes are not
scanned; text the parser drops, such as a link reference definition,
is never seen; control bytes, Unicode categories and fence shapes
without a marker are the extractor's (R14, R16); and the check trusts
`commonmark` 0.31.2 as the reference implementation of CommonMark
0.31.2, so a defect in it is a defect here.

In `docs/backlog.md`, under "T02b and T02c", record that the CommonMark
cross-check moved to T02d and is done, naming
`test/docs/crosscheck.test.ts`, and take it out of T02c's list.

AGENTS.md names `test/support/node.d.ts` as the place for Node
declarations. The sandbox denies edits to it, so the handoff proposes
the line that names `test/support/commonmark.d.ts` beside it, for the
coordinator.

### C10. A prediction that does not hold

C7's findings are predictions from reading the parser's source. If a
must-fail fixture yields other findings but still fails, assert what it
yields and list the difference in the handoff, with the parser's
reason. If a must-fail fixture yields no finding, the parser does not
catch that case: do not add a text check outside the parser to make it
fail. Leave that fixture asserting the predicted findings, so it stays
red, finish the rest, and end with a blocked handoff that names the
case and what the parser produced. If a twin yields a finding, report it
the same way; never drop the twin.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| The parser finds exactly the verified number of Statement code blocks. | An added, removed or duplicated block; the extractor's list missing block 13. A `crossCheck` that returns `[]`. |
| Each Statement code block equals the verified block at its position. | A whitespace or body edit; a tab in block 6; blocks 6 and 7 swapped in the design or in the extractor's list; a check that compares first lines only; a check that matches by header. |
| A Statement code block is a top-level fenced block, opened by exactly "```lean" and closed by exactly "```". | Four backticks; tildes; an indented fence with an info string; a longer or missing closing fence; one space before every line of block 6; a block quote; a list item; indented code. A check without the opening-line, closing-line, parent or `info` test. |
| Statement code blocks are found at any depth. | The block-quote and list-item rows, against a check that walks only the document's children. |
| No marker is hidden in HTML or later in a code block. | The HTML comment, `<pre>`, CR, list-item and `<span>` rows; the U+2028 tilde fence; a marker on a code block's second line. A check without the HTML test, or that looks at first lines only. |
| The design uses only the accepted node types. | An HTML comment alone; each of the six HTML openers; an accepted set with an extra type or a missing one. A check that accepts every type. |
| The near misses pass. | Each twin in C7, against a check that flags any code block holding `Statement`. |
| The declaration matches the installed package. | `isFenced` added to `Node` in the declaration and the test's table; a member added to the declaration alone; the version check pointed at `0.31.1`. |

For each row, run its mutant: make the change to the check, the
declaration or the test's table, see each fixture the row names fail by
its own assertion, then restore. Report each run in the handoff (skill
`test-first`, "Tests Written After the Code").

## Task review

Not yet reviewed.

## Rules

- Edit only `test/support/commonmark.d.ts`, `test/support/crosscheck.ts`
  and `test/docs/crosscheck.test.ts`, which are new, and
  `docs/backlog.md`. Never edit `test/support/statements.ts`, any
  existing test, `package.json`, `bun.lock`,
  `docs/dependency-intake.md`, the design, `vision.md`, this task,
  T02a's or T02b's task, AGENTS.md, anything under `proofs/`, or the
  vendored files under `.claude/skills/` or `tools/`. If the work needs a
  change to one of them, stop and say which and why in the handoff.
- Never fetch, install or update anything (C1). Never read or declare a
  `commonmark` member whose name starts with `_` (C2).
- No type package, no `any`, no casts or non-null assertions, no
  lint-disable or type-checker suppression comments, no skipped or
  focused tests, no `throw` or `try`. A lint rule that blocks you is
  reported with its line, never worked around.
- The check fails closed on everything outside its domain (C5); it
  never widens its accepted set to pass a fixture.
- Prose you write passes the prose gate with no blocking finding.

## Done when

- `bun run check`, `bun run test` and `bun run proofs`, exactly as
  written, pass. Or the handoff is a blocked handoff (C10).
- `docs/backlog.md` records the cross-check as done (C9).
- The handoff gives: the census of node types with counts (C5); each
  C7 fixture with the findings it yields, and any difference from the
  prediction with its reason (C10); each mutant run from the Tests
  table, with the fixtures it failed; the proposed AGENTS.md line (C9);
  and any fact in the intake entry the session found wrong (C1).
