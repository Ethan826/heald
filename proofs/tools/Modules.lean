import Lean

/-!
# The constants of named modules, read directly and checked against the search

Task T02g, ruling C2. This file holds code the other tools share; it does
nothing when elaborated alone. `test/support/identity.ts`,
`test/support/functions.ts` and `test/support/controls.ts` put it, after
its `import Lean` line, before their own tool in every probe they write.

- `constantsOf env modules` is the direct read: for each index `i` of
  `env.header.moduleNames` whose module is named, the constants of
  `env.header.moduleData[i]`, each with that module. A constant's name is
  read from the constant itself, so the only arrays joined by index are
  the module names and the module data, which Lean builds together.
- `searchOf env modules` is the search the tools used before T02g: every
  constant of the environment's imported map whose module, by
  `getModuleIdxFor?`, is named.
- `readProblems search read` compares two lists of module and name pairs:
  it names each pair that only one of them holds, and each pair that one of
  them holds more than once. `nameProblems` does the same for names alone.

The real identity probe, the functions stage's `inventory` probe and the
controls stage's `real` probe each run `check` once, on the very value
their tool goes on to judge (owner ruling R13): the tool's entry computes
that value once and passes it both to its judging code and to `check`, so
nothing can stand between the compared value and its use.

Its namespace, `HealdFunctions.Modules`, is one that
`HealdFunctions.declaredHere` leaves out, the identity check never counts
(its constants are not under `Heald`), and the controls snapshot never
records (it is taken before any tool code).
-/

namespace HealdFunctions.Modules

open Lean

/-- The constants of the named modules, each with its module, read from
each module's own data (ruling C2). A module index with no data gives no
constants; `check` finds the difference from the search. -/
def constantsOf (env : Environment) (modules : List Name) : List (Name × ConstantInfo) :=
  env.header.moduleNames.toList.zipIdx.flatMap fun (m, i) =>
    if modules.contains m then
      match env.header.moduleData[i]? with
      | some data => data.constants.toList.map fun ci => (m, ci)
      | none => []
    else []

/-- The search the tools used before T02g: every imported constant whose
module is named, with that module, over every constant of the
environment. -/
def searchOf (env : Environment) (modules : List Name) : List (Name × Name) :=
  env.constants.map₁.toList.filterMap fun (n, _) =>
    match env.getModuleIdxFor? n with
    | some idx =>
      match env.header.moduleNames[idx.toNat]? with
      | some m => if modules.contains m then some (m, n) else none
      | none => none
    | none => none

/-- How often each item occurs in a list. -/
def counts {α : Type} [BEq α] [Hashable α] (items : List α) : Std.HashMap α Nat :=
  items.foldl (fun c p => c.insert p (c.getD p 0 + 1)) {}

/-- The items of a list, each once, in the order of their first occurrence. -/
def unique {α : Type} [BEq α] [Hashable α] (items : List α) : List α :=
  (items.foldl (fun (acc : Std.HashSet α × Array α) p =>
    if acc.1.contains p then acc else (acc.1.insert p, acc.2.push p)) ({}, #[])).2.toList

/--
Every difference between the search's items and another list's, or none:
each item only the search holds, then each item only the other list holds,
then each item the search and then the other list holds more than once.
`render` writes an item and `label` names the other list in the messages.
-/
def differences {α : Type} [BEq α] [Hashable α] (render : α → String) (label : String)
    (search read : List α) : List String :=
  let s := counts search
  let r := counts read
  let onlySearch := (unique search).filter (!r.contains ·) |>.map fun x =>
    s!"modules: {render x} is found by the search but not by the {label}"
  let onlyRead := (unique read).filter (!s.contains ·) |>.map fun x =>
    s!"modules: {render x} is found by the {label} but not by the search"
  let repeated (which : String) (items : List α) (c : Std.HashMap α Nat) :=
    (unique items).filterMap fun x =>
      let k := c.getD x 0
      if k > 1 then some s!"modules: {render x} occurs {k} times in the {which}" else none
  onlySearch ++ onlyRead ++ repeated "search" search s ++ repeated label read r

/--
Every difference between the search's pairs and a direct read's, by module
and name, or none: each pair only the search holds, then each pair only the
read holds, then each pair the search and then the read holds more than
once. A name found in another module than the search's is a pair of each
kind.
-/
def readProblems (search read : List (Name × Name)) : List String :=
  differences (fun (m, n) => s!"{m} {n}") "direct read" search read

/--
Every difference between the names the search finds and the names a tool
judges, by name alone, or none: each name only the search finds, then each
name only the judged list holds, then each name either holds more than
once (review mxq9kd0n-8o2xeu F1, owner ruling R13). For a tool whose
judged value keeps only names.
-/
def nameProblems (search judged : List Name) : List String :=
  differences toString "judged list" search judged

/--
Compares what a tool judges with the search over `modules`, which runs
once here (owner ruling R13): `read`, by module and name, and `judged`,
when the tool's judged value keeps only names, by name. The caller passes
the very value its judging code receives, with no selection, projection
or filter in between but the projection to pairs or names. Prints that
they agree, or prints every problem and fails.
-/
def check (label : String) (env : Environment) (modules : List Name) (read : List (Name × Name))
    (judged : Option (List Name) := none) : IO Unit := do
  let search := searchOf env modules
  let byName : List String := match judged with
    | some names => nameProblems (search.map (·.2)) names
    | none => []
  let problems := readProblems search read ++ byName
  if problems.isEmpty then
    let names := match judged with
      | some names => s!"; the {names.length} names judged equal its names"
      | none => ""
    IO.println s!"modules: OK: {label}: the direct read of {modules.length} module(s) equals the search, {read.length} constants{names}"
  else
    for p in problems do IO.println p
    throw <| IO.userError s!"modules: {label}: {problems.length} problem(s)"

end HealdFunctions.Modules
