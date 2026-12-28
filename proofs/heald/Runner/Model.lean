import Heald.Analysis

namespace Runner

abbrev Token := Char × Nat

inductive Value where
  | nil
  | nat (value : Nat)
  | tok (token : Token)
  | pair (left right : Value)
  | tag (name : String) (value : Value)
  | list (values : List Value)

inductive Unary where
  | id | fst | snd
  | tag (name : String)
  | constant (value : Value)

inductive Binary where
  | pair | left | right

inductive ListAction where
  | list | count

inductive Expr where
  | term (kinds : List Char)
  | pure (value : Value)
  | map (action : Unary) (source : Expr)
  | seq (action : Binary) (left right : Expr)
  | alt (choices : List Expr)
  | star (action : ListAction) (source : Expr)
  | label (name : String) (source : Expr)
  | ref (owner : Nat) (name : String)

structure Case where
  id : String
  kinds : List Char
  rules : List (String × Expr)
  start : String

private def Unary.apply : Unary → Value → Value
  | .id, value => value
  | .fst, .pair left _ => left
  | .fst, _ => .nil
  | .snd, .pair _ right => right
  | .snd, _ => .nil
  | .tag name, value => .tag name value
  | .constant value, _ => value

private def Binary.apply : Binary → Value → Value → Value
  | .pair => .pair
  | .left => fun left _ => left
  | .right => fun _ right => right

private def ListAction.apply : ListAction → List Value → Value
  | .list => .list
  | .count => fun values => .nat values.length

mutual
private def grammarExpr : Expr → Heald.Expr Token Char Value
  | .term kinds => .term kinds.toFinset .tok
  | .pure value => .pure value
  | .map action source => .map action.apply (grammarExpr source)
  | .seq action left right => .seq action.apply (grammarExpr left) (grammarExpr right)
  | .alt choices => .alt (grammarChoices choices)
  | .star action source => .star action.apply (grammarExpr source)
  | .label name source => .label name (grammarExpr source)
  | .ref owner name => .ref owner name
termination_by structural expr => expr

private def grammarChoices : List Expr → List (Heald.Expr Token Char Value)
  | [] => []
  | choice :: rest => grammarExpr choice :: grammarChoices rest
termination_by structural choices => choices
end

def Case.grammar (input : Case) : Heald.Grammar Token Char Value :=
  ⟨0, input.rules.map fun (name, body) => (name, grammarExpr body), input.start⟩

end Runner
