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
verified, each in the approved shape and with the same content, and
unless the marker `-- Statement.` appears on no other line. It must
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
- The node types the parser produces for the design (C5). At `8f1a276`
  the coordinator's census and the task review's agree: `document`,
  `heading`, `paragraph`, `text`, `softbreak`, `code`, `list`, `item`
  and `code_block`, 14,126 entering events in all. The design has 31
  fenced code blocks, all opened at column 0 (13 `lean`, 10 `ts`, 6
  `text`, 1 `json`, 1 `toml`), and no indented code block. The task
  review got all 13 Statement contents from the parser byte for byte.
- The design has exactly 13 lines that contain `-- Statement.`
  anywhere, each the first content line of an approved block. It has no
  NUL and no U+FFFD (C6).

Outside the domain, the check fails with a message that names what it
found and its line (C4): a node type outside C5's accepted set; a line
holding `-- Statement.` that is not the first content line of a
Statement code block; a parse that throws.

The cross-check does not look at control bytes, Unicode categories, or
fence shapes of blocks that hold no marker. Those stay the extractor's
(R14, R16). Its header says so (C9).

## Rulings (coordinator, 2026-12-14; all settled)

### C1. The dependency is committed already

The coordinator ran `bun add -E -d commonmark@0.31.2`, which pins it
exactly as a devDependency, and committed `package.json`, `bun.lock` and
the intake entry in `docs/dependency-intake.md` in `8f1a276`. The
installed tree in `node_modules` matches that lockfile. Never change the
pin, never run `bun add`, `bun install`, `bun update` or `npm`, and
never fetch anything: the sandbox has no network. Never edit the intake
entry. A fact it gets wrong goes in the handoff. One is known: it says
`commonmark` is imported only under `test/support/`, and C3's contract
test imports it in `test/docs/crosscheck.test.ts` too. Propose the
corrected wording in the handoff.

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
    block, the empty string when the fence has no info string, and null
    for every other node, an indented code block included: the `Node`
    constructor sets `_info` to null (`lib/node.js:81`), and only the
    fenced branch of `code_block`'s `finalize` sets it
    (`lib/blocks.js:436-444`).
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
`gate-integrity`, section 7) fails unless each of these holds. Each is
its own `it`, so a mutant fails one by its own assertion.

- The pin: `package.json` lists `commonmark` under `devDependencies` as
  exactly `0.31.2`. Read it with `readText` and `parseJson`.
- The install: `node_modules/commonmark/package.json` has `version`
  `0.31.2`, read the same way. The two checks are separate, and each has
  its own mutant (Tests).
- The runtime module's export names, read with `import * as` and
  sorted, are exactly `HtmlRenderer`, `Node`, `Parser`, `Renderer` and
  `XmlRenderer` (`lib/index.js`).
- The walk: walking the parsed design with `walker()` and calling
  `next()` until it returns null gives exactly 14,126 entering events
  (C8's floor), and one more call after that still returns null. Every
  node visited has each declared member with its declared runtime type:
  `type` a string; `parent` a node, or null for the document alone;
  `literal` and `info` each a string or null; `sourcepos` `undefined` or
  two pairs of positive integers; `walker` a function. Each event has a
  boolean `entering` and a node. Read each member into a value typed
  `unknown` before testing it, so the test checks the runtime value and
  the linter does not call the test unnecessary.
- The two code-block forms: parsing `    indented\n` gives one
  `code_block` whose `info` is null and whose `literal` is
  `indented\n`; parsing a fence of three backticks with no info string,
  one line `x` and a closing fence gives one `code_block` whose `info`
  is the empty string and whose `literal` is `x\n`.
- The signatures: read `test/support/commonmark.d.ts` with the
  TypeScript compiler's parser (`createSourceFile` from `typescript`,
  already a devDependency). Its declarations in `declare module
  "commonmark"` are exactly C2's, by name and kind. For each member, its
  name, its `readonly` modifier, each parameter's name and type, and its
  type or return type, each as the text of that syntax node, equal the
  test's own table of C2's signatures. So `parse(input: string |
  number)` fails, and so does a member added or dropped. Text matching
  over the whole file does not count.

### C4. The cross-check

Write `test/support/crosscheck.ts`. It exports two functions and
nothing else:
- `crossCheckWith(parse: (input: string) => Node)`, which returns a
  function `(design: string, verified: ReadonlyArray<Block>) =>
  ReadonlyArray<string>`; and
- `crossCheck`, which is `crossCheckWith` applied to
  `(input) => new Parser().parse(input)`.

Both return findings and never text, so nothing can take approved text
from them. The module imports the `Block` type from
`test/support/statements.ts` and nothing else of the extractor. The
parameter exists so that C7 can pass a parser that throws.

It calls `parse` inside `Result.try`. A throw gives exactly one finding,
`commonmark could not parse the design`, and nothing else. It walks the
document with `walker()`, takes each node once on its entering event,
and classifies it. Lines are 1-based, as CommonMark counts them: LF, CR
LF and a bare CR each end a line (`lib/blocks.js:54`). The check splits
the design with that same pattern wherever it reads a line of the
design, so its line numbers agree with the parser's. A block node's line
is its `sourcepos` start line. An inline node's line is the `sourcepos`
start line of its nearest ancestor that has one, which for a node in a
paragraph is the paragraph's first line.

Definitions:
- The marker is `-- Statement.`.
- A Statement code block is a `code_block` whose `literal`'s first line
  starts with the marker at its first character.
- Its first content line, in the design, is its `sourcepos` start line
  plus one when `info` is a string (fenced), and its start line when
  `info` is null (indented).

Findings, with their exact text (`N` is a line, `K` a position among the
Statement code blocks in document order, from 1):
1. Census: `commonmark line N: a <type> node, which the cross-check does
   not accept`, for each node whose type is outside C5's set.
2. Marker: `commonmark line N: a line holding "-- Statement." that is not
   the first content line of a Statement code block`, once for each
   line of the design that contains the marker anywhere and is not the
   first content line of a Statement code block. One finding per line,
   so a block with two later marker lines gives two. This one rule
   covers prose, code spans, HTML, markers after other text or after a
   tab, and lines inside other code blocks.
3. Shape, for each Statement code block, in this order:
   - `Statement code block K (commonmark line N): it sits inside a
     <type>; a Statement block is top-level` when its parent is not the
     document;
   - `Statement code block K (commonmark line N): it is an indented code
     block; a Statement block is fenced` when `info` is null, and then no
     further shape finding for it;
   - `Statement code block K (commonmark line N): its info string is
     "<info>"; a Statement block's is "lean"` when `info` is not
     exactly `lean`;
   - `Statement code block K (commonmark line N): its opening line is not
     exactly "```lean"` when the design's line at its `sourcepos` start
     line is not exactly that text;
   - `Statement code block K (commonmark line N): its closing line is not
     exactly "```"` when the opening line is exactly "```lean" and the
     design's line at its `sourcepos` end line is not exactly "```".
     The closing check runs only after an exact opener. For that opener
     the argument holds: any line of at most three spaces, three or more
     backticks and nothing but spaces or tabs after them closes the block
     (`lib/blocks.js:403-413`), and `finalize` records the closing line
     as its end (`:903-906`). A block that ends otherwise, when its
     container closes or the document ends (`:204`, `:967`), ends on a
     content line, and that line is never a lone "```", which would have
     closed it. For any other opener (tildes, four backticks, an indent),
     a lone "```" can be content and the last line, so the opening
     finding is the diagnostic, and no closing check claims more.
4. Count: when the parser finds C Statement code blocks and C differs
   from `verified.length` (E), one finding: `the parser finds C Statement
   code blocks, at commonmark lines L1, L2, ...; the extractor verified
   E`, the lines being each block's start line; when C is 0, exactly
   `the parser finds 0 Statement code blocks; the extractor verified E`.
   Positions mean nothing then, so no content finding follows.
5. Content: when the counts agree, for each K whose block's `literal` is
   not equal to `verified[K-1].text`:
   `Statement code block K (commonmark line N): its content differs from
   verified block K`.

Findings come in the order of this list; within a kind, by line, then
by K.

### C5. The accepted node types are the ones the design uses

Before writing the check, run the pinned parser on the design and count
each node type, with a throwaway `bun -e` script or test that you do not
commit. Put that census, with each count, in the header of
`test/support/crosscheck.ts`. The accepted set is a module constant
declared exactly as `const acceptedTypes: ReadonlyArray<string> = [...]`,
an array literal of string literals and nothing else, holding exactly
the types the census found. C8 reads that declaration.

The task review reproduced the Input domain's census. If yours differs,
stop and report it: the design differs from what this task was written
against.

### C6. What "the same content" means

`Block.text` is the text between the two fence lines, each line followed
by LF, delimiters excluded (`statements.ts:70` and `:234`). For a fenced
block, the parser's `literal` is the content lines after the opening
line, each followed by LF, with up to the opening fence's indentation
removed from each (`lib/blocks.js:92`, `:416-421`, `:436-444`). A fence
at column 0 removes nothing. So the comparison is JavaScript string
equality of `literal` and `text`, with no normalization. The delimiter
lines are in neither string; C4's opening-line and closing-line findings
check them against the design's own lines.

That model holds on the input domain only. CommonMark replaces each NUL
with U+FFFD before it builds a literal (`lib/blocks.js:783-786`), so a
literal can differ from the source. The input domain holds no NUL: the
extractor refuses every control byte but LF, NUL included
(`statements.ts:248-258`), and the cross-check does not repeat that
refusal. The design also holds no U+FFFD, so a NUL inserted into a
Statement block still gives a content finding (C7 has the fixture).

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
line split, never written as numbers. Each fixture from
`statements.test.ts` is rebuilt here from the edit made there, at the
line given; do not import from that file.

Every must-fail fixture runs through one helper that also runs its
repaired counterpart, the same input with the defect undone, and
asserts `[]` for it. For an appended or inserted fixture the repair is
the unedited design; for an extractor row it is the unedited list;
where a row names a repair, use that.

Must fail, with the findings the coordinator predicts from reading
`lib/blocks.js` (not from running it; see C10), in C4's order:

| Fixture | Source | Predicted findings |
| --- | --- | --- |
| An added block at the end | `statements.test.ts:262` | count |
| Added in four backticks | `:282` | 14 opening; count |
| Added in tildes | `:282` | 14 opening; count |
| Added in a fence indented three spaces, with text after `lean` | `:282` | 14 info and opening; count |
| Added with a longer closing fence | `:282` | 14 closing; count |
| Added and never closed | `:292` | 14 closing; count |
| Added in a block quote | `:297` | census `block_quote`; 14 top level and opening; count |
| Block 6 with one space before every line | `:302` | 6 opening (content equal) |
| Block 6 in an HTML comment | `:311` | census `html_block`; marker at block 6's first content line; count |
| An HTML comment alone | `:319` | census `html_block` |
| Block 6 in `<pre>` | `:325` | census `html_block`; marker; count |
| Bare CR before `<pre>` and `</pre>` | `:339` | as the `<pre>` row, at CommonMark lines |
| A tab inside block 6 | `:368` | content 6 |
| Each of the six HTML openers | `:374` | census `html_block` |
| Tilde fence with U+2028 around the last block | `:415` | marker at block 13's first content line; count |
| List item with `  ~~~`, then `<pre>`, before the last block | `:433` | census `html_block`; marker; count |
| Block 9 removed | `:471` | count |
| Block 6 duplicated | `:476` | count |
| Blocks 6 and 7 swapped | `:484` | content 6, 7 |
| Whitespace edit in block 6 | `:248` | content 6 |
| Body edit in block 13 | `:255` | content 13 |
| A NUL inside block 6 | new | content 6 |
| An added Statement block in a list item, indented two spaces | new | 14 top level (`item`) and opening; count |
| An added Statement block three containers deep: a list item inside a block quote that holds a second block quote, as exactly the three lines `> - > ```lean`, `>   > -- Statement. X` and `>   > ```` (the coordinator ran these: one `code_block` at line 1, info `lean`, inside `block_quote`, `list`, `item`, `block_quote`; repeating `> - >` on each line instead starts a new item per line and leaves the marker in a paragraph) | new | census `block_quote`; 14 top level (`block_quote`) and opening; count |
| An added Statement block as indented code, before the design's first line | new | 1 indented; count |
| `A note <span title="-- Statement. x">here</span>.` as a paragraph | new | census `html_inline` twice; marker |
| A paragraph of two lines whose second holds `<span>x</span>` | new | census `html_inline` twice, both at the paragraph's first line |
| A paragraph line with the marker in a code span, mid-line | new | marker |
| A `text` fence holding `prefix -- Statement. example` | new | marker |
| A `text` fence holding a tab, then the marker | new | marker |
| A `text` fence whose first line is two spaces, then the marker | new | marker |
| A `lean` fence whose first line is blank and second the marker | new | marker |
| An added Statement block whose third and fifth lines also start with the marker | new | marker, marker; count |
| The empty string as the design | new | exactly `the parser finds 0 Statement code blocks; the extractor verified 13` |
| The design with every LF made CR LF, and `<!-- x -->` appended | new | census `html_block` at the line an LF-only count gives |
| Extractor: block 6's text with one space added | new | content 6 |
| Extractor: block 13 left out | new | count |
| Extractor: blocks 6 and 7 swapped | new | content 6, 7 |

The design ends inside a list item whose content is indented two
spaces. A line appended after it with that indentation or more continues
the item, so the indented-code fixture goes before the design's first
line, where it is block 1. The list-item fixture's `- item` joins the
design's last list as a new item; its block's parent is still an
`item`. Every appended fixture starts with a blank line.

The parser-exception fixture: call `crossCheckWith` with a test double
typed `(input: string) => Node` that throws through a built-in call,
such as `decodeURIComponent("%")`, since the lint bans `throw` in tests.
Call the returned function inside `Result.try` and assert a success
holding exactly `["commonmark could not parse the design"]`. Without
C4's wrapper the call yields a failure, and the assertion fails by
itself rather than by an uncaught error.

Must pass, each asserting `[]`, each with the mutant that would wrongly
fail it (Tests):
- the design as it is;
- the design with every LF made CR LF: an LF-only split, or one that
  counts CR LF as two lines, misreads the opening lines;
- `<pre>` inside a `text` fence, and `    <pre> as indented code`
  (`statements.test.ts:381`): against a check that scans raw lines for
  HTML;
- a paragraph whose code span holds the marker without its period,
  mid-line: against a check that flags inline code holding `Statement`;
- a `text` fence whose first line is `-- Statements are approved in
  10.8`: against a check that matches the marker without its period;
- a four-backtick `lean` fence holding `-- Sketch.` (`:386`), a
  four-backtick `text` fence holding a `lean` fence (`:391`), the
  `c++-17` fence (`:396`), and an indented backtick `text` fence
  (`:446`). The extractor rejects some by shape; none holds the marker.
  Against a check that applies C4's shape rules to code blocks that are
  not Statement code blocks.

### C8. The scan is not vacuous

On the design as it is, the test asserts that the parser finds exactly
31 fenced code blocks and no indented one; that their info strings are
13 `lean`, 10 `ts`, 6 `text`, 1 `json` and 1 `toml`; that there are
exactly 13 Statement code blocks, the 13th's first line
`-- Statement. Heald/Parser.lean.`; that the extractor verified exactly
13; and that the walk has exactly 14,126 entering events, with each
type's count equal to C5's census. The floor is exact equality: the
design is fixed, so any change to the count is a change to read.

It reads the accepted set from the checker itself: parse
`test/support/crosscheck.ts` with the TypeScript compiler's parser, find
the one declaration `acceptedTypes`, and fail unless its initializer is
an array literal of string literals only. Those strings must equal the
set of types the design's walk produces, both ways. So an extra unused
entry fails, and so does a missing one. Never compare against a second
list kept in the test.

### C9. The header and the records

`test/support/crosscheck.ts` opens with a header in the style of
`statements.ts`: what it checks, citing this task's rulings; the census
(C5); and its blind spots: NUL, other control bytes, Unicode
categories and the fence shapes of blocks without a marker are the
extractor's (R14, R16, C6); and the check trusts `commonmark` 0.31.2
as the reference implementation of CommonMark 0.31.2, so a defect in it
is a defect here.

In `docs/backlog.md`, in the T02d item of the list under "The owner
split this work three ways", record the result. On a finished handoff,
record that the cross-check is done, and name
`test/docs/crosscheck.test.ts`. On a blocked handoff (C10), record an
open blocker that lists each case the parser did not catch, and do not
call the tranche done.

AGENTS.md names `test/support/node.d.ts` as the place for Node
declarations. The sandbox denies edits to it, so the handoff proposes
the line that names `test/support/commonmark.d.ts` beside it, for the
coordinator.

### C10. A prediction that does not hold

C7's findings are predictions from reading the parser's source. If a
must-fail fixture yields other findings but still fails, assert what it
yields and list the difference in the handoff, with the parser's
reason. If a must-fail fixture yields no finding, the parser does not
catch that case: do not add a text check outside the parser and C4's
marker rule to make it fail. Leave that fixture asserting the predicted
findings, so it stays red, finish the rest, and end with a blocked
handoff that names the case and what the parser produced. If a twin
yields a finding, report it the same way; never drop the twin.

### C11. How the work is run

Write the tests first (skill `test-first`). Start `crossCheck` as a stub
that returns `[]`, write the fixtures, and run them: each must-fail
fixture must fail by its own findings assertion; a missing module or a
type error does not count. Report one such red run per C4 finding kind. Then
write the check.

Run each mutant in the Tests table in an isolated copy, never in the
worktree. Copy the worktree to a directory outside it, with
`node_modules` and without `proofs/heald/.lake`. Before each edit, print
the resolved path of the file you are about to change and confirm it is
inside the copy. Run the mutant's tests there, see each named fixture
fail by its assertion, and delete the copy when you are done.

Run `bun run check`, `bun run test` and `bun run proofs` exactly as
written, in the worktree. The editing profile permits what they write:
Vitest's cache, and the proof command's `proofs/.tmp` and
`proofs/heald/.lake/build`. T02a's and T02b's implementers ran the same
commands in the same sandbox.

## Tests

| Fact | Counterexample that must not pass |
| --- | --- |
| The parser finds exactly the verified number of Statement code blocks. | An added, removed or duplicated block; the empty design; the extractor's list missing block 13. A `crossCheck` that returns `[]`; one that compares with a fixed 13. |
| Each Statement code block equals the verified block at its position. | A whitespace or body edit; a tab or a NUL in block 6; blocks 6 and 7 swapped in the design or in the extractor's list. A check that compares first lines only; one that matches by header. |
| A Statement code block is a top-level fenced block, opened by exactly "```lean" and closed by exactly "```". | Each shape row of C7. One mutant per shape check, each dropping one (parent, indented, info, opening, closing); the expected failure is a shorter findings list. The longer-closing row alone isolates the closing check. |
| Statement code blocks are found at any depth. | The block-quote, list-item and three-deep rows, against a check that walks only the document's children, and against one that descends at most two containers. |
| No line holds the marker outside a Statement block's first content line. | Each marker row of C7. A check that looks only at code blocks (the paragraph, code-span and HTML rows survive); one that looks only at lines starting with the marker (the `prefix`, tab and two-space rows survive); one that reports once per block (the third-and-fifth-lines row). |
| The design uses only the accepted node types, and the checker's set is that set. | An HTML comment alone; each HTML opener; `acceptedTypes` with an extra type or a missing one; `acceptedTypes` built by a call instead of a literal. A check that accepts every type. |
| Lines are numbered as CommonMark numbers them. | The bare CR, CR LF and two-line-paragraph rows, against an LF-only split, a split that counts CR LF twice, and an inline node reported at its tag's own line. |
| A parser that throws gives one named finding. | The parser-exception row, against a check without the `Result.try` wrapper. |
| The near misses pass. | Each twin in C7, against the mutant named beside it. |
| The declaration matches the installed package. | `isFenced` added to `Node` in the declaration and the test's table; a member added to the declaration alone; `parse(input: string \| number)`; the pin check pointed at `0.31.1`; separately, the install check pointed at `0.31.1`; a walk that stops before `next()` returns null. |

For each row, run its mutants as C11 says, see each fixture the row
names fail by its own assertion, and report each run in the handoff
(skill `test-first`, "Tests Written After the Code").

## Task review

Codex reviewed the first version (`mxnjnn6m-pnfh2r`) and asked for
changes.
- F1: one marker rule over source lines replaces the HTML and stray-line
  findings (C4's second finding; Input domain). C6 limits the literal
  model to the input domain, with NUL. C1 sends the intake's "imported
  only" wording to the handoff. C7 adds the marker rows.
- F2: the closing check runs only after an exact opener, and the
  argument says why (C4's third finding); C7's predictions list shape before
  count.
- F3: C11 (red first, isolated mutant copies with a path check, the
  three commands run in the sandbox and what they may write); C7
  (a repaired counterpart for every must-fail fixture); C9 (a blocked
  handoff records an open blocker).
- F4: C8 reads `acceptedTypes` from the checker with the TypeScript
  parser; C5 fixes its form.
- F5: C7 gives each twin its own mutant and adds the two-space marker,
  the third-and-fifth-lines and the three-deep rows; C4 states one
  finding per line.
- F6: C3 (exact 14,126 floor, the walk to null, the two code-block
  forms, signatures pinned by syntax node, separate pin and install
  checks); Tests, the declaration row.
- F7: C4 (`crossCheckWith`, the zero-count text); C7 (the empty design,
  the throwing double, CR LF, the two-line paragraph).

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
- `docs/backlog.md` records the result as C9 says.
- The handoff gives: the census of node types with counts (C5); each
  C7 fixture with the findings it yields, and any difference from the
  prediction with its reason (C10); the red runs (C11); each mutant run
  from the Tests table, with the fixtures it failed; the proposed
  AGENTS.md line (C9); and the intake corrections (C1).
