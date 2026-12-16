import Lean

/-!
# Exactly the three laws, as approved, the nine accessors as generated, and nothing else declared

Task T02b, ruling C5. This file holds the checking code; it does nothing
when elaborated alone.

`test/support/identity.ts --probe` writes the probe: `import Heald` and
`import Heald.Axioms`, `proofs/tools/Modules.lean` and this file, each
after its `import Lean` line, and an `#eval` that calls `HealdIdentity.run` on
the probe's environment with its argument `checkRead` set (task T02g), so that
the constants it judges are also compared with the search.
`proofs/check.sh` elaborates it with `lake env lean` in `proofs/heald`,
after the axioms gate, on the gate's build. The check fails unless:

- the modules under `Heald` that the environment holds are exactly
  `Heald`, C2's seven modules, `Heald.Theorems.Laws`, `Heald.Examples`
  (task T02e) and `Heald.Axioms`;
- each law is a theorem in `Heald.Theorems.Laws` with no universe
  parameters, whose type is the expression `Heald.N` itself, the constant
  with no arguments, for its proposition `N` in `Heald/Spec.lean`. The
  types are compared as expressions (`==`), never by definitional
  equality, so a law stated as the unfolded form of its proposition
  fails;
- every constant of any kind declared in those modules other than
  `Heald.Examples`, private ones included, is an approved declaration of `dossier/placement.json`, the
  attribute `Heald.healdExecAttr` or the initializer Lean registers for
  it, one of the three laws, or an entry of `dossier/generated.txt` in
  the module that entry names;
- every entry of `generated.txt` is a constant that exists in the module
  it names, is not itself an approved declaration at any depth (such as
  `Heald.Shape.rules`), a law or the attribute, since those are written
  by hand, and has an approved declaration's name as a proper prefix,
  read through any private prefix. The file is one `<module> <name>` line
  per entry, sorted, with no other line, and at most one row for any
  module and constant, whatever the rest of the row (ruling R6, which
  keeps R5's one row).
- An entry Lean generated for an approved declaration without that
  prefix (an instance that `deriving DecidableEq` names
  `instDecidableEqItem`, or the private `PSigma.casesOn._arg_pusher` that
  well-founded recursion adds) instead names its owner, as
  `<module> <name> <owner>` (ruling R6, which supersedes R5). The owner
  must be approved, must not be a prefix of the name (such an entry takes
  no owner), and must be linked to the entry: the entry is referred to
  by, or itself refers to, the type or value of the owner or of a
  constant that `generated.txt` lists without an owner under the owner's
  name as a proper prefix (and which the check has verified as generated
  for the owner). Nothing else counts: not an approved declaration under
  the owner's name, not a constant listed with an owner, and not a
  constant under another declaration's name.
- each of the nine field accessors of ruling R2 is Lean's projection of
  that field of that approved structure: the structure's fields are
  exactly the listed ones, in order, and for each, the structure info
  names the accessor as that field's projection, the projection info
  gives the structure's one constructor and the field's index, and the
  accessor is a theorem. A theorem written by hand under the same name
  has no projection info and fails.

`test/support/identity.ts --fixture <name>` writes a fixture probe: a
copy of `Heald/Theorems/Laws.lean` with one change, then `Modules.lean` and
this file, then
an `#eval` that runs the check in fixture mode. There the environment
imports `Heald.Spec` and the modules before it, and the copy's own
constants, those whose name, read through any private prefix, is under
`Heald`, stand for the module `Heald.Theorems.Laws`; a private one is
named with that module's private prefix, as the module's own build would
name it. The probe's own constants, under `HealdIdentity`, are never
counted. Two fixtures pass `run` a changed list of accessors in place of
`accessors`: one claims a hand-written theorem as a field, one swaps two
fields; the real probe and every other fixture check `accessors` itself.
-/

open Lean

namespace HealdIdentity

/-- Each law and the proposition it proves, in order. -/
def laws : List (Name × Name) :=
  [(`Heald.L7_alt_comm_holds, `Heald.L7_alt_comm),
   (`Heald.L9_alt_unit_holds, `Heald.L9_alt_unit),
   (`Heald.L13_label_holds, `Heald.L13_label)]

/-- The approved Prop structures whose field accessors are theorems, each
with its fields in declaration order (ruling R2). -/
def accessors : List (Name × List Name) :=
  [(`Heald.Admissible, [`sound, `productive, `reachable, `noLeftRec, `ll1]),
   (`Heald.NamesSound, [`names, `start, `refs, `owned])]

/-- The module that holds the laws. -/
def lawsModule : Name := `Heald.Theorems.Laws

/-- C2's modules, which the fixture probes import through `Heald.Spec`. -/
def specModules : List Name :=
  [`Heald.Attr, `Heald.Grammar, `Heald.Lowered, `Heald.Mathlib, `Heald.Analysis,
   `Heald.Parser, `Heald.Spec]

/-- The module of the kernel controls (task T02e). Its constants are not
approved declarations; `proofs/tools/Controls.lean` accounts for every one
of them (ruling C2's reachability check), so this check skips them. -/
def examplesModule : Name := `Heald.Examples

/-- The modules under `Heald` that the real probe must see. -/
def allModules : List Name := [`Heald] ++ specModules ++ [lawsModule, examplesModule, `Heald.Axioms]

/-- The attribute's declaration in `Heald/Attr.lean`. -/
def attributeName : Name := `Heald.healdExecAttr

/-- A constant's kind, for messages. -/
def kindOf : ConstantInfo → String
  | .axiomInfo _ => "axiom"
  | .defnInfo _ => "definition"
  | .thmInfo _ => "theorem"
  | .opaqueInfo _ => "opaque"
  | .quotInfo _ => "quotient"
  | .inductInfo _ => "inductive"
  | .ctorInfo _ => "constructor"
  | .recInfo _ => "recursor"

/-- One constant declared in a module under `Heald`. -/
structure Found where
  name : Name
  module : Name
  info : ConstantInfo

/-- The modules whose constants the check covers: C2's in a fixture run,
which imports them through `Heald.Spec`; every module of `allModules` but
`examplesModule` in the real run. -/
def readModules (fixture : Bool) : List Name :=
  if fixture then specModules else allModules.filter (· != examplesModule)

/--
The constants the check covers: every constant of the given modules, read
from each module's own data (`HealdFunctions.Modules.constantsOf`, task
T02g), and every constant of the file being elaborated whose name, read
through any private prefix, is under `Heald`, counted as declared in
`lawsModule`.
-/
def foundIn (env : Environment) (modules : List Name) : List Found :=
  let imported := (HealdFunctions.Modules.constantsOf env modules).map fun (m, ci) => ⟨ci.name, m, ci⟩
  let own := env.constants.map₂.toList.filterMap fun (n, ci) =>
    if (privateToUserName n).getRoot == `Heald then some ⟨relocated n, lawsModule, ci⟩ else none
  imported ++ own
where
  /-- A private name of the file being elaborated, with its private prefix
  replaced by the one `lawsModule` gives; any other name unchanged. -/
  relocated (n : Name) : Name :=
    match privatePrefix? n with
    | some p => n.replacePrefix p (.num (`_private ++ lawsModule) 0)
    | none => n

/-- The approved names of `placement.json`, each under `Heald`. -/
def approvedNames (text : String) : Except String (List Name) := do
  let json ← Json.parse text
  let declarations ← json.getObjValAs? (Array Json) "declarations"
  let names ← declarations.toList.mapM fun d => d.getObjValAs? String "name"
  names.mapM fun s =>
    if !s.isEmpty && s.all (fun c => c.isAlphanum || c == '_' || c == '.' || c == '?' || c == '!' || c == '\'') then
      pure ("Heald." ++ s).toName
    else
      throw s!"dossier/placement.json: the name {s} is not a plain dotted name"

/-- One entry of `generated.txt`: its module, its name as written, and the
approved declaration it names as its owner, if it names one. -/
structure Entry where
  module : Name
  name : String
  owner : Option Name

/-- The entries of `generated.txt`. -/
def generatedEntries (text : String) : Except String (List Entry) := do
  let lines := text.splitOn "\n"
  if lines.getLast? != some "" then
    throw "dossier/generated.txt: it does not end with a newline"
  let body := lines.dropLast
  let bad (line : String) : Except String Entry :=
    throw s!"dossier/generated.txt: a line it cannot read: {line}"
  let entries ← body.mapM fun line =>
    match line.splitOn " " with
    | [m, n] => if m.isEmpty || n.isEmpty then bad line else pure ⟨m.toName, n, none⟩
    | [m, n, o] =>
      if m.isEmpty || n.isEmpty || o.isEmpty then bad line else pure ⟨m.toName, n, some o.toName⟩
    | _ => bad line
  match entries.find? (fun e => (entries.filter fun f => f.module == e.module && f.name == e.name).length > 1) with
  | some e => throw s!"dossier/generated.txt: {e.module} {e.name} has more than one row"
  | none => pure ()
  let sorted := (body.zip (body.drop 1)).all fun (a, b) => decide (a < b)
  if !sorted then
    throw "dossier/generated.txt: its lines are not sorted, or one repeats"
  pure entries

/-- The constants a constant's value refers to; none for a constant with no value. -/
def valueMentions (ci : ConstantInfo) : Array Name :=
  match ci with
  | .defnInfo v => v.value.getUsedConstants
  | .thmInfo v => v.value.getUsedConstants
  | .opaqueInfo v => v.value.getUsedConstants
  | _ => #[]

/-- The constants a constant's type and value refer to. -/
def mentions (ci : ConstantInfo) : Array Name :=
  ci.type.getUsedConstants ++ valueMentions ci

/--
The constants an owned entry may be linked through (ruling R6): the owner
itself, and each constant that `generated.txt` lists without an owner
whose name, read through any private prefix, has the owner's name as a
proper prefix. Nothing else: not an approved declaration under the
owner's name, and not a constant listed with an owner.
-/
def linkTargets (found : List Found) (generated : List Entry) (owner : Name) : List Found :=
  found.filter fun f =>
    f.name == owner ||
      (generated.any (fun e => e.owner.isNone && e.module == f.module && e.name == toString f.name) &&
        owner.isPrefixOf (privateToUserName f.name) && privateToUserName f.name != owner)

/--
Whether an owned entry is linked to its owner (ruling R6, which supersedes
R5): the type or value of one of `linkTargets` refers to the entry, or
the entry's type or value refers to one of them.
-/
def linked (found : List Found) (generated : List Entry) (entry : Found) (owner : Name) : Bool :=
  (linkTargets found generated owner).any fun t =>
    (mentions t.info).contains entry.name || (mentions entry.info).contains t.name

/--
Every finding about the field accessors of `structures` (ruling R2): each
structure's fields must be exactly the listed ones, in order, and each
listed field's accessor `S.f` must be Lean's projection of that field:
the structure info names it as the field's projection, the projection
info gives the structure's only constructor and the field's index, and
it is a theorem.
-/
def projectionProblems (env : Environment) (structures : List (Name × List Name)) : List String :=
  structures.flatMap fun (s, fields) =>
    match getStructureInfo? env s, env.find? s with
    | some info, some (.inductInfo ind) =>
      let actual := info.fieldNames.toList
      let order :=
        if actual == fields then []
        else [s!"identity: {s} has the fields {actual}; expected {fields}"]
      let each := fields.zipIdx.flatMap fun (field, i) =>
        let proj := s ++ field
        let isProjection :=
          match info.getProjFn? i, env.getProjectionFnInfo? proj, env.find? proj with
          | some fn, some p, some (.thmInfo _) =>
            fn == proj && ind.ctors == [p.ctorName] && p.i == i && !p.fromClass
          | _, _, _ => false
        if isProjection then []
        else [s!"identity: {proj} is not Lean's projection of the field {field} of {s}"]
      order ++ each
    | _, _ => [s!"identity: {s} is not a structure"]

/-- Every finding about the environment, or none, judging `found`, the
constants the check covers (`foundIn`), as `run` passes them. -/
def problems (env : Environment) (fixture : Bool) (approved : List Name)
    (generated : List Entry) (structures : List (Name × List Name)) (found : List Found) : List String :=
  let expected := if fixture then specModules else allModules
  let present := env.header.moduleNames.toList.filter (·.getRoot == `Heald)
  let moduleProblems :=
    (expected.filter (fun m => !present.contains m)).map (fun m => s!"identity: the module {m} is missing") ++
    (present.filter (fun m => !expected.contains m)).map
      (fun m => s!"identity: the module {m} is not one the check expects")
  let initFn := getInitFnNameFor? env attributeName
  let isLaw (n : Name) := laws.any (·.1 == n)
  let listed (f : Found) := generated.any fun e => e.module == f.module && e.name == toString f.name
  let isAttribute (f : Found) :=
    f.module == `Heald.Attr && (f.name == attributeName || some f.name == initFn)
  let unlisted := found.filterMap fun f =>
    if approved.contains f.name || isAttribute f || isLaw f.name || listed f then none
    else some s!"identity: not approved, the attribute, a law or in generated.txt: {f.module} {f.name} ({kindOf f.info})"
  let lawProblems := laws.flatMap fun (law, prop) =>
    match found.filter (·.name == law) with
    | [f] =>
      if f.module != lawsModule then [s!"identity: {law} is in {f.module}, not {lawsModule}"]
      else match f.info with
        | .thmInfo t =>
          if !t.levelParams.isEmpty then [s!"identity: {law} has universe parameters {t.levelParams}"]
          else if t.type == .const prop [] then []
          else [s!"identity: {law}: its type is {t.type}; expected the constant {prop}"]
        | other => [s!"identity: {law} is a {kindOf other}, not a theorem"]
    | [] => [s!"identity: {law} is missing from {lawsModule}"]
    | _ => [s!"identity: {law} is declared more than once"]
  let generatedProblems := generated.flatMap fun e =>
    let m := e.module
    let n := e.name
    match found.filter (fun f => f.module == m && toString f.name == n) with
    | [f] =>
      let user := privateToUserName f.name
      let prefixed := approved.any (fun a => a.isPrefixOf user && a != user)
      let written := approved.contains f.name || approved.contains user || isLaw f.name || isLaw user ||
        f.name == attributeName || some f.name == initFn
      if written then
        [s!"identity: generated.txt: {m} {n} is an approved declaration, a law or the attribute; generated.txt lists only constants Lean generated"]
      else
      match e.owner with
      | none =>
        if prefixed then []
        else [s!"identity: generated.txt: {m} {n} has no approved declaration as a proper prefix"]
      | some o =>
        if prefixed then [s!"identity: generated.txt: {m} {n} has an approved prefix; list it without an owner"]
        else if !approved.contains o then [s!"identity: generated.txt: {m} {n} names {o}, which is not approved"]
        else if linked found generated f o then []
        else
          let referrers := found.filterMap fun g =>
            if (mentions g.info).contains f.name then some g.name else none
          [s!"identity: generated.txt: {m} {n} is not linked to {o} (ruling R6): neither {o} nor a constant listed without an owner under its name refers to it or is referred to by it; the constants whose type or value refers to it are {referrers}"]
    | _ => [s!"identity: generated.txt: {m} {n} no longer exists"]
  moduleProblems ++ unlisted ++ lawProblems ++ generatedProblems ++ projectionProblems env structures

/-- Judges `found`, reading the generated constants from `generatedPath`
and checking the accessors of `structures`; throws when it finds a
problem. -/
def judge (env : Environment) (fixture : Bool) (generatedPath : System.FilePath)
    (structures : List (Name × List Name)) (found : List Found) : IO Unit := do
  let approved ← IO.ofExcept <| approvedNames (← IO.FS.readFile "dossier/placement.json")
  let generated ← IO.ofExcept <| generatedEntries (← IO.FS.readFile generatedPath)
  let findings := problems env fixture approved generated structures found
  if findings.isEmpty then
    IO.println s!"identity: OK: the three laws as approved; the nine accessors are Lean's projections; every constant approved, the attribute, a law or listed ({generated.length} listed)"
  else
    for p in findings do IO.println p
    throw <| IO.userError s!"identity: {findings.length} problem(s)"

/-- Task T02g, ruling C2, review mxq82ic9-gsmi7e F2 and owner ruling R13:
`found`, the very constants `judge` judges, compared by module and name
with the search over every constant. The search's modules are computed
here from the environment, apart from `readModules` and `allModules`:
every module it holds whose root is `Heald`, except `Heald.Examples`,
written out as a literal. So a module the tool's selector leaves out is
one the search still finds. -/
def compareRead (env : Environment) (found : List Found) : IO Unit :=
  let searched := env.header.moduleNames.toList.filter fun m =>
    m.getRoot == `Heald && m != `Heald.Examples
  HealdFunctions.Modules.check "identity" env searched (found.map fun f => (f.module, f.name))

/-- Runs the check in `proofs/heald`: reads the constants it covers once,
`foundIn` on `readModules`, and judges them with `judge`. With `checkRead`,
which only the real probe gives, it then passes that same value to
`compareRead` (owner ruling R13), whether or not `judge` failed; the run
fails when either does. -/
def run (env : Environment) (fixture : Bool) (generatedPath : System.FilePath)
    (structures : List (Name × List Name) := accessors) (checkRead : Bool := false) : IO Unit := do
  let found := foundIn env (readModules fixture)
  try judge env fixture generatedPath structures found
  finally if checkRead then compareRead env found

end HealdIdentity
