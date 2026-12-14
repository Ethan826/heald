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
# Then it checks heald's own proof project, proofs/heald (task T02a):
#
# 1. The build step bites: with a stand-in for `lake` first on PATH, a
#    build that exits 0 but prints Lean's "declaration uses 'sorry'"
#    warning fails, and so does a build that exits nonzero and prints
#    nothing. Each fails with its own message, before the closure check,
#    and neither prints SKIP.
# 2. The closure generator's inventory bites: a run that leaves out one
#    theorem's pair fails, naming that theorem, before Lean runs.
# 3. `lake build` in proofs/heald. Never `lake clean` there: a bare
#    `lake clean` deletes every package's build, Mathlib's included
#    (design 11.4). The build fails on an error, and on any
#    "declaration uses 'sorry'" in its output.
# 4. The command check (T02a, ruling R10): Lean's own parser decides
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
#    kind, order and text. First two fixtures must fail, each naming the
#    kind Lean gives its command: a syntax-change entry that appends
#    `unif_hint` (a Lean command) to Grammar.lookup, and one that appends
#    `notation3` (a Mathlib command), each applied in a copy of
#    Heald/Grammar.lean. The repository's own entries are the passing twin.
# 5. The closure check (T02a, ruling C5): test/support/closure.ts writes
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
# Bootstrap exception, to be removed by T02b: the axioms gate on
# proofs/heald (its clean build, axioms report and theorem inventory) does
# not run yet, and the script says so with SKIP. A build failure never
# prints SKIP.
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

# heald_stage: everything this script runs on proofs/heald, in order.
heald_stage() {
  if ! (cd heald && lake build) >"$TMPDIR/build.log" 2>&1; then
    cat "$TMPDIR/build.log" >&2
    echo "proofs: FAIL: $build_failed" >&2
    return 1
  fi
  if grep -q "declaration uses 'sorry'" "$TMPDIR/build.log"; then
    cat "$TMPDIR/build.log" >&2
    echo "proofs: FAIL: $build_sorry" >&2
    return 1
  fi
  echo "proofs: proofs/heald builds, and no declaration uses sorry"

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

  echo "proofs: SKIP the axioms gate on proofs/heald until T02b (bootstrap exception)"
}

# stand_in <name> <exit status> <output>: a stand-in for lake, first on PATH.
stand_in() {
  mkdir -p "$TMPDIR/$1"
  printf '#!/bin/sh\nprintf "%%s" "%s"\nexit %s\n' "$3" "$2" >"$TMPDIR/$1/lake"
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

stand_in lake-sorry 0 "warning: Heald/Spec.lean:1:0: declaration uses 'sorry'\n"
stand_in lake-broken 1 ""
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

heald_stage || fail "proofs/heald"
echo "proofs: done in $(( $(date +%s) - started )) seconds"
