#!/bin/sh
# Proof gate (skill proof-dossier, section 5). Runs check-axioms.sh,
# vendored with the proof-dossier skill, on the toolchain pinned in each
# project's lean-toolchain.
#
# First it proves the gate bites, on the fixture projects in
# proofs/fixtures, one project each, since the gate searches every .lean
# file under a project root for placeholders: gate-clean must pass;
# gate-sorry must fail on its placeholder; gate-extra, a proof that has
# started to rely on an axiom its committed report does not list, must
# fail on the report diff. Each failure must name its own reason, so a
# gate that fails for some other reason does not count as biting.
#
# Then it checks heald's own proof project, proofs/heald (tasks T02a and
# T02b):
#
# 1. The build step bites: with a stand-in for `lake` first on PATH, a
#    gate whose build succeeds but whose regenerated report holds sorryAx
#    (a placeholder the gate's source search cannot see, such as one in a
#    dependency) fails, and so does one whose build exits nonzero and
#    prints nothing. Each fails with its own message, before the closure
#    check, and neither prints SKIP. A placeholder in heald's own sources
#    fails the gate's source search and reports the same message.
# 2. The closure generator's inventory bites: a run that leaves out one
#    theorem's pair fails, naming that theorem, before Lean runs.
# 3. (Removed with skills v2.2.0: the lake shim. The vendored gate now
#    removes only the root's .lake/build itself.)
# 4. The witness (T02b, ruling C2): before the gate on proofs/heald,
#    test/support/witness.ts takes an inventory of
#    proofs/heald/.lake/packages, after a plain `lake build` that lets
#    each dependency write the files its own first build writes (CI's
#    cache lacks ProofWidgets' widget/package-lock.json.hash), so that
#    any change across the gate fails (every entry, links not followed: its
#    path and type, a file's size and modification time in integer
#    nanoseconds, a link's target), a stale file is planted in
#    proofs/heald/.lake/build, and a marker is written in proofs/.tmp.
#    After the gate the inventory must be unchanged, the stale file gone,
#    and Heald.olean newer than the marker. Its limit: it compares
#    metadata, so a rewrite that keeps a file's size and restores its
#    modification time passes; hashing 7.2 GB on every run is out of
#    proportion to the defect it guards against, a clean that deletes
#    dependency builds. Its fixtures run on a fixture project with no real
#    Mathlib, each with a stand-in for the gate's removal: one that also
#    removes the packages' builds, one that removes nothing, an old or
#    missing Heald.olean, and a retargeted package symlink each fail for
#    their own reason; removing only the root's build passes.
# 5. The axioms gate on proofs/heald (ruling C3): check-axioms.sh with
#    source directory Heald, axioms file Heald/Axioms.lean, report
#    axioms-report.txt and theorem list theorems.txt. Before it,
#    theorems.txt and Heald/Axioms.lean must be
#    exact (ruling C4, as ruling R2 amends it). They list the theorems in
#    the proof module table in test/support/proofs.ts, then the nine
#    field accessors of Admissible and NamesSound, then the fifteen
#    controls of dossier/controls-required.txt
#    (task T02e, ruling C3). The gate must exit 0 with the last line `OK:
#    own modules rebuilt, no placeholders, 61 theorems in an unchanged
#    axioms report without sorryAx`. A gate build that fails, or a placeholder the gate
#    finds, fails with the build stand-ins' messages of step 1.
# 6. The report (ruling C3, C4): the gate deletes the report it
#    regenerates, so this script runs `lake env lean Heald/Axioms.lean`
#    again on the same build into proofs/.tmp. It must exit 0, equal the
#    committed axioms-report.txt byte for byte, and hold exactly one entry
#    per theorem, in order, each within propext, Classical.choice and
#    Quot.sound (test/support/axioms.ts). First its fixtures, after the
#    gate has passed, with a stand-in for lake answering only that
#    command: a run that exits nonzero, and one that writes a report
#    within the agreed axioms but not the committed bytes, each fail for
#    their own reason. The differing report changes L7's entry to another
#    entry within the agreed axioms, whatever L7's axioms are.
# 7. The identity check (ruling C5, with rulings R2 and R6, widened by
#    task P-a0, rulings C1, C2 and C5): proofs/tools/Identity.lean, through
#    test/support/identity.ts, checks in Lean, against its own table of
#    proof modules (the files directly under Heald/Theorems that the table
#    names), that each proof module imports
#    what its entry lists, that each listed theorem is in the module its
#    entry names and its type is its proposition itself, compared as an
#    expression, that each of the nine accessors is Lean's projection of
#    its field, and that every constant declared under the Heald modules is
#    approved, the attribute, a listed theorem, listed in
#    dossier/generated.txt, or a helper. A helper is a constant private to
#    a proof module, not an axiom, opaque, a quotient, unsafe or partial,
#    whose name, read through the private prefix, is not equal to or under
#    an approved declaration, a listed theorem or the attribute. A helper
#    that no theorem uses is not refused (ruling C5). First the probe
#    helper_rows, which calls that rule on rows written out as data (an
#    axiom, an opaque constant, a partial def, a synthetic definition
#    whose safety is partial, a quotient and an unsafe
#    definition; a constant in Heald.Spec, a public name and another
#    module's private prefix; a protected name and a name under each of
#    the three kinds), and calls the rule for a row of generated.txt
#    without an owner on names written out as data (owner ruling R18(2):
#    a name under a theorem listed in the row's own module passes; in
#    another module, and the theorem itself, it fails), and must print its
#    OK line, every row with its expected answer. Then its fixtures,
#    copies of Laws.lean, each standing for that module alone (owner
#    ruling R18(1)): L7
#    stated as True, L7 stated as the unfolded form of its proposition, a
#    private theorem seval.extra_eq_1, under the approved seval, a
#    proof-valued def, a fourth theorem, a copy without L9, a hand-written
#    theorem claimed as an accessor, two accessor fields swapped, a private
#    inductive deriving DecidableEq (a public instance), a table that
#    places L7 in another module, and a private theorem
#    L7_alt_comm_holds.aux, under a listed theorem, each fail with their
#    own message; the
#    copy unchanged, a copy with a private definition, a private
#    inductive relation and a helper no theorem uses, and the copy
#    unchanged against the real table with a module appended and a
#    copy of generated.txt with a row in that module (second_module),
#    pass. Then copies of generated.txt
#    with an entry that no longer exists, an approved declaration listed
#    as generated (Heald.Shape.rules, under the approved Heald.Shape), an
#    entry with no approved prefix and no owner, an owner the entry is not linked to (three cases), an
#    owner linked only through a constant under another declaration's
#    name (ruling R6), a second row for a constant, and two lines out of
#    order each fail too. So does import_table, the real probe with a
#    table that differs from the real one only in the imports of
#    Heald.Theorems.Laws, with its own message. The L8 copy with two
#    generated lemmas passes. The L8 copies listing a hand-written
#    `where` or `let rec` declaration, the built L7 listed as generated,
#    and the row with both a proper prefix and an owner each fail with
#    exactly one full finding. The real probe also compares the check's read of
#    the modules, from each module's own data, with the search over every
#    constant, by module and name (task T02g, ruling C2), and the stage
#    fails unless its log holds the line that comparison prints when it
#    passes, `modules: OK: identity: ` (proofs/compared.sh, owner ruling
#    R18).
# 7a. The functions stage (T02c): proofs/functions.sh --stage, on the
#    gate's build and in this script's TMPDIR. It regenerates the
#    inventory of executable definitions with digests into proofs/.tmp,
#    fails unless it equals proofs/heald/functions.txt byte for byte, and
#    runs its fixtures; proofs/functions.sh describes them. `bun run
#    proofs:functions` runs the same stage alone, after a `lake build` that
#    never cleans.
# 7b. The controls stage (T02e, ruling C4): proofs/controls.sh --stage,
#    right after the functions stage, on the gate's build, with its own
#    TMPDIR under this script's. It checks the fifteen kernel controls of
#    Heald/Examples.lean by name, reachability, axioms and a second kernel
#    check, regenerates proofs/heald/controls.txt from their statements
#    and compares it byte for byte, and runs its fixtures; proofs/controls.sh
#    describes them. This script fails unless the stage exits 0 and its
#    last line is exactly `proofs: controls OK: 15 controls, by name,
#    reachability, axioms, kernel and statement digest`.
# 7c. The dossier examples stage, right after controls, runs on the same
#    build. It compiles each witness against its listed proof module,
#    reads the axioms of each example and checks the expected counts.
#    The wrapper requires both a successful status and its final line.
#    The fixture run completes before controls so the real stage can
#    prepare its whole batch before it starts a probe.
# 8. The command check (T02a, ruling R10): Lean's own parser decides
#    where each command of Heald.lean and Heald/*.lean begins and ends.
#    test/support/commands.ts writes one probe per file into proofs/.tmp:
#    the parsing code of proofs/tools/Commands.lean under the imports C2
#    gives that file, and an `#eval` that parses the file, without
#    elaborating it, in the probe's environment. Every probe is written
#    before any starts (ruling R12); then the probes elaborate with `lake
#    env lean` through proofs/probes.sh, four at a time, and all have ended
#    before any failure is reported. A fixture, run before the build, makes
#    a stand-in for bun fail to write the last probe: the stage must fail
#    naming that probe, with no run started (no status file and no probe
#    log) and no background job left. A second fixture
#    (ruling R14) makes a stand-in for lake fail the first probe at once
#    and finish the last one slowly: no failure log may be printed before
#    the slow probe ends, since only failed names are recorded and the logs
#    follow once every probe has ended. Each probe also
#    parses its own file alone, and the Examples probe each small source
#    under test/docs/fixtures/boundary alone (T02e, coordinator ruling
#    R29): each of those single-file parses must equal, byte for byte, its
#    committed copy in test/docs/fixtures/boundary/parsed, which the
#    boundary review's vitest file reads, and that directory holds no other
#    file, hidden names included; a copy holding ..extra.json must fail
#    (boundary_stage). Then the comparator
#    fails unless each
#    file's header is C2's imports and its commands are exactly C2's, in
#    kind, order and text; for each proof module of the table in
#    test/support/proofs.ts (task P-a0, rulings C1 and C3) its imports, the
#    namespace, each declaration the table lists, in order, by its head
#    (a listed theorem as `theorem N : P :=`, a helper as `private theorem`,
#    `private def` or `private inductive` and its name, perhaps followed by
#    universe binders `.{`), with at most a doc comment before the head,
#    and no characters `@[` anywhere in a declaration's raw source,
#    comments and literals included, so no attribute on a nested `where`
#    or `let rec` declaration either (rulings R12 and R15), and the
#    end, so an attribute, an `attribute` or `open` command, a `mutual`
#    group and an unlisted helper each fail; the table itself must be well
#    formed, no listed theorem's name repeats in it, no helper's repeats in
#    its own module (ruling R13), and no name it lists is equal to or under
#    an approved declaration or the attribute, nor a helper's under a
#    listed theorem's; for
#    Heald/Examples.lean (T02e, ruling C1) `namespace Heald.Examples`, its
#    declarations by keyword and name, and `end Heald.Examples`; for
#    Heald/Axioms.lean one `#print axioms` command per listed theorem. First three
#    fixtures must fail, each naming the kind Lean gives its command: a
#    syntax-change entry that appends `unif_hint` (a Lean command) to
#    Grammar.lookup, and one that appends `notation3` (a Mathlib command),
#    each applied in a copy of Heald/Grammar.lean; and examples_open, a copy
#    of Heald/Examples.lean with `open Nat` after its namespace line. The
#    repository's own files and entries are the passing twin. The parse
#    also lists every literal with the syntax kind Lean gives it (T02e,
#    coordinator ruling R13): each literal fixture, a copy of
#    Heald/Examples.lean with R3's "T" written as `s!`, `m!` or `f!` with
#    every spacing before the quote, must fail because Lean parses
#    `interpolatedStrKind` there, and only so; the twin, `render! "T"`, must
#    pass.
# 9. The closure check (T02a, ruling C5): test/support/closure.ts writes
#    proofs/.tmp/Closure.lean, which states each approved theorem as
#    written, with `sorry` as its proof, and checks by `rfl` that its type
#    is the named proposition in Heald/Spec.lean. The written file must
#    equal, byte for byte, the canonical rendering from the verified
#    inputs (`closure.ts --verify`); a copy with a command appended must
#    fail that comparison. Lean elaborates it with `lake env lean`. First a copy in which L7_alt_comm_closure compares
#    L7_alt_comm_approved with L8_alt_assoc must fail with a type mismatch
#    naming L7_alt_comm_closure; then the real file must elaborate with no
#    error. The file lives in proofs/.tmp, which this script deletes on
#    exit, and nothing imports it.
#
# 10. Probes at most four at a time (task T02g, ruling C1): every probe of
#    the identity, functions, controls and command stages runs through
#    proofs/probes.sh, which runs `lake env lean` four at a time with
#    `xargs -P 4` and records each probe's log and exit status in files. A
#    probe whose status file is missing or holds anything but a number has
#    failed. Before any real probe, the probes fixture runs twelve probes
#    on a stand-in for lake that records a fault unless four run at once
#    and never more, two of them failing: each keeps its status.
# 11. The comparison ran (owner ruling R18): the identity, functions and
#    controls stages each require, in their real probe's log, the line
#    their tool's comparison with the search prints when it passes,
#    `modules: OK: <tool>: `, through proofs/compared.sh. Before any real
#    probe, the compared fixture runs that script on three logs written
#    here, for each tool: one without the line and one with only another
#    tool's line must fail, and one with the tool's own line must pass.
#
# The bootstrap exception of T02a has ended (T02b): the axioms gate runs
# on proofs/heald on every run, and this script prints no SKIP.
set -u
fail() { echo "proofs: FAIL: $*" >&2; exit 1; }
unset CDPATH
directory=$(dirname "$0") || fail "cannot locate check.sh"
cd -P "$directory" || fail "cannot enter the proofs directory"
if [ "${PWD##*/}" != proofs ] || [ ! -f check.sh ] ||
  [ ! -f heald/lean-toolchain ] ||
  ! python3 -c 'import json, sys; sys.exit(json.load(open("../package.json"))["name"] != "heald-parser")' 2>/dev/null; then
  fail "expected check.sh in heald-parser's proofs directory"
fi
started=$(date +%s)
gate="$PWD/../.claude/skills/proof-dossier/check-axioms.sh"
# Temporary files go in proofs/.tmp (ignored by git), never the system
# temporary folder: tarlatan's sandbox allows writes only inside the
# worktree, and check-axioms.sh makes its work directory under $TMPDIR.
TMPDIR="$PWD/.tmp"
export TMPDIR
rm -rf "$TMPDIR" || fail "cannot clear proofs/.tmp"
mkdir -p "$TMPDIR" || fail "cannot create proofs/.tmp"
log="$TMPDIR/gate.log"
trap 'rm -rf "$TMPDIR"' EXIT

# probe_status <prefix> <name>: the exit status proofs/probes.sh recorded
# for that probe (task T02g, ruling C1), or `none` when its status file is
# missing or holds anything but a number; `none` counts as failed.
probe_status() {
  recorded=$(cat "$TMPDIR/$1-$2.status" 2>/dev/null) || { echo none; return 0; }
  case $recorded in
    "" | *[!0-9]*) echo none ;;
    *) echo "$recorded" ;;
  esac
}

# run <project> <library>: runs the gate on one library, output to $log.
run() {
  (cd "$1" && bash "$gate" "$2" "$2/Axioms.lean" "$2/axioms-report.txt" "$2/theorems.txt") >"$log" 2>&1
}

run fixtures/gate-clean Clean || { cat "$log" >&2; fail "the gate-clean fixture did not pass"; }
if run fixtures/gate-sorry Sorry; then fail "the gate-sorry fixture passed; the gate no longer catches sorry"; fi
grep -q "^FAIL: sorry or admit in the sources" "$log" || { cat "$log" >&2; fail "the gate-sorry fixture failed for another reason"; }
if run fixtures/gate-extra Extra; then fail "the gate-extra fixture passed; the gate no longer catches a new axiom"; fi
grep -q "^FAIL: axioms report differs" "$log" || { cat "$log" >&2; fail "the gate-extra fixture failed for another reason"; }
echo "proofs: gate fixtures OK (gate-clean passes; gate-sorry and gate-extra fail for their own reasons)"

build_failed="the build of proofs/heald failed"
build_sorry="proofs/heald, or something it uses, holds a placeholder (sorry or admit)"
closure_started="proofs: closure check"
gate_ok="OK: own modules rebuilt, no placeholders, 61 theorems in an unchanged axioms report without sorryAx"
controls_ok="proofs: controls OK: 15 controls, by name, reachability, axioms, kernel and statement digest"
examples_ok="proofs: examples OK: 5 files, 85 examples"
stale_name="heald-stale-file"

# witness_before <project>: before the gate (ruling C2), the inventory of
# <project>/.lake/packages, a stale file planted in <project>/.lake/build,
# and a marker written outside <project>. <project> is an absolute path.
witness_before() {
  (cd .. && bun test/support/witness.ts --inventory "$1/.lake/packages") >"$TMPDIR/packages.before" ||
    { echo "proofs: FAIL: could not take the inventory of $1/.lake/packages" >&2; return 1; }
  { mkdir -p "$1/.lake/build" && : >"$1/.lake/build/$stale_name"; } ||
    { echo "proofs: FAIL: could not plant the stale file in $1/.lake/build" >&2; return 1; }
  : >"$TMPDIR/witness.marker" || { echo "proofs: FAIL: could not write the witness marker" >&2; return 1; }
}

# witness_after <project>: after the gate, the packages are unchanged, the
# stale file is gone, and Heald.olean is newer than the marker. Each
# failure names its reason.
witness_after() {
  (cd .. && bun test/support/witness.ts --inventory "$1/.lake/packages") >"$TMPDIR/packages.after" ||
    { echo "proofs: FAIL: could not take the inventory of $1/.lake/packages after the gate" >&2; return 1; }
  if ! (cd .. && bun test/support/witness.ts --compare "$TMPDIR/packages.before" "$TMPDIR/packages.after") 2>"$TMPDIR/witness.err"; then
    head -n 20 "$TMPDIR/witness.err" >&2
    echo "proofs: FAIL: the inventory of $1/.lake/packages changed across the gate; the clean did not keep the dependencies" >&2
    return 1
  fi
  if [ -e "$1/.lake/build/$stale_name" ] || [ -L "$1/.lake/build/$stale_name" ]; then
    echo "proofs: FAIL: the stale file $1/.lake/build/$stale_name survived the gate; heald's build was not cleaned" >&2
    return 1
  fi
  if ! (cd .. && bun test/support/witness.ts --newer "$1/.lake/build/lib/lean/Heald.olean" "$TMPDIR/witness.marker") 2>"$TMPDIR/witness.err"; then
    cat "$TMPDIR/witness.err" >&2
    echo "proofs: FAIL: Heald.olean is not fresh after the gate; heald was not rebuilt" >&2
    return 1
  fi
}

# gate_heald: the axioms gate on proofs/heald (ruling C3), output to
# $TMPDIR/heald-gate.log.
gate_heald() {
  (cd heald && bash "$gate" Heald Heald/Axioms.lean axioms-report.txt theorems.txt) >"$TMPDIR/heald-gate.log" 2>&1
}

# The identity fixtures of test/support/identity.ts (ruling C5) and the
# message each must print. `twin` must pass.
identity_fixtures="twin helpers second_module true unfolded private_eq_1 extra_def fourth_theorem missing_l9 handwritten reordered private_deriving misplaced under_theorem l8_generated l8_where l8_let_rec"
# The identity fixtures that read their own copy of generated.txt
# (test/support/identity.ts --fixture-generated, owner ruling R18(1)).
fixture_generated="second_module l8_generated l8_where l8_let_rec"
identity_message() {
  case $1 in
    under_theorem) echo "identity: not approved, the attribute, a listed theorem, a helper or in generated.txt: Heald.Theorems.Laws _private.Heald.Theorems.Laws.0.Heald.L7_alt_comm_holds.aux (theorem); not a helper: its name is equal to or under the protected name Heald.L7_alt_comm_holds" ;;
    import_table) echo "identity: the proof module Heald.Theorems.Laws imports [Heald.Spec]; expected [Heald.Grammar]" ;;
    private_deriving) echo "identity: not approved, the attribute, a listed theorem, a helper or in generated.txt: Heald.Theorems.Laws Heald.instDecidableEqHelperTag (definition); not a helper: its name is not private" ;;
    misplaced) echo "identity: Heald.L7_alt_comm_holds is in Heald.Theorems.Laws, not Heald.Theorems.Other" ;;
    handwritten) echo "identity: Heald.NamesSound.extra is not Lean's projection of the field extra of Heald.NamesSound" ;;
    reordered) echo "identity: Heald.Admissible has the fields [sound, productive, reachable, noLeftRec, ll1]; expected [productive, sound, reachable, noLeftRec, ll1]" ;;
    unlinked_prod) echo "identity: generated.txt: Heald.Lowered Heald.instDecidableEqNodeId is not linked to Heald.Prod (ruling R6): neither Heald.Prod nor a constant listed without an owner under its name refers to it or is referred to by it" ;;
    duplicate) echo "dossier/generated.txt: Heald.Lowered Heald.instDecidableEqNodeId has more than one row" ;;
    unrelated_helper) echo "identity: generated.txt: Heald.Lowered _private.Heald.Lowered.0.PSigma.casesOn._arg_pusher is not linked to Heald.seval (ruling R6): neither Heald.seval nor a constant listed without an owner under its name refers to it or is referred to by it" ;;
    other_prefix) echo "identity: generated.txt: Heald.Grammar _private.Heald.Grammar.0.PSigma.casesOn._arg_pusher is not linked to Heald.eval (ruling R6): neither Heald.eval nor a constant listed without an owner under its name refers to it or is referred to by it; the constants whose type or value refers to it are [Heald.seval._unary.eq_def]" ;;
    true) echo "identity: Heald.L7_alt_comm_holds: its type is True; expected the constant Heald.L7_alt_comm" ;;
    unfolded) echo "identity: Heald.L7_alt_comm_holds: its type is forall {T : Type} {K : Type} {V : Type}" ;;
    private_eq_1) echo "identity: not approved, the attribute, a listed theorem, a helper or in generated.txt: Heald.Theorems.Laws _private.Heald.Theorems.Laws.0.Heald.seval.extra_eq_1 (theorem); not a helper: its name is equal to or under the protected name Heald.seval" ;;
    extra_def) echo "identity: not approved, the attribute, a listed theorem, a helper or in generated.txt: Heald.Theorems.Laws Heald.extra (definition); not a helper: its name is not private" ;;
    fourth_theorem) echo "identity: not approved, the attribute, a listed theorem, a helper or in generated.txt: Heald.Theorems.Laws Heald.extra_law (theorem); not a helper: its name is not private" ;;
    missing_l9) echo "identity: Heald.L9_alt_unit_holds is missing from Heald.Theorems.Laws" ;;
    gone) echo "identity: generated.txt: Heald.Grammar Heald.seval.gone no longer exists" ;;
    approved_nested) echo "identity: generated.txt: Heald.Mathlib Heald.Shape.rules is an approved declaration, a listed theorem or the attribute; generated.txt lists only constants Lean generated" ;;
    unprefixed) echo "identity: generated.txt: Heald.Lowered Heald.instDecidableEqNodeId has no approved declaration as a proper prefix, nor a theorem listed in Heald.Lowered" ;;
    unlinked) echo "identity: generated.txt: Heald.Lowered Heald.instDecidableEqNodeId is not linked to Heald.Item (ruling R6): neither Heald.Item nor a constant listed without an owner under its name refers to it or is referred to by it" ;;
    unsorted) echo "dossier/generated.txt: its lines are not sorted, or one repeats" ;;
    l8_where | l8_let_rec) echo "identity: generated.txt: Heald.Theorems.Laws Heald.L8_alt_assoc_holds.aux is written by hand" ;;
    built_l7) echo "identity: generated.txt: Heald.Theorems.Laws Heald.L7_alt_comm_holds is written by hand" ;;
    prefixed_owner) echo "identity: generated.txt: Heald.Grammar Heald.seval.eq_def has the proper prefix Heald.seval, an approved declaration or a theorem listed in Heald.Grammar; list it without an owner" ;;
  esac
}

# The fixtures of generated.txt (test/support/identity.ts --generated),
# each run with the real probe on a changed copy of the list.
generated_fixtures="gone approved_nested unprefixed unlinked unlinked_prod unrelated_helper other_prefix duplicate unsorted built_l7 prefixed_owner"

# The real-mode fixtures (test/support/identity.ts --real-fixture, review
# mxqngnxn-l8y1ks F5), each the real probe with a changed table of proof
# modules: import_table changes only the imports of Heald.Theorems.Laws.
real_fixtures="import_table"

# identity_stage: the identity check's fixtures, then the check itself, on
# the gate's build. Every probe is written before any starts; then
# proofs/probes.sh runs them, four at a time, and returns once all have
# ended, before any verdict (task T02g, ruling C1). The real probe also
# compares the check's read of the modules with the search (ruling C2);
# its log is identity-real.log, which must hold the line that comparison
# prints when it passes, `modules: OK: identity: ` (proofs/compared.sh,
# owner ruling R18).
identity_stage() {
  (cd .. && bun test/support/identity.ts --probe) >"$TMPDIR/Identity.lean" ||
    { echo "proofs: FAIL: the identity probe was not written" >&2; return 1; }
  for name in $identity_fixtures; do
    (cd .. && bun test/support/identity.ts --fixture "$name") >"$TMPDIR/Identity_$name.lean" ||
      { echo "proofs: FAIL: the $name identity fixture was not written" >&2; return 1; }
  done
  for name in $fixture_generated; do
    (cd .. && bun test/support/identity.ts --fixture-generated "$name") >"$TMPDIR/generated-$name.txt" ||
      { echo "proofs: FAIL: the $name identity fixture's generated.txt was not written" >&2; return 1; }
  done
  for name in $generated_fixtures; do
    { (cd .. && bun test/support/identity.ts --generated "$name") >"$TMPDIR/generated-$name.txt" &&
      (cd .. && bun test/support/identity.ts --probe "../.tmp/generated-$name.txt") >"$TMPDIR/Identity_$name.lean"; } ||
      { echo "proofs: FAIL: the $name generated.txt fixture was not written" >&2; return 1; }
  done
  for name in $real_fixtures; do
    (cd .. && bun test/support/identity.ts --real-fixture "$name") >"$TMPDIR/Identity_$name.lean" ||
      { echo "proofs: FAIL: the $name real-mode identity fixture was not written" >&2; return 1; }
  done
  (cd .. && bun test/support/identity.ts --helper-rows) >"$TMPDIR/Identity_helper_rows.lean" ||
    { echo "proofs: FAIL: the helper_rows probe was not written" >&2; return 1; }
  { for name in $identity_fixtures $generated_fixtures $real_fixtures; do echo "$name Identity_$name.lean -"; done
    echo "helper_rows Identity_helper_rows.lean -"
    echo "real Identity.lean -"; } >"$TMPDIR/identity-probes.txt" ||
    { echo "proofs: FAIL: the identity probes could not be listed" >&2; return 1; }
  # probes.sh first removes every stale identity-*.status, so a probe it
  # never ran has no status.
  ran=0
  sh probes.sh identity <"$TMPDIR/identity-probes.txt" || ran=$?
  [ "$ran" -eq 0 ] || echo "proofs: FAIL: proofs/probes.sh failed (exit $ran) on the identity probes" >&2
  for name in $identity_fixtures $generated_fixtures $real_fixtures; do
    status=$(probe_status identity "$name")
    case $name in
      twin | helpers | second_module | l8_generated)
        [ "$status" = 0 ] ||
          { cat "$TMPDIR/identity-$name.log" >&2; echo "proofs: FAIL: the $name identity fixture failed; it must pass" >&2; return 1; } ;;
      *)
        if [ "$status" = 0 ]; then
          cat "$TMPDIR/identity-$name.log" >&2
          echo "proofs: FAIL: the $name identity fixture passed; the identity check no longer bites" >&2
          return 1
        fi
        # A probe with no recorded status never ran to its end, so its log
        # cannot show it failed for its own reason.
        [ "$status" != none ] && grep -qF "$(identity_message "$name")" "$TMPDIR/identity-$name.log" ||
          { cat "$TMPDIR/identity-$name.log" >&2; echo "proofs: FAIL: the $name identity fixture failed for another reason" >&2; return 1; } ;;
    esac
    case $name in
      l8_where | l8_let_rec | built_l7 | prefixed_owner)
        [ "$(grep '^identity:' "$TMPDIR/identity-$name.log")" = "$(identity_message "$name")" ] ||
          { cat "$TMPDIR/identity-$name.log" >&2; echo "proofs: FAIL: the $name identity fixture must print exactly its one full finding" >&2; return 1; } ;;
    esac
  done
  # helper_rows (task P-a0, ruling C2) fails naming every row whose answer
  # is wrong, and prints its OK line only when every row is right.
  [ "$(probe_status identity helper_rows)" = 0 ] && grep -q '^identity: helper rows OK: ' "$TMPDIR/identity-helper_rows.log" ||
    { cat "$TMPDIR/identity-helper_rows.log" >&2; echo "proofs: FAIL: the helper_rows probe gives a wrong answer for a row" >&2; return 1; }
  grep '^identity: helper rows OK: ' "$TMPDIR/identity-helper_rows.log"
  [ "$(probe_status identity real)" = 0 ] ||
    { cat "$TMPDIR/identity-real.log" >&2; echo "proofs: FAIL: the identity check failed on proofs/heald" >&2; return 1; }
  sh compared.sh identity "$TMPDIR/identity-real.log" ||
    { cat "$TMPDIR/identity-real.log" >&2; echo "proofs: FAIL: the identity comparison with the search did not run: the real probe's log has no line 'modules: OK: identity: '" >&2; return 1; }
  [ "$ran" -eq 0 ] || return 1
  grep '^identity: OK' "$TMPDIR/identity-real.log"
  echo "proofs: identity fixtures OK (L7 as True or unfolded, a private theorem seval.extra_eq_1 under an approved name, a proof-valued def, a fourth theorem, a missing L9, a hand-written theorem claimed as an accessor, swapped accessor fields, a private inductive deriving DecidableEq, a table that places L7 in another module and a private theorem under L7's name each fail; the copy unchanged, the copy with a private definition, a private inductive and an unused helper, and the copy unchanged with a proof module appended to the real table, pass; a generated.txt entry that is gone, an approved declaration (Shape.rules), unprefixed without an owner, or with an owner it neither refers to nor is referred to by (Item, Prod, seval), or linked only through a constant under another declaration's name (eval), a second row for a constant, and an unsorted list, each fail; the real probe with a table whose imports for Heald.Theorems.Laws differ fails). l8_generated passes with both generated lemmas listed. l8_where, l8_let_rec and built_l7 each fail for a hand-written declaration. prefixed_owner fails for a row with both a proper prefix and an owner."
}

# closure_check <file>: elaborates a closure file in proofs/heald. On an
# error it names the theorem around each error line and fails.
closure_check() {
  if (cd heald && lake env lean "$1") >"$TMPDIR/closure.log" 2>&1; then
    return 0
  fi
  cat "$TMPDIR/closure.log" >&2
  grep '\.lean:[0-9][0-9]*:[0-9][0-9]*: error' "$TMPDIR/closure.log" >"$TMPDIR/closure.errors"
  [ -s "$TMPDIR/closure.errors" ] || { echo "proofs: FAIL: closure: Lean failed with no located error" >&2; return 1; }
  while IFS= read -r entry; do
    line=$(printf '%s\n' "$entry" | sed -n 's/^.*\.lean:\([0-9][0-9]*\):[0-9][0-9]*: error.*$/\1/p')
    message=$(printf '%s\n' "$entry" | sed -n 's/^.*\.lean:[0-9][0-9]*:[0-9][0-9]*: error: *//p')
    name=$(head -n "$line" "$1" | sed -n 's/^theorem \([^ ]*\).*$/\1/p' | tail -n 1)
    echo "proofs: FAIL: closure: ${name:-(no theorem)}: $message" >&2
  done <"$TMPDIR/closure.errors"
  return 1
}

# The command fixtures of test/support/commands.ts (ruling R10; T02e's
# examples_open). Its literal fixtures and their twins are listed by
# commands.ts itself.
command_fixtures="unif_hint notation3 examples_open"

# command_fixture <name> <kind> <path>: the comparator, with that fixture's
# module (and entry) in place of the real ones, must fail because Lean
# parses the added command, of that kind, in <path>, where C2 lists another.
command_fixture() {
  if (cd .. && bun test/support/commands.ts --check --fixture "$1") 2>"$TMPDIR/$1.err"; then
    echo "proofs: FAIL: the $1 command fixture passed; Lean's command boundaries no longer bite" >&2
    return 1
  fi
  grep "^$3:[0-9]*: Lean parses command [0-9]* as " "$TMPDIR/$1.err" | grep -qF "as \`$2\`; C2 lists " ||
    { cat "$TMPDIR/$1.err" >&2; echo "proofs: FAIL: the $1 command fixture failed for another reason" >&2; return 1; }
}

# literal_fixture <name>: the comparator, with that literal fixture's copy
# of Heald/Examples.lean in place of the real one, must fail because Lean
# parses an interpolated string there (T02e, coordinator ruling R13), and
# for no other reason.
literal_fixture() {
  if (cd .. && bun test/support/commands.ts --check --fixture "$1") 2>"$TMPDIR/$1.err"; then
    echo "proofs: FAIL: the $1 literal fixture passed; Lean's literal kinds no longer bite" >&2
    return 1
  fi
  grep -q "^Heald/Examples.lean:[0-9]*: Lean parses \`interpolatedStrKind\`, an interpolated string: " "$TMPDIR/$1.err" &&
    [ "$(grep -c '^Heald/' "$TMPDIR/$1.err")" = 1 ] ||
    { cat "$TMPDIR/$1.err" >&2; echo "proofs: FAIL: the $1 literal fixture failed for another reason" >&2; return 1; }
}

# plain_fixture <name>: the comparator, with that twin's copy of
# Heald/Examples.lean in place of the real one, must pass.
plain_fixture() {
  (cd .. && bun test/support/commands.ts --check --fixture "$1") 2>"$TMPDIR/$1.err" ||
    { cat "$TMPDIR/$1.err" >&2; echo "proofs: FAIL: the $1 literal twin failed; a plain literal after an identifier ending in ! is refused" >&2; return 1; }
}

# probe_stage: writes every probe, then elaborates them (ruling R12), four
# at a time through proofs/probes.sh (task T02g, ruling C1). The loop that
# writes starts nothing, so a probe that fails to be written returns with no
# run started: no status file and no probe log exists. Once all are
# written, probes.sh returns only after every run has ended, before any
# failure is reported.
probe_stage() {
  probes=$(cd .. && bun test/support/commands.ts --probes) ||
    { echo "proofs: FAIL: the command comparator could not list its probes" >&2; return 1; }
  for probe in $probes; do
    (cd .. && bun test/support/commands.ts --probe "$probe") >"$TMPDIR/Probe$probe.lean" ||
      { echo "proofs: FAIL: the $probe probe was not written" >&2; return 1; }
  done
  # probes.sh first removes every stale probe-*.status, so a probe it never
  # ran has no status.
  ran=0
  for probe in $probes; do echo "$probe Probe$probe.lean -"; done | sh probes.sh probe || ran=$?
  # Each probe elaborates on its own. Only the names of failed probes are
  # recorded (ruling R14), a probe with no recorded status among them; their
  # logs are printed once every probe has ended.
  parse_failed=""
  for probe in $probes; do
    [ "$(probe_status probe "$probe")" = 0 ] || parse_failed="$parse_failed $probe"
  done
  [ "$ran" -eq 0 ] || echo "proofs: FAIL: proofs/probes.sh failed (exit $ran) on the command probes" >&2
  [ -z "$parse_failed" ] && [ "$ran" -eq 0 ] && return 0
  for probe in $parse_failed; do
    cat "$TMPDIR/probe-$probe.log" >&2
  done
  [ -z "$parse_failed" ] || echo "proofs: FAIL: Lean could not parse with the probes:$parse_failed" >&2
  return 1
}

# boundary_stage: after the probes, each single-file parse they wrote for
# the parse boundary's review (T02e, coordinator ruling R29, correction 10)
# must equal, byte for byte, its committed copy in
# test/docs/fixtures/boundary/parsed, which test/docs/boundary-review.test.ts
# reads; that directory holds no other file. So the parses the vitest suite
# reads are Lean's own, from this run. A missing copy is written from
# Lean's output and fails the run, so a new copy is reviewed before it is
# committed. A copy with one byte changed must differ (the comparison's
# fixture).
boundary_dir="../test/docs/fixtures/boundary/parsed"

# boundary_extras DIR NAMES: fails, naming each entry, unless every entry
# of DIR is a regular file NAMES.json for a name in NAMES. The three globs
# together match every name but . and ..: `*` the names without a leading
# dot, `.[!.]*` those with one dot then another character, and `..?*`
# those that start with two dots, such as ..extra.json. It sets
# boundary_unexpected to the entries it refused.
boundary_extras() {
  boundary_unexpected=""
  for entry in "$1"/* "$1"/.[!.]* "$1"/..?*; do
    [ -e "$entry" ] || [ -L "$entry" ] || continue
    case " $(echo $2) " in
      *" $(basename "$entry" .json) "*) [ "$entry" = "$1/$(basename "$entry" .json).json" ] && [ -f "$entry" ] && [ ! -L "$entry" ] && continue ;;
    esac
    echo "proofs: FAIL: $entry is not a boundary parse this run writes" >&2
    boundary_unexpected="$boundary_unexpected $entry"
  done
  [ -z "$boundary_unexpected" ]
}

boundary_stage() {
  boundary_names=$(cd .. && bun test/support/commands.ts --boundary) && [ -n "$boundary_names" ] ||
    { echo "proofs: FAIL: the boundary parses could not be listed" >&2; return 1; }
  mkdir -p "$boundary_dir" || { echo "proofs: FAIL: $boundary_dir could not be made" >&2; return 1; }
  boundary_failed=""
  for name in $boundary_names; do
    written="$TMPDIR/boundary-$name.json"
    committed="$boundary_dir/$name.json"
    if [ ! -f "$written" ]; then
      echo "proofs: FAIL: no probe wrote the boundary parse $written" >&2
      boundary_failed="$boundary_failed $name"
    elif [ ! -e "$committed" ]; then
      cp "$written" "$committed" || { echo "proofs: FAIL: $committed could not be written" >&2; return 1; }
      echo "proofs: FAIL: $committed was missing; it is now Lean's parse from this run, to review before committing" >&2
      boundary_failed="$boundary_failed $name"
    elif ! cmp -s "$written" "$committed"; then
      echo "proofs: FAIL: $committed differs from Lean's parse in this run ($written)" >&2
      boundary_failed="$boundary_failed $name"
    fi
  done
  boundary_extras "$boundary_dir" "$boundary_names" || boundary_failed="$boundary_failed $boundary_unexpected"
  [ -z "$boundary_failed" ] || { echo "proofs: FAIL: the committed boundary parses differ from Lean's:$boundary_failed" >&2; return 1; }
  # The inventory's fixture: a copy of the folder with one extra file whose
  # name starts with two dots must fail, naming that file; the copy without
  # it, its twin, must pass.
  extras_dir="$TMPDIR/boundary-extras"
  rm -rf "$extras_dir" && mkdir -p "$extras_dir" ||
    { echo "proofs: FAIL: $extras_dir could not be made" >&2; return 1; }
  for name in $boundary_names; do
    cp "$boundary_dir/$name.json" "$extras_dir/$name.json" ||
      { echo "proofs: FAIL: $extras_dir/$name.json could not be written" >&2; return 1; }
  done
  boundary_extras "$extras_dir" "$boundary_names" 2>"$TMPDIR/boundary-extras-twin.log" || {
    cat "$TMPDIR/boundary-extras-twin.log" >&2
    echo "proofs: FAIL: the inventory refuses a copy of the boundary folder that holds only the expected parses" >&2
    return 1
  }
  printf '{}\n' >"$extras_dir/..extra.json" ||
    { echo "proofs: FAIL: $extras_dir/..extra.json could not be written" >&2; return 1; }
  if boundary_extras "$extras_dir" "$boundary_names" 2>"$TMPDIR/boundary-extras.log"; then
    echo "proofs: FAIL: the inventory accepts a boundary folder holding ..extra.json" >&2
    return 1
  fi
  grep -qxF "proofs: FAIL: $extras_dir/..extra.json is not a boundary parse this run writes" "$TMPDIR/boundary-extras.log" || {
    cat "$TMPDIR/boundary-extras.log" >&2
    echo "proofs: FAIL: the inventory refused a boundary folder holding ..extra.json without naming that file" >&2
    return 1
  }
  first=$(printf '%s\n' $boundary_names | head -n 1)
  { printf ' '; cat "$boundary_dir/$first.json"; } >"$TMPDIR/boundary-changed.json" ||
    { echo "proofs: FAIL: the changed boundary fixture was not written" >&2; return 1; }
  if cmp -s "$TMPDIR/boundary-changed.json" "$boundary_dir/$first.json"; then
    echo "proofs: FAIL: a boundary parse with one byte added compares equal; the comparison no longer bites" >&2
    return 1
  fi
  echo "proofs: boundary parses OK: $(printf '%s\n' $boundary_names | wc -l | tr -d ' ') single-file parses equal their committed copies byte for byte, and no other file is there (one with a byte added differs; a copy holding ..extra.json is refused)"
}

report_failed="lake env lean Heald/Axioms.lean failed"
report_differs="the regenerated axioms report differs from proofs/heald/axioms-report.txt"

# report_stage: after the gate, on its build (ruling C3), regenerates the
# axioms report into proofs/.tmp, which must exit 0, equal the committed
# report byte for byte, and pass the report check of
# test/support/axioms.ts.
report_stage() {
  if ! (cd heald && lake env lean Heald/Axioms.lean) >"$TMPDIR/axioms-report.txt" 2>&1; then
    cat "$TMPDIR/axioms-report.txt" >&2
    echo "proofs: FAIL: $report_failed" >&2
    return 1
  fi
  if ! cmp -s heald/axioms-report.txt "$TMPDIR/axioms-report.txt"; then
    diff -u heald/axioms-report.txt "$TMPDIR/axioms-report.txt" >&2
    echo "proofs: FAIL: $report_differs" >&2
    return 1
  fi
  (cd .. && bun test/support/axioms.ts --report proofs/.tmp/axioms-report.txt) ||
    { echo "proofs: FAIL: the axioms report is not one entry per theorem of ruling R2, in order, within the agreed axioms" >&2; return 1; }
}

# report_fixture <name> <action> <expected message>: after the gate has
# passed, runs report_stage with a stand-in for lake first on PATH that
# runs <action> for `lake env lean Heald/Axioms.lean` and fails on anything
# else. The stage must fail with <expected message>.
report_fixture() {
  mkdir -p "$TMPDIR/$1" || { echo "proofs: FAIL: the $1 report fixture was not made" >&2; return 1; }
  cat >"$TMPDIR/$1/lake" <<EOF
#!/bin/sh
if [ "\$*" = "env lean Heald/Axioms.lean" ]; then $2; fi
echo "stand-in lake: unexpected arguments: \$*" >&2
exit 1
EOF
  chmod +x "$TMPDIR/$1/lake" || { echo "proofs: FAIL: the $1 report fixture was not made" >&2; return 1; }
  if (PATH="$TMPDIR/$1:$PATH" report_stage) >"$TMPDIR/$1.log" 2>&1; then
    cat "$TMPDIR/$1.log" >&2
    echo "proofs: FAIL: the $1 report fixture passed; the regenerated report is no longer checked" >&2
    return 1
  fi
  grep -qF "FAIL: $3" "$TMPDIR/$1.log" ||
    { cat "$TMPDIR/$1.log" >&2; echo "proofs: FAIL: the $1 report fixture failed for another reason" >&2; return 1; }
}

examples_stage() {
  mkdir -p "$TMPDIR/examples" ||
    { echo "proofs: FAIL: the examples stage's TMPDIR was not made" >&2; return 1; }
  examples_stage_log="$TMPDIR/examples-stage.log"
  examples_status=0
  TMPDIR="$TMPDIR/examples" sh "$1" --stage >"$examples_stage_log" 2>&1 || examples_status=$?
  cat "$examples_stage_log"
  if [ "$examples_status" != 0 ]; then
    echo "proofs: FAIL: the examples stage exited with $examples_status" >&2
    return 1
  fi
  if [ "$(tail -n 1 "$examples_stage_log")" != "$examples_ok" ]; then
    echo "proofs: FAIL: the examples stage did not end with \"$examples_ok\"" >&2
    return 1
  fi
}

examples_gate_fixtures() {
  examples_fixture="$TMPDIR/examples-stand-in.sh"
  examples_fixture_log="$TMPDIR/examples-stand-in.log"
  for fault in status last_line empty; do
    case "$fault" in
      status)
        printf "printf '%%s\\n' '%s'\nexit 1\n" "$examples_ok"
        ;;
      last_line)
        printf "printf '%%s\\n' '%s' 'unexpected last line'\nexit 0\n" "$examples_ok"
        ;;
      empty)
        printf 'exit 0\n' && cat examples.sh
        ;;
    esac >"$examples_fixture" || return 1
    if examples_stage "$examples_fixture" >"$examples_fixture_log" 2>&1; then
      echo "proofs: FAIL: examples gate fixture $fault passed" >&2
      return 1
    fi
    case "$fault" in
      status) expected="proofs: FAIL: the examples stage exited with 1" ;;
      *) expected="proofs: FAIL: the examples stage did not end with \"$examples_ok\"" ;;
    esac
    [ "$(tail -n 1 "$examples_fixture_log")" = "$expected" ] ||
      { cat "$examples_fixture_log" >&2; return 1; }
    echo "examples: gate fixture $fault rejected"
    cat "$examples_fixture_log"
    printf "printf '%%s\\n' '%s'\nexit 0\n" "$examples_ok" >"$examples_fixture" ||
      return 1
    examples_stage "$examples_fixture" >"$examples_fixture_log" 2>&1 ||
      { cat "$examples_fixture_log" >&2; return 1; }
  done
  mkdir -p "$TMPDIR/examples-fixtures" &&
    TMPDIR="$TMPDIR/examples-fixtures" sh examples.sh --fixtures
}

# heald_stage: everything this script runs on proofs/heald, in order.
heald_stage() {
  (cd .. && bun test/support/axioms.ts --theorems proofs/heald/theorems.txt) ||
    { echo "proofs: FAIL: proofs/heald/theorems.txt must list exactly the required theorems in order" >&2; return 1; }
  (cd .. && bun test/support/axioms.ts --axioms-file proofs/heald/Heald/Axioms.lean) ||
    { echo "proofs: FAIL: proofs/heald/Heald/Axioms.lean must print the axioms of exactly the required theorems in order" >&2; return 1; }
  # Settle the dependencies first: a dependency's first build can write a
  # file of its own beside its sources (ProofWidgets writes
  # widget/package-lock.json.hash, which CI's cache does not ship), and
  # the witness requires .lake/packages unchanged across the gate.
  if ! (cd heald && lake build) >"$TMPDIR/settle.log" 2>&1; then
    cat "$TMPDIR/settle.log" >&2
    echo "proofs: FAIL: $build_failed" >&2
    return 1
  fi
  witness_before "$PWD/heald" || return 1
  if ! gate_heald; then
    cat "$TMPDIR/heald-gate.log" >&2
    if grep -q "^FAIL: lake build failed" "$TMPDIR/heald-gate.log"; then
      echo "proofs: FAIL: $build_failed" >&2
    elif grep -q -e "^FAIL: sorry or admit in the sources" -e "^FAIL: sorryAx in the regenerated axioms report" "$TMPDIR/heald-gate.log"; then
      echo "proofs: FAIL: $build_sorry" >&2
    else
      echo "proofs: FAIL: the axioms gate on proofs/heald failed" >&2
    fi
    return 1
  fi
  last=$(tail -n 1 "$TMPDIR/heald-gate.log")
  if [ "$last" != "$gate_ok" ]; then
    cat "$TMPDIR/heald-gate.log" >&2
    echo "proofs: FAIL: the axioms gate on proofs/heald did not end with \"$gate_ok\"" >&2
    return 1
  fi
  echo "proofs: axioms gate on proofs/heald: $last"
  witness_after "$PWD/heald" || return 1
  echo "proofs: the gate kept every package entry, removed heald's build, and heald was rebuilt"

  report_fixture report-fails "echo 'stand-in lake: lean failed'; exit 1" "$report_failed" || return 1
  # L7's entry becomes another entry within the agreed axioms, whatever
  # its axioms are: [propext] unless it is already that, then no axioms.
  awk '
    /^.Heald\.L7_alt_comm_holds. / {
      if ($0 ~ /depends on axioms: \[propext\]$/) print "\047Heald.L7_alt_comm_holds\047 does not depend on any axioms"
      else print "\047Heald.L7_alt_comm_holds\047 depends on axioms: [propext]"
      next
    }
    { print }' heald/axioms-report.txt >"$TMPDIR/report-differs.txt"
  ! cmp -s heald/axioms-report.txt "$TMPDIR/report-differs.txt" ||
    { echo "proofs: FAIL: the differing report fixture was not written" >&2; return 1; }
  report_fixture report-differs "cat '$TMPDIR/report-differs.txt'; exit 0" "$report_differs" || return 1
  echo "proofs: report fixtures OK (a failing second Lean run, and one that writes a report within the agreed axioms but not the committed bytes, each fail for their own reason)"
  report_stage || return 1
  echo "proofs: axioms report OK: one entry per theorem of ruling R2, in order, within propext, Classical.choice and Quot.sound"

  identity_stage || return 1

  sh functions.sh --stage || { echo "proofs: FAIL: the functions stage failed on proofs/heald" >&2; return 1; }
  examples_gate_fixtures || return 1

  # The controls stage (T02e, ruling C4), with its own TMPDIR: it must exit
  # 0 and end with exactly $controls_ok.
  mkdir -p "$TMPDIR/controls" || { echo "proofs: FAIL: the controls stage's TMPDIR was not made" >&2; return 1; }
  controls_status=0
  TMPDIR="$TMPDIR/controls" sh controls.sh --stage >"$TMPDIR/controls-stage.log" 2>&1 || controls_status=$?
  cat "$TMPDIR/controls-stage.log"
  if [ "$controls_status" -ne 0 ]; then
    echo "proofs: FAIL: the controls stage failed on proofs/heald" >&2
    return 1
  fi
  if [ "$(tail -n 1 "$TMPDIR/controls-stage.log")" != "$controls_ok" ]; then
    echo "proofs: FAIL: the controls stage did not end with \"$controls_ok\"" >&2
    return 1
  fi
  examples_stage examples.sh || return 1

  literal_fixtures=$(cd .. && bun test/support/commands.ts --interpolated) && [ -n "$literal_fixtures" ] ||
    { echo "proofs: FAIL: the literal fixtures could not be listed" >&2; return 1; }
  plain_fixtures=$(cd .. && bun test/support/commands.ts --plain) && [ -n "$plain_fixtures" ] ||
    { echo "proofs: FAIL: the literal twins could not be listed" >&2; return 1; }
  for name in $command_fixtures $literal_fixtures $plain_fixtures; do
    (cd .. && bun test/support/commands.ts --fixture "$name") >"$TMPDIR/fixture-$name.lean" ||
      { echo "proofs: FAIL: the $name command fixture was not written" >&2; return 1; }
  done
  probe_stage || return 1
  boundary_stage || return 1
  command_fixture unif_hint "Lean.«command__Unif_hint____Where_|_-⊢__»" Heald/Grammar.lean || return 1
  command_fixture notation3 "Mathlib.Notation3.notation3" Heald/Grammar.lean || return 1
  command_fixture examples_open "Lean.Parser.Command.open" Heald/Examples.lean || return 1
  for name in $literal_fixtures; do
    literal_fixture "$name" || return 1
  done
  for name in $plain_fixtures; do
    plain_fixture "$name" || return 1
  done
  (cd .. && bun test/support/commands.ts --check) ||
    { echo "proofs: FAIL: Lean does not parse the modules into exactly C2's commands" >&2; return 1; }
  echo "proofs: commands OK: Lean parses each file into exactly C2's commands (an appended unif_hint or notation3 fails, and so does open Nat in Heald/Examples.lean); an interpolated string there fails by Lean's syntax kind, whatever its spacing ($(echo $literal_fixtures)), and a plain string after render! passes ($(echo $plain_fixtures))"

  echo "$closure_started"
  (cd .. && bun test/support/closure.ts) >"$TMPDIR/Closure.lean" || { echo "proofs: FAIL: the closure generator failed" >&2; return 1; }
  { cat "$TMPDIR/Closure.lean"; printf 'register_option heald.probe : Bool := { defValue := false }\n'; } >"$TMPDIR/Appended.lean"
  if (cd .. && bun test/support/closure.ts --verify proofs/.tmp/Appended.lean) 2>"$TMPDIR/appended.err"; then
    echo "proofs: FAIL: the appended closure fixture passed; the canonical comparison no longer bites" >&2
    return 1
  fi
  grep -q "differs from the canonical rendering" "$TMPDIR/appended.err" ||
    { cat "$TMPDIR/appended.err" >&2; echo "proofs: FAIL: the appended closure fixture failed for another reason" >&2; return 1; }
  (cd .. && bun test/support/closure.ts --verify proofs/.tmp/Closure.lean) ||
    { echo "proofs: FAIL: the written closure file is not the canonical rendering" >&2; return 1; }
  echo "proofs: the closure file is the canonical rendering (an appended command fails)"
  sed 's/^\(theorem L7_alt_comm_closure : type_of% @L7_alt_comm_approved = \)L7_alt_comm\( := rfl\)$/\1L8_alt_assoc\2/' \
    "$TMPDIR/Closure.lean" >"$TMPDIR/Swapped.lean"
  grep -q "^theorem L7_alt_comm_closure : type_of% @L7_alt_comm_approved = L8_alt_assoc := rfl$" "$TMPDIR/Swapped.lean" ||
    { echo "proofs: FAIL: the swapped closure fixture was not written" >&2; return 1; }
  if closure_check "$TMPDIR/Swapped.lean" 2>"$TMPDIR/swapped.err"; then
    echo "proofs: FAIL: the swapped closure fixture passed; the closure check no longer bites" >&2
    return 1
  fi
  grep -qi "FAIL: closure: L7_alt_comm_closure: type mismatch" "$TMPDIR/swapped.err" ||
    { cat "$TMPDIR/swapped.err" >&2; echo "proofs: FAIL: the swapped closure fixture failed for another reason" >&2; return 1; }
  closure_check "$TMPDIR/Closure.lean" || return 1
  count=$(grep -c "^theorem [^ ]*_closure : " "$TMPDIR/Closure.lean")
  echo "proofs: closure OK: each of the $count approved theorems has the type of its proposition in Heald/Spec.lean"
}

# stand_in <name> <build action> <report>: a stand-in for lake, first on
# PATH. It runs <build action> at the gate's `build`, prints <report> at
# `env lean Heald/Axioms.lean`, and fails on anything else.
stand_in() {
  mkdir -p "$TMPDIR/$1"
  cat >"$TMPDIR/$1/lake" <<EOF
#!/bin/sh
case "\$1" in
  build) $2 ;;
  env) printf '%s\n' "$3"; exit 0 ;;
esac
echo "stand-in lake: unexpected arguments: \$*" >&2
exit 1
EOF
  chmod +x "$TMPDIR/$1/lake"
}

# check_stand_in <name> <expected message>: runs the heald stage with the
# stand-in and requires it to fail with that message, before the closure
# check, without SKIP.
check_stand_in() {
  if (PATH="$TMPDIR/$1:$PATH" heald_stage) >"$TMPDIR/$1.log" 2>&1; then
    cat "$TMPDIR/$1.log" >&2
    fail "the $1 build fixture passed"
  fi
  grep -q "FAIL: $2" "$TMPDIR/$1.log" || { cat "$TMPDIR/$1.log" >&2; fail "the $1 build fixture failed for another reason"; }
  if grep -q -e "SKIP" -e "$closure_started" "$TMPDIR/$1.log"; then
    cat "$TMPDIR/$1.log" >&2
    fail "the $1 build fixture went on past the build"
  fi
}

stand_in lake-sorry "exit 0" "'Heald.L7_alt_comm_holds' depends on axioms: [sorryAx]"
stand_in lake-broken "exit 1" ""
check_stand_in lake-sorry "$build_sorry"
check_stand_in lake-broken "$build_failed"
echo "proofs: build fixtures OK (a placeholder in the report and a failed build each fail for their own reason)"

if (cd .. && bun test/support/closure.ts --omit L7_alt_comm) >"$TMPDIR/omit.lean" 2>"$TMPDIR/omit.err"; then
  fail "the closure generator passed with L7_alt_comm's pair left out"
fi
grep -q "inventory: L7_alt_comm: " "$TMPDIR/omit.err" || { cat "$TMPDIR/omit.err" >&2; fail "the closure inventory fixture failed for another reason"; }
echo "proofs: closure inventory fixture OK (a missing pair fails, naming its theorem)"

# The probes fixture (task T02g, ruling C1), before any real probe runs: a
# stand-in for lake, first on PATH, records each run's arguments, start and
# end. Each run waits until four runs are going at once, for at most five
# seconds, then a moment longer, and records a fault if it never saw four,
# or if it saw more than four. Twelve probes run, two of them failing with
# statuses 3 and 1, two of them with a root. proofs/probes.sh must exit 0
# with no fault, twelve status files holding the expected numbers, twelve
# logs, and the roots passed as `--root`. A limit of three fails as never
# four at once; a limit of five as more than four. A status planted before
# the run for p13, which the list does not name, must be gone after it
# (review mxq8zn56-a1te68 F1).
probes_fixture() {
  dir="$TMPDIR/probes-fixture"
  rm -rf "$dir" && mkdir -p "$dir/bin" "$dir/runs" ||
    { echo "proofs: FAIL: the probes fixture was not made" >&2; return 1; }
  cat >"$dir/bin/lake" <<EOF || { echo "proofs: FAIL: the probes fixture's stand-in was not written" >&2; return 1; }
#!/bin/sh
runs="$dir/runs"
for file do :; done
name=\$(basename "\$file" .lean)
printf '%s\n' "\$*" >"\$runs/\$name.args"
: >"\$runs/\$name.start"
running() {
  n=0
  for started in "\$runs"/*.start; do
    [ -e "\$started" ] && [ ! -e "\${started%.start}.end" ] && n=\$((n + 1))
  done
  echo "\$n"
}
seen=0
tries=0
while [ "\$tries" -lt 50 ]; do
  now=\$(running)
  [ "\$now" -le 4 ] || echo "\$name: \$now runs at once" >>"$dir/faults"
  if [ "\$now" -ge 4 ]; then seen=1; break; fi
  sleep 0.1
  tries=\$((tries + 1))
done
[ "\$seen" = 1 ] || echo "\$name: never saw four runs at once" >>"$dir/faults"
sleep 0.5
now=\$(running)
[ "\$now" -le 4 ] || echo "\$name: \$now runs at once" >>"$dir/faults"
: >"\$runs/\$name.end"
echo "stand-in lake: \$name ran"
case \$name in
  Probe04) exit 3 ;;
  Probe09) exit 1 ;;
esac
exit 0
EOF
  chmod +x "$dir/bin/lake" || { echo "proofs: FAIL: the probes fixture's stand-in was not written" >&2; return 1; }
  fixture_names="p01 p02 p03 p04 p05 p06 p07 p08 p09 p10 p11 p12"
  for name in $fixture_names; do
    case $name in
      p02 | p07) echo "$name Probe${name#p}.lean root-$name" ;;
      *) echo "$name Probe${name#p}.lean -" ;;
    esac
  done >"$dir/list.txt" || { echo "proofs: FAIL: the probes fixture's list was not written" >&2; return 1; }
  echo 0 >"$dir/fixture-p13.status" || { echo "proofs: FAIL: the probes fixture's stale status was not planted" >&2; return 1; }
  ran=0
  PATH="$dir/bin:$PATH" TMPDIR="$dir" sh probes.sh fixture <"$dir/list.txt" >"$dir/probes.log" 2>&1 || ran=$?
  bad=""
  [ "$ran" -eq 0 ] || { cat "$dir/probes.log" >&2; bad="$bad; proofs/probes.sh exited $ran"; }
  [ ! -e "$dir/fixture-p13.status" ] || bad="$bad; the stale status of p13, a probe not listed, survived"
  [ ! -s "$dir/faults" ] || { cat "$dir/faults" >&2; bad="$bad; the stand-in recorded a fault"; }
  for name in $fixture_names; do
    case $name in p04) expected=3 ;; p09) expected=1 ;; *) expected=0 ;; esac
    [ "$(TMPDIR="$dir" probe_status fixture "$name")" = "$expected" ] || bad="$bad; $name has status $(TMPDIR="$dir" probe_status fixture "$name"), expected $expected"
    [ -f "$dir/fixture-$name.log" ] || bad="$bad; $name has no log"
  done
  [ "$(cat "$dir/runs/Probe02.args" 2>/dev/null)" = "env lean --root=$dir/root-p02 $dir/Probe02.lean" ] || bad="$bad; p02 was not run with its root"
  [ "$(cat "$dir/runs/Probe01.args" 2>/dev/null)" = "env lean $dir/Probe01.lean" ] || bad="$bad; p01 was not run as lake env lean <file>"
  [ -z "$bad" ] || { echo "proofs: FAIL: the probes fixture:${bad#;}" >&2; return 1; }
}
probes_fixture || fail "the probes fixture"
echo "proofs: probes fixture OK (twelve probes run four at a time and never more; two failing probes keep their statuses, 3 and 1, and stop no other)"

# The compared fixture (owner ruling R18), before any real probe runs and
# with no Lean process: for each tool, proofs/compared.sh must fail on a log
# without the line `modules: OK: <tool>: ` and on a log holding only the
# other two tools' lines, and must pass on a log holding its own line after
# other lines. It prints nothing when it passes, so a passing run prints no
# new line.
compared_fixture() {
  dir="$TMPDIR/compared-fixture"
  rm -rf "$dir" && mkdir -p "$dir" || { echo "proofs: FAIL: the compared fixture was not made" >&2; return 1; }
  bad=""
  for tool in identity functions controls; do
    { echo "$tool: OK"; echo "modules: $tool: 1 problem(s)"; } >"$dir/$tool-none.log" &&
      for other in identity functions controls; do
        [ "$other" = "$tool" ] || echo "modules: OK: $other: the direct read of 1 module(s) equals the search, 1 constants"
      done >"$dir/$tool-other.log" &&
      { echo "$tool: OK"; echo "modules: OK: $tool: the direct read of 1 module(s) equals the search, 1 constants"; } >"$dir/$tool-own.log" ||
      { echo "proofs: FAIL: the compared fixture's logs for $tool were not written" >&2; return 1; }
    for kind in none other; do
      verdict=0
      sh compared.sh "$tool" "$dir/$tool-$kind.log" || verdict=$?
      [ "$verdict" = 1 ] || bad="$bad; $tool on the $kind log exited $verdict, expected 1"
    done
    verdict=0
    sh compared.sh "$tool" "$dir/$tool-own.log" || verdict=$?
    [ "$verdict" = 0 ] || bad="$bad; $tool on its own line exited $verdict, expected 0"
  done
  [ -z "$bad" ] || { echo "proofs: FAIL: the compared fixture:${bad#;}" >&2; return 1; }
}
compared_fixture || fail "the compared fixture"

# The probe-writing fixture (ruling R12): a stand-in for bun, first on PATH,
# fails to write the last probe and passes every other call to the real bun.
# The probe stage must fail naming that probe, with no run started: no status
# file and no probe log exists (task T02g), and no background job is left.
real_bun=$(command -v bun) || fail "bun is not on PATH"
probes=$(cd .. && bun test/support/commands.ts --probes) || fail "the command comparator could not list its probes"
last_probe=$(printf '%s\n' $probes | tail -n 1)
[ -n "$last_probe" ] || fail "the command comparator listed no probes"
mkdir -p "$TMPDIR/bun-probe"
printf '#!/bin/sh\ncase " $* " in *" --probe %s "*) exit 1 ;; esac\nexec "%s" "$@"\n' "$last_probe" "$real_bun" >"$TMPDIR/bun-probe/bun"
chmod +x "$TMPDIR/bun-probe/bun"
if (
  PATH="$TMPDIR/bun-probe:$PATH"
  if probe_stage; then echo "proofs: FAIL: the probe-writing fixture passed" >&2; exit 1; fi
  started=""
  for entry in "$TMPDIR"/*.status; do
    [ -e "$entry" ] && started="$started $entry"
  done
  for probe in $probes; do
    [ -e "$TMPDIR/probe-$probe.log" ] && started="$started $TMPDIR/probe-$probe.log"
  done
  [ -z "$started" ] || { echo "proofs: FAIL: the probe-writing fixture started a run:$started" >&2; exit 1; }
  left=$(jobs -p)
  case $left in
    *[0-9]*) echo "proofs: FAIL: the probe-writing fixture left background jobs: $left" >&2; exit 1 ;;
  esac
) >"$TMPDIR/probe-write.log" 2>&1; then
  grep -q "FAIL: the $last_probe probe was not written" "$TMPDIR/probe-write.log" ||
    { cat "$TMPDIR/probe-write.log" >&2; fail "the probe-writing fixture failed for another reason"; }
else
  cat "$TMPDIR/probe-write.log" >&2
  fail "the probe-writing fixture"
fi
echo "proofs: probe-writing fixture OK (a probe that fails to be written fails, naming it, with no run started)"

# The probe-order fixture (ruling R14): a stand-in for lake, first on PATH,
# fails the first probe at once, sleeps in the last one and then appends a
# line to the captured output, and passes the rest. No failure log may
# appear in that output before the slow probe's line.
first_probe=$(printf '%s\n' $probes | head -n 1)
[ "$first_probe" != "$last_probe" ] || fail "the command comparator listed one probe; the probe-order fixture needs two"
order_log="$TMPDIR/probe-order.log"
mkdir -p "$TMPDIR/lake-order"
cat >"$TMPDIR/lake-order/lake" <<EOF
#!/bin/sh
case "\$*" in
  *"/Probe$first_probe.lean"*) echo "probe-order: the first probe failed"; exit 1 ;;
  *"/Probe$last_probe.lean"*) sleep 2; echo "probe-order: the slow probe ended" >>"$order_log"; exit 0 ;;
esac
exit 0
EOF
chmod +x "$TMPDIR/lake-order/lake"
: >"$order_log"
if (PATH="$TMPDIR/lake-order:$PATH" probe_stage) >>"$order_log" 2>&1; then
  cat "$order_log" >&2
  fail "the probe-order fixture passed"
fi
grep -q "FAIL: Lean could not parse with the probes: $first_probe\$" "$order_log" ||
  { cat "$order_log" >&2; fail "the probe-order fixture failed for another reason"; }
slow_at=$(grep -n "probe-order: the slow probe ended" "$order_log" | head -n 1 | cut -d: -f1)
failed_at=$(grep -n "probe-order: the first probe failed" "$order_log" | head -n 1 | cut -d: -f1)
[ -n "$slow_at" ] && [ -n "$failed_at" ] || { cat "$order_log" >&2; fail "the probe-order fixture's output lacks a line it needs"; }
[ "$slow_at" -lt "$failed_at" ] ||
  { cat "$order_log" >&2; fail "the probe-order fixture printed a failure log before the slow probe ended"; }
echo "proofs: probe-order fixture OK (a failed probe's log is printed only after every probe ends)"

# The witness fixtures (ruling C2), on a fixture project in an isolated
# tree: package marker files and one symlink, an old Heald.olean, and a
# stand-in for the gate's removal of the build. No real Mathlib is
# involved.
#
# witness_case <label> <removal: root, all, nothing, old, none or
# retarget> <expected message, or empty for the twin>
witness_case() {
  label=$1 action=$2 expected=$3
  project="$TMPDIR/witness/proofs/heald"
  rm -rf "$TMPDIR/witness"
  mkdir -p "$project/.lake/packages/dep/.lake/build/lib" "$project/.lake/packages/dep/docs" \
    "$project/.lake/build/lib/lean" || fail "witness fixture ($label): the tree was not made"
  : >"$project/.lake/packages/dep/.lake/build/lib/Dep.olean"
  echo "dependency" >"$project/.lake/packages/dep/README"
  ln -s ../README "$project/.lake/packages/dep/docs/link"
  : >"$project/.lake/build/lib/lean/Heald.olean"
  witness_before "$project" || fail "witness fixture ($label): the witness could not start"
  # The root removal is what the vendored gate does, rm -rf .lake/build,
  # after which the build writes a fresh Heald.olean.
  if ! (
    cd "$project" &&
      case $action in
        root) rm -rf .lake/build && mkdir -p .lake/build/lib/lean && : >.lake/build/lib/lean/Heald.olean ;;
        all) rm -rf .lake/build .lake/packages/*/.lake/build && mkdir -p .lake/build/lib/lean && : >.lake/build/lib/lean/Heald.olean ;;
        nothing) : ;;
        old) rm -f ".lake/build/$stale_name" ;;
        none) rm -rf .lake/build ;;
        retarget) ln -sfn ../.lake .lake/packages/dep/docs/link && rm -rf .lake/build && mkdir -p .lake/build/lib/lean && : >.lake/build/lib/lean/Heald.olean ;;
      esac
  ) >"$TMPDIR/witness-gate.log" 2>&1; then
    cat "$TMPDIR/witness-gate.log" >&2
    fail "witness fixture ($label): its removal failed"
  fi
  if [ -z "$expected" ]; then
    witness_after "$project" || fail "witness fixture ($label): the twin failed"
    return 0
  fi
  if witness_after "$project" 2>"$TMPDIR/witness-case.err"; then fail "witness fixture ($label) passed"; fi
  grep -qF "$expected" "$TMPDIR/witness-case.err" ||
    { cat "$TMPDIR/witness-case.err" >&2; fail "witness fixture ($label) failed for another reason"; }
}

witness_case "a removal that also deletes the packages' builds" all "witness: removed file dep/.lake/build/lib/Dep.olean"
witness_case "a removal that does nothing" nothing "FAIL: the stale file"
witness_case "an old Heald.olean" old "Heald.olean is not newer than the marker written before the gate"
witness_case "no Heald.olean" none "Heald.olean is missing"
witness_case "a retargeted package symlink" retarget "witness: changed dep/docs/link"
witness_case "removing only the root's build" root ""
echo "proofs: witness fixtures OK (a removal of the packages' builds, one that removes nothing, an old or missing Heald.olean and a retargeted link each fail for their reason; removing only the root's build passes)"

heald_stage || fail "proofs/heald"
sh differential.sh --stage || fail "the differential stage on proofs/heald"
echo "proofs: done in $(( $(date +%s) - started )) seconds"
