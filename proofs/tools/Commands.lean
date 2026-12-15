import Lean

/-!
# Lean's own command boundaries for heald's modules

Task T02a, ruling R10 (R1): command boundaries come from Lean's parser,
never from a word list. This file holds the parsing code; it does nothing
when elaborated alone.

`test/support/commands.ts --probe <name>` writes a probe: this file with
its `import Lean` line replaced by the imports C2 gives one file of
`proofs/heald` (every such list reaches `Lean` through `Heald.Attr` or is
`import Lean` itself), followed by one `#eval` that calls `HealdCommands.parseAll` with
the probe's own environment. So each file is parsed in the environment its
header imports, as Lean's frontend parses it, and nothing is elaborated.
`proofs/check.sh` writes the probes under `proofs/.tmp` and elaborates
each with `lake env lean` in `proofs/heald`.

`parseAll` writes one JSON array, one object per file: its path as given;
the header's syntax kind and range; each command's variant tag
(`declaration`, `type` or `plain`, see `describeCommand`), syntax kind and
range, in order, and for a `theorem`, `def` or `abbrev` its name, its
declaration kind, the range of its `declId` and the range of its value
(task T02e, coordinator rulings R13 and R16: the controls' fixtures, their
error spans and the statement pin come from these); every
string, character and interpolated-string literal's syntax kind and
range; every message the parser logged; and whether the parse reached
the end of the input. A range is `[startLine, startColumn, endLine,
endColumn]`, lines from 1 and columns in code points from 0, ending just
after the last token; whitespace and comments around a command (other than
its doc comment) are in no range. Parsing stops only at the end of the
input: `#exit` or a stray `import` is reported as a command like any other.

`test/support/commands.ts --check` compares the result with C2's commands.
-/

open Lean

namespace HealdCommands

/-- The range of `stx`, or `null` when it has no source position. -/
def rangeOf (fileMap : FileMap) (stx : Syntax) : Json :=
  match stx.getPos?, stx.getTailPos? with
  | some start, some stop =>
    let s := fileMap.toPosition start
    let e := fileMap.toPosition stop
    toJson [s.line, s.column, e.line, e.column]
  | _, _ => Json.null

/-- A syntax node's kind and range. -/
def describe (fileMap : FileMap) (stx : Syntax) : Json :=
  Json.mkObj [("kind", toJson stx.getKind.toString), ("range", rangeOf fileMap stx)]

/-- The first child of `stx` whose syntax kind is one of `kinds`. -/
def childOfKind (stx : Syntax) (kinds : List SyntaxNodeKind) : Option Syntax :=
  stx.getArgs.find? fun child => kinds.contains child.getKind

/--
For a declaration command whose declaration has a `declId` and a value
(a `theorem`, `def` or `abbrev`; task T02e, coordinator rulings R13 and
R16): its name as written, the syntax kind of the declaration itself
(`Lean.Parser.Command.theorem`, `definition` or `abbrev`), the range of
its `declId`, and the range of its value,
which starts at its `:=` (or its equations, or its `where`) and ends with
the declaration. Empty for any other command.
-/
def declarationFields (fileMap : FileMap) (stx : Syntax) : List (String × Json) :=
  if stx.getKind == `Lean.Parser.Command.declaration then
    match childOfKind stx[1] [`Lean.Parser.Command.declId],
        childOfKind stx[1] [`Lean.Parser.Command.declValSimple, `Lean.Parser.Command.declValEqns,
          `Lean.Parser.Command.whereStructInst] with
    | some id, some value =>
      [("name", toJson id[0].getId.toString), ("declaration", toJson stx[1].getKind.toString),
        ("id", rangeOf fileMap id), ("value", rangeOf fileMap value)]
    | _, _ => []
  else []

/--
A command's variant, kind and range (task T02e, coordinator notes for
correction 8, review mxozfqlt-ss4swa F1). The variant tells the reader
which fields to require, so that dropping fields never turns one variant
into another:

- `declaration`: a declaration command with `declarationFields`, and all
  four of them;
- `type`: any other declaration command, such as an `inductive` or a
  `structure`, with the syntax kind of the declaration itself;
- `plain`: every other command.
-/
def describeCommand (fileMap : FileMap) (stx : Syntax) : Json :=
  let common := [("kind", toJson stx.getKind.toString), ("range", rangeOf fileMap stx)]
  let fields := declarationFields fileMap stx
  if stx.getKind == `Lean.Parser.Command.declaration then
    if fields.isEmpty then
      Json.mkObj ([("variant", toJson "type")] ++ common ++
        [("declaration", toJson stx[1].getKind.toString)])
    else
      Json.mkObj ([("variant", toJson "declaration")] ++ common ++ fields)
  else
    Json.mkObj ([("variant", toJson "plain")] ++ common)

/-- Whether `stx` is a string, character or interpolated-string literal, by its syntax kind. -/
def isLiteral (stx : Syntax) : Bool :=
  stx.getKind == strLitKind || stx.getKind == charLitKind || stx.getKind == interpolatedStrKind

/--
Every string, character and interpolated-string literal in `stx`, each as
its kind and range, outermost first; `none` when `fuel`, a bound on the
depth of the tree, runs out first.
-/
def literalsIn (fileMap : FileMap) : Nat → Syntax → Option (List Json)
  | 0, _ => none
  | fuel + 1, stx => do
    let below ← stx.getArgs.toList.mapM (literalsIn fileMap fuel)
    pure ((if isLiteral stx then [describe fileMap stx] else []) ++ below.flatten)

/--
The commands after the header, up to the end of the input, with the
messages logged; `none` when `fuel` runs out first. Each command consumes
input, so a fuel of the input's length plus two is enough.
-/
def commandsOf (input : Parser.InputContext) (context : Parser.ParserModuleContext) :
    Nat → Parser.ModuleParserState → MessageLog → Option (List Syntax × MessageLog)
  | 0, _, _ => none
  | fuel + 1, state, messages =>
    let (stx, state', messages') := Parser.parseCommand input context state messages
    if stx.getKind == `Lean.Parser.Command.eoi then
      some ([], messages')
    else
      (commandsOf input context fuel state' messages').map fun (rest, log) => (stx :: rest, log)

/-- Parses one file, header and commands, in `env`, and describes it. -/
def parseFile (env : Environment) (path : String) : IO Json := do
  let text ← IO.FS.readFile path
  let input := Parser.mkInputContext text path
  let (header, state, messages) ← Parser.parseHeader input
  let context : Parser.ParserModuleContext := { env := env, options := {} }
  let (commands, log, complete) :=
    match commandsOf input context (text.length + 2) state messages with
    | some (commands, log) => (commands, log, true)
    | none => ([], messages, false)
  let logged ← log.toList.mapM fun message => message.toString
  let literals := (commands.mapM (literalsIn input.fileMap (text.length + 2))).map List.flatten
  pure <| Json.mkObj [
    ("path", toJson path),
    ("header", describe input.fileMap header),
    ("commands", toJson (commands.map (describeCommand input.fileMap))),
    ("literals", toJson literals),
    ("messages", toJson logged),
    ("complete", toJson complete)]

/-- Parses each file of `paths` in `env` and writes the JSON array to `out`. -/
def parseAll (env : Environment) (paths : List String) (out : System.FilePath) : IO Unit := do
  let files ← paths.mapM (parseFile env)
  IO.FS.writeFile out ((toJson files).compress ++ "\n")

end HealdCommands
