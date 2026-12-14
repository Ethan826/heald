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
the header's syntax kind and range; each command's syntax kind and range,
in order; every message the parser logged; and whether the parse reached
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
  pure <| Json.mkObj [
    ("path", toJson path),
    ("header", describe input.fileMap header),
    ("commands", toJson (commands.map (describe input.fileMap))),
    ("messages", toJson logged),
    ("complete", toJson complete)]

/-- Parses each file of `paths` in `env` and writes the JSON array to `out`. -/
def parseAll (env : Environment) (paths : List String) (out : System.FilePath) : IO Unit := do
  let files ← paths.mapM (parseFile env)
  IO.FS.writeFile out ((toJson files).compress ++ "\n")

end HealdCommands
