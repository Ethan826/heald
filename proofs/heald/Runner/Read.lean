import Lean.Data.Json
import Runner.Model

namespace Runner

open Lean

def depthLimit : Nat := 200

def tooDeep (text : String) : Bool := Id.run do
  let mut depth := 0
  let mut quoted := false
  let mut escaped := false
  for character in text do
    if escaped then
      escaped := false
    else if quoted then
      if character == '\\' then escaped := true
      else if character == '"' then quoted := false
    else if character == '"' then
      quoted := true
    else if character == '[' || character == '{' then
      depth := depth + 1
      if depth > depthLimit then return true
    else if character == ']' || character == '}' then
      depth := depth - 1
  return false

private def natural (json : Json) : Except String Nat := do
  let ⟨mantissa, scale⟩ ← json.getNum?
  if mantissa < 0 then throw "expected a nonnegative integer"
  let magnitude := mantissa.toNat
  if magnitude == 0 then return 0
  -- A nonzero mantissa smaller than 2^scale cannot be divisible by
  -- 10^scale. Check this before computing the divisor.
  if scale > magnitude.log2 then throw "expected an integer"
  let divisor := 10 ^ scale
  if magnitude % divisor != 0 then throw "expected an integer"
  let value := magnitude / divisor
  if value ≤ 9007199254740991 then return value
  throw "natural exceeds the safe integer limit"

private def kind (json : Json) : Except String Char := do
  match ← json.getStr? with
  | "a" => return 'a'
  | "b" => return 'b'
  | "c" => return 'c'
  | "d" => return 'd'
  | _ => throw "unknown kind"

private def member (alphabet : List Char) (json : Json) : Except String Char := do
  let value ← kind json
  if alphabet.contains value then return value
  throw "kind is absent from the alphabet"

private def fields (json : Json) (keys : List String) : Except String (List Json) := do
  let object ← json.getObj?
  if object.toList.length != keys.length then throw "wrong field count"
  keys.mapM json.getObjVal?

private def array (read : Json → Except String α) (json : Json) : Except String (List α) := do
  (← json.getArr?).toList.mapM read

private def readValue (alphabet : List Char) : Nat → Json → Except String Value
  | 0, _ => throw "value exceeds depth limit"
  | fuel + 1, json => do
    match json with
    | .null => return .nil
    | .num _ => return .nat (← natural json)
    | .arr #[left, right] => return .pair (← readValue alphabet fuel left)
                                        (← readValue alphabet fuel right)
    | .obj object =>
      match object.toList with
      | [("tok", .arr #[tag, payload])] =>
        return .tok (← member alphabet tag, ← natural payload)
      | [("tag", .arr #[name, value])] =>
        return .tag (← name.getStr?) (← readValue alphabet fuel value)
      | [("list", values)] => return .list (← array (fun value => readValue alphabet fuel value) values)
      | _ => throw "unknown or malformed value"
    | _ => throw "unknown or malformed value"

termination_by structural fuel _ => fuel

private def unary (alphabet : List Char) (fuel : Nat) : Json → Except String Unary
  | .str "id" => return .id
  | .str "fst" => return .fst
  | .str "snd" => return .snd
  | .obj object => do
    match object.toList with
    | [("tag", name)] => return .tag (← name.getStr?)
    | [("const", value)] => return .constant (← readValue alphabet fuel value)
    | _ => throw "unknown unary action"
  | _ => throw "unknown unary action"

private def binary : Json → Except String Binary
  | .str "pair" => return .pair
  | .str "left" => return .left
  | .str "right" => return .right
  | _ => throw "unknown binary action"

private def listAction : Json → Except String ListAction
  | .str "list" => return .list
  | .str "count" => return .count
  | _ => throw "unknown list action"

private def expression (alphabet : List Char) : Nat → Json → Except String Expr
  | 0, _ => throw "expression exceeds depth limit"
  | fuel + 1, .obj object => do
    match object.toList with
    | [("term", kinds)] => return .term (← array (member alphabet) kinds)
    | [("pure", value)] => return .pure (← readValue alphabet fuel value)
    | [("map", .arr #[action, source])] =>
      return .map (← unary alphabet fuel action) (← expression alphabet fuel source)
    | [("seq", .arr #[action, left, right])] =>
      return .seq (← binary action) (← expression alphabet fuel left)
                                   (← expression alphabet fuel right)
    | [("alt", choices)] => return .alt (← array (fun choice => expression alphabet fuel choice) choices)
    | [("star", .arr #[action, source])] =>
      return .star (← listAction action) (← expression alphabet fuel source)
    | [("label", .arr #[name, source])] =>
      return .label (← name.getStr?) (← expression alphabet fuel source)
    | [("ref", .arr #[owner, name])] =>
      let owner ← natural owner
      if owner > 1 then throw "reference owner is outside 0 and 1"
      return .ref owner (← name.getStr?)
    | _ => throw "unknown or malformed expression"
  | _ + 1, _ => throw "expected an expression object"
termination_by structural fuel _ => fuel

private def rule (alphabet : List Char) : Json → Except String (String × Expr)
  | .arr #[name, body] => do return (← name.getStr?, ← expression alphabet depthLimit body)
  | _ => throw "expected a rule pair"

def decodeCase (json : Json) : Except String Case := do
  let [id, kinds, grammar] ← fields json ["id", "kinds", "grammar"]
    | throw "expected the case fields"
  let alphabet ← array kind kinds
  if alphabet.eraseDups != alphabet then throw "repeated kind"
  let [owner, rules, start] ← fields grammar ["owner", "rules", "start"]
    | throw "expected the grammar fields"
  if (← natural owner) != 0 then throw "grammar owner is outside 0"
  return ⟨← id.getStr?, alphabet, ← array (rule alphabet) rules, ← start.getStr?⟩

end Runner
