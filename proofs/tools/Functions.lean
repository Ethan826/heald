import Lean

/-!
# The digests of heald's executable definitions: traversal and serialization

Task T02c, rulings C1 to C4. This file holds the checking code; it does
nothing when elaborated alone.

`test/support/functions.ts` writes the probes that use it, and
`proofs/functions.sh` elaborates them with `lake env lean` in
`proofs/heald`: `proofs/tools/Modules.lean` and this file, each after its
`import Lean` line, are appended to a file whose imports already bring in
Lean (`import Heald`, a copy of a module under `Heald`, or
`proofs/tools/FunctionsCases.lean`), and an `#eval` calls `inventory`,
`digest` or `writeCases`. The `inventory` probe calls `inventory` with
its argument `checkRead` set, which also passes the list it judges to
`compareRead` (task T02g, owner ruling R13).

What it does:

- **The traversal** (ruling C2). From a root, a constant or an
  expression, it collects every constant reached that is declared in a
  module under `Heald` and is not an entry. It follows a reached
  declaration's type; a definition's or theorem's value; an inductive
  type's constructors and the other types of its mutual group; a
  constructor's inductive type; and the right-hand sides of a recursor's
  rules. It stops at an entry (recorded by name only, as `ref`) and at a
  constant outside the `Heald` modules (recorded only by the expression
  that mentions it, or, for a constant root, by the root record alone,
  so that such a root is neither traversed nor refused). A constant root
  absent from the environment fails closed, naming it, and so does every
  constant a root expression or a reached declaration references: its
  existence is checked before the module boundary decides whether to
  record it by name alone. In fixture mode, the constants the elaborated file
  declares itself count as declared under `Heald`, except this tool's own
  (`HealdFunctions`), read through any private prefix. The traversal runs
  on fuel, the environment's constant count plus one: each step takes one
  name off the work list, and a name joins the list at most once.
- **The serialization** (ruling C3). Every text is a sequence of records,
  each record its UTF-8 byte length, `:`, and its fields; each field its
  UTF-8 byte length, `:`, and its bytes. The first record is the root;
  the rest are the reached constants, sorted by the bytes of their
  encoded names. One function, `framed`, assembles every text from its
  records' fields, so the `framing` cases test the framing that every
  declaration record goes through. Names, levels and expressions are encoded as ruling C3
  gives; binder names, `mdata` and reducibility hints are left out.
- **The refusals** (ruling C4). A reached heald constant that is an
  axiom, an opaque constant, a quotient, unsafe, a partial definition, or
  has the attribute `implemented_by` or `extern` fails, named with its
  kind, as does an expression holding a free variable, a metavariable or
  a level metavariable.
- **The inventory checks** (ruling C1): each entry exists, is a
  definition, has the `heald_exec` tag, and has no other entry's name as
  a proper prefix; every other tagged constant has exactly one entry's
  name as a proper prefix of its kernel name and is reached by that
  entry's traversal. The prefix is read on the kernel name, with no
  private prefix stripped, so a tagged `private def` under an entry's
  name (kernel name `_private.<module>.0.<name>`) has no owner and fails.
  A real run reads the `Heald` modules' constants from each module's own
  data (`Modules.constantsOf`, task T02g).

The design is ruling C3's. The nearest published format is Mathlib's
`Mathlib/Util/Export.lean` (Apache 2.0, after Lean 3's export format),
which numbers shared names, levels and expressions and prints one line
per item; this tool writes each term out in full inside length-framed
records instead, so that a text is self-contained and its hash depends
on nothing but the closure.
-/

open Lean

namespace HealdFunctions

/-! ## Framing -/

/-- One field: its UTF-8 byte length in decimal, `:`, and its bytes. -/
def field (s : String) : String := toString s.utf8ByteSize ++ ":" ++ s

/-- Fields, each framed, concatenated: a record's body, and a recursor
rule's one field. -/
def fields (items : List String) : String := String.join (items.map field)

/-- One record: the concatenation of its fields, framed as a field is. -/
def record (items : List String) : String := field (fields items)

/-- A text: its records, each framed, concatenated. This is the only place
a text is assembled: `Scope.textOf` builds every root and declaration
record through it, and the `framing` cases call it on records they give
directly. -/
def framed (records : List (List String)) : String := String.join (records.map record)

/-- A list inside a record: its length as one field, then one field per item. -/
def listFields (items : List String) : List String := toString items.length :: items

/-- A flag as one field. -/
def flag (b : Bool) : String := if b then "1" else "0"

/-! ## Encodings -/

/-- A name, from the root: `a` for the anonymous name, then `s<bytes>:<text>`
for a string component and `n<number>;` for a numeric one. -/
def encodeName : Name → String
  | .anonymous => "a"
  | .str p s => encodeName p ++ "s" ++ toString s.utf8ByteSize ++ ":" ++ s
  | .num p n => encodeName p ++ "n" ++ toString n ++ ";"

/-- A universe level; a level metavariable is refused. -/
def encodeLevel : Level → Except String String
  | .zero => pure "0"
  | .succ l => do pure ("S(" ++ (← encodeLevel l) ++ ")")
  | .max a b => do pure ("M(" ++ (← encodeLevel a) ++ "," ++ (← encodeLevel b) ++ ")")
  | .imax a b => do pure ("I(" ++ (← encodeLevel a) ++ "," ++ (← encodeLevel b) ++ ")")
  | .param n => pure ("P(" ++ encodeName n ++ ")")
  | .mvar m => throw s!"an expression holds a level metavariable ({m.name}), which the serialization does not handle (ruling C4)"

/-- A binder's information as one letter. -/
def encodeBinder : BinderInfo → String
  | .default => "d"
  | .implicit => "i"
  | .strictImplicit => "s"
  | .instImplicit => "c"

/--
An expression, appended to `acc`. Binder names are left out, so the text
identifies a term up to renaming of bound variables, and `mdata` is
written as its inner expression alone, since the kernel ignores it. A free
variable or a metavariable is refused. Structural recursion on the
expression.
-/
def encodeExpr : Expr → String → Except String String
  | .bvar i, acc => pure (acc ++ "#" ++ toString i ++ ";")
  | .fvar v, _ => throw s!"an expression holds a free variable ({v.name}), which the serialization does not handle (ruling C4)"
  | .mvar v, _ => throw s!"an expression holds a metavariable ({v.name}), which the serialization does not handle (ruling C4)"
  | .sort l, acc => do pure (acc ++ "T(" ++ (← encodeLevel l) ++ ")")
  | .const n ls, acc => do
    let levels ← ls.mapM encodeLevel
    pure (acc ++ "K(" ++ encodeName n ++ "|" ++ ",".intercalate levels ++ ")")
  | .app f a, acc => do
    let acc ← encodeExpr f (acc ++ "A(")
    let acc ← encodeExpr a (acc ++ ")(")
    pure (acc ++ ")")
  | .lam _ t b bi, acc => do
    let acc ← encodeExpr t (acc ++ "L" ++ encodeBinder bi ++ "(")
    let acc ← encodeExpr b (acc ++ ")(")
    pure (acc ++ ")")
  | .forallE _ t b bi, acc => do
    let acc ← encodeExpr t (acc ++ "F" ++ encodeBinder bi ++ "(")
    let acc ← encodeExpr b (acc ++ ")(")
    pure (acc ++ ")")
  | .letE _ t v b nonDep, acc => do
    let acc ← encodeExpr t (acc ++ "E" ++ flag nonDep ++ "(")
    let acc ← encodeExpr v (acc ++ ")(")
    let acc ← encodeExpr b (acc ++ ")(")
    pure (acc ++ ")")
  | .lit (.natVal n), acc => pure (acc ++ "N" ++ toString n ++ ";")
  | .lit (.strVal s), acc => pure (acc ++ "Q" ++ toString s.utf8ByteSize ++ ":" ++ s)
  | .mdata _ e, acc => encodeExpr e acc
  | .proj s i e, acc => do
    let acc ← encodeExpr e (acc ++ "J(" ++ encodeName s ++ ")" ++ toString i ++ "(")
    pure (acc ++ ")")

/-- An expression on its own. -/
def encode (e : Expr) : Except String String := encodeExpr e ""

/-! ## What the serialization refuses -/

/-- A constant's kind, with its article, for messages. -/
def kindOf : ConstantInfo → String
  | .axiomInfo _ => "an axiom"
  | .defnInfo _ => "a definition"
  | .thmInfo _ => "a theorem"
  | .opaqueInfo _ => "an opaque constant"
  | .quotInfo _ => "a quotient"
  | .inductInfo _ => "an inductive type"
  | .ctorInfo _ => "a constructor"
  | .recInfo _ => "a recursor"

/--
Why the serialization refuses a reached constant (ruling C4), or `none`:
an axiom, an opaque constant (which a recursive `partial def` becomes), a
quotient, anything unsafe, a partial definition, or a constant with the
attribute `implemented_by` or `extern`.
-/
def refusal (env : Environment) (ci : ConstantInfo) : Option String :=
  let n := ci.name
  match ci with
  | .axiomInfo _ | .opaqueInfo _ | .quotInfo _ => some s!"{n} is {kindOf ci}"
  | _ =>
    if ci.isUnsafe then some s!"{n} is unsafe ({kindOf ci})"
    else if ci.isPartial then some s!"{n} is a partial definition"
    else if (Compiler.getImplementedBy? env n).isSome then some s!"{n} has the attribute implemented_by"
    else if isExtern env n then some s!"{n} has the attribute extern"
    else none

/-! ## Records -/

/--
A reached constant's fields (ruling C3): its kind, its encoded name, its
universe parameters as a list, its encoded type, and then what its kind
adds.
-/
def constantFields (ci : ConstantInfo) : Except String (List String) := do
  let head (kind : String) : Except String (List String) := do
    pure ([kind, encodeName ci.name] ++ listFields (ci.levelParams.map encodeName) ++ [← encode ci.type])
  match ci with
  | .defnInfo v => pure ((← head "def") ++ [← encode v.value])
  | .thmInfo v => pure ((← head "thm") ++ [← encode v.value])
  | .inductInfo v =>
    pure ((← head "ind") ++ [toString v.numParams, toString v.numIndices] ++
      listFields (v.all.map encodeName) ++ listFields (v.ctors.map encodeName) ++
      [flag v.isRec, flag v.isReflexive, flag v.isNested])
  | .ctorInfo v =>
    pure ((← head "ctor") ++
      [encodeName v.induct, toString v.cidx, toString v.numParams, toString v.numFields])
  | .recInfo v => do
    let rules ← v.rules.mapM fun r => do
      let rhs ← encode r.rhs
      pure (fields [encodeName r.ctor, toString r.nfields, rhs])
    pure ((← head "rec") ++
      [toString v.numParams, toString v.numIndices, toString v.numMotives, toString v.numMinors,
        flag v.k] ++ listFields rules)
  | other => throw s!"{other.name} is {kindOf other}, which the serialization does not handle (ruling C4)"

/-- The constants a reached constant leads to (ruling C2). -/
def edges (ci : ConstantInfo) : Array Name :=
  let fromType := ci.type.getUsedConstants
  match ci with
  | .defnInfo v => fromType ++ v.value.getUsedConstants
  | .thmInfo v => fromType ++ v.value.getUsedConstants
  | .inductInfo v => fromType ++ v.ctors.toArray ++ v.all.toArray
  | .ctorInfo v => fromType.push v.induct
  | .recInfo v => v.rules.foldl (fun acc r => acc ++ r.rhs.getUsedConstants) fromType
  | _ => fromType

/-! ## The traversal -/

/-- Whether a constant is declared in a module whose root is `Heald`. -/
def inHealdModule (env : Environment) (n : Name) : Bool :=
  match env.getModuleIdxFor? n with
  | some idx =>
    match env.header.moduleNames[idx.toNat]? with
    | some m => m.getRoot == `Heald
    | none => false
  | none => false

/-- Whether the file being elaborated declares a constant itself, other
than this tool's own, read through any private prefix. -/
def declaredHere (env : Environment) (n : Name) : Bool :=
  (env.getModuleIdxFor? n).isNone && env.contains n &&
    (privateToUserName n).getRoot != `HealdFunctions

/-- What one run traverses: the environment, whether it is a fixture run,
the entries the traversal stops at, and its fuel. -/
structure Scope where
  env : Environment
  fixture : Bool
  entries : NameSet
  fuel : Nat

/-- A scope over `env` that stops at the named entries. The fuel is the
environment's constant count plus one. -/
def Scope.make (env : Environment) (fixture : Bool) (entries : List String) : Scope :=
  { env := env, fixture := fixture,
    entries := entries.foldl (fun s n => s.insert n.toName) {},
    fuel := env.constants.map₁.size + env.constants.map₂.toList.length + 1 }

/-- Whether the traversal records a constant: declared under `Heald`, or,
in a fixture run, declared by the file itself (ruling C2). -/
def Scope.isHeald (s : Scope) (n : Name) : Bool :=
  inHealdModule s.env n || (s.fixture && declaredHere s.env n)

/-- A traversal in progress: the names still to visit, every name that
has joined the list, and the records so far, each as its encoded name and
its fields. The records are framed only when the text is assembled, by
`framed`. -/
structure Walk where
  pending : List Name
  seen : NameSet
  records : Array (String × List String)

/-- Adds to the work list each heald constant among `names` that has not
joined it before. Every name must be in the environment: one that is not
fails closed, naming it, before the module boundary is applied, since only
a constant declared outside `Heald` may be recorded by name alone (ruling
C2). -/
def Scope.push (s : Scope) (w : Walk) (names : Array Name) : Except String Walk :=
  names.foldlM (init := w) fun w c =>
    if !s.env.contains c then throw s!"the constant {c} is referenced but is not in the environment"
    else if s.isHeald c && !w.seen.contains c then pure { w with pending := c :: w.pending, seen := w.seen.insert c }
    else pure w

/-- Visits one constant: refuses it if ruling C4 says so; records an entry
other than the root by name only; otherwise records it in full and adds
what it leads to. -/
def Scope.visit (s : Scope) (root : Option Name) (n : Name) (w : Walk) : Except String Walk := do
  let some ci := s.env.find? n
    | throw s!"{n} is mentioned but is not in the environment"
  if let some why := refusal s.env ci then
    throw s!"{why}, which the serialization does not handle (ruling C4)"
  if s.entries.contains n && root != some n then
    pure { w with records := w.records.push (encodeName n, ["ref", encodeName n]) }
  else
    let items ← constantFields ci
    s.push { w with records := w.records.push (encodeName n, items) } (edges ci)

/-- Runs the traversal on fuel; fails closed when the fuel runs out. -/
def Scope.walk (s : Scope) (root : Option Name) : Nat → Walk → Except String Walk
  | 0, _ => throw "the traversal ran out of fuel (ruling C2)"
  | k + 1, w =>
    match w.pending with
    | [] => pure w
    | n :: rest => do
      let w ← s.visit root n { w with pending := rest }
      s.walk root k w

/-- A root: a constant, or an expression (ruling C3). -/
inductive Root where
  | const (n : Name)
  | expr (e : Expr)

/-- A walk with nothing visited. -/
def Walk.empty : Walk := { pending := [], seen := {}, records := #[] }

/-- The root's record's fields and the finished traversal from it. A
constant root in the environment and declared outside the `Heald` modules
stops at its name, as every external constant does (ruling C2): its text
is its root record alone, and it is neither traversed nor refused. A
constant root absent from the environment fails closed, naming it. -/
def Scope.closure (s : Scope) : Root → Except String (List String × Walk)
  | .const n => do
    let head := ["root", "const", encodeName n]
    if s.isHeald n then
      let w ← s.walk (some n) s.fuel { Walk.empty with pending := [n], seen := ({} : NameSet).insert n }
      pure (head, w)
    else if s.env.contains n then
      pure (head, Walk.empty)
    else
      throw s!"the root {n} is not in the environment"
  | .expr e => do
    let encoded ← encode e
    let w ← s.walk none s.fuel (← s.push Walk.empty e.getUsedConstants)
    pure (["root", "expr", encoded], w)

/-- A root's text: its root record, then the records of what it reaches,
sorted by the bytes of their encoded names, all assembled by `framed`. -/
def Scope.textOf (s : Scope) (root : Root) : Except String String := do
  let (head, w) ← s.closure root
  let sorted := w.records.qsort (fun a b => decide (a.1 < b.1))
  pure (framed (head :: sorted.toList.map (·.2)))

/-- The constants a constant's traversal reaches, itself included. -/
def Scope.reached (s : Scope) (n : Name) : Except String NameSet := do
  let (_, w) ← s.closure (.const n)
  pure w.seen

/-! ## Output -/

/-- Writes `[{"name": ..., "text": ...}, ...]` to `out`, in the order
given; fails on the first text that could not be made, naming it. -/
def writeTexts (out : String) (items : List (String × Except String String)) : IO Unit := do
  let objects ← items.mapM fun (n, t) =>
    match t with
    | .ok text => pure (Json.mkObj [("name", Json.str n), ("text", Json.str text)])
    | .error e => throw (IO.userError s!"functions: {e} (reached while serializing {n})")
  IO.FS.writeFile out (Json.arr objects.toArray).compress

/-- Writes the text of each named constant, in the order given, with the
traversal stopping at `entries`. -/
def digest (env : Environment) (fixture : Bool) (entries names : List String) (out : String) : IO Unit :=
  let s := Scope.make env fixture entries
  writeTexts out (names.map fun n => (n, s.textOf (.const n.toName)))

/-- A controlled case's root (ruling C6): a constant; an expression; a
constant's value; that value inside `mdata` with a non-empty map; or
records framed directly, for the framing case. -/
inductive Case where
  | const (n : String)
  | expr (e : Expr)
  | value (n : String)
  | wrapped (n : String)
  | framed (records : List (List String))

/-- A constant's value, or why it has none. -/
def valueOf (env : Environment) (n : String) : Except String Expr :=
  match env.find? n.toName with
  | some (.defnInfo v) => pure v.value
  | _ => throw s!"{n} is not a definition"

/-- A case's text. -/
def Scope.caseText (s : Scope) : Case → Except String String
  | .const n => s.textOf (.const n.toName)
  | .expr e => s.textOf (.expr e)
  | .value n => do s.textOf (.expr (← valueOf s.env n))
  | .wrapped n => do
    let e ← valueOf s.env n
    s.textOf (.expr (.mdata (KVMap.empty.insert `heald.case (.ofBool true)) e))
  | .framed records => pure (framed records)

/-- Writes the controlled cases' texts in fixture mode, with no entries. -/
def writeCases (env : Environment) (out : String) (cases : List (String × Case)) : IO Unit :=
  let s := Scope.make env true []
  writeTexts out (cases.map fun (n, c) => (n, s.caseText c))

/-! ## The inventory checks -/

/-- The modules whose root is `Heald`, which a real run's inventory covers. -/
def healdModules (env : Environment) : List Name :=
  env.header.moduleNames.toList.filter (·.getRoot == `Heald)

/-- The constants of the `Heald` modules, each with its module, read from
each module's own data (`Modules.constantsOf`, task T02g). -/
def healdConstants (env : Environment) : List (Name × ConstantInfo) :=
  Modules.constantsOf env (healdModules env)

/-- Every constant a run's inventory covers: the `Heald` modules' in a real
run, and the file's own in a fixture run. -/
def covered (s : Scope) : List Name :=
  if s.fixture then
    s.env.constants.map₂.toList.filterMap fun (n, _) => if declaredHere s.env n then some n else none
  else
    (healdConstants s.env).map fun (_, ci) => ci.name

/-- Task T02g, ruling C2, and owner ruling R13: over every module whose
root is `Heald`, listed here apart from `healdModules`, the search over
every constant compared with a real run's read, `healdConstants`, by
module and name, and with `judged`, the very list `inventory` passes to
`inventoryProblems`, by name. -/
def compareRead (env : Environment) (judged : List Name) : IO Unit :=
  Modules.check "functions" env (env.header.moduleNames.toList.filter fun m => m.getRoot == `Heald)
    ((healdConstants env).map fun (m, ci) => (m, ci.name)) (some judged)

/--
Every finding of ruling C1. `required` is the whole list of entries;
`checked` are the entries this run vouches for (all of them in a real
run); `coveredNames` is every constant the inventory covers, `covered s`
as `inventory` passes it.
-/
def inventoryProblems (s : Scope) (attr : TagAttribute) (required checked coveredNames : List Name) : List String :=
  let env := s.env
  let entryProblems := checked.flatMap fun n =>
    match env.find? n with
    | none => [s!"functions: the entry {n} does not exist"]
    | some ci =>
      (match ci with
        | .defnInfo _ => []
        | other => [s!"functions: the entry {n} is {kindOf other}, not a definition"]) ++
      (if attr.hasTag env n then [] else [s!"functions: the entry {n} has no heald_exec tag"]) ++
      ((required.filter fun m => m != n && m.isPrefixOf n).map fun m =>
        s!"functions: the entry {n} is under another entry's name: {m} is a proper prefix of it")
  let tagged := coveredNames.filter fun t => attr.hasTag env t && !required.contains t
  let auxiliaryProblems := tagged.flatMap fun t =>
    match required.filter fun m => m != t && m.isPrefixOf t with
    | [owner] =>
      match s.reached owner with
      | .ok r =>
        if r.contains t then []
        else [s!"functions: {t} has the heald_exec tag and is under the entry {owner}, but the traversal from {owner} does not reach it"]
      | .error e => [s!"functions: {t}: the traversal from its entry {owner} failed: {e}"]
    | [] => [s!"functions: {t} has the heald_exec tag but is neither an entry nor an auxiliary of one: no entry's name is a proper prefix of it"]
    | owners => [s!"functions: {t} has the heald_exec tag and more than one entry's name as a proper prefix: {owners}"]
  entryProblems ++ auxiliaryProblems

/--
Runs the checks of ruling C1 on `coveredNames`; when they pass and `out`
is given, writes the texts of the checked entries there. Throws on any
finding.
-/
def judgeInventory (s : Scope) (attr : TagAttribute) (required checked : List String)
    (coveredNames : List Name) (out : Option String) : IO Unit := do
  let problems := inventoryProblems s attr (required.map String.toName) (checked.map String.toName) coveredNames
  unless problems.isEmpty do
    for p in problems do IO.println p
    throw (IO.userError s!"functions: {problems.length} inventory problem(s)")
  IO.println s!"functions: inventory OK: {checked.length} entries, each a tagged definition; every other tagged constant is reached by its entry"
  match out with
  | some path => writeTexts path (checked.map fun n => (n, s.textOf (.const n.toName)))
  | none => pure ()

/--
Runs the checks of ruling C1: computes the constants the inventory covers
once, `covered s`, and judges them with `judgeInventory`. With
`checkRead`, which only the probe `inventory` gives, it then passes that
same list to `compareRead` (owner ruling R13), whether or not the judging
failed; the run fails when either does.
-/
def inventory (env : Environment) (attr : TagAttribute) (fixture : Bool) (required checked : List String)
    (out : Option String) (checkRead : Bool := false) : IO Unit := do
  let s := Scope.make env fixture required
  let coveredNames := covered s
  try judgeInventory s attr required checked coveredNames out
  finally if checkRead then compareRead env coveredNames

end HealdFunctions
