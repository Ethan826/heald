import Lean

/-!
# The listed theorems, as approved, their helpers, the nine accessors as generated, and nothing else declared

Task T02b, ruling C5, widened by task P-a0 (rulings C1, C2 and C5). This
file holds the checking code; it does nothing when elaborated alone.

`proofModules` is the table of proof modules, in import order: each
module directly under `Heald.Theorems`, the modules under `Heald` it
imports, and each theorem it proves with that theorem's proposition.
`test/support/proofs.ts` keeps its own table of the same modules, which
also lists each helper by its head; the two are kept apart so that one
mistake does not hide in both.

`test/support/identity.ts --probe` writes the probe: `import Heald` and
`import Heald.Axioms`, `proofs/tools/Modules.lean` and this file, each
after its `import Lean` line, and an `#eval` that calls `HealdIdentity.run` on
the probe's environment with its argument `checkRead` set (task T02g), so that
the constants it judges are also compared with the search.
`proofs/check.sh` elaborates it with `lake env lean` in `proofs/heald`,
after the axioms gate, on the gate's build. The check fails unless:

- the modules under `Heald` that the environment holds are exactly
  `Heald`, C2's seven modules, each proof module of the table,
  `Heald.Examples` (task T02e) and `Heald.Axioms`;
- each proof module imports, among the modules under `Heald`, exactly the
  ones its entry lists, in order;
- each listed theorem is a theorem in the module its entry names, with no
  universe parameters, whose type is the expression `Heald.N` itself, the
  constant with no arguments, for its proposition `N` in
  `Heald/Spec.lean`. The types are compared as expressions (`==`), never
  by definitional equality, so a theorem stated as the unfolded form of
  its proposition fails;
- every constant of any kind declared in those modules other than
  `Heald.Examples`, private ones included, is an approved declaration of `dossier/placement.json`, the
  attribute `Heald.healdExecAttr` or the initializer Lean registers for
  it, a listed theorem, an entry of `dossier/generated.txt` in the module
  that entry names, or a helper;
- a constant is a helper (task P-a0, ruling C2; `helperRefusal`) when its
  module is a proof module and its name is private to that module; it is
  not an axiom, an opaque constant, a quotient, unsafe or partial; and its
  name, read through the private prefix, is not equal to or under, name
  part by name part, an approved declaration, a listed theorem or the
  attribute. So a private constant under an approved name, such as the
  private `Heald.seval.match_1.eq_1` that the laws' `simp [seval]` makes, is no
  helper and must be in `generated.txt`. A hand-written lemma named
  `seval.extra_eq_1` in a proof module fails here even with a row, since
  Lean records a declaration range for it. The command check also
  refuses that protected name for a top-level helper (ruling C3).
  A helper is seen twice: by its source there,
  and by its constants here. Neither a helper nor anything else in a proof
  module may carry an attribute (ruling R12); the source checks refuse the
  characters `@[` anywhere in its raw text, comments and literals
  included (ruling R15), since attributes are not judged here. A constant of a nested
  `where` or `let rec` declaration of a helper is private and under the
  helper's name, so it passes here as a helper too.
- Two proof modules may each have a helper of the same name (ruling R13):
  each private prefix names its own module.
- This check does not refuse a helper that no theorem uses (ruling C5).
  Such a helper is dead code, which review finds; Lean's kernel checks it
  like any other declaration, and it cannot weaken a proof, since each
  theorem's type is compared with its proposition and the axioms report
  covers whatever a theorem rests on.
- every entry of `generated.txt` is a constant that exists in the module
  it names, is not itself an approved declaration at any depth (such as
  `Heald.Shape.rules`), a listed theorem or the attribute, since those are written
  by hand, and has as a proper prefix, name part by name part, read
  through any private prefix, an approved declaration's name or the name
  of a theorem the table lists in the entry's own module
  (`ownerlessPrefix?`, owner ruling R18(2)). So
  `Heald.L8_alt_assoc_holds._simp_1_1`, which Lean makes for a `simp`
  inside that theorem, may be listed in the theorem's module, and nowhere
  else. For a row in a proof module, `declRangeExt.find?` checks the exact
  constant's name before the other row checks. A range marks it as
  hand-written, including a nested `where` or `let rec` declaration.
  The command check covers only the top level of a proof module.
  Rows for other modules keep their existing rules because Lean records
  ranges for some constants it generates there. The file is one
  `<module> <name>` line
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
copy of the first proof module's file, `Heald/Theorems/Laws.lean`, with one
change, then `Modules.lean` and this file, then
an `#eval` that runs the check in fixture mode. There the environment
imports `Heald.Spec` and the modules before it, and the copy's own
constants, those whose name, read through any private prefix, is under
`Heald`, stand for that module (`fixtureModule`); a private one is
named with that module's private prefix, as the module's own build would
name it. The probe's own constants, under `HealdIdentity`, are never
counted, and the imports of a proof module are checked only in the real
run. The copy stands for that one module alone (owner ruling R18(1)): a
theorem the table lists in another module is judged only when the copy
declares it, as `misplaced` does, and the rows of `generated.txt` whose
module is another proof module are left out. The fixture `second_module`
passes the real table with a module appended after the real ones and
reads a copy of `generated.txt` with a row in the appended module. The
twin must still pass. Two fixtures pass `run` a changed list of accessors in place of
`accessors`: one claims a hand-written theorem as a field, one swaps two
fields. One passes a changed table that places L7 in another module.
The L8 fixtures add L8 to the real table and list both lemmas Lean
generates for its proof. The plain proof passes, and copies that also
declare and list a nested `aux` fail. The fixture `under_theorem` adds a
private theorem `L7_alt_comm_holds.aux`, under a listed theorem, so that the protected
names `problems` builds must hold the listed theorems (review
mxqngnxn-l8y1ks F5).

`test/support/identity.ts --real-fixture import_table` writes a real
probe, on the whole build and `dossier/generated.txt`, that passes `run` a
table equal to `proofModules` but for the imports of
`Heald.Theorems.Laws`, so the only finding is that module's imports (review
mxqngnxn-l8y1ks F5). It does not compare its read with the search. That
table, and the one `misplaced` passes, are written as expressions over
`proofModules` itself, each changing only what its fixture is about, so
neither copies this table (review mxqolm1b-ppvvfd F4).

`test/support/identity.ts --helper-rows` writes the probe `helper_rows`
(task P-a0): `import Lean`, `Modules.lean` and this file, a few
declarations of its own kinds (an axiom, an opaque constant, an unsafe and
a partial definition, a theorem, a definition and an inductive type), and
an `#eval` of `helperRows`, which calls `helperRefusal` on rows written
out as data: each a module, a name and one of those constants (or `Quot`),
with the answer it must give. So the kinds and modules that no source file
of a proof module can reach are judged directly. Lean makes a `partial
def` opaque, so one row judges a synthetic definition whose safety is
`partial` (`asPartial`), the only way to reach that branch of the rule.
A second list of rows calls `ownerlessPrefix?` on names written out as
data, each a module and a name with the prefix it must give or none
(owner ruling R18(2)): a name under a theorem listed in the row's module
is accepted, and the same name in another module, and the theorem itself,
are refused.
-/

open Lean

namespace HealdIdentity

/-- One proof module (task P-a0, ruling C1): its name, the modules under
`Heald` it imports, in order, and each theorem it proves with the
proposition of `Heald/Spec.lean` that theorem proves, in order. Helpers
are not listed: a helper is judged by what Lean built (`helperRefusal`). -/
structure ProofModule where
  module : Name
  imports : List Name
  theorems : List (Name × Name)

/-- The proof modules, in import order (task P-a0, ruling C1). This list
is kept apart from `test/support/proofs.ts`, so that one mistake does not
hide in both. -/
def proofModules : List ProofModule :=
  [{ module := `Heald.Theorems.Laws, imports := [`Heald.Spec],
     theorems := [(`Heald.L7_alt_comm_holds, `Heald.L7_alt_comm),
                  (`Heald.L9_alt_unit_holds, `Heald.L9_alt_unit),
                  (`Heald.L13_label_holds, `Heald.L13_label)] },
   { module := `Heald.Theorems.Lowering, imports := [`Heald.Theorems.Laws],
     theorems := [(`Heald.G3_lower_wf_holds, `Heald.G3_lower_wf),
                  (`Heald.G3c_lower_closed_holds, `Heald.G3c_lower_closed),
                  (`Heald.G2_lower_holds, `Heald.G2_lower)] },
   { module := `Heald.Theorems.Bridge, imports := [`Heald.Theorems.Lowering],
     theorems := [(`Heald.G1_bridge_holds, `Heald.G1_bridge),
                  (`Heald.G1_language_holds, `Heald.G1_language),
                  (`Heald.G4_lift_holds, `Heald.G4_lift)] },
   { module := `Heald.Theorems.Tables, imports := [`Heald.Theorems.Bridge],
     theorems := [(`Heald.A1_nullable_holds, `Heald.A1_nullable),
                  (`Heald.A2_productive_holds, `Heald.A2_productive),
                  (`Heald.A2r_reachable_holds, `Heald.A2r_reachable),
                  (`Heald.A3_first_complete_holds, `Heald.A3_first_complete),
                  (`Heald.A4_first_sound_holds, `Heald.A4_first_sound),
                  (`Heald.A3n_first_needs_productive_holds, `Heald.A3n_first_needs_productive),
                  (`Heald.I1_index_holds, `Heald.I1_index),
                  (`Heald.A7_items_holds, `Heald.A7_items),
                  (`Heald.A5_follow_holds, `Heald.A5_follow),
                  (`Heald.I2_repeat_stops_holds, `Heald.I2_repeat_stops),
                  (`Heald.A6s_leftCycles_sound_holds, `Heald.A6s_leftCycles_sound),
                  (`Heald.A6c_leftCycles_cover_holds, `Heald.A6c_leftCycles_cover),
                  (`Heald.A6_leftCycles_none_holds, `Heald.A6_leftCycles_none),
                  (`Heald.H1_check_ok_holds, `Heald.H1_check_ok),
                  (`Heald.H1l_check_lowered_holds, `Heald.H1l_check_lowered),
                  (`Heald.H1c_check_closed_holds, `Heald.H1c_check_closed),
                  (`Heald.H2_refusals_hold_holds, `Heald.H2_refusals_hold),
                  (`Heald.H2c_conflicts_complete_holds, `Heald.H2c_conflicts_complete),
                  (`Heald.H2n_nonproductive_complete_holds, `Heald.H2n_nonproductive_complete),
                  (`Heald.H2l_leftRecursion_reported_holds, `Heald.H2l_leftRecursion_reported),
                  (`Heald.H3_factorHint_sound_holds, `Heald.H3_factorHint_sound),
                  (`Heald.H3k_hint_firstFirst_holds, `Heald.H3k_hint_firstFirst),
                  (`Heald.U1_unambiguous_holds, `Heald.U1_unambiguous),
                  (`Heald.P2_parse_sound_holds, `Heald.P2_parse_sound),
                  (`Heald.P1_parse_not_stuck_holds, `Heald.P1_parse_not_stuck),
                  (`Heald.P1f_fuel_holds, `Heald.P1f_fuel),
                  (`Heald.P1p_prefix_not_stuck_holds, `Heald.P1p_prefix_not_stuck),
                  (`Heald.P3_parse_complete_holds, `Heald.P3_parse_complete)] }]

/-- Each listed theorem of a table, with its module and the proposition it proves. -/
def listedTheorems (table : List ProofModule) : List (Name × Name × Name) :=
  table.flatMap fun m => m.theorems.map fun (t, p) => (t, m.module, p)

/-- The module a fixture's copy of a proof module stands for: the first of
the real table, whose file the fixtures copy. -/
def fixtureModule : Name :=
  match proofModules with
  | m :: _ => m.module
  | [] => .anonymous

/-- The approved Prop structures whose field accessors are theorems, each
with its fields in declaration order (ruling R2). -/
def accessors : List (Name × List Name) :=
  [(`Heald.Admissible, [`sound, `productive, `reachable, `noLeftRec, `ll1]),
   (`Heald.NamesSound, [`names, `start, `refs, `owned])]

/-- C2's modules, which the fixture probes import through `Heald.Spec`. -/
def specModules : List Name :=
  [`Heald.Attr, `Heald.Grammar, `Heald.Lowered, `Heald.Mathlib, `Heald.Analysis,
   `Heald.Parser, `Heald.Spec]

/-- The module of the kernel controls (task T02e). Its constants are not
approved declarations; `proofs/tools/Controls.lean` accounts for every one
of them (ruling C2's reachability check), so this check skips them. -/
def examplesModule : Name := `Heald.Examples

/-- The modules under `Heald` that the real probe must see, for a table of
proof modules. -/
def allModules (table : List ProofModule) : List Name :=
  [`Heald] ++ specModules ++ table.map (·.module) ++ [examplesModule, `Heald.Axioms]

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
which imports them through `Heald.Spec`; every module of `allModules table`
but `examplesModule` in the real run. -/
def readModules (fixture : Bool) (table : List ProofModule) : List Name :=
  if fixture then specModules else (allModules table).filter (· != examplesModule)

/--
The constants the check covers: every constant of the given modules, read
from each module's own data (`HealdFunctions.Modules.constantsOf`, task
T02g), and every constant of the file being elaborated whose name, read
through any private prefix, is under `Heald`, counted as declared in
`fixtureModule`.
-/
def foundIn (env : Environment) (modules : List Name) : List Found :=
  let imported := (HealdFunctions.Modules.constantsOf env modules).map fun (m, ci) => ⟨ci.name, m, ci⟩
  let own := env.constants.map₂.toList.filterMap fun (n, ci) =>
    if (privateToUserName n).getRoot == `Heald then some ⟨relocated n, fixtureModule, ci⟩ else none
  imported ++ own
where
  /-- A private name of the file being elaborated, with its private prefix
  replaced by the one `fixtureModule` gives; any other name unchanged. -/
  relocated (n : Name) : Name :=
    match privatePrefix? n with
    | some p => n.replacePrefix p (.num (`_private ++ fixtureModule) 0)
    | none => n

/--
Why a constant is not a helper (task P-a0, ruling C2), or `none` when it is
one. A constant passes as a helper when all of these hold:

- its module is a proof module of `table`, and its name is private to that
  module: its private prefix is the one that module's build gives;
- it is not an axiom, an opaque constant, a quotient, unsafe or partial;
- its name, read through the private prefix, is not equal to or under, name
  part by name part, any of `protectedNames`: the approved declarations,
  the listed theorems and the attribute.

A function of one constant, the table and the protected names, so that the
probe `helper_rows` can call it on constants written out as data.
-/
def helperRefusal (table : List ProofModule) (protectedNames : List Name) (module n : Name)
    (info : ConstantInfo) : Option String :=
  if !table.any (·.module == module) then some s!"{module} is not a proof module"
  else match privatePrefix? n with
    | none => some "its name is not private"
    | some p =>
      if p != .num (`_private ++ module) 0 then
        some s!"its private prefix {p} is not the one {module} gives"
      else match info with
        | .axiomInfo _ => some "it is an axiom"
        | .opaqueInfo _ => some "it is an opaque constant"
        | .quotInfo _ => some "it is a quotient"
        | _ =>
          if info.isUnsafe then some "it is unsafe"
          else if info.isPartial then some "it is partial"
          else match protectedNames.find? (·.isPrefixOf (privateToUserName n)) with
            | some q => some s!"its name is equal to or under the protected name {q}"
            | none => none

/--
The proper prefix that lets `generated.txt` list a constant without an
owner (owner ruling R18(2)), or `none`: an approved declaration, or a
theorem `table` lists in `module`, the module of the row, whose name is a
proper prefix, name part by name part, of `user`, the constant's name read
through any private prefix. So `Heald.L8_alt_assoc_holds._simp_1_1`, which
Lean makes for a `simp` inside that theorem, may be listed in the module
that lists the theorem, and not in another; the theorem itself never.

A function of the row, the table and the approved names, so that the
probe `helper_rows` can call it on names written out as data.
-/
def ownerlessPrefix? (table : List ProofModule) (approved : List Name) (module user : Name) :
    Option Name :=
  let theoremsHere := (table.filter (·.module == module)).flatMap fun m => m.theorems.map (·.1)
  (approved ++ theoremsHere).find? fun a => a.isPrefixOf user && a != user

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
    (generated : List Entry) (structures : List (Name × List Name)) (table : List ProofModule)
    (found : List Found) : List String :=
  let expected := if fixture then specModules else allModules table
  let present := env.header.moduleNames.toList.filter (·.getRoot == `Heald)
  let moduleProblems :=
    (expected.filter (fun m => !present.contains m)).map (fun m => s!"identity: the module {m} is missing") ++
    (present.filter (fun m => !expected.contains m)).map
      (fun m => s!"identity: the module {m} is not one the check expects")
  let importProblems := if fixture then [] else table.flatMap fun m =>
    let imports := match env.getModuleIdx? m.module with
      | some i => (env.header.moduleData[i.toNat]?.map fun d =>
          d.imports.toList.map (·.module) |>.filter (·.getRoot == `Heald))
      | none => none
    match imports with
    | some is => if is == m.imports then []
        else [s!"identity: the proof module {m.module} imports {is}; expected {m.imports}"]
    | none => [s!"identity: the proof module {m.module} has no module data"]
  let theorems := listedTheorems table
  let initFn := getInitFnNameFor? env attributeName
  let isLaw (n : Name) := theorems.any (·.1 == n)
  let protectedNames := approved ++ theorems.map (·.1) ++ [attributeName]
  let listed (f : Found) := generated.any fun e => e.module == f.module && e.name == toString f.name
  let isAttribute (f : Found) :=
    f.module == `Heald.Attr && (f.name == attributeName || some f.name == initFn)
  let unlisted := found.filterMap fun f =>
    if approved.contains f.name || isAttribute f || isLaw f.name || listed f then none
    else match helperRefusal table protectedNames f.module f.name f.info with
      | none => none
      | some why => some s!"identity: not approved, the attribute, a listed theorem, a helper or in generated.txt: {f.module} {f.name} ({kindOf f.info}); not a helper: {why}"
  -- A fixture's copy stands for `fixtureModule` alone (owner ruling
  -- R18(1)): a theorem listed in another module is judged there only when
  -- the copy declares it, as `misplaced` does, and the rows of
  -- `generated.txt` in another proof module are left out.
  let otherModule (module : Name) :=
    fixture && module != fixtureModule && (table ++ proofModules).any (·.module == module)
  let judgedTheorems := theorems.filter fun (law, module, _) =>
    !(otherModule module && !found.any (·.name == law))
  let judgedGenerated := generated.filter fun e => !otherModule e.module
  let lawProblems := judgedTheorems.flatMap fun (law, module, prop) =>
    match found.filter (·.name == law) with
    | [f] =>
      if f.module != module then [s!"identity: {law} is in {f.module}, not {module}"]
      else match f.info with
        | .thmInfo t =>
          if !t.levelParams.isEmpty then [s!"identity: {law} has universe parameters {t.levelParams}"]
          else if t.type == .const prop [] then []
          else [s!"identity: {law}: its type is {t.type}; expected the constant {prop}"]
        | other => [s!"identity: {law} is a {kindOf other}, not a theorem"]
    | [] => [s!"identity: {law} is missing from {module}"]
    | _ => [s!"identity: {law} is declared more than once"]
  let generatedProblems := judgedGenerated.flatMap fun e =>
    let m := e.module
    let n := e.name
    match found.filter (fun f => f.module == m && toString f.name == n) with
    | [f] =>
      let user := privateToUserName f.name
      let owningPrefix := ownerlessPrefix? table approved m user
      let prefixed := owningPrefix.isSome
      let written := approved.contains f.name || approved.contains user || isLaw f.name || isLaw user ||
        f.name == attributeName || some f.name == initFn
      -- Imported ranges are in the server data. A fixture can relocate a
      -- private row name, so query the name Lean gave the constant.
      if table.any (·.module == m) && (declRangeExt.find? (level := .server) env f.info.name).isSome then
        [s!"identity: generated.txt: {m} {n} is written by hand"]
      else if written then
        [s!"identity: generated.txt: {m} {n} is an approved declaration, a listed theorem or the attribute; generated.txt lists only constants Lean generated"]
      else
      match e.owner with
      | none =>
        if prefixed then []
        else [s!"identity: generated.txt: {m} {n} has no approved declaration as a proper prefix, nor a theorem listed in {m}"]
      | some o =>
        if prefixed then [s!"identity: generated.txt: {m} {n} has the proper prefix {owningPrefix.getD .anonymous}, an approved declaration or a theorem listed in {m}; list it without an owner"]
        else if !approved.contains o then [s!"identity: generated.txt: {m} {n} names {o}, which is not approved"]
        else if linked found generated f o then []
        else
          let referrers := found.filterMap fun g =>
            if (mentions g.info).contains f.name then some g.name else none
          [s!"identity: generated.txt: {m} {n} is not linked to {o} (ruling R6): neither {o} nor a constant listed without an owner under its name refers to it or is referred to by it; the constants whose type or value refers to it are {referrers}"]
    | _ => [s!"identity: generated.txt: {m} {n} no longer exists"]
  moduleProblems ++ importProblems ++ unlisted ++ lawProblems ++ generatedProblems ++
    projectionProblems env structures

/-- Judges `found`, reading the generated constants from `generatedPath`
and checking the accessors of `structures` and the theorems of `table`;
throws when it finds a problem. -/
def judge (env : Environment) (fixture : Bool) (generatedPath : System.FilePath)
    (structures : List (Name × List Name)) (table : List ProofModule) (found : List Found) : IO Unit := do
  let approved ← IO.ofExcept <| approvedNames (← IO.FS.readFile "dossier/placement.json")
  let generated ← IO.ofExcept <| generatedEntries (← IO.FS.readFile generatedPath)
  let findings := problems env fixture approved generated structures table found
  if findings.isEmpty then
    IO.println s!"identity: OK: the {(listedTheorems table).length} listed theorems of {table.length} proof module(s) as approved; the nine accessors are Lean's projections; every constant approved, the attribute, a listed theorem, a helper or listed ({generated.length} listed)"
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
`foundIn` on `readModules`, and judges them with `judge` against `table`,
the real `proofModules` unless a fixture passes another (task P-a0, ruling
C1). With `checkRead`, which only the real probe gives, it then passes
that same value to `compareRead` (owner ruling R13), whether or not
`judge` failed; the run fails when either does. -/
def run (env : Environment) (fixture : Bool) (generatedPath : System.FilePath)
    (structures : List (Name × List Name) := accessors) (table : List ProofModule := proofModules)
    (checkRead : Bool := false) : IO Unit := do
  let found := foundIn env (readModules fixture table)
  try judge env fixture generatedPath structures table found
  finally if checkRead then compareRead env found

/-- One row of the probe `helper_rows` (task P-a0, ruling C2): a label, the
module and name `helperRefusal` is asked about, the constant whose
information it judges, and the answer it must give. With `markPartial`,
the row judges a synthetic copy of that constant's information instead: a
definition's, with its safety set to `partial` (`asPartial`, review
mxqngnxn-l8y1ks F5), since Lean's own `partial def` arrives as an opaque
constant and so never reaches that branch of the rule. -/
structure HelperRow where
  label : String
  module : Name
  name : Name
  info : Name
  expected : Option String
  markPartial : Bool := false

/-- A definition's information with its safety set to `partial`; any other
constant's unchanged, so a row that marks one fails on its answer. -/
def asPartial : ConstantInfo → ConstantInfo
  | .defnInfo v => .defnInfo { v with safety := .partial }
  | ci => ci

/-- One row on the names `generated.txt` may list without an owner (owner
ruling R18(2)), for the probe `helper_rows`: a label, the module of the
row, the constant's name, and the proper prefix `ownerlessPrefix?` must
give, or `none` when it must refuse the row. -/
structure GeneratedRow where
  label : String
  module : Name
  name : Name
  expected : Option Name

/-- Calls `helperRefusal` on each row of `rows`, with the real table and
the protected names of `proofs/heald` (the approved declarations of
`placement.json`, the listed theorems and the attribute), and
`ownerlessPrefix?` on each row of `generatedRows`, with the real table and
the approved declarations, reading each name through any private prefix
as the check does; fails naming every row whose answer is not the expected
one, or whose constant is missing. -/
def helperRows (env : Environment) (rows : List HelperRow) (generatedRows : List GeneratedRow) :
    IO Unit := do
  let approved ← IO.ofExcept <| approvedNames (← IO.FS.readFile "dossier/placement.json")
  let protectedNames := approved ++ (listedTheorems proofModules).map (·.1) ++ [attributeName]
  let wrongHelpers := rows.filterMap fun r =>
    match env.find? r.info with
    | none => some s!"identity: helper row {r.label}: the constant {r.info} is missing"
    | some found =>
      let ci := if r.markPartial then asPartial found else found
      let answer := helperRefusal proofModules protectedNames r.module r.name ci
      if answer == r.expected then none
      else some s!"identity: helper row {r.label}: gives {answer}; expected {r.expected}"
  let wrongGenerated := generatedRows.filterMap fun r =>
    let answer := ownerlessPrefix? proofModules approved r.module (privateToUserName r.name)
    if answer == r.expected then none
    else some s!"identity: generated row {r.label}: gives {answer}; expected {r.expected}"
  let wrong := wrongHelpers ++ wrongGenerated
  if wrong.isEmpty then
    IO.println s!"identity: helper rows OK: {rows.length} rows and {generatedRows.length} generated-name rows, each with its expected answer"
  else
    for p in wrong do IO.println p
    throw <| IO.userError s!"identity: {wrong.length} helper row(s) wrong"

end HealdIdentity
