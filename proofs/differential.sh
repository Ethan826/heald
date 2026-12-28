#!/bin/sh
# On the build left by check.sh, or on an incremental build when run alone.
set -eu
cd "$(dirname "$0")/.."
started=$(date +%s)

fail() { echo "differential: FAIL: $*" >&2; exit 1; }
generate() { bun test/differential/generate.ts "$@"; }
compare() { bun test/differential/compare.ts "$@"; }
close_lanes() { bun test/differential/close.ts "$@"; }
runner_lake() { (cd proofs/heald && lake "$@"); }

runner=proofs/heald/.lake/build/bin/heald-runner
fixtures=test/differential/fixtures

compare_runner() {
  family=$1 from=$2 to=$3 prefix=$4
  generate "$family" "$from" "$to" >"$prefix.cases" || return 1
  status=0
  "$runner" <"$prefix.cases" >"$prefix.results" 2>"$prefix.err" || status=$?
  cat "$prefix.err"
  compare "$family" "$from" "$to" "$prefix.results" "$status" >"$prefix.receipts"
}

stand_in() {
  name=$1 from=$2 to=$3 output=$4 exit_status=$5
  captured=0
  sh "$work/stand-in.sh" "$output" "$exit_status" >"$work/$name.results" || captured=$?
  compare fixture "$from" "$to" "$work/$name.results" "$captured" >"$work/$name.receipts"
}

must_fail() {
  fixture_name=$1 message=$2
  shift 2
  if "$@" >"$work/$fixture_name.log" 2>&1; then
    fail "$fixture_name passed"
  fi
  if ! grep -qF "$message" "$work/$fixture_name.log"; then
    cat "$work/$fixture_name.log" >&2
    fail "$fixture_name failed with a different message"
  fi
  echo "differential: PASS: $fixture_name ($message)"
}

comparison_fixtures() {
  cat >"$work/stand-in.sh" <<'EOF'
#!/bin/sh
cat "$1" || exit 2
exit "$2"
EOF
  original="$fixtures/results.jsonl"
  sed '1s/"tail"/"Tail"/' "$original" >"$work/changed"
  sed '1s/"first":\["a"\]/"first":["b"]/' "$original" >"$work/changed-first"
  { sed -n '2p' "$original"; sed -n '1p;3,$p' "$original"; } >"$work/swapped"
  sed '1s/^{/{ /' "$original" >"$work/spelling"
  { printf 'bad JSON\n'; tail -n +2 "$original"; } >"$work/malformed"
  head -n 12 "$original" >"$work/short"
  sed '2d' "$original" >"$work/dropped"
  awk 'NR<13 { print; next } { printf "%s", $0 }' "$original" >"$work/unframed"
  { cat "$original"; head -n 1 "$original"; } >"$work/long"
  { printf '\n'; tail -n +2 "$original"; } >"$work/empty"

  must_fail one-byte 'line differs at field $.id' stand_in changed-line 0 13 "$work/changed" 0
  must_fail row-field 'line differs at field $.nodes[0].first[0]' stand_in changed-first-line 0 13 "$work/changed-first" 0
  must_fail exchanged 'line differs at field $.id' stand_in swapped-lines 0 13 "$work/swapped" 0
  must_fail spelling 'line differs at index 1' stand_in spelling-line 0 13 "$work/spelling" 0
  must_fail malformed 'line differs at index 0' stand_in malformed-line 0 13 "$work/malformed" 0
  must_fail short 'too few lines' stand_in short-lines 0 13 "$work/short" 0
  must_fail dropped 'too few lines' stand_in dropped-lines 0 13 "$work/dropped" 0
  must_fail unframed 'too few lines' stand_in unframed-lines 0 13 "$work/unframed" 0
  must_fail long 'too many lines' stand_in long-lines 0 13 "$work/long" 0
  must_fail empty 'empty line' stand_in empty-line 0 13 "$work/empty" 0
  must_fail status 'runner exited with status 1' stand_in status-line 0 13 "$original" 1

  head -n 5 "$original" >"$work/first"
  tail -n +7 "$original" >"$work/gap"
  tail -n +5 "$original" >"$work/repeat"
  stand_in first-lane 0 5 "$work/first" 0
  stand_in gap-lane 6 13 "$work/gap" 0
  stand_in repeat-lane 4 13 "$work/repeat" 0
  must_fail lane-gap 'fixture ids differ at index 5' close_lanes fixture \
    "$work/first-lane.receipts" "$work/gap-lane.receipts"
  must_fail lane-repeat 'fixture ids differ at index 5' close_lanes fixture \
    "$work/first-lane.receipts" "$work/repeat-lane.receipts"

  stand_in unchanged-lines 0 13 "$original" 0
  close_lanes fixture "$work/unchanged-lines.receipts"
  echo "differential: PASS: unchanged lines"
}

reader_refusal() {
  reader_name=$1 expected=$2
  code=0
  "$runner" >"$work/reader.out" 2>"$work/reader.err" || code=$?
  if [ "$code" -ne 1 ] || [ -s "$work/reader.out" ] ||
    ! grep -qFx "line 1, step $expected" "$work/reader.err"; then
    cat "$work/reader.err" >&2
    fail "reader $reader_name: expected exit 1, no output and line 1, step $expected"
  fi
  echo "differential: PASS: reader $reader_name ($(cat "$work/reader.err"))"
}

reader_case() {
  printf '%s\n' "$3" | reader_refusal "$1" "$2"
}

expression_case() {
  reader_case "$1" "$2" "{\"id\":\"reader\",\"kinds\":[\"a\"],\"grammar\":{\"owner\":0,\"rules\":[[\"S\",$3]],\"start\":\"S\"}}"
}

reader_boundary() {
  # There are five containers before the first value in the rule body.
  awk 'BEGIN {
    printf "{\"id\":\"boundary\",\"kinds\":[],\"grammar\":{\"owner\":0,\"rules\":[[\"S\",{\"pure\":"
    for (i=0;i<195;i++) printf "[null,"
    printf "9007199254740991"
    for (i=0;i<195;i++) printf "]"
    print "}]],\"start\":\"S\"}}"
  }' | "$runner" >"$work/boundary-result"
  printf '%s\n' '{"id":"boundary","check":"ok","nodes":[{"id":["S",[]],"nullable":true,"productive":true,"reachable":true,"first":[],"follow":[null],"items":[],"empty":"unit"}],"cycles":[]}' >"$work/boundary-expected"
  cmp -s "$work/boundary-result" "$work/boundary-expected" ||
    fail "reader refused or changed the depth-200 case with the largest safe integer"
  echo "differential: PASS: reader depth 200 and largest safe integer"
}

reader_fixtures() {
  printf '\377\n' | reader_refusal utf8 '1: invalid UTF-8'
  printf '%s' '{}' | reader_refusal lf '1: missing LF'
  printf '\n' | reader_refusal empty '1: empty line'
  awk 'BEGIN { for (i=0;i<201;i++) printf "["; for (i=0;i<201;i++) printf "]"; print "" }' |
    reader_refusal depth '2: nesting exceeds 200'
  reader_boundary
  reader_case json '3: offset 1: unexpected end of input' '{'
  reader_case missing '3: wrong field count' '{"id":"r","kinds":[]}'
  reader_case extra '3: wrong field count' '{"id":"r","kinds":[],"grammar":{"owner":0,"rules":[],"start":"S","extra":0}}'
  reader_case kind '3: unknown kind' '{"id":"r","kinds":["e"],"grammar":{"owner":0,"rules":[],"start":"S"}}'
  reader_case duplicate-kind '3: repeated kind' '{"id":"r","kinds":["a","a"],"grammar":{"owner":0,"rules":[],"start":"S"}}'
  reader_case grammar-owner '3: grammar owner is outside 0' '{"id":"r","kinds":[],"grammar":{"owner":1,"rules":[],"start":"S"}}'
  expression_case reference-owner '3: reference owner is outside 0 and 1' '{"ref":[2,"S"]}'
  expression_case tuple '3: unknown or malformed expression' '{"ref":[0,"S",0]}'
  expression_case variant '3: unknown or malformed expression' '{"unknown":null}'
  expression_case member '3: kind is absent from the alphabet' '{"term":["b"]}'
  expression_case token-member '3: kind is absent from the alphabet' '{"pure":{"tok":["b",0]}}'
  expression_case number '3: natural exceeds the safe integer limit' '{"pure":9007199254740992}'
  expression_case negative '3: expected a nonnegative integer' '{"pure":-1}'
  expression_case fraction '3: expected an integer' '{"pure":0.5}'
  expression_case decimal '4: noncanonical case' '{"pure":1.0}'
  expression_case exponent '4: noncanonical case' '{"pure":1e0}'
  expression_case signed-zero '4: noncanonical case' '{"pure":-0}'
  expression_case surrogate '4: noncanonical case' '{"pure":{"tag":["\ud800",null]}}'
  expression_case low-surrogate '4: noncanonical case' '{"pure":{"tag":["\udc00",null]}}'
  expression_case escaped-solidus '4: noncanonical case' '{"label":["\/",{"pure":null}]}'
  expression_case repeated-class '4: noncanonical case' '{"term":["a","a"]}'
  reader_case repeated-key '4: noncanonical case' '{"id":"x","id":"r","kinds":[],"grammar":{"owner":0,"rules":[],"start":"S"}}'
  reader_case order '4: noncanonical case' '{"kinds":[],"id":"r","grammar":{"owner":0,"rules":[],"start":"S"}}'
  good=$(head -n 1 "$fixtures/cases.jsonl")
  reader_case space '4: noncanonical case' " $good"
  printf '%s\r\n' "$good" | reader_refusal cr '4: noncanonical case'
  code=0
  printf '%s\n%s\n%s\n' "$good" " $good" "$good" |
    "$runner" >"$work/reader.out" 2>"$work/reader.err" || code=$?
  head -n 1 "$fixtures/results.jsonl" >"$work/first-result"
  if [ "$code" -ne 1 ] ||
    ! cmp -s "$work/reader.out" "$work/first-result" ||
    ! grep -qFx 'line 2, step 4: noncanonical case' "$work/reader.err"; then
    cat "$work/reader.err" >&2
    fail "reader good-bad-good: expected only the first result, line 2 and exit 1"
  fi
  echo "differential: PASS: reader good-bad-good (line 2, step 4: noncanonical case)"
}

kernel_controls() {
  cmp -s proofs/heald/Runner/Kernel.lean "$fixtures/kernel.txt" ||
    fail "Runner/Kernel.lean differs from the approved text"
  bun test/differential/kernel.ts --probe >"$work/KernelAxioms.lean"
  if ! runner_lake build +Runner.Kernel >"$work/kernel-build.log" 2>&1; then
    cat "$work/kernel-build.log" >&2
    fail "kernel did not build"
  fi
  if ! runner_lake env lean "$work/KernelAxioms.lean" >"$work/kernel.log" 2>&1; then
    cat "$work/kernel.log" >&2
    fail "kernel axioms probe did not elaborate"
  fi
  bun test/differential/kernel.ts --report "$work/kernel.log"
}

lanes() {
  # Each worker writes independent results and receipts. The xargs exit
  # status includes every worker, and logs are read only once they all end.
  ran=0
  xargs -n 7 -P 4 sh proofs/differential.sh --lane "$work" <<'EOF' || ran=$?
0 0 42128 0 500 0 2626
1 42128 84256 500 1000 2626 5252
2 84256 126384 1000 1500 5252 7878
3 126384 168510 1500 2000 7878 10504
EOF
  for lane in 0 1 2 3; do
    cat "$work/lane-$lane.log"
  done
  [ "$ran" -eq 0 ] || fail "at least one lane failed"
  for family in E R D; do
    close_lanes "$family" "$work/$family-0.receipts" "$work/$family-1.receipts" \
      "$work/$family-2.receipts" "$work/$family-3.receipts"
  done
}

stage() {
  comparison_fixtures
  if ! runner_lake build heald-runner >"$work/runner-build.log" 2>&1; then
    cat "$work/runner-build.log" >&2
    fail "lake build heald-runner"
  fi
  reader_fixtures
  kernel_controls
  compare_runner fixture 0 13 "$work/fixture"
  close_lanes fixture "$work/fixture.receipts"
  compare_runner escape 0 1 "$work/escape"
  echo "differential: PASS: every canonical string escape"
  compare_runner deep 0 1 "$work/deep"
  echo "differential: PASS: 300-rule result"
  lanes
  echo "differential: done in $(( $(date +%s) - started )) seconds"
}

case ${1:-} in
  --lane)
    work=$2 lane=$3
    {
      compare_runner E "$4" "$5" "$work/E-$lane" &&
        compare_runner R "$6" "$7" "$work/R-$lane" &&
        compare_runner D "$8" "$9" "$work/D-$lane"
    } >"$work/lane-$lane.log" 2>&1
    ;;
  --stage)
    [ -n "${TMPDIR:-}" ] && [ -d "$TMPDIR" ] || fail "--stage needs an existing TMPDIR"
    parent=$(cd "$TMPDIR" && pwd)
    work=$(mktemp -d "$parent/differential.XXXXXX")
    stage
    ;;
  "")
    mkdir -p proofs/.tmp
    work=$(mktemp -d "$PWD/proofs/.tmp/differential.XXXXXX")
    trap 'rm -rf "$work"' EXIT
    if ! runner_lake build >"$work/build.log" 2>&1; then
      cat "$work/build.log" >&2
      fail "lake build in proofs/heald"
    fi
    stage
    ;;
  *) fail "usage: sh proofs/differential.sh [--stage]" ;;
esac
