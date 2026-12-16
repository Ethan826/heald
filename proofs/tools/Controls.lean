import Lean

/-!
# The kernel controls of design 10.8: five checks

Task T02e, ruling C2. This file holds the checking code; it does nothing
when elaborated alone.

`test/support/controls.ts` writes the probes that use it, and
`proofs/controls.sh --stage` elaborates them with `lake env lean` in
`proofs/heald`. A probe is a file whose imports bring in Lean (`import
Heald`, a copy of `Heald/Examples.lean`), then the snapshot command that
records what that part declared (`snapshotName`), then
`proofs/tools/Modules.lean`, `proofs/tools/Functions.lean` and this file,
each after its `import Lean` line, then one `#eval`. The real
probe imports `Heald` and calls `runAll` with its argument `checkRead` set (task T02g, owner ruling R13); each focused fixture is a copy of
`Heald/Examples.lean`, elaborated under `--root` so that Lean names it
`Heald.Examples`, whose `#eval` runs exactly one of the five checks, the
same function `runAll` calls (ruling C5).

The five checks, each with ruling C2's exact diagnostics (`<n>` a full
name):

1. **Names** (`namesProblems`). The public theorems with declaration ranges
   that the module declares, the vendored gate's own test, are exactly the
   required names.
2. **Reachability** (`reachProblems`). Every constant the module declares,
   whatever its namespace and read through any private prefix, is a
   control or is reached from a
   control's type or value through constants the module declares. The
   walk follows `HealdFunctions.edges`, the traversal's own edges, and runs
   on fuel, the number of declared constants plus one: each step takes one
   name off the work list, and a name joins it at most once.
3. **Axioms** (`axiomsProblems`). Each control's axioms, by
   `Lean.collectAxioms`, lie within `propext`, `Classical.choice` and
   `Quot.sound`. `Lean.ofReduceBool` and the `_native` axioms that
   `decide +native` adds both fall outside.
4. **Kernel** (`kernelProblems`). Each (name, type, value) triple is
   submitted again under a fresh name through
   `Lean.Kernel.Environment.addDeclCore`, which checks it in the kernel at
   once. `Lean.addDecl` is not used: Lean 4.35 checks theorems
   asynchronously and reports a mismatch only at the end of the file
   (the task's probe 5). The real run builds the triples with `triplesOf`
   from each control's own type and value; the `kernel` fixture passes a
   substitution that gives one control another's value.
5. **Statements** (`statementTexts`). For each control, the text of
   T02c's serialization with the control's type as the root expression
   and the entries of `dossier/functions-required.txt` as the scope's
   entries: the root record encodes the type itself, and the rest is the
   closure across T02c's boundary. The proof stays out. `HealdFunctions.writeTexts`
   writes the JSON, which `test/support/controls.ts` hashes and compares.

In a real run the module is `Heald.Examples`, its constants read from the
module's own data (task T02g). In a fixture run it is the part of the file before the
tools: the constants that no imported module declares and that the
snapshot, taken before any tool code, records. So the tools' own constants
are told apart by origin, never by namespace (review mxot9xw4-h1dmmw F2,
coordinator ruling R23).
-/

open Lean

namespace HealdControls

/-- The module that holds the controls. -/
def examplesModule : Name := `Heald.Examples

/-- The axioms a control may depend on (design 10.8). -/
def agreedAxioms : List Name := [`propext, `Classical.choice, `Quot.sound]

/-- The string constant a fixture probe declares between its copy of
`Heald/Examples.lean` and the tools (`snapshotCommand` of
`test/support/controls.ts`): a JSON array of `Name.toString` of every
constant the copy declared, recorded before any tool code ran. -/
def snapshotName : Name := `HealdControls.sourceSnapshot

/-- Names sorted by their text, so that every message comes in one order. -/
def sorted (names : List Name) : List Name :=
  (names.toArray.qsort fun a b => decide (a.toString < b.toString)).toList

/-- The texts `snapshotName` holds. Fails closed, naming it, when it is
missing, is not a definition whose value is a string literal, or does not
hold a JSON array of strings. -/
def snapshotTexts (env : Environment) : Except String (List String) :=
  match env.find? snapshotName with
  | some (.defnInfo { value := .lit (.strVal text), .. }) =>
    match Json.parse text >>= fromJson? (α := List String) with
    | .ok texts => pure texts
    | .error e => throw s!"controls: {snapshotName} does not hold a JSON array of names: {e}"
  | _ => throw s!"controls: {snapshotName}, the names the fixture's source declares, is not a string definition in the environment"

/-- Every constant the module declares, by its module of origin (review
mxot9xw4-h1dmmw F2, coordinator ruling R23). In a real run, those of
`Heald.Examples`, read from the module's own data (task T02g). In a fixture run, those the elaborated file declared
before the tools were appended: the constants no imported module
declares whose names `snapshotName` records. A tool's own constant is
left out because it did not exist when the snapshot was taken, whatever
its namespace; a constant of the source is kept whatever its namespace,
`HealdControls` and `HealdFunctions` included. -/
def declared (env : Environment) (fixture : Bool) : Except String (List Name) :=
  if fixture then do
    let texts ← snapshotTexts env
    pure <| sorted <| env.constants.map₂.toList.filterMap fun (n, _) =>
      if (env.getModuleIdxFor? n).isNone && texts.contains n.toString then some n else none
  else
    pure <| sorted <| (realRead env).map (·.2)
where
  /-- A real run's read: the constants of `Heald.Examples`, each with its
  module, from the module's own data (task T02g). -/
  realRead (env : Environment) : List (Name × Name) :=
    (HealdFunctions.Modules.constantsOf env [examplesModule]).map fun (m, ci) => (m, ci.name)

/-- Task T02g, ruling C2, review mxq82ic9-gsmi7e F2 and owner ruling R13:
the search over every constant compared with a real run's read,
`declared.realRead`, by module and name, and with `own`, the very list
`runAll` passes to checks 1 and 2, by name. The search's module is
written here as a literal, apart from `examplesModule`, so a change to the
tool's selector is one the search does not share. -/
def compareRead (env : Environment) (own : Except String (List Name)) : IO Unit :=
  match own with
  | .ok names =>
    HealdFunctions.Modules.check "controls" env [`Heald.Examples] (declared.realRead env) (some names)
  | .error e => throw <| IO.userError e

/-! ## 1. Names -/

/-- Check 1: the public theorems with declaration ranges among `own`, the
constants the module declares (`declared`, as the caller passes it), are
exactly `required`. -/
def namesProblems (own : Except String (List Name)) (required : List Name) : CoreM (List String) := do
  let env ← getEnv
  let own ← match own with
    | .ok own => pure own
    | .error e => return [e]
  let found ← own.filterM fun n => do
    match env.find? n with
    | some (.thmInfo _) => pure (!isPrivateName n && (← findDeclarationRanges? n).isSome)
    | _ => pure false
  let missing := required.filter (!found.contains ·)
  let extra := found.filter (!required.contains ·)
  pure <|
    missing.map (fun n => s!"controls: {n} is required by dossier/controls-required.txt but is not a public theorem of Heald.Examples") ++
    extra.map (fun n => s!"controls: {n} is a public theorem of Heald.Examples but is not in dossier/controls-required.txt")

/-! ## 2. Reachability -/

/-- The walk of check 2: takes one name off the work list, and adds each
constant its type or value leads to that the module declares and that has
not joined the list before. Fails closed when the fuel runs out or a
name is not in the environment. -/
def walk (env : Environment) (own : NameSet) : Nat → List Name → NameSet → Except String NameSet
  | 0, _, _ => throw "controls: the reachability walk ran out of fuel"
  | _ + 1, [], seen => pure seen
  | k + 1, n :: rest, seen =>
    match env.find? n with
    | none => throw s!"controls: {n} is mentioned but is not in the environment"
    | some ci =>
      let (pending, seen') := (HealdFunctions.edges ci).foldl
        (fun (acc : List Name × NameSet) m =>
          if own.contains m && !acc.2.contains m then (m :: acc.1, acc.2.insert m) else acc)
        (rest, seen)
      walk env own k pending seen'

/-- Check 2: every constant of `own`, the constants the module declares
(`declared`, as the caller passes it), is a control or is reached from a
control's type or value through constants of `own`. -/
def reachProblems (own : Except String (List Name)) (required : List Name) : CoreM (List String) := do
  let env ← getEnv
  let own ← match own with
    | .ok own => pure own
    | .error e => return [e]
  let ownSet : NameSet := own.foldl (fun s n => s.insert n) {}
  let start := required.filter ownSet.contains
  let seen0 : NameSet := start.foldl (fun s n => s.insert n) {}
  match walk env ownSet (own.length + 1) start seen0 with
  | .error e => pure [e]
  | .ok seen =>
    pure <| (own.filter (!seen.contains ·)).map fun n =>
      s!"controls: {n} is declared in Heald.Examples but no control's type or value reaches it"

/-! ## 3. Axioms -/

/-- Check 3: each control's axioms lie within `agreedAxioms`. A control
that is not in the environment fails closed. -/
def axiomsProblems (required : List Name) : CoreM (List String) := do
  let env ← getEnv
  let each ← required.mapM fun c => do
    if !env.contains c then
      pure [s!"controls: {c} is not in the environment, so its axioms cannot be read"]
    else
      let axioms ← collectAxioms c
      pure <| (axioms.toList.filter (!agreedAxioms.contains ·)).map fun a =>
        s!"controls: {c} depends on the axiom {a}, which is not propext, Classical.choice or Quot.sound"
  pure each.flatten

/-! ## 4. Kernel -/

/-- The (name, type, value) triples of check 4: each control's own type,
with its own value unless `valueFrom` names another control whose value it
takes. Fails closed on a name that is not a theorem. -/
def triplesOf (env : Environment) (required : List Name) (valueFrom : List (Name × Name)) :
    Except String (List (Name × Expr × Expr)) :=
  required.mapM fun c => do
    let source := ((valueFrom.find? (·.1 == c)).map (·.2)).getD c
    let some (.thmInfo t) := env.find? c
      | throw s!"controls: {c} is not a theorem in the environment"
    let some (.thmInfo s) := env.find? source
      | throw s!"controls: {source} is not a theorem in the environment"
    pure (c, t.type, s.value)

/-- Check 4: the kernel accepts each triple's value as a proof of its type,
submitted under a fresh name with the control's universe parameters. -/
def kernelProblems (triples : List (Name × Expr × Expr)) : CoreM (List String) := do
  let env ← getEnv
  let each ← triples.mapM fun (c, type, value) => do
    let fresh := Name.str c "_heald_kernel_recheck"
    let params := ((env.find? c).map (·.levelParams)).getD []
    let decl := Declaration.thmDecl { name := fresh, levelParams := params, type := type, value := value, all := [fresh] }
    match Lean.Kernel.Environment.addDeclCore env.toKernelEnv 0 512 decl none with
    | .ok _ => pure []
    | .error e => pure [s!"controls: the kernel rejects {c}: {← (e.toMessageData {}).toString}"]
  pure each.flatten

/-! ## 5. Statements -/

/-- Check 5: the text of each control's statement, with its type as the
root expression and `entries` as the scope's entries. A control that is
not a theorem fails closed. -/
def statementTexts (fixture : Bool) (entries : List String) (required : List Name) :
    CoreM (List (String × Except String String)) := do
  let env ← getEnv
  let s := HealdFunctions.Scope.make env fixture entries
  pure <| required.map fun c =>
    (c.toString,
      match env.find? c with
      | some (.thmInfo t) => s.textOf (.expr t.type)
      | _ => throw s!"{c} is not a theorem in the environment")

/-- Writes check 5's texts to `out` as JSON. -/
def writeStatements (fixture : Bool) (entries : List String) (required : List Name) (out : String) :
    CoreM Unit := do
  HealdFunctions.writeTexts out (← statementTexts fixture entries required)

/-! ## Running -/

/-- Prints every problem and fails with all of them, or prints that the
named checks hold. -/
def report (label : String) (problems : List String) : CoreM Unit := do
  if problems.isEmpty then
    IO.println s!"controls: OK: {label}"
  else
    for p in problems do IO.println p
    let text := "\n".intercalate problems
    throwError m!"{text}"

/-- The names of a list of strings. -/
def names (items : List String) : List Name := items.map String.toName

/-- Check 1 alone, for a focused fixture. -/
def runNames (fixture : Bool) (required : List String) : CoreM Unit := do
  report "names" (← namesProblems (declared (← getEnv) fixture) (names required))

/-- Check 2 alone, for a focused fixture. -/
def runReach (fixture : Bool) (required : List String) : CoreM Unit := do
  report "reachability" (← reachProblems (declared (← getEnv) fixture) (names required))

/-- Check 3 alone, for a focused fixture. -/
def runAxioms (required : List String) : CoreM Unit := do
  report "axioms" (← axiomsProblems (names required))

/-- Check 4 alone, for a focused fixture, with `valueFrom` as the
substitution of values (none in the real run). -/
def runKernel (required : List String) (valueFrom : List (String × String)) : CoreM Unit := do
  let env ← getEnv
  match triplesOf env (names required) (valueFrom.map fun (a, b) => (a.toName, b.toName)) with
  | .error e => report "kernel" [e]
  | .ok triples => report "kernel" (← kernelProblems triples)

/-- Check 5 alone, for a focused fixture: writes the texts to `out`. -/
def runStatements (fixture : Bool) (entries required : List String) (out : String) : CoreM Unit := do
  writeStatements fixture entries (names required) out
  report "statements written" []

/-- The real run: all five checks on `Heald.Examples`. The constants the
module declares are read once, `declared`, and that one value goes to
checks 1 and 2. The texts of check 5 are written to `out` whatever the
other checks find, and every problem of checks 1 to 4 is printed before
the run fails. With `checkRead`, which only the `real` probe gives, the
same value then goes to `compareRead` (owner ruling R13), whether or not
the checks failed; the run fails when either does. -/
def runAll (entries required : List String) (out : String) (checkRead : Bool := false) : CoreM Unit := do
  let env ← getEnv
  let own := declared env false
  let controls := names required
  let kernel ← match triplesOf env controls [] with
    | .error e => pure [e]
    | .ok triples => kernelProblems triples
  let problems :=
    (← namesProblems own controls) ++ (← reachProblems own controls) ++
      (← axiomsProblems controls) ++ kernel
  writeStatements false entries controls out
  try report s!"{controls.length} controls, by name, reachability, axioms and kernel; statement texts written" problems
  finally if checkRead then compareRead env own

end HealdControls
