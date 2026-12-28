import Runner.Read
import Runner.Result

namespace Runner

private def stepError (step : Nat) (reason : String) : String :=
  s!"step {step}: {reason}"

private def analyzeLine (bytes : ByteArray) : Except String String := do
  if bytes.isEmpty then throw (stepError 1 "empty line")
  let some text := String.fromUTF8? bytes | throw (stepError 1 "invalid UTF-8")
  if tooDeep text then throw (stepError 2 "nesting exceeds 200")
  let json ← (Lean.Json.parse text).mapError (stepError 3)
  let input ← (decodeCase json).mapError (stepError 3)
  if text != writeCase input then throw (stepError 4 "noncanonical case")
  let answer ← (result input).mapError (stepError 6)
  return writeResult input.kinds answer

private def refuse (line : Nat) (reason : String) : IO UInt32 := do
  (← IO.getStderr).putStrLn s!"line {line}, {reason}"
  return 1

-- This standard input loop uses Lean core's Loop.forIn, whose termination
-- Lean does not check. The stream has no known bound before EOF.
def run (input output : IO.FS.Stream) : IO UInt32 := do
  let mut line := 1
  let mut bytes := ByteArray.empty
  while true do
    let chunk ← input.read 1
    match chunk[0]? with
    | none =>
      if bytes.isEmpty then return 0
      return ← refuse line (stepError 1 "missing LF")
    | some byte =>
      if byte == 10 then
        match analyzeLine bytes with
        | .error reason => return ← refuse line reason
        | .ok text =>
          output.putStrLn text
          line := line + 1
          bytes := ByteArray.empty
      else
        bytes := bytes.push byte
  return 0

end Runner

def main : IO UInt32 := do
  Runner.run (← IO.getStdin) (← IO.getStdout)
