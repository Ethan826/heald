#!/bin/sh
# Proof gate (skill proof-dossier, section 5). Runs check-axioms.sh,
# vendored with the proof-dossier skill, on the toolchain pinned in each
# project's lean-toolchain.
#
# First it proves the gate bites, on the fixtures in proofs/fixtures:
# Clean must pass; Sorry must fail on its placeholder; Extra, a proof that
# has started to rely on an axiom its committed report does not list, must
# fail on the report diff. Each failure must name its own reason, so a gate
# that fails for some other reason does not count as biting.
#
# Then it checks heald's own proof project, proofs/heald (tasks T02a and
# T02b):
#
# 1. The build step bites: with a stand-in for `lake` first on PATH that
#    succeeds at `clean`, a gate build that exits 0 but prints Lean's
#    "declaration uses 'sorry'" warning fails, and so does one that exits
#    nonzero and prints nothing. Each fails with its own message, before
#    the closure check, and neither prints SKIP.
# 2. The closure generator's inventory bites: a run that leaves out one
#    theorem's pair fails, naming that theorem, before Lean runs.
# 3. The lake shim, proofs/bin/lake (T02b, ruling C1), rewrites a bare
#    `lake clean` in proofs/heald to `lake clean heald`, which deletes
#    heald's build and keeps every dependency's; a bare `lake clean`
#    deletes Mathlib's build too (design 11.4). Its fixtures run copies of
#    it in an isolated tree under proofs/.tmp against a stand-in real
#    lake that records its path, working directory and arguments: only a
#    bare `clean` in the mirrored proofs/heald, reached directly or
#    through a symlink, is rewritten; the real lake is found past every
#    spelling of proofs/bin on PATH and run by its absolute physical path;
#    a trailing empty PATH entry finds it in the working directory; a
#    relative entry is taken from the working directory, never through
#    CDPATH, and an entry named -real is a directory, not an option; a
#    missing or self-resolving real lake runs nothing. The cases run
#    under /bin/sh and, when it is on PATH, under dash. A lakefile that
#    names another package fails the preflight.
# 4. The witness of the shim (ruling C2): before the gate on proofs/heald,
#    test/support/witness.ts takes an inventory of
#    proofs/heald/.lake/packages (every entry, links not followed: its
#    path and type, a file's size and modification time, a link's target),
#    a stale file is planted in proofs/heald/.lake/build, and a marker is
#    written in proofs/.tmp. After the gate the inventory must be
#    unchanged, the stale file gone, and Heald.olean newer than the
#    marker. Its limit: it compares metadata, so a rewrite that keeps a
#    file's size and restores its modification time passes; hashing 7.2
#    GB on every run is out of proportion to the defect it guards against,
#    a clean that deletes builds. Its fixtures run on a fixture project
#    with no real Mathlib and no real `lake clean`: a shim that passes the
#    bare clean through, a shim that does nothing, an old or missing
#    Heald.olean and a retargeted package symlink each fail for their own
#    reason; the shim as written passes.
# 5. The axioms gate on proofs/heald (ruling C3): check-axioms.sh with
#    source directory Heald, axioms file Heald/Axioms.lean, report
#    axioms-report.txt and theorem list theorems.txt, the shim first on
#    PATH. Before it, the lakefile must name the package heald, the lake on
#    PATH must be the shim, and theorems.txt and Heald/Axioms.lean must be
#    exactly the twelve theorems' (ruling C4, as ruling R2 amends it: the
#    three laws, then the nine field accessors of Admissible and
#    NamesSound). It must exit 0 with the last line `OK: clean build, no
#    placeholders, 12 theorems in an unchanged axioms report`. A gate
#    build that fails, or reports sorry, fails with the build stand-ins'
#    messages of step 1.
# 6. The report (ruling C3, C4): the gate deletes the report it
#    regenerates, so this script runs `lake env lean Heald/Axioms.lean`
#    again on the same build into proofs/.tmp. It must exit 0, equal the
#    committed axioms-report.txt byte for byte, and hold exactly one entry
#    per theorem, in order, each within propext, Classical.choice and
#    Quot.sound (test/support/axioms.ts). First its fixtures, after the
#    gate has passed, with a stand-in for lake answering only that
#    command: a run that exits nonzero, and one that writes a report
#    within the agreed axioms but not the committed bytes, each fail for
#    their own reason.
# 7. The identity check (ruling C5, with rulings R2 and R6):
#    proofs/tools/Identity.lean, through test/support/identity.ts, checks
#    in Lean that each law's type is its proposition itself, compared as
#    an expression, that each of the nine accessors is Lean's projection
#    of its field, and that every constant declared under the Heald
#    modules is approved, the attribute, a law or listed in
#    dossier/generated.txt. First its fixtures, copies of Laws.lean: L7
#    stated as True, L7 stated as the unfolded form of its proposition, a
#    private theorem named like a generated lemma, a proof-valued def, a
#    fourth theorem, a copy without L9, a hand-written theorem claimed as
#    an accessor, and two accessor fields swapped each fail with their own
#    message; the copy unchanged passes. Then copies of generated.txt
#    with an entry that no longer exists, an approved declaration listed
#    as generated (Heald.Shape.rules, under the approved Heald.Shape), an
#    entry with no approved prefix and no owner, an owner the entry is not linked to (three cases), an
#    owner linked only through a constant under another declaration's
#    name (ruling R6), a second row for a constant, and two lines out of
#    order each fail too.
# 8. The command check (T02a, ruling R10): Lean's own parser decides
#    where each command of Heald.lean and Heald/*.lean begins and ends.
#    test/support/commands.ts writes one probe per file into proofs/.tmp:
#    the parsing code of proofs/tools/Commands.lean under the imports C2
#    gives that file, and an `#eval` that parses the file, without
#    elaborating it, in the probe's environment. Every probe is written
#    before any starts (ruling R12); then the probes elaborate in parallel
#    with `lake env lean`, and all are waited for before any failure is
#    reported. A fixture, run before the build, makes a stand-in for bun
#    fail to write the last probe: the stage must fail naming that probe,
#    with no run started and no background job left. A second fixture
#    (ruling R14) makes a stand-in for lake fail the first probe at once
#    and finish the last one slowly: no failure log may be printed before
#    the slow probe ends, since the wait loop only records failed names and
#    the logs follow once every probe is waited for. Then the comparator
#    fails unless each
#    file's header is C2's imports and its commands are exactly C2's, in
#    kind, order and text; for Heald/Theorems/Laws.lean the namespace, the
#    three laws by name and statement, and the end; for Heald/Axioms.lean
#    the twelve `#print axioms` commands. First two fixtures must fail, each naming the
#    kind Lean gives its command: a syntax-change entry that appends
#    `unif_hint` (a Lean command) to Grammar.lookup, and one that appends
#    `notation3` (a Mathlib command), each applied in a copy of
#    Heald/Grammar.lean. The repository's own entries are the passing twin.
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
# The bootstrap exception of T02a has ended (T02b): the axioms gate runs
# on proofs/heald on every run, and this script prints no SKIP.
set -u
cd "$(dirname "$0")"
started=$(date +%s)
gate="$PWD/../.claude/skills/proof-dossier/check-axioms.sh"
# Temporary files go in proofs/.tmp (ignored by git), never the system
# temporary folder: tarlatan's sandbox allows writes only inside the
# worktree, and check-axioms.sh makes its work directory with mktemp.
TMPDIR="$PWD/.tmp"
export TMPDIR
rm -rf "$TMPDIR"
mkdir -p "$TMPDIR"
log="$TMPDIR/gate.log"
trap 'rm -rf "$TMPDIR"' EXIT

fail() { echo "proofs: FAIL: $*" >&2; exit 1; }

# macOS mktemp ignores TMPDIR for a bare `mktemp -d`, which check-axioms.sh
# uses; proofs/bin/mktemp redirects it. Prove the redirect holds before
# relying on it.
PATH="$PWD/bin:$PATH"
export PATH
probe=$(mktemp -d) || fail "mktemp -d failed"
case $probe in
  "$TMPDIR"/*) rmdir "$probe" ;;
  *) fail "mktemp -d wrote outside $TMPDIR: $probe" ;;
esac

# run <project> <library>: runs the gate on one library, output to $log.
run() {
  (cd "$1" && bash "$gate" "$2" "$2/Axioms.lean" "$2/axioms-report.txt" "$2/theorems.txt") >"$log" 2>&1
}

run fixtures Clean || { cat "$log" >&2; fail "the Clean fixture did not pass"; }
if run fixtures Sorry; then fail "the Sorry fixture passed; the gate no longer catches sorry"; fi
grep -q "FAIL: a declaration uses sorry" "$log" || { cat "$log" >&2; fail "the Sorry fixture failed for another reason"; }
if run fixtures Extra; then fail "the Extra fixture passed; the gate no longer catches a new axiom"; fi
grep -q "FAIL: axioms report differs" "$log" || { cat "$log" >&2; fail "the Extra fixture failed for another reason"; }
# Leave the fixtures built from the defaults only, as a clean run would.
(cd fixtures && lake clean) >/dev/null 2>&1
echo "proofs: gate fixtures OK (Clean passes; Sorry and Extra fail for their own reasons)"

build_failed="the build of proofs/heald failed"
build_sorry="the build of proofs/heald reports a declaration that uses sorry"
closure_started="proofs: closure check"
gate_ok="OK: clean build, no placeholders, 12 theorems in an unchanged axioms report"
stale_name="heald-stale-file"

# lakefile_names_heald <dir>: the shim cleans the package `heald` by name,
# so <dir>/lakefile.toml must name it (ruling C1). Its top level, before
# the first table, must be exactly the staged two lines, and no
# lakefile.lean may stand beside it, since Lake would read that first.
lakefile_names_heald() {
  if [ -e "$1/lakefile.lean" ]; then
    echo "proofs: FAIL: $1/lakefile.lean exists; the shim needs the package named in lakefile.toml" >&2
    return 1
  fi
  top=$(sed -n '/^\[/q;p' "$1/lakefile.toml" | grep -v -e '^[[:space:]]*$' -e '^#') ||
    { echo "proofs: FAIL: cannot read $1/lakefile.toml" >&2; return 1; }
  [ "$top" = "$(printf 'name = "heald"\ndefaultTargets = ["Heald"]')" ] ||
    { echo "proofs: FAIL: $1/lakefile.toml does not name the package heald at its top level; the lake shim cleans heald by name" >&2; return 1; }
}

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
identity_fixtures="twin true unfolded private_eq_1 extra_def fourth_theorem missing_l9 handwritten reordered"
identity_message() {
  case $1 in
    handwritten) echo "identity: Heald.NamesSound.extra is not Lean's projection of the field extra of Heald.NamesSound" ;;
    reordered) echo "identity: Heald.Admissible has the fields [sound, productive, reachable, noLeftRec, ll1]; expected [productive, sound, reachable, noLeftRec, ll1]" ;;
    unlinked_shape) echo "identity: generated.txt: Heald.Lowered Heald.instDecidableEqNodeId is not linked to Heald.Shape (ruling R6): neither Heald.Shape nor a constant listed without an owner under its name refers to it or is referred to by it" ;;
    duplicate) echo "dossier/generated.txt: Heald.Lowered Heald.instDecidableEqNodeId has more than one row" ;;
    unrelated_helper) echo "identity: generated.txt: Heald.Lowered _private.Heald.Lowered.0.PSigma.casesOn._arg_pusher is not linked to Heald.seval (ruling R6): neither Heald.seval nor a constant listed without an owner under its name refers to it or is referred to by it" ;;
    other_prefix) echo "identity: generated.txt: Heald.Grammar _private.Heald.Grammar.0.PSigma.casesOn._arg_pusher is not linked to Heald.eval (ruling R6): neither Heald.eval nor a constant listed without an owner under its name refers to it or is referred to by it; the constants whose type or value refers to it are [Heald.seval._unary.eq_def]" ;;
    true) echo "identity: Heald.L7_alt_comm_holds: its type is True; expected the constant Heald.L7_alt_comm" ;;
    unfolded) echo "identity: Heald.L7_alt_comm_holds: its type is forall {T : Type} {K : Type} {V : Type}" ;;
    private_eq_1) echo "identity: not approved, the attribute, a law or in generated.txt: Heald.Theorems.Laws _private.Heald.Theorems.Laws.0.Heald.extra_eq_1 (theorem)" ;;
    extra_def) echo "identity: not approved, the attribute, a law or in generated.txt: Heald.Theorems.Laws Heald.extra (definition)" ;;
    fourth_theorem) echo "identity: not approved, the attribute, a law or in generated.txt: Heald.Theorems.Laws Heald.extra_law (theorem)" ;;
    missing_l9) echo "identity: Heald.L9_alt_unit_holds is missing from Heald.Theorems.Laws" ;;
    gone) echo "identity: generated.txt: Heald.Grammar Heald.seval.gone no longer exists" ;;
    approved_nested) echo "identity: generated.txt: Heald.Mathlib Heald.Shape.rules is an approved declaration, a law or the attribute; generated.txt lists only constants Lean generated" ;;
    unprefixed) echo "identity: generated.txt: Heald.Lowered Heald.instDecidableEqNodeId has no approved declaration as a proper prefix" ;;
    unlinked) echo "identity: generated.txt: Heald.Lowered Heald.instDecidableEqNodeId is not linked to Heald.Item (ruling R6): neither Heald.Item nor a constant listed without an owner under its name refers to it or is referred to by it" ;;
    unsorted) echo "dossier/generated.txt: its lines are not sorted, or one repeats" ;;
  esac
}

# The fixtures of generated.txt (test/support/identity.ts --generated),
# each run with the real probe on a changed copy of the list.
generated_fixtures="gone approved_nested unprefixed unlinked unlinked_shape unrelated_helper other_prefix duplicate unsorted"

# identity_stage: the identity check's fixtures, then the check itself, on
# the gate's build. Every probe is written before any starts; they run in
# parallel and all are waited for before any verdict.
identity_stage() {
  (cd .. && bun test/support/identity.ts --probe) >"$TMPDIR/Identity.lean" ||
    { echo "proofs: FAIL: the identity probe was not written" >&2; return 1; }
  for name in $identity_fixtures; do
    (cd .. && bun test/support/identity.ts --fixture "$name") >"$TMPDIR/Identity_$name.lean" ||
      { echo "proofs: FAIL: the $name identity fixture was not written" >&2; return 1; }
  done
  for name in $generated_fixtures; do
    { (cd .. && bun test/support/identity.ts --generated "$name") >"$TMPDIR/generated-$name.txt" &&
      (cd .. && bun test/support/identity.ts --probe "../.tmp/generated-$name.txt") >"$TMPDIR/Identity_$name.lean"; } ||
      { echo "proofs: FAIL: the $name generated.txt fixture was not written" >&2; return 1; }
  done
  pids=""
  for name in $identity_fixtures $generated_fixtures; do
    (cd heald && lake env lean "../.tmp/Identity_$name.lean") >"$TMPDIR/identity-$name.log" 2>&1 &
    pids="$pids $!"
  done
  (cd heald && lake env lean ../.tmp/Identity.lean) >"$TMPDIR/identity.log" 2>&1 &
  pids="$pids $!"
  set -- $pids
  statuses=""
  for name in $identity_fixtures $generated_fixtures real; do
    status=0
    wait "$1" || status=$?
    statuses="$statuses $name=$status"
    shift
  done
  for entry in $statuses; do
    name=${entry%%=*}
    status=${entry#*=}
    case $name in
      real) ;;
      twin)
        [ "$status" -eq 0 ] ||
          { cat "$TMPDIR/identity-twin.log" >&2; echo "proofs: FAIL: the twin identity fixture failed" >&2; return 1; } ;;
      *)
        if [ "$status" -eq 0 ]; then
          cat "$TMPDIR/identity-$name.log" >&2
          echo "proofs: FAIL: the $name identity fixture passed; the identity check no longer bites" >&2
          return 1
        fi
        grep -qF "$(identity_message "$name")" "$TMPDIR/identity-$name.log" ||
          { cat "$TMPDIR/identity-$name.log" >&2; echo "proofs: FAIL: the $name identity fixture failed for another reason" >&2; return 1; } ;;
    esac
  done
  case $statuses in
    *" real=0") ;;
    *) cat "$TMPDIR/identity.log" >&2; echo "proofs: FAIL: the identity check failed on proofs/heald" >&2; return 1 ;;
  esac
  grep '^identity: OK' "$TMPDIR/identity.log"
  echo "proofs: identity fixtures OK (L7 as True or unfolded, a generated-looking private theorem, a proof-valued def, a fourth theorem, a missing L9, a hand-written theorem claimed as an accessor and swapped accessor fields each fail; the copy unchanged passes; a generated.txt entry that is gone, an approved declaration (Shape.rules), unprefixed without an owner, or with an owner it neither refers to nor is referred to by (Item, Shape, seval), or linked only through a constant under another declaration's name (eval), a second row for a constant, and an unsorted list, each fail)"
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

# The command fixtures of test/support/commands.ts (ruling R10).
command_fixtures="unif_hint notation3"

# command_fixture <name> <kind>: the comparator, with that fixture's module
# and entry in place of the real ones, must fail because Lean parses the
# appended command, of that kind, where C2 lists another.
command_fixture() {
  if (cd .. && bun test/support/commands.ts --check --fixture "$1") 2>"$TMPDIR/$1.err"; then
    echo "proofs: FAIL: the $1 command fixture passed; Lean's command boundaries no longer bite" >&2
    return 1
  fi
  grep '^Heald/Grammar.lean:[0-9]*: Lean parses command [0-9]* as ' "$TMPDIR/$1.err" | grep -qF "as \`$2\`; C2 lists " ||
    { cat "$TMPDIR/$1.err" >&2; echo "proofs: FAIL: the $1 command fixture failed for another reason" >&2; return 1; }
}

# probe_stage: writes every probe, then elaborates them in parallel (ruling
# R12). The loop that writes starts nothing, so a probe that fails to be
# written returns with no job running; once all are written, every run is
# waited for before any failure is reported. probe_pids lists the runs
# started, for the probe-writing fixture to check.
probe_pids=""
probe_stage() {
  probe_pids=""
  probes=$(cd .. && bun test/support/commands.ts --probes) ||
    { echo "proofs: FAIL: the command comparator could not list its probes" >&2; return 1; }
  for probe in $probes; do
    (cd .. && bun test/support/commands.ts --probe "$probe") >"$TMPDIR/Probe$probe.lean" ||
      { echo "proofs: FAIL: the $probe probe was not written" >&2; return 1; }
  done
  for probe in $probes; do
    (cd heald && lake env lean "../.tmp/Probe$probe.lean") >"$TMPDIR/probe-$probe.log" 2>&1 &
    probe_pids="$probe_pids $!"
  done
  # Each probe elaborates on its own. The wait loop only records the names
  # of failed probes (ruling R14); their logs are printed once every probe
  # has been waited for.
  parse_failed=""
  set -- $probe_pids
  for probe in $probes; do
    wait "$1" || parse_failed="$parse_failed $probe"
    shift
  done
  [ -z "$parse_failed" ] && return 0
  for probe in $parse_failed; do
    cat "$TMPDIR/probe-$probe.log" >&2
  done
  echo "proofs: FAIL: Lean could not parse with the probes:$parse_failed" >&2
  return 1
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

# heald_stage: everything this script runs on proofs/heald, in order.
heald_stage() {
  lakefile_names_heald "$PWD/heald" || return 1
  (cd .. && bun test/support/axioms.ts --theorems proofs/heald/theorems.txt) ||
    { echo "proofs: FAIL: proofs/heald/theorems.txt is not exactly the twelve theorems of ruling R2" >&2; return 1; }
  (cd .. && bun test/support/axioms.ts --axioms-file proofs/heald/Heald/Axioms.lean) ||
    { echo "proofs: FAIL: proofs/heald/Heald/Axioms.lean is not exactly the twelve theorems' commands" >&2; return 1; }
  witness_before "$PWD/heald" || return 1
  if ! gate_heald; then
    cat "$TMPDIR/heald-gate.log" >&2
    if grep -q "^FAIL: lake build failed" "$TMPDIR/heald-gate.log"; then
      echo "proofs: FAIL: $build_failed" >&2
    elif grep -q "^FAIL: a declaration uses sorry" "$TMPDIR/heald-gate.log"; then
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
  echo "proofs: the shim kept every package entry, removed heald's build, and heald was rebuilt"

  report_fixture report-fails "echo 'stand-in lake: lean failed'; exit 1" "$report_failed" || return 1
  sed 's/^\(.Heald.L7_alt_comm_holds. depends on axioms: \)\[propext, Classical.choice, Quot.sound\]$/\1[propext]/' \
    heald/axioms-report.txt >"$TMPDIR/report-differs.txt"
  ! cmp -s heald/axioms-report.txt "$TMPDIR/report-differs.txt" ||
    { echo "proofs: FAIL: the differing report fixture was not written" >&2; return 1; }
  report_fixture report-differs "cat '$TMPDIR/report-differs.txt'; exit 0" "$report_differs" || return 1
  echo "proofs: report fixtures OK (a failing second Lean run, and one that writes a report within the agreed axioms but not the committed bytes, each fail for their own reason)"
  report_stage || return 1
  echo "proofs: axioms report OK: one entry per theorem of ruling R2, in order, within propext, Classical.choice and Quot.sound"

  identity_stage || return 1

  for name in $command_fixtures; do
    (cd .. && bun test/support/commands.ts --fixture "$name") >"$TMPDIR/fixture-$name.lean" ||
      { echo "proofs: FAIL: the $name command fixture was not written" >&2; return 1; }
  done
  probe_stage || return 1
  command_fixture unif_hint "Lean.«command__Unif_hint____Where_|_-⊢__»" || return 1
  command_fixture notation3 "Mathlib.Notation3.notation3" || return 1
  (cd .. && bun test/support/commands.ts --check) ||
    { echo "proofs: FAIL: Lean does not parse the modules into exactly C2's commands" >&2; return 1; }
  echo "proofs: commands OK: Lean parses each file into exactly C2's commands (an appended unif_hint or notation3 fails)"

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

# stand_in <name> <build action>: a stand-in for lake, first on PATH. It
# succeeds at `clean`, runs <build action> at the gate's `build`, and fails
# on anything else.
stand_in() {
  mkdir -p "$TMPDIR/$1"
  cat >"$TMPDIR/$1/lake" <<EOF
#!/bin/sh
case "\$1" in
  clean) exit 0 ;;
  build) $2 ;;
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

stand_in lake-sorry "echo \"warning: Heald/Spec.lean:1:0: declaration uses 'sorry'\"; exit 0"
stand_in lake-broken "exit 1"
check_stand_in lake-sorry "$build_sorry"
check_stand_in lake-broken "$build_failed"
echo "proofs: build fixtures OK (a sorry warning and a failed build each fail for their own reason)"

if (cd .. && bun test/support/closure.ts --omit L7_alt_comm) >"$TMPDIR/omit.lean" 2>"$TMPDIR/omit.err"; then
  fail "the closure generator passed with L7_alt_comm's pair left out"
fi
grep -q "inventory: L7_alt_comm: " "$TMPDIR/omit.err" || { cat "$TMPDIR/omit.err" >&2; fail "the closure inventory fixture failed for another reason"; }
echo "proofs: closure inventory fixture OK (a missing pair fails, naming its theorem)"

# The probe-writing fixture (ruling R12): a stand-in for bun, first on PATH,
# fails to write the last probe and passes every other call to the real bun.
# The probe stage must fail naming that probe, with no run started and no
# background job left.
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
  left="$probe_pids$(jobs -p)"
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

# The shim fixtures (ruling C1), in an isolated tree that mirrors the
# layout: proofs/bin with a copy of the shim, proofs/heald, a decoy beside
# it, a working directory for relative PATH entries, and a stand-in real
# lake that records its own path, its physical working directory, its
# argument count and each argument. The shim runs the real lake by its
# absolute physical path, so every expected executable is physical. They
# run once under /bin/sh, with the shim copied unchanged, and once under
# dash when dash is on PATH (Ubuntu's /bin/sh, so CI's), with the copy's
# first line naming dash and the rest unchanged.
[ "$(head -n 1 bin/lake)" = "#!/bin/sh" ] || fail "the shim's first line is not #!/bin/sh"

# shim_case <label> <dir> <PATH> <expected working directory> <expected
# executable> <expected arguments, space-separated> -- <arguments>: runs
# `lake <arguments>` in <dir> with <PATH> and CDPATH set to $shim_cdpath,
# and requires the stand-in to have recorded exactly that executable path,
# that directory and those arguments.
shim_case() {
  label="$shim_shell: $1" dir=$2 path=$3 cwd=$4 exe=$5 want=$6
  shift 7
  rm -f "$record"
  (set -- $want && printf '%s\n' "$exe" "$cwd" "$#" "$@") >"$TMPDIR/shim-expected"
  if ! (cd "$dir" && PATH=$path && CDPATH=$shim_cdpath && export PATH CDPATH && lake "$@") >"$TMPDIR/shim-case.log" 2>&1; then
    cat "$TMPDIR/shim-case.log" >&2
    fail "shim fixture ($label): the shim failed"
  fi
  [ -f "$record" ] || fail "shim fixture ($label): the real lake was not run"
  cmp -s "$record" "$TMPDIR/shim-expected" ||
    fail "shim fixture ($label): the real lake recorded [$(tr '\n' ' ' <"$record")]; expected [$(tr '\n' ' ' <"$TMPDIR/shim-expected")]"
}

# shim_refuses <label> <PATH> <message> -- <arguments>: the shim must fail
# with <message> and run nothing.
shim_refuses() {
  label="$shim_shell: $1" path=$2 message=$3
  shift 4
  rm -f "$record"
  if (cd "$tree/proofs/heald" && PATH=$path && export PATH && lake "$@") >"$TMPDIR/shim-case.log" 2>&1; then
    fail "shim fixture ($label): the shim succeeded"
  fi
  grep -qF "$message" "$TMPDIR/shim-case.log" ||
    { cat "$TMPDIR/shim-case.log" >&2; fail "shim fixture ($label): the shim failed for another reason"; }
  [ ! -e "$record" ] || fail "shim fixture ($label): the shim ran $(head -n 1 "$record")"
}

# shim_fixtures <shell>: every shim case, with the shim and the stand-ins
# run by <shell>, an absolute path, in a tree of their own.
shim_fixtures() {
  shim_shell=$1
  shim_cdpath=""
  tree="$TMPDIR/shim-${1##*/}"
  mkdir -p "$tree/proofs/bin" "$tree/proofs/heald" "$tree/proofs/decoy" "$tree/real" "$tree/empty" "$tree/selfonly" \
    "$tree/work/-real" "$tree/cdpath/binalias" ||
    fail "the shim fixture tree was not made"
  if [ "$1" = /bin/sh ]; then
    cp bin/lake "$tree/proofs/bin/lake"
  else
    { printf '#!%s\n' "$1" && sed 1d bin/lake; } >"$tree/proofs/bin/lake"
  fi || fail "the shim was not copied into its fixture tree"
  chmod +x "$tree/proofs/bin/lake" || fail "the shim copy was not made executable"
  ln -s proofs/bin "$tree/alias" && ln -s proofs/heald "$tree/heald-link" && ln -s ../proofs/bin/lake "$tree/selfonly/lake" &&
    ln -s ../proofs/bin "$tree/work/binalias" ||
    fail "the shim fixture links were not made"
  record="$tree/record"
  cat >"$tree/real/lake" <<EOF
#!$1
{ printf '%s\n' "\$0" "\$(pwd -P)" "\$#"; printf '%s\n' "\$@"; } >"$record"
EOF
  chmod +x "$tree/real/lake" && cp "$tree/real/lake" "$tree/work/-real/lake" && cp "$tree/real/lake" "$tree/cdpath/binalias/lake" ||
    fail "the stand-in real lake was not written"
  shim_bin="$tree/proofs/bin"
  shim_root=$(cd -P "$tree" && pwd -P) || fail "cannot resolve the fixture tree"
  shim_real="$shim_root/real/lake"
  shim_heald="$shim_root/proofs/heald"
  shim_decoy="$shim_root/proofs/decoy"
  shim_work="$shim_root/work"

  plain="$shim_bin:$tree/real"
  shim_case "bare clean in proofs/heald" "$tree/proofs/heald" "$plain" "$shim_heald" "$shim_real" "clean heald" -- clean
  shim_case "bare clean in the decoy" "$tree/proofs/decoy" "$plain" "$shim_decoy" "$shim_real" "clean" -- clean
  shim_case "clean heald" "$tree/proofs/heald" "$plain" "$shim_heald" "$shim_real" "clean heald" -- clean heald
  shim_case "clean --help" "$tree/proofs/heald" "$plain" "$shim_heald" "$shim_real" "clean --help" -- clean --help
  shim_case "build" "$tree/proofs/heald" "$plain" "$shim_heald" "$shim_real" "build" -- build
  shim_case "bare clean through a symlink to proofs/heald" "$tree/heald-link" "$plain" "$shim_heald" "$shim_real" "clean heald" -- clean
  shim_case "proofs/bin through an alias, twice and with a trailing slash" "$tree/proofs/heald" \
    "$tree/alias:$shim_bin/:$shim_bin:$tree/real" "$shim_heald" "$shim_real" "clean heald" -- clean
  # A trailing empty PATH entry is the working directory: with only the
  # shim before it, the real lake is the stand-in in the working
  # directory, run by its physical path. The copy is removed after, so no
  # other case can find it.
  cp "$tree/real/lake" "$tree/proofs/heald/lake" || fail "the working-directory stand-in was not copied"
  shim_case "a trailing empty PATH entry, the working directory" "$tree/proofs/heald" "$shim_bin:" "$shim_heald" "$shim_heald/lake" "clean heald" -- clean
  shim_case "a trailing empty PATH entry, build" "$tree/proofs/heald" "$shim_bin:" "$shim_heald" "$shim_heald/lake" "build" -- build
  rm -f "$tree/proofs/heald/lake" || fail "the working-directory stand-in was not removed"
  # A relative PATH entry is joined to the working directory, never found
  # through CDPATH: binalias in the working directory is proofs/bin, and
  # CDPATH holds a directory of the same name, with a stand-in lake in it,
  # which must not count.
  shim_cdpath="$tree/cdpath"
  shim_case "a relative alias of proofs/bin, with a same-named directory on CDPATH" "$tree/work" \
    "$shim_bin:binalias:$tree/real" "$shim_work" "$shim_real" "clean" -- clean
  shim_cdpath=""
  # A relative PATH entry named -real is a directory, never an option.
  shim_case "a relative PATH entry named -real" "$tree/work" "$shim_bin:-real:$tree/real" "$shim_work" "$shim_work/-real/lake" "build" -- build
  shim_refuses "no real lake" "$shim_bin:$tree/empty" "lake shim: no real lake on PATH" -- clean
  shim_refuses "the only lake is the shim through an alias" "$shim_bin:$tree/selfonly" "is this shim; nothing was run" -- build
  echo "proofs: shim fixtures OK under $1 (only a bare clean in proofs/heald, reached directly or through a link, becomes clean heald; the real lake, run by its physical path, is found past every spelling of proofs/bin, a relative entry taken from the working directory; a missing or self-resolving one runs nothing)"
}

shim_fixtures /bin/sh
if dash_path=$(command -v dash); then
  case $dash_path in
    /*) shim_fixtures "$dash_path" ;;
    *) fail "dash is on PATH as $dash_path, not an absolute path" ;;
  esac
else
  echo "proofs: dash is not on PATH; the shim fixtures ran under /bin/sh only"
fi

# The lakefile fixture (ruling C1): a lakefile naming another package
# fails the preflight; the staged one passes.
mkdir -p "$TMPDIR/lakefile" || fail "the lakefile fixture directory was not made"
sed 's/^name = "heald"$/name = "other"/' heald/lakefile.toml >"$TMPDIR/lakefile/lakefile.toml"
grep -q '^name = "other"$' "$TMPDIR/lakefile/lakefile.toml" || fail "the lakefile fixture was not written"
if lakefile_names_heald "$TMPDIR/lakefile" 2>"$TMPDIR/lakefile.err"; then fail "the lakefile fixture passed"; fi
grep -qF "does not name the package heald" "$TMPDIR/lakefile.err" ||
  { cat "$TMPDIR/lakefile.err" >&2; fail "the lakefile fixture failed for another reason"; }
lakefile_names_heald "$PWD/heald" || fail "proofs/heald/lakefile.toml"
echo "proofs: lakefile fixture OK (a lakefile naming another package fails the preflight)"

# The witness fixtures (ruling C2), on a fixture project in an isolated
# tree: package marker files and one symlink, an old Heald.olean, and a
# stand-in real lake that for a bare `clean` deletes every package's build
# and for `clean heald` deletes only the root's build and writes a fresh
# Heald.olean. No real Mathlib and no real `lake clean` are involved.
#
# witness_case <label> <shim: real, passthrough or nothing> <gate: clean,
# old, none or retarget> <expected message, or empty for the twin>
witness_case() {
  label=$1 shim=$2 action=$3 expected=$4
  wtree="$TMPDIR/witness"
  project="$wtree/proofs/heald"
  rm -rf "$wtree"
  mkdir -p "$wtree/proofs/bin" "$wtree/real" "$project/.lake/packages/dep/.lake/build/lib" \
    "$project/.lake/packages/dep/docs" "$project/.lake/build/lib/lean" || fail "witness fixture ($label): the tree was not made"
  : >"$project/.lake/packages/dep/.lake/build/lib/Dep.olean"
  echo "dependency" >"$project/.lake/packages/dep/README"
  ln -s ../README "$project/.lake/packages/dep/docs/link"
  : >"$project/.lake/build/lib/lean/Heald.olean"
  cat >"$wtree/real/lake" <<'EOF'
#!/bin/sh
if [ "$#" -eq 1 ] && [ "$1" = clean ]; then rm -rf .lake/build .lake/packages/*/.lake/build; exit $?; fi
if [ "$#" -eq 2 ] && [ "$1" = clean ] && [ "$2" = heald ]; then
  rm -rf .lake/build && mkdir -p .lake/build/lib/lean && : >.lake/build/lib/lean/Heald.olean
  exit $?
fi
echo "stand-in lake: unexpected arguments: $*" >&2
exit 1
EOF
  case $shim in
    real) cp bin/lake "$wtree/proofs/bin/lake" ;;
    passthrough) printf '#!/bin/sh\nexec "%s" "$@"\n' "$wtree/real/lake" >"$wtree/proofs/bin/lake" ;;
    nothing) printf '#!/bin/sh\nexit 0\n' >"$wtree/proofs/bin/lake" ;;
  esac
  chmod +x "$wtree/proofs/bin/lake" "$wtree/real/lake"
  witness_before "$project" || fail "witness fixture ($label): the witness could not start"
  if ! (
    cd "$project" && PATH="$wtree/proofs/bin:$wtree/real:$PATH" && export PATH &&
      case $action in
        clean) lake clean ;;
        old) rm -f ".lake/build/$stale_name" ;;
        none) rm -rf .lake/build ;;
        retarget) ln -sfn ../.lake .lake/packages/dep/docs/link && lake clean ;;
      esac
  ) >"$TMPDIR/witness-gate.log" 2>&1; then
    cat "$TMPDIR/witness-gate.log" >&2
    fail "witness fixture ($label): its gate failed"
  fi
  if [ -z "$expected" ]; then
    witness_after "$project" || fail "witness fixture ($label): the twin failed"
    return 0
  fi
  if witness_after "$project" 2>"$TMPDIR/witness-case.err"; then fail "witness fixture ($label) passed"; fi
  grep -qF "$expected" "$TMPDIR/witness-case.err" ||
    { cat "$TMPDIR/witness-case.err" >&2; fail "witness fixture ($label) failed for another reason"; }
}

witness_case "a shim that passes the bare clean through" passthrough clean "witness: removed file dep/.lake/build/lib/Dep.olean"
witness_case "a shim that does nothing" nothing clean "FAIL: the stale file"
witness_case "an old Heald.olean" real old "Heald.olean is not newer than the marker written before the gate"
witness_case "no Heald.olean" real none "Heald.olean is missing"
witness_case "a retargeted package symlink" real retarget "witness: changed dep/docs/link"
witness_case "the shim as written" real clean ""
echo "proofs: witness fixtures OK (a passed-through clean, a shim that does nothing, an old or missing Heald.olean and a retargeted link each fail for their reason; the shim passes)"

# The gate's bare `lake clean` must reach the shim (ruling C1): the lake
# on PATH must be proofs/bin/lake itself, or the clean would delete
# Mathlib's build.
found_lake=$(command -v lake) || fail "no lake on PATH"
[ "$found_lake" = "$PWD/bin/lake" ] ||
  fail "the lake on PATH is $found_lake, not the shim $PWD/bin/lake (is it executable?); the gate's bare lake clean would delete every package's build"

heald_stage || fail "proofs/heald"
echo "proofs: done in $(( $(date +%s) - started )) seconds"
