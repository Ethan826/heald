import Runner.Write

namespace Runner

open Heald

structure Row where
  id : NodeId
  nullable : Bool
  productive : Bool
  reachable : Bool
  first : Finset Char
  follow : Finset (Option Char)
  items : List (Item Char)
  empty : Option (Tree Token)

structure AnalysisResult where
  id : String
  refusals : Option (List (Refusal Char))
  nodes : List Row
  cycles : List (List NodeId)

private def positional (nodes : List (NodeId × α)) (table : Table β)
    (name : String) : Except String (List β) := do
  if nodes.length != table.length then throw ("wrong table length: " ++ name)
  if nodes.map Prod.fst != table.map Prod.fst then throw ("wrong row identity: " ++ name)
  return table.map Prod.snd

private def checkMembers [DecidableEq α] (allowed members : Finset α)
    (field : String) : Except String Unit :=
  if members ⊆ allowed then pure ()
  else throw ("kind is absent from the alphabet: " ++ field)

private def checkItem (alphabet : Finset Char) : Item Char → Except String Unit
  | .cls kinds => checkMembers alphabet kinds "items"
  | .label .. | .endOfInput => pure ()

private def checkRow (alphabet : Finset Char) (lookaheadAlphabet : Finset (Option Char))
    (row : Row) : Except String Unit := do
  checkMembers alphabet row.first "first"
  checkMembers lookaheadAlphabet row.follow "follow"
  row.items.forM (checkItem alphabet)

private def checkRefusal (alphabet : Finset Char) (lookaheadAlphabet : Finset (Option Char)) :
    Refusal Char → Except String Unit
  | .conflict _ _ _ _ shared common => do
    checkMembers lookaheadAlphabet shared "conflict.shared"
    match common with
    | some (.terminal kinds) => checkMembers alphabet kinds "conflict.hint"
    | some (.nonterminal _) | none => pure ()
  | .duplicateRule .. | .undefinedRule .. | .foreignReference .. | .undefinedStart ..
  | .nonproductive .. | .unreachableRule .. | .leftRecursion .. => pure ()

def result (input : Case) : Except String AnalysisResult := do
  let grammar := input.grammar
  let lowered := lower grammar
  let nodes := lowered.nodes
  let nullable ← positional nodes (nullableTable lowered) "nullable"
  let productive ← positional nodes (productiveTable lowered) "productive"
  let reachable ← positional nodes (reachableTable lowered) "reachable"
  let first ← positional nodes (firstTable lowered) "first"
  let follow ← positional nodes (followTable lowered) "follow"
  let items ← positional nodes (itemsTable lowered) "items"
  let empty ← positional nodes (epsilonTable lowered) "empty"
  let rows := nodes.map (fun (id, _) => Row.mk id)
  let rows := List.zipWith (fun row value => row value) rows nullable
  let rows := List.zipWith (fun row value => row value) rows productive
  let rows := List.zipWith (fun row value => row value) rows reachable
  let rows := List.zipWith (fun row value => row value) rows first
  let rows := List.zipWith (fun row value => row value) rows follow
  let rows := List.zipWith (fun row value => row value) rows items
  let rows := List.zipWith (fun row value => row value) rows empty
  -- The writer keeps the case's order. Validate sets before it can omit a member.
  let alphabet := input.kinds.toFinset
  let lookaheadAlphabet := insert none (input.kinds.map some).toFinset
  rows.forM (checkRow alphabet lookaheadAlphabet)
  let refusals ← match check grammar with
    | .ok _ => pure none
    | .error reasons => do
      reasons.forM (checkRefusal alphabet lookaheadAlphabet)
      pure (some reasons)
  return ⟨input.id, refusals, rows, leftCycles lowered⟩

private def nodeId (id : NodeId) : String :=
  jsonList [quoted id.rule, jsonList (id.path.map toString)]

private def nodeIds (ids : List NodeId) : String := jsonList (ids.map nodeId)

private def classOf (alphabet : List Char) (kinds : Finset Char) : String :=
  jsonList ((alphabet.filter fun kind => decide (kind ∈ kinds)).map writeKind)

private def lookaheads (alphabet : List Char) (values : Finset (Option Char)) : String :=
  let kinds := alphabet.filter fun kind => decide (some kind ∈ values)
  let encoded := kinds.map writeKind
  jsonList (if none ∈ values then "null" :: encoded else encoded)

private def item (alphabet : List Char) : Item Char → String
  | .cls kinds => variant "cls" (classOf alphabet kinds)
  | .label name id => variant "label" (jsonList [quoted name, nodeId id])
  | .endOfInput => quoted "end"

private def hint (alphabet : List Char) : Option (Sym Char) → String
  | none => "null"
  | some (.terminal kinds) => variant "cls" (classOf alphabet kinds)
  | some (.nonterminal id) => variant "node" (nodeId id)

private def conflictKind : ConflictKind → String
  | .firstFirst => quoted "firstFirst"
  | .firstFollow => quoted "firstFollow"
  | .followFollow => quoted "followFollow"

private def refusal (alphabet : List Char) : Refusal Char → String
  | .duplicateRule name => variant "duplicateRule" (quoted name)
  | .undefinedRule name site => variant "undefinedRule" (jsonList [quoted name, nodeId site])
  | .foreignReference name site => variant "foreignReference" (jsonList [quoted name, nodeId site])
  | .undefinedStart name => variant "undefinedStart" (quoted name)
  | .nonproductive id => variant "nonproductive" (nodeId id)
  | .unreachableRule name => variant "unreachableRule" (quoted name)
  | .leftRecursion cycle => variant "leftRecursion" (nodeIds cycle)
  | .conflict id i j kind shared common =>
    variant "conflict" (jsonObject [("node", nodeId id), ("i", toString i), ("j", toString j),
      ("kind", conflictKind kind), ("shared", lookaheads alphabet shared), ("hint", hint alphabet common)])

mutual
private def tree : Tree Token → String
  | .tok token => writeToken token
  | .unit => quoted "unit"
  | .one child => variant "one" (tree child)
  | .two left right => variant "two" (jsonList [tree left, tree right])
  | .pick index child => variant "pick" (jsonList [toString index, tree child])
  | .many children => variant "many" (jsonList (trees children))
termination_by structural value => value

private def trees : List (Tree Token) → List String
  | [] => []
  | child :: rest => tree child :: trees rest
termination_by structural children => children
end

private def writeRow (alphabet : List Char) (row : Row) : String :=
  jsonObject [("id", nodeId row.id), ("nullable", toString row.nullable),
    ("productive", toString row.productive), ("reachable", toString row.reachable),
    ("first", classOf alphabet row.first), ("follow", lookaheads alphabet row.follow),
    ("items", jsonList (row.items.map (item alphabet))),
    ("empty", row.empty.elim "null" tree)]

def writeResult (alphabet : List Char) (answer : AnalysisResult) : String :=
  let checked := answer.refusals.elim (quoted "ok") fun refusals =>
    variant "refused" (jsonList (refusals.map (refusal alphabet)))
  jsonObject [("id", quoted answer.id), ("check", checked),
    ("nodes", jsonList (answer.nodes.map (writeRow alphabet))),
    ("cycles", jsonList (answer.cycles.map nodeIds))]

end Runner
