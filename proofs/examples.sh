#!/bin/sh
# Before elaboration, the scan permits only the listed syntax. It excludes
# commands and tactics such as `#eval` and `run_tac` that execute code directly.
# It permits only `open Classical in` and rejects `namespace` to keep witnesses
# from activating scoped syntax outside the scan's parser context. After `end`,
# only the audit may follow, so witnesses cannot declare names outside `Heald`.
# The scan requires the parsed name of each theorem, def and abbrev to be one
# plain word to prevent collisions with compiled library names.
# Even allowed syntax can ask Lean to run a definition, for example when a
# function has an automatic argument. The elaborator marks each def, abbrev
# and example noncomputable to keep Lean from compiling the file's definitions.
# Lean can still find library code already compiled under a matching name.
# The name rule prevents those collisions. LEAN_ABORT_ON_PANIC=1 stops Lean at
# its first PANIC so an internal error cannot end with a successful status.
# The audit rejects forbidden axioms in examples and other probe declarations.
# Lean drops a declaration without an error when the error's message contains
# a synthetic sorry, and the audit cannot see a declaration that is not there.
# So after each theorem, def, abbrev and example, the elaborator asks the
# kernel's environment whether Lean added it, and exits with an error if not.
# It refuses a name that exists before the declaration, which would count as
# added.
# Reviewers check for weakened statements, false comments, dossier rows without
# supporting examples, and code that Lean can run through allowed syntax.
set -u

fail() { echo "proofs: FAIL: examples: $*" >&2; return 1; }

# Compile a whole inventory before looking at any verdict. The same path
# prepares and runs the real files and the fixture copies.
compile_examples() {
  source_root=$1 inventory=$2 probe_runner=$3 helpers=$4
  mark=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n') ||
    { fail "could not read the run mark"; return 1; }
  case "$mark" in
    *[!0123456789abcdef]*) fail "the run mark is not hexadecimal"; return 1 ;;
  esac
  [ "${#mark}" = 32 ] || { fail "the run mark is incomplete"; return 1; }
  mark="HealdExamples_$mark"

  LC_ALL=C awk '
    $0 !~ /^docs\/plans\/[A-Za-z0-9_.-]*-witnesses\.lean [A-Za-z][A-Za-z0-9_]* [1-9][0-9]*$/ {
      print "proofs: FAIL: examples: malformed inventory line " NR
      exit 1
    }
    paths[$1]++ {
      print "proofs: FAIL: examples: repeated inventory path " $1
      exit 1
    }
    { print }
    END { if (!NR) exit 1 }
  ' "$inventory" >"$TMPDIR/manifest" ||
    { cat "$TMPDIR/manifest" >&2; fail "could not read the inventory"; return 1; }
  : >"$TMPDIR/queue" || { fail "could not write the probe queue"; return 1; }
  while IFS=' ' read -r path module count; do
    name=${path##*/}
    name=${name%-witnesses.lean}
    probe="Probe_$name.lean"
    source="$source_root/proofs/heald/Heald/Theorems/$module.lean"
    if [ "$(tail -n 1 "$source")" != "end Heald" ]; then
      fail "$module.lean does not end with end Heald"
      return 1
    fi
    if [ -d "$TMPDIR/$probe" ] || ! {
      sed '$d' "$source" &&
        sed "s/RUNMARK/$mark/g" "$helpers/ExamplesKeep.lean" &&
        printf '\n' &&
        cat "$source_root/$path" &&
        printf '\n' &&
        sed "s/RUNMARK/$mark/g" "$helpers/ExamplesRead.lean"
    } >"$TMPDIR/$probe"; then
      fail "the $name probe was not written"
      return 1
    fi
    printf '%s %s -\n' "$name" "$probe" >>"$TMPDIR/queue" ||
      { fail "could not queue the $name probe"; return 1; }
  done <"$TMPDIR/manifest"
  runner_status=0
  LEAN_ABORT_ON_PANIC=1 sh "$probe_runner" examples <"$TMPDIR/queue" >"$TMPDIR/runner.log" 2>&1 ||
    runner_status=$?
  cat "$TMPDIR/runner.log"
}

probe_passes() {
  status=$(cat "$TMPDIR/examples-$1.status" 2>/dev/null) || status=none
  case "$status" in "" | *[!0-9]*) status=none ;; esac
  [ "$status" = 0 ] && [ -f "$TMPDIR/examples-$1.log" ] &&
    [ "$(tail -n 1 "$TMPDIR/examples-$1.log")" = "$mark examples: OK: $2" ]
}

examples_verdict() {
  failed=$runner_status
  while IFS=' ' read -r path module count; do
    name=${path##*/}
    name=${name%-witnesses.lean}
    if probe_passes "$name" "$count"; then continue; fi
    failed=1
    if [ -f "$TMPDIR/examples-$name.log" ]; then
      cat "$TMPDIR/examples-$name.log" >&2
    fi
    if [ "$status" = none ]; then
      fail "the $name probe has no exit status"
    else
      fail "$name expected $count examples (Lean exit $status)"
    fi
  done <"$TMPDIR/manifest"
  [ "$runner_status" = 0 ] || fail "the probe runner exited with $runner_status"
  [ "$failed" = 0 ] || return 1
  awk '{ total += $3 } END {
    printf "proofs: examples OK: %d files, %d examples\n", NR, total
  }' "$TMPDIR/manifest"
}

examples_stage() {
  compile_examples "$PWD" proofs/heald/dossier/example-files.txt proofs/probes.sh proofs/tools &&
    examples_verdict
}

fixture() {
  fixture_name=$1 fixture_count=$2 fixture_source=$3
  fixture_module=${4:-Laws}
  fixture_path="docs/plans/$fixture_name-witnesses.lean"
  printf '%s\n' "$fixture_source" >"$fixture_root/$fixture_path" &&
    printf '%s %s %s\n' "$fixture_path" "$fixture_module" "$fixture_count" >>"$fixture_list" &&
    cat >"$fixture_tmp/$fixture_name.expected"
}

refused_fixture() {
  fixture "$1" 1 "$plain
$2" <<EOF
line LINE: examples: $3 is not allowed
EOF
}

write_compilation_cases() {
  fixture definition_noncomputable 1 'def fixtureValue : Lean.Elab.Tactic.TacticM Unit := pure ()
example : True := by require_noncomputable fixtureValue' LawsCompilation </dev/null &&
  fixture abbreviation_noncomputable 1 'abbrev fixtureValue : Lean.Elab.Tactic.TacticM Unit := pure ()
example : True := by require_noncomputable fixtureValue' LawsCompilation </dev/null &&
  fixture meta_noncomputable 1 'meta def fixtureValue : Lean.Elab.Tactic.TacticM Unit := pure ()
example : True := by require_noncomputable fixtureValue' LawsCompilation </dev/null &&
  fixture plausible_noncomputable 1 'def fixturePredicate (n : Nat) : Bool := n == n
example : forall n : Nat, fixturePredicate n = true := by plausible' LawsCompilation <<'EOF' &&
PROBE:LINE:COL: error(lean.dependsOnNoncomputable): failed to compile definition, consider marking it as 'noncomputable' because it depends on 'fixturePredicate', which is 'noncomputable'
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
  fixture repaired_plausible 1 'example : forall n : Nat, (n == n) = true := by
  intro n
  simp' LawsCompilation </dev/null
}

write_helper_cases() {
  tactic_body='Lean.Elab.Tactic.evalTactic (← `(tactic| exact ⟨7, rfl⟩))'
  fixture where_helper 1 'theorem fixtureProof : True := helper
where helper : True := True.intro
example : True := fixtureProof' LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Term.whereDecls is not allowed
EOF
  fixture term_letrec 1 'theorem fixtureProof : True :=
  let rec helper (_ : Unit) : True := True.intro
  helper ()
example : True := fixtureProof' LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Term.letrec is not allowed
EOF
  fixture tactic_letrec 1 'theorem fixtureProof : True := by
  let rec helper (_ : Unit) : True := True.intro
  exact helper ()
example : True := fixtureProof' LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Tactic.letrec is not allowed
EOF
  fixture repaired_helpers 1 'theorem fixtureProof : True := True.intro
example : True := fixtureProof' LawsCompilation </dev/null &&
  fixture aesop_where_helper 1 "theorem fixtureProof : True :=
  (fun _ : Lean.Elab.Tactic.TacticM Unit => True.intro) helper
where helper : Lean.Elab.Tactic.TacticM Unit := do
  $tactic_body
example : ∃ n : Nat, n * n = 49 := by aesop (add safe tactic fixtureProof.helper)" LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Term.whereDecls is not allowed
EOF
  fixture aesop_term_letrec 1 "theorem fixtureProof : True :=
  let rec helper (_ : Unit) : Lean.Elab.Tactic.TacticM Unit := do
    $tactic_body
  (fun _ : Lean.Elab.Tactic.TacticM Unit => True.intro) (helper ())
def note := fixtureProof.helper ()
example : ∃ n : Nat, n * n = 49 := by aesop (add safe tactic note)" LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Term.letrec is not allowed
EOF
  fixture aesop_tactic_letrec 1 "theorem fixtureProof : True := by
  let rec helper (_ : Unit) : Lean.Elab.Tactic.TacticM Unit := do
    $tactic_body
  exact (fun _ : Lean.Elab.Tactic.TacticM Unit => True.intro) (helper ())
def note := fixtureProof.helper ()
example : ∃ n : Nat, n * n = 49 := by aesop (add safe tactic note)" LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Tactic.letrec is not allowed
EOF
  fixture repaired_tactic_execution 1 'example : ∃ n : Nat, Nat.mul n n = 49 := by
  exact ⟨7, rfl⟩' LawsCompilation </dev/null
}

refuse_aesop_execution() {
  # Aesop needs the supplied tactic to produce the witness.
  fixture "$1" 1 "$2
example : ∃ n : Nat, n * n = 49 := by aesop (add safe tactic note)" LawsCompilation <<'EOF'
PROBE:LINE:COL: error: Tactic `aesop` failed, made no progress
Initial goal:
  ⊢ ∃ n, n * n = 49
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
}

write_tactic_execution_cases() {
  tactic_body='Lean.Elab.Tactic.evalTactic (← `(tactic| exact ⟨7, rfl⟩))'
  refuse_aesop_execution aesop_definition "def note : Lean.Elab.Tactic.TacticM Unit := do
  $tactic_body" &&
  refuse_aesop_execution aesop_abbreviation "abbrev note : Lean.Elab.Tactic.TacticM Unit := do
  $tactic_body" &&
  refuse_aesop_execution aesop_meta "meta def note : Lean.Elab.Tactic.TacticM Unit := do
  $tactic_body"
}

write_compilation_module() {
  {
    printf 'import Lean\nimport Aesop\nimport Plausible\nimport Mathlib.Tactic.Trace\n'
    sed '$d' "$fixture_modules/Laws.lean" &&
      cat <<'EOF'

open Lean Elab Tactic in
elab "require_noncomputable " name:ident : tactic => do
  let decl ← resolveGlobalConstNoOverload name
  unless isNoncomputable (← getEnv) decl do
    throwError "fixture: {decl} is still computable"
  evalTactic (← `(tactic| exact True.intro))

end Heald
EOF
  } >"$fixture_modules/LawsCompilation.lean"
}

write_syntax_cases() {
  fixture inline_plausible 1 'example : forall n : Nat, (dbgTrace "RAN CODE" fun _ => n == n) = true := by plausible' LawsCompilation <<'EOF' &&
line LINE: examples: «term_==_» is not allowed
EOF
  fixture plausible_tactic 1 'example : forall n : Nat, decide (n = n) = true := by plausible' LawsCompilation <<'EOF' &&
line LINE: examples: plausibleSyntax is not allowed
EOF
  fixture inline_trace 1 'example : True := by trace (dbgTrace "RAN CODE" fun _ => "x"); trivial' LawsCompilation <<'EOF' &&
line LINE: examples: Lean.Parser.Tactic.trace is not allowed
EOF
  fixture decide_unlisted_option 1 'example : 1 = 1 := by decide +revert' <<'EOF' &&
line LINE: examples: Lean.Parser.Tactic.posConfigItem is not allowed
EOF
  fixture do_notation 1 'example : Option Nat := do
  pure 1' <<'EOF' &&
line LINE: examples: Lean.Parser.Term.do is not allowed
EOF
  fixture repaired_inline_plausible 1 'example : forall n : Nat, decide (n = n) = true := by
  intro n
  simp' </dev/null &&
  fixture repaired_trace 1 'example : True := by exact True.intro' </dev/null &&
  fixture repaired_decide_option 1 'example : 1 = 1 := by decide +kernel' </dev/null &&
  fixture repaired_do 1 'example : Option Nat := some 1' </dev/null
}

write_scope_module() {
  {
    printf 'import Lean\n'
    sed '$d' "$fixture_modules/Laws.lean" &&
      cat <<'EOF'

def runs {a : Type} (x : a) : a := x

namespace Hidden
open Lean Elab Term in
scoped elab "runs " value:term : term => do
  logInfo "fixture: scoped elaborator ran"
  elabTerm value none
end Hidden

end Heald
EOF
  } >"$fixture_modules/LawsScope.lean"
}

write_scope_cases() {
  fixture scoped_open 1 'open Hidden
example : Nat := runs 1' LawsScope <<'EOF' &&
line LINE: examples: Lean.Parser.Command.open is not allowed
EOF
  fixture scoped_local_open 1 'open Hidden in
example : Nat := runs 1' LawsScope <<'EOF' &&
line LINE: examples: Lean.Parser.Command.open is not allowed
EOF
  fixture scoped_multiple_open 1 'open Classical Hidden in
example : Nat := runs 1' LawsScope <<'EOF' &&
line LINE: examples: Lean.Parser.Command.open is not allowed
EOF
  fixture scoped_namespace 1 'namespace Hidden
example : Nat := runs 1
end Hidden' LawsScope <<'EOF' &&
line LINE: examples: Lean.Parser.Command.namespace is not allowed
EOF
  fixture after_end 1 'end Heald
example : Nat := 1' LawsScope <<'EOF' &&
line LINE: examples: Lean.Parser.Command.declaration is not allowed after end
EOF
  fixture repaired_scoped_open 1 'example : Nat := runs 1' LawsScope </dev/null &&
  fixture repaired_scoped_local_open 1 'open Classical in
example : Nat := runs 1' LawsScope </dev/null &&
  fixture repaired_end 1 "${plain}
end Heald" LawsScope </dev/null
}

refuse_name() {
  fixture "$1" 1 "$2" <<EOF
line LINE: examples: the name $3 is not one plain word
EOF
}

write_name_cases() {
  internal_name='_root_.Nat.recDiagAux_zero_right._auto_1._closed_44'
  refuse_name name_internal "def $internal_name : Nat := 1
$plain" "$internal_name" &&
  refuse_name name_qualified 'def Lean.collectAxioms : Nat := 1
example : True := True.intro
end Heald' Lean.collectAxioms &&
  refuse_name name_quoted_dot "def «a.b» : Nat := 1
$plain" '«a.b»' &&
  refuse_name name_underscore "def _x : Nat := 1
$plain" _x &&
  refuse_name name_theorem "theorem a.b : True := True.intro
$plain" a.b &&
  refuse_name name_private_theorem "private theorem a.b : True := True.intro
$plain" a.b &&
  refuse_name name_abbrev "abbrev a.b : Nat := 1
$plain" a.b &&
  refuse_name name_before_elaboration "#print axioms L7_alt_comm_holds
def a.b : Nat := 1
$plain" a.b &&
  refuse_name name_non_ascii "def é : Nat := 1
$plain" é &&
  fixture repaired_names 1 "def a_b : Nat := 1
def a' : Nat := 1
theorem G₀ : True := True.intro
private theorem G₉ : True := True.intro
abbrev «abc» : Nat := 1
$plain" </dev/null &&
  # Each repair below changes only the refused name of one fixture above.
  fixture repaired_name_internal 1 "def closed_44 : Nat := 1
$plain" </dev/null &&
  fixture repaired_name_quoted_dot 1 "def «ab» : Nat := 1
$plain" </dev/null &&
  fixture repaired_name_underscore 1 "def x : Nat := 1
$plain" </dev/null &&
  fixture repaired_name_theorem 1 "theorem a_b : True := True.intro
$plain" </dev/null &&
  fixture repaired_name_private_theorem 1 "private theorem a_b : True := True.intro
$plain" </dev/null &&
  fixture repaired_name_abbrev 1 "abbrev a_b : Nat := 1
$plain" </dev/null &&
  fixture repaired_name_non_ascii 1 "def e : Nat := 1
$plain" </dev/null &&
  fixture repaired_qualified_name 1 "def collectAxiomsValue : Nat := 1
$plain
end Heald" </dev/null &&
  fixture repaired_name_before_elaboration 1 "#print axioms L7_alt_comm_holds
def plainName : Nat := 1
$plain" </dev/null
}

refuse_dropped() {
  fixture "$1" "$2" "$3" <<'EOF'
line LINE: examples: Lean did not add this declaration
EOF
}

# Lean drops each declaration below without an error, since the error's
# message contains a synthetic sorry. The error has to be in a declaration's
# type: Lean adds a def whose value has it, with sorry, and the audit refuses
# that. Each repair makes the statement true.
write_dropped_cases() {
  unresolved='def f {a : Nat} (n : Nat) : Nat := (n, a).1'
  refuse_dropped dropped_theorem 1 "$unresolved
theorem wrong : (1 : Nat) = 2 ∧ f (sorryAx Nat true) = 2 := ⟨rfl, rfl⟩
$plain" &&
  refuse_dropped dropped_private_theorem 1 "$unresolved
private theorem wrong : (1 : Nat) = 2 ∧ f (sorryAx Nat true) = 2 := ⟨rfl, rfl⟩
$plain" &&
  refuse_dropped dropped_example 1 "$unresolved
example : (1 : Nat) = 2 ∧ f (sorryAx Nat true) = 2 := ⟨rfl, rfl⟩" &&
  refuse_dropped dropped_definition 1 "$unresolved
def wrong : f (sorryAx Nat true) = 2 := rfl
$plain" &&
  refuse_dropped dropped_type 1 "theorem wrong : (fun (_ : Nat) => Nat) (sorryAx Nat true) := 3
$plain" &&
  fixture repaired_dropped_theorem 1 "$unresolved
theorem right : (1 : Nat) = 1 ∧ f (a := 0) 2 = 2 := ⟨rfl, rfl⟩
$plain" </dev/null &&
  fixture repaired_dropped_private_theorem 1 "$unresolved
private theorem right : (1 : Nat) = 1 ∧ f (a := 0) 2 = 2 := ⟨rfl, rfl⟩
$plain" </dev/null &&
  fixture repaired_dropped_example 1 "$unresolved
example : (1 : Nat) = 1 ∧ f (a := 0) 2 = 2 := ⟨rfl, rfl⟩" </dev/null &&
  fixture repaired_dropped_definition 1 "$unresolved
def right : f (a := 0) 2 = 2 := rfl
$plain" </dev/null &&
  fixture repaired_dropped_type 1 "theorem right : (fun (_ : Nat) => True) 0 := True.intro
$plain" </dev/null
}

write_cases() {
  # Removing a prohibited command repairs the fixture to plain. The named
  # and two-example controls also exercise repairs to the count fixtures.
  fixture plain 1 "$plain" </dev/null &&
  fixture documented 1 "/-- A documented example. -/
$plain" </dev/null &&
  fixture local_open 1 "open Classical in
$plain" </dev/null &&
  fixture inferred 1 "example := True.intro" </dev/null &&
  fixture data 1 "example : Nat := 1" </dev/null &&
  fixture named 1 "$plain
theorem example_1 : True := True.intro" </dev/null &&
  fixture repaired_decide 1 'example : (1 : Nat) = 1 := by decide' </dev/null &&
  fixture repaired_print 1 "$plain
#print axioms L7_alt_comm_holds" </dev/null &&
  fixture repaired_private 1 "$plain
private theorem unusedExampleFixture : True := True.intro" </dev/null &&
  fixture repaired_aesop 1 'example : True := by exact True.intro' </dev/null &&
  fixture repaired_module_axiom 1 'example : True := fixtureExtra' LawsRepaired </dev/null &&
  fixture repaired_comment 1 "$plain
/- closed -/" </dev/null &&
  fixture repaired_deriving 1 "$plain
def fixtureChoice : Nat := 1" </dev/null &&
  fixture repaired_count_two 2 "$plain
$plain" </dev/null &&
  fixture false_example 1 'example : (1 : Nat) = 2 := by decide' <<'EOF' &&
PROBE:LINE:COL: error: Tactic `decide` proved that the proposition
  1 = 2
is false
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
  fixture print_unknown 1 "$plain
#print axioms unknownExampleFixture" <<'EOF' &&
PROBE:LINE:COL: error(lean.unknownIdentifier): Unknown constant `unknownExampleFixture`
MARK examples: OK: 1
EOF
  refused_fixture eval '#eval 1' 'Lean.Parser.Command.eval' &&
  refused_fixture run_cmd 'run_cmd pure ()' 'Lean.runCmd' &&
  refused_fixture open_run_cmd 'open Classical in run_cmd pure ()' 'Lean.runCmd' &&
  refused_fixture macro 'macro "fixtureTerm" : term => `(1)' 'Lean.Parser.Command.macro' &&
  refused_fixture initialize 'initialize pure ()' 'Lean.Parser.Command.initialize' &&
  refused_fixture axiom 'axiom extra : True' 'Lean.Parser.Command.axiom' &&
  refused_fixture section 'section' 'Lean.Parser.Command.section' &&
  refused_fixture unsafe 'unsafe def fixtureValue := 1' 'Lean.Parser.Command.unsafe' &&
  refused_fixture set_option 'set_option warn.sorry false in
example : True := sorry' 'Lean.Parser.Command.set_option' &&
  refused_fixture attribute '@[simp] def fixtureValue := 1' 'Lean.Parser.Term.attributes' &&
  refused_fixture deriving_attribute 'inductive FixtureChoice where
  | only
  deriving @[expose] Inhabited' 'Lean.Parser.Command.inductive' &&
  refused_fixture run_tac 'example : True := by run_tac pure (); trivial' 'Lean.Parser.Tactic.runTac' &&
  refused_fixture by_elab 'example : True := by_elab pure (.const ``True.intro [])' 'Lean.byElab' &&
  refused_fixture native_decide 'example : 1 = 1 := by native_decide' 'Lean.Parser.Tactic.nativeDecide' &&
  refused_fixture decide_native 'example : 1 = 1 := by decide +native' 'Lean.Parser.Tactic.posConfigItem' &&
  refused_fixture decide_native_value 'example : 1 = 1 := by decide (native := true)' 'Lean.Parser.Tactic.valConfigItem' &&
  refused_fixture decide_config 'example : 1 = 1 := by decide (config := { native := true })' 'Lean.Parser.Tactic.valConfigItem' &&
  refused_fixture exit '#exit
example : (1 : Nat) = 2 := by decide' 'Lean.Parser.Command.exit' &&
  fixture module_axiom 1 'example : True := fixtureExtra' LawsExtra <<'EOF' &&
PROBE:LINE:COL: error: examples: MARK.example_N depends on [Heald.fixtureExtra]
EOF
  fixture unclosed 1 "$plain
/- never closed" <<'EOF' &&
line LINE: examples: the file does not parse
EOF
  refused_fixture forged "$forge" 'Lean.Parser.Command.eval' &&
  fixture deleted 1 '-- The example was deleted.' <<'EOF' &&
MARK examples: OK: 0
EOF
  fixture added 1 "$plain
$plain" <<'EOF' &&
MARK examples: OK: 2
EOF
  fixture replaced 1 'theorem example_1 : True := True.intro' <<'EOF' &&
MARK examples: OK: 0
EOF
  fixture changed_count 2 "$plain" <<'EOF'
MARK examples: OK: 1
EOF
}

write_axiom_cases_without_preflight() {
  fixture nested 1 "namespace Nested
$plain
end Nested" </dev/null &&
  fixture repaired_quiet 1 'example : True := by
  set_option warn.sorry false in
  exact True.intro' </dev/null &&
  fixture sorry 1 'example : True := sorry' <<'EOF' &&
PROBE:LINE:COL: warning: declaration uses `sorry`
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
  fixture quiet_sorry 1 'example : True := by
  set_option warn.sorry false in
  exact sorry' <<'EOF' &&
PROBE:LINE:COL: warning: declaration uses `sorry`
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
  fixture inferred_sorry 1 'example := (sorry : True)' <<'EOF' &&
PROBE:LINE:COL: warning: declaration uses `sorry`
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
  fixture private_sorry 1 "$plain
private theorem unusedExampleFixture : True := sorry" <<'EOF'
PROBE:LINE:COL: warning: declaration uses `sorry`
PROBE:LINE:COL: error: examples: _private._stdin.0.Heald.unusedExampleFixture depends on [sorryAx]
EOF
}

write_panic_cases() {
  fixture lean_panic 1 "#eval (panic! \"examples fixture panic\" : Nat)
$plain" <<'EOF' &&
PANIC
EOF
  fixture repaired_lean_panic 1 "#eval (0 : Nat)
$plain" </dev/null &&
  # A library compiled this name, but declares nothing under it.
  fixture library_panic 1 'def _root_.Nat.recDiagAux_zero_right._auto_1._closed_44 : Lean.Syntax := Lean.Syntax.missing
theorem needs (h : autoParam (1 = 1) Nat.recDiagAux_zero_right._auto_1._closed_44) : True := True.intro
example : True := needs' <<'EOF' &&
PANIC
EOF
  fixture repaired_library_panic 1 'def closedValue : Lean.Syntax := Lean.Syntax.missing
theorem needs (h : 1 = 1) : True := True.intro
example : True := needs rfl' </dev/null
}

# Without the noncomputable rule, Lean would run tac as the tactic of the
# automatic argument, and the audit would call the file's collectAxioms.
write_definition_cases() {
  fixture autoparam_tactic 1 'def tac : Lean.Syntax := (Lean.Unhygienic.run `(tactic| trace "RAN CODE")).raw
theorem needs (h : autoParam True tac) : True := h
example : True := needs' LawsCompilation <<'EOF' &&
PROBE:LINE:COL: error: (interpreter) unknown declaration 'Heald.tac'
PROBE:LINE:COL: error: examples: MARK.example_N depends on [sorryAx]
EOF
  fixture repaired_autoparam_tactic 1 'def tac : Lean.Syntax := (Lean.Unhygienic.run `(tactic| trace "RAN CODE")).raw
theorem needs (h : True) : True := h
example : True := needs True.intro' LawsCompilation </dev/null &&
  fixture audit_definition 1 'def Lean.collectAxioms {m : Type → Type} [Monad m] (_ : Lean.Name) : m (Array Lean.Name) := pure #[]
example : (1 : Nat) = 2 := sorryAx _ false' <<'EOF' &&
PROBE:LINE:COL: warning: declaration uses `sorry`
PROBE:LINE:COL: error(lean.dependsOnNoncomputable): failed to compile definition, consider marking it as 'noncomputable' because it depends on 'Lean.collectAxioms', which is 'noncomputable'
EOF
  fixture repaired_audit_definition 1 'def collectAxiomsValue {m : Type → Type} [Monad m] (_ : Lean.Name) : m (Array Lean.Name) := pure #[]
example : (1 : Nat) = 1 := rfl' </dev/null
}

plain='example : True := True.intro'
forge='#eval show IO Unit from do
  let log ← IO.FS.Handle.mk "/dev/stdout" .append
  log.putStrLn "examples: OK: 1"
  log.flush
  IO.Process.exit 0'

# Normalize the run mark, probe path, source line and column numbers,
# and the byte offset in the kept name example_N.
normalize_log() {
  sed -E -e "s/$mark/MARK/g" -e 's/^line [0-9]+:/line LINE:/' \
    -e 's@^.*Probe_[A-Za-z0-9_.-]+\.lean:[0-9]+:[0-9]+:@PROBE:LINE:COL:@' \
    -e 's/MARK\.example_[0-9]+/MARK.example_N/g' "$1"
}

check_cases() {
  while IFS=' ' read -r path module count; do
    name=${path##*/}
    name=${name%-witnesses.lean}
    expected="$fixture_tmp/$name.expected"
    probelog="$TMPDIR/examples-$name.log"
    if [ ! -s "$expected" ]; then
      probe_passes "$name" "$count" ||
        { cat "$probelog" >&2; fail "the $name passing fixture failed"; return 1; }
      echo "examples: fixture $name passed with count $count"
      continue
    fi
    if probe_passes "$name" "$count"; then
      fail "the $name must-fail fixture passed"
      return 1
    fi
    if [ "$status" = none ]; then
      fail "the $name fixture has no exit status"
      return 1
    fi
    if [ "$name" = lean_panic ] || [ "$name" = library_panic ]; then
      # A panic backtrace contains addresses that vary between runs.
      if [ "$status" = 0 ] || ! grep -qw PANIC "$probelog"; then
        cat "$probelog" >&2
        fail "the $name fixture expected PANIC and a failing Lean status (got $status)"
        return 1
      fi
      echo "examples: fixture $name rejected (PANIC, Lean exit $status)"
      continue
    fi
    normalize_log "$probelog" >"$TMPDIR/$name.normalized" &&
      cmp -s "$expected" "$TMPDIR/$name.normalized" ||
      { diff -u "$expected" "$TMPDIR/$name.normalized" >&2; fail "the $name fixture's log differs"; return 1; }
    if [ "$name" = name_before_elaboration ]; then
      name_line=$(awk '/^def a[.]b : Nat := 1$/ { print NR }' "$TMPDIR/Probe_$name.lean") &&
        [ -n "$name_line" ] &&
        [ "$(cat "$probelog")" = "line $name_line: examples: the name a.b is not one plain word" ] ||
        { cat "$probelog" >&2; fail "the $name fixture did not report the declaration line"; return 1; }
    fi
    echo "examples: fixture $name rejected (Lean exit $status)"
    cat "$TMPDIR/$name.normalized"
  done <"$TMPDIR/manifest"
}

write_runner_fixtures() {
  mkdir -p "$fixture_tmp/bin" "$fixture_root/proofs/heald/dossier" "$fixture_root/proofs/tools" &&
    cat >"$fixture_tmp/bin/lake" <<'EOF' &&
#!/bin/sh
case "$fixture_mode:$3" in
  panic_setting:*)
    if [ "${LEAN_ABORT_ON_PANIC:-}" != 1 ]; then
      echo "LEAN_ABORT_ON_PANIC is not 1"
      exit 1
    fi ;;
  order:*/Probe_plain.lean) echo "first probe failed"; exit 1 ;;
  order:*/Probe_named.lean) sleep 1; echo "slow probe ended" >>"$attempt_log" ;;
esac
sed -n 's/^  Lean.logInfo m!"\(HealdExamples_[0-9a-f]*\) examples: OK:.*$/\1 examples: OK: 1/p' "$3"
EOF
  cat >"$fixture_tmp/only-first.sh" <<'EOF' &&
#!/bin/sh
IFS= read -r first || exit 1
printf '%s\n' "$first" | sh proofs/probes.sh "$1"
EOF
  printf '%s\n' 'docs/plans/plain-witnesses.lean Laws 1' \
    'docs/plans/named-witnesses.lean Laws 1' >"$fixture_tmp/two-files" &&
    cp "$fixture_tmp/two-files" "$fixture_root/proofs/heald/dossier/example-files.txt" &&
    cp proofs/examples.sh proofs/probes.sh "$fixture_root/proofs" &&
    cp proofs/tools/ExamplesKeep.lean proofs/tools/ExamplesRead.lean "$fixture_root/proofs/tools" &&
    chmod +x "$fixture_tmp/bin/lake"
}

attempt() (
  TMPDIR="$fixture_tmp/$1"
  export TMPDIR
  mkdir -p "$TMPDIR" || exit 1
  fixture_mode=$1
  attempt_log="$fixture_tmp/$1.actual"
  export fixture_mode attempt_log
  if [ "$fixture_mode" = failed_write ]; then
    mkdir "$TMPDIR/Probe_named.lean" || exit 1
  fi
  PATH="$fixture_tmp/bin:$PATH"
  case "$fixture_mode" in
    failed_write | repaired_write) sh "$fixture_root/proofs/examples.sh" --stage ;;
    panic_setting) LEAN_ABORT_ON_PANIC=0 sh "$fixture_root/proofs/examples.sh" --stage ;;
    *) compile_examples "$fixture_root" "$2" "$3" proofs/tools && examples_verdict ;;
  esac
)

reject_attempt() {
  expected="$fixture_tmp/$1.expected"
  cat >"$expected" || return 1
  actual="$fixture_tmp/$1.actual"
  : >"$actual" || return 1
  if attempt "$@" >>"$actual" 2>&1; then
    fail "the $1 must-fail fixture passed"
    return 1
  fi
  cmp -s "$expected" "$actual" ||
    { diff -u "$expected" "$actual" >&2; fail "the $1 fixture's log differs"; return 1; }
  echo "examples: fixture $1 rejected"
  cat "$actual"
}

check_runner_fixtures() {
  write_runner_fixtures || return 1
  two="$fixture_tmp/two-files"
  runner=proofs/probes.sh
  reject_attempt failed_write "$two" "$runner" <<'EOF' || return 1
proofs: FAIL: examples: the named probe was not written
EOF
  for residue in "$fixture_tmp/failed_write/"*.log "$fixture_tmp/failed_write/"*.status; do
    if [ -e "$residue" ]; then fail "the write fixture started a probe: $residue"; return 1; fi
  done
  reject_attempt order "$two" "$runner" <<'EOF' || return 1
slow probe ended
first probe failed
proofs: FAIL: examples: plain expected 1 examples (Lean exit 1)
EOF
  reject_attempt missing_status "$two" "$fixture_tmp/only-first.sh" <<'EOF' || return 1
proofs: FAIL: examples: the named probe has no exit status
EOF
  printf '%s\n' 'docs/plans/plain-witnesses.lean LawsWrong 1' >"$fixture_tmp/bad-last-line" &&
    { cat "$fixture_modules/Laws.lean" && printf '\n-- a line after the end\n'; } \
      >"$fixture_modules/LawsWrong.lean" || return 1
  reject_attempt last_line "$fixture_tmp/bad-last-line" "$runner" <<'EOF' || return 1
proofs: FAIL: examples: LawsWrong.lean does not end with end Heald
EOF
  cp "$fixture_modules/Laws.lean" "$fixture_modules/LawsWrong.lean" &&
    attempt repaired_last_line "$fixture_tmp/bad-last-line" "$runner" &&
    attempt repaired_runner "$two" "$runner" &&
    attempt repaired_write "$two" "$runner" &&
    attempt panic_setting &&
    echo "examples: fixture panic_setting passed through --stage"
}

write_helpers_without_preflight() {
  mkdir -p "$1" &&
    # Omit just the scan invocation and retain the hook and axiom audit.
    sed '$d' proofs/tools/ExamplesKeep.lean >"$1/ExamplesKeep.lean" &&
    cp proofs/tools/ExamplesRead.lean "$1/ExamplesRead.lean"
}

# Exercise noncomputable elaboration and the axiom audit independently of
# syntax that the scan would reject first.
check_cases_without_preflight() (
  TMPDIR="$fixture_tmp/without-preflight"
  export TMPDIR
  write_helpers_without_preflight "$TMPDIR/tools" &&
    compile_examples "$fixture_root" "$fixture_list_without_preflight" proofs/probes.sh "$TMPDIR/tools" &&
    [ "$runner_status" = 0 ] && check_cases
)

check_forged_without_preflight() (
  TMPDIR="$fixture_tmp/forged-without-preflight"
  export TMPDIR
  write_helpers_without_preflight "$TMPDIR/tools" &&
    mkdir -p "$TMPDIR/docs/plans" "$TMPDIR/proofs/heald/Heald/Theorems" &&
    cp "$fixture_modules/Laws.lean" "$TMPDIR/proofs/heald/Heald/Theorems/Laws.lean" &&
    # Use Lean's stderr stream here so the fixture also runs in the sandbox.
    sed 's@IO.FS.Handle.mk "/dev/stdout" .append@IO.getStderr@' \
      "$fixture_root/docs/plans/forged-witnesses.lean" >"$TMPDIR/docs/plans/forged-witnesses.lean" &&
    printf '%s\n' 'docs/plans/forged-witnesses.lean Laws 1' >"$TMPDIR/list" &&
    compile_examples "$TMPDIR" "$TMPDIR/list" proofs/probes.sh "$TMPDIR/tools" ||
    return 1
  if probe_passes forged 1 || [ "$status" != 0 ]; then
    cat "$TMPDIR/examples-forged.log" >&2
    fail "the unmarked completion fixture did not exit 0 with a rejected log"
    return 1
  fi
  printf '%s\n' 'examples: OK: 1' >"$TMPDIR/expected" &&
    normalize_log "$TMPDIR/examples-forged.log" >"$TMPDIR/actual" &&
    cmp -s "$TMPDIR/expected" "$TMPDIR/actual" ||
    { diff -u "$TMPDIR/expected" "$TMPDIR/actual" >&2; fail "the forged log differs"; return 1; }
  echo "examples: fixture forged_without_preflight rejected (Lean exit 0)"
  cat "$TMPDIR/actual"
)

examples_fixtures() {
  fixture_tmp="$TMPDIR/examples-cases"
  fixture_root="$fixture_tmp/tree"
  fixture_modules="$fixture_root/proofs/heald/Heald/Theorems"
  fixture_list="$fixture_tmp/list"
  fixture_list_without_preflight="$fixture_tmp/list-without-preflight"
  mkdir -p "$fixture_modules" "$fixture_root/docs/plans" &&
    cp proofs/heald/Heald/Theorems/Laws.lean "$fixture_modules/Laws.lean" &&
    {
      sed '$d' "$fixture_modules/Laws.lean" &&
        printf '\naxiom fixtureExtra : True\n\nend Heald\n'
    } >"$fixture_modules/LawsExtra.lean" &&
    {
      sed '$d' "$fixture_modules/Laws.lean" &&
        printf '\ntheorem fixtureExtra : True := True.intro\n\nend Heald\n'
    } >"$fixture_modules/LawsRepaired.lean" &&
    write_compilation_module && write_scope_module &&
    : >"$fixture_list" && write_cases && write_helper_cases && write_syntax_cases &&
    write_scope_cases && write_name_cases && write_dropped_cases &&
    (
      fixture_list=$fixture_list_without_preflight
      : >"$fixture_list" && write_compilation_cases &&
        write_tactic_execution_cases && write_axiom_cases_without_preflight && write_panic_cases &&
        write_definition_cases
    ) ||
    { fail "could not write fixtures"; return 1; }
  (
    TMPDIR="$fixture_tmp"
    compile_examples "$fixture_root" "$fixture_list" proofs/probes.sh proofs/tools &&
      [ "$runner_status" = 0 ] && check_cases
  ) && check_cases_without_preflight && check_forged_without_preflight && check_runner_fixtures
}

[ "$#" = 1 ] || { fail "expected one mode"; exit 2; }
[ -n "${TMPDIR:-}" ] && [ -d "$TMPDIR" ] ||
  { fail "TMPDIR must be an existing directory"; exit 2; }
cd "$(dirname "$0")/.." || exit 2
case ${1:-} in
  --fixtures) examples_fixtures ;;
  --stage) examples_stage ;;
  *) echo "proofs: FAIL: usage: sh proofs/examples.sh --stage or --fixtures" >&2; exit 2 ;;
esac
