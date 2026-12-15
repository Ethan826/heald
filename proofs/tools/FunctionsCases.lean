import Heald.Attr

/-!
# Controlled cases for the digest tool

Task T02c, ruling C6. `proofs/functions.sh` appends
`proofs/tools/Functions.lean` to this file and an `#eval` that writes the
texts of these cases in fixture mode, where the constants this file
declares count as declared under `Heald`. Nothing imports this file, and it
lies outside `proofs/heald`, so the source checks there do not apply.

- `inductive_order`: `caseEntryT` mentions only the type `CaseT`. The
  edited copy swaps `CaseT`'s two constructors, which changes the `ind`
  record and both `ctor` records.
- `inductive_fields`: `caseEntryF` mentions only the type `CaseF`. The
  edited copy swaps the field types of `CaseF`'s two constructors and keeps
  their names and order, so the `ind` record is unchanged and only the
  `ctor` records change: the entry's text changes only through the edge
  from an inductive type to its constructors.
- `alpha` and `metadata`: the values of `alphaX` and `alphaY` differ only
  in their binder names.
-/

namespace Heald.Cases

/-- The type of `inductive_order`. -/
inductive CaseT where
  | a
  | b

/-- An entry that mentions only `CaseT`. -/
def caseEntryT : CaseT → Nat := fun _ => 0

/-- The type of `inductive_fields`. -/
inductive CaseF where
  | a (n : Nat)
  | b (s : String)

/-- An entry that mentions only `CaseF`. -/
def caseEntryF : CaseF → Nat := fun _ => 0

/-- `fun x => x` over `Nat`. -/
def alphaX : Nat → Nat := fun x => x

/-- `fun y => y` over `Nat`. -/
def alphaY : Nat → Nat := fun y => y

end Heald.Cases
