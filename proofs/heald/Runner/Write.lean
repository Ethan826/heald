import Runner.Model

namespace Runner

private def hexDigit (digit : Nat) : Char :=
  Char.ofNat (if digit < 10 then '0'.toNat + digit else 'a'.toNat + digit - 10)

private def escape (character : Char) : String :=
  match character with
  | '"' => "\\\""
  | '\\' => "\\\\"
  | '\x08' => "\\b"
  | '\t' => "\\t"
  | '\n' => "\\n"
  | '\x0c' => "\\f"
  | '\r' => "\\r"
  | character =>
    let code := character.toNat
    if code < 32 then "\\u00" ++ String.ofList [hexDigit (code / 16), hexDigit (code % 16)]
    else String.singleton character

def quoted (text : String) : String :=
  (text.foldl (fun encoded character => encoded ++ escape character) "\"") ++ "\""

def jsonList (entries : List String) : String := "[" ++ String.intercalate "," entries ++ "]"

def jsonObject (fields : List (String × String)) : String :=
  "{" ++ String.intercalate "," (fields.map fun (key, value) => quoted key ++ ":" ++ value) ++ "}"

def variant (key value : String) : String := jsonObject [(key, value)]

def writeKind (kind : Char) : String := quoted (String.singleton kind)

def writeToken (token : Token) : String :=
  variant "tok" (jsonList [writeKind token.1, toString token.2])

mutual
private def writeValue : Value → String
  | .nil => "null"
  | .nat value => toString value
  | .tok token => writeToken token
  | .pair left right => jsonList [writeValue left, writeValue right]
  | .tag name value => variant "tag" (jsonList [quoted name, writeValue value])
  | .list values => variant "list" (jsonList (writeValues values))
termination_by structural value => value

private def writeValues : List Value → List String
  | [] => []
  | value :: rest => writeValue value :: writeValues rest
termination_by structural values => values
end

private def writeUnary : Unary → String
  | .id => quoted "id"
  | .fst => quoted "fst"
  | .snd => quoted "snd"
  | .tag name => variant "tag" (quoted name)
  | .constant value => variant "const" (writeValue value)

private def writeBinary : Binary → String
  | .pair => quoted "pair"
  | .left => quoted "left"
  | .right => quoted "right"

private def writeListAction : ListAction → String
  | .list => quoted "list"
  | .count => quoted "count"

mutual
private def writeExpr (alphabet : List Char) : Expr → String
  | .term kinds => variant "term" (jsonList ((alphabet.filter kinds.contains).map writeKind))
  | .pure value => variant "pure" (writeValue value)
  | .map action source => variant "map" (jsonList [writeUnary action, writeExpr alphabet source])
  | .seq action left right =>
    variant "seq" (jsonList [writeBinary action, writeExpr alphabet left, writeExpr alphabet right])
  | .alt choices => variant "alt" (jsonList (writeChoices alphabet choices))
  | .star action source =>
    variant "star" (jsonList [writeListAction action, writeExpr alphabet source])
  | .label name source => variant "label" (jsonList [quoted name, writeExpr alphabet source])
  | .ref owner name => variant "ref" (jsonList [toString owner, quoted name])
termination_by structural expr => expr

private def writeChoices (alphabet : List Char) : List Expr → List String
  | [] => []
  | choice :: rest => writeExpr alphabet choice :: writeChoices alphabet rest
termination_by structural choices => choices
end

def writeCase (input : Case) : String :=
  let rules := input.rules.map fun (name, body) => jsonList [quoted name, writeExpr input.kinds body]
  jsonObject [("id", quoted input.id), ("kinds", jsonList (input.kinds.map writeKind)),
    ("grammar", jsonObject [("owner", "0"), ("rules", jsonList rules), ("start", quoted input.start)])]

end Runner
