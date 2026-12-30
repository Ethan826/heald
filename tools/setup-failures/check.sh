#!/bin/sh
set -eu
unset CDPATH

fail() { printf 'setup failures: FAIL: %s\n' "$*" >&2; exit 1; }

directory=$(dirname "$0") || fail "cannot locate check.sh"
cd "$directory/../.." || fail "cannot enter the repository"
repo=$(pwd -P) || fail "cannot resolve the repository"
scratch=${TMPDIR:-/tmp}
work=$(mktemp -d "$scratch/heald-setup.XXXXXX") ||
  fail "cannot create the work directory"
trap 'rm -rf "${work:?}"' EXIT
physical_work=$(cd "$work" && pwd -P) || fail "cannot resolve the work directory"
work=$physical_work

cases_run="$work/scripts"
: >"$cases_run"
bad=0
miss() { printf 'setup failures: FAIL: %s\n' "$*" >&2; bad=1; }

new_case() {
  label=$1
  sandbox="$work/$label"
  caller="$sandbox/caller"
  elsewhere="$sandbox/elsewhere"
  bin="$sandbox/bin"
  mkdir -p "$caller/proofs/heald" "$elsewhere/proofs/heald" "$bin"
  : >"$caller/keep"
  : >"$elsewhere/keep"
  cp "$repo/tools/setup-failures/stub.sh" "$bin/dirname"
  cp "$repo/tools/setup-failures/stub.sh" "$bin/mktemp"
  cp "$repo/tools/setup-failures/stub.sh" "$bin/rm"
  chmod +x "$bin/dirname" "$bin/mktemp" "$bin/rm"
}

# Record every requested removal without carrying it out. The filesystem
# inventory also detects deletions that did not go through the stand-in.
run_case() {
  script=$1 expected_status=$2 expected_last=$3 expected_paths=$4
  shift 4
  printf '%s\n' "$script" >>"$cases_run"
  find "$sandbox" -type f -print >"$work/before"
  : >"$work/removals"
  status=0
  (
    cd "$caller" || exit 125
    export PATH="$bin:$PATH" TMPDIR="$sandbox" CDPATH="$case_cdpath"
    export SETUP_FAULT="$fault" SETUP_REMOVALS="$work/removals"
    "$@"
  ) >"$work/output" 2>&1 || status=$?
  last=$(tail -n 1 "$work/output")
  paths=$(cat "$work/removals")
  if [ "$status" -ne "$expected_status" ] ||
    [ "$last" != "$expected_last" ] || [ "$paths" != "$expected_paths" ]; then
    miss "$label: exit $status, last line [$last], paths [$paths]; wanted exit $expected_status, last line [$expected_last], paths [$expected_paths]"
  fi
  while IFS= read -r path; do
    [ -f "$path" ] || miss "$label: sandbox file disappeared: $path"
  done <"$work/before"
}

proof_cases() {
  name=$1
  for scenario in dirname cd wrong-folder cdpath; do
    new_case "$name-$scenario"
    cp "$repo/proofs/$name" "$caller/proofs/$name"
    cp "$repo/proofs/$name" "$elsewhere/proofs/$name"
    : >"$caller/proofs/heald/lean-toolchain"
    : >"$elsewhere/proofs/heald/lean-toolchain"
    mkdir -p "$caller/.tmp" "$caller/proofs/.tmp" "$elsewhere/proofs/.tmp"
    : >"$caller/.tmp/keep"
    : >"$caller/proofs/.tmp/keep"
    : >"$elsewhere/proofs/.tmp/keep"
    printf '%s\n' '{"name":"heald-parser"}' >"$elsewhere/package.json"
    package=heald-parser
    case_cdpath=
    expected_paths=
    fault=$scenario
    case "$scenario" in
      dirname) message="cannot locate $name" ;;
      cd) message="cannot enter the proofs directory" ;;
      wrong-folder)
        package=another-project
        message="expected $name in heald-parser's proofs directory" ;;
      cdpath)
        case_cdpath=$elsewhere
        expected_paths="$caller/proofs/.tmp"
        message="cannot clear proofs/.tmp" ;;
    esac
    printf '{"name":"%s"}\n' "$package" >"$caller/package.json"
    run_case "proofs/$name" 1 "proofs: FAIL: $message" "$expected_paths" \
      sh "proofs/$name"
  done
}

proof_cases check.sh
proof_cases functions.sh

case_cdpath=
fault=mktemp
new_case differential
cp "$repo/proofs/differential.sh" "$caller/proofs/differential.sh"
cp "$repo/tools/setup-failures/stub.sh" "$bin/lake"
chmod +x "$bin/lake"
run_case proofs/differential.sh 73 \
  "setup probe: mktemp failed for differential.XXXXXX" "" \
  sh proofs/differential.sh

new_case recursion
mkdir -p "$caller/tools/recursion"
cp "$repo/tools/recursion/check.sh" "$caller/tools/recursion/check.sh"
run_case tools/recursion/check.sh 73 \
  "setup probe: mktemp failed for heald-recursion.XXXXXX" "" \
  sh tools/recursion/check.sh

new_case baseline
baseline=.claude/skills/agent-baseline/scripts/baseline.sh
cp "$repo/$baseline" "$caller/baseline.sh"
run_case "$baseline" 73 "setup probe: mktemp failed for baseline.XXXXXX" "" \
  bash baseline.sh check

new_case setup-check
mkdir -p "$caller/tools/setup-failures"
cp "$repo/tools/setup-failures/check.sh" "$caller/tools/setup-failures/check.sh"
run_case tools/setup-failures/check.sh 1 \
  "setup failures: FAIL: cannot create the work directory" "" \
  sh tools/setup-failures/check.sh

new_case axioms
axioms=.claude/skills/proof-dossier/check-axioms.sh
cp "$repo/$axioms" "$caller/check-axioms.sh"
fault=axioms
run_case "$axioms" 1 "FAIL: source directory Heald not found" \
  "$sandbox/allocated" bash check-axioms.sh Heald Axioms.lean report.txt names.txt

new_case tsdoc
tsdoc=tools/tsdoc/cases.ts
cp "$repo/$tsdoc" "$caller/cases.ts"
cp "$repo/tools/setup-failures/tsdoc-gate.fixture.mjs" "$caller/gate.mjs"
fault=tsdoc
run_case "$tsdoc" 1 \
  'FAIL  scan minimum above the count: wanted ["scanned 9 exported declarations, fewer than the minimum 10"], got []' \
  "" bun cases.ts "$caller/gate.mjs" "$caller/fixtures"

new_case tsdoc-mkdtemp
cp "$repo/$tsdoc" "$caller/cases.ts"
cp "$repo/tools/setup-failures/tsdoc-gate.fixture.mjs" "$caller/gate.mjs"
cp "$repo/tools/setup-failures/tsdoc-mkdtemp.fixture.mjs" "$caller/run.mjs"
run_case "$tsdoc" 1 \
  "setup probe: mkdtemp failed for $sandbox/missing/tsdoc-empty-XXXXXX" "" \
  env TMPDIR="$sandbox/missing" bun run.mjs "$caller/gate.mjs" "$caller/fixtures"

scan_cases() {
  new_case scan
  mkdir -p "$caller/tools"
  : >"$work/probe-paths"
  : >"$work/probe-expected"
  number=0
  while IFS='|' read -r outcome spelling; do
    number=$((number + 1))
    path="tools/probe-$number"
    printf '%s\n' "$spelling" >"$caller/$path"
    printf '%s\0' "$path" >>"$work/probe-paths"
    if [ "$outcome" = report ]; then
      printf '%s\n' "$path" >>"$work/probe-expected"
    fi
  done <<'EOF'
report|rm -rf a
report|rm -fr a
report|rm --recursive a
report|rm -f a -r
report|rm $X
report|rm -f a; rm -rf b
report|find -delete
report|git clean
report|rmSync
report|rmtree
report|await rm(p, { recursive: true })
report|fs.promises.rm(p, { recursive: true })
report|"rm" -rf x
report|rmdir x
report|fs.rmdirSync(p, { recursive: true })
report|git -C x clean -fdx
report|rimraf x
report|subprocess.run(['rm', '-rf', p])
report|execFileSync("rm", ["-rf", p])
report|spawn('rm', ['-rf', p])
report|execFileSync(`rm`, ["-rf", p])
report|x=rm
report|RM=rm; $RM -rf x
report|# This command uses rm -rf.
pass|rm -f a.txt b.txt
pass|rm -f "$TMPDIR/controls-count"
pass|rm -f "$TMPDIR/$1"-*.status
pass|rm a.txt b.txt
pass|warm rm_x
report|execSync("cd x\nrm -rf y")
report|"a;\trm -rf b"
report|"a\rrm -rf b"
report|"a\nrmSync(b)"
pass|"x\nrm a.gz b-init\ny"
EOF
  if ! (cd "$caller" && python3 "$repo/tools/setup-failures/scan.py") \
    <"$work/probe-paths" >"$work/probe-actual"; then
    miss "deletion scan did not run on the spelling probes"
  elif ! diff -u "$work/probe-expected" "$work/probe-actual"; then
    miss "deletion scan reported different spelling probes"
  fi
}

scan_cases

git ls-files --cached --others --exclude-standard -z >"$work/paths" ||
  fail "cannot list repository files"
printf '%s\0' "$baseline" "$axioms" >>"$work/paths"
python3 tools/setup-failures/scan.py <"$work/paths" >"$work/deleters" ||
  fail "cannot scan for folder deletion"
LC_ALL=C sort -u "$cases_run" >"$work/covered"
# The setup check and its helpers share the check.sh setup case.
# Scan them all, then use that case's name for their reports.
awk '
  index($0, "tools/setup-failures/") == 1 { print "tools/setup-failures/check.sh"; next }
  { print }
' "$work/deleters" >"$work/case-paths"
LC_ALL=C sort -u "$work/case-paths" >"$work/scanned"
covered=$(awk 'END { print NR }' "$work/covered")
[ "$covered" -ge 8 ] || miss "expected cases for at least eight scripts"
if ! diff -u "$work/covered" "$work/scanned"; then
  miss "the deletion scan and the setup cases cover different scripts"
fi

if [ "$bad" -ne 0 ]; then exit 1; fi
printf 'setup failures: OK (%s scripts and the deletion spelling probes)\n' \
  "$covered"
