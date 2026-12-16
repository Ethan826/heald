#!/bin/sh
# The controls stage (task T02e, rulings C2 to C5): the kernel controls of
# design 10.8 in proofs/heald/Heald/Examples.lean, pinned by name,
# reachability, axioms, a second kernel check and the digests of their
# statements, proofs/heald/controls.txt.
#
#   sh proofs/controls.sh --stage   the stage, on the build and in the
#                                   TMPDIR it is given; proofs/check.sh runs
#                                   it so, after the functions stage, on the
#                                   gate's clean build, and requires its last
#                                   line.
#
# The stage writes every probe into TMPDIR from the committed sources
# (Heald/Examples.lean, Heald/Analysis.lean, proofs/tools/Commands.lean,
# proofs/tools/Modules.lean, proofs/tools/Functions.lean and
# proofs/tools/Controls.lean, through test/support/controls.ts), after it
# has checked the probes `controls.ts --probes` lists against its own list
# of required probe names, required_probes (review mxq82ic9-gsmi7e F1); then
# elaborates them all with `lake env lean` in proofs/heald through
# proofs/probes.sh, four at a time (task T02g, ruling C1), which returns
# once every one has ended; it reads each probe's exit status from its file
# (a missing or non-numeric one counts as failed), prints every fixture's
# verdict, and only then decides. In order:
#
# 1. controls_list_wiring: the stage given a copy of
#    dossier/controls-required.txt with its first line repeated must fail
#    with readRequired's message for it, before any probe is written. This
#    shows the stage reads the list through T02c's shared reader.
# 2. The real probe imports Heald and runs ruling C2's five checks on
#    Heald.Examples; the statements' texts become $TMPDIR/controls.txt,
#    which must equal proofs/heald/controls.txt byte for byte. The probe
#    also compares with the search over every constant its read of
#    Heald.Examples, from the module's own data, by module and name, and
#    the very list checks 1 and 2 judged, by name (task T02g, ruling C2;
#    owner ruling R13). The stage fails unless the real probe's log holds
#    the line that comparison prints when it passes, `modules: OK:
#    controls: ` (proofs/compared.sh, owner ruling R18). changed_digit:
#    the same comparison, given an expected copy with one hex digit changed
#    in R6's line, must fail naming R6; the unchanged copy passes.
# 3. The focused fixtures: copies of Heald/Examples.lean with one edit,
#    each running one check alone, with the unchanged copy as each check's
#    twin. deleted, renamed, extra_theorem and extra_tool_namespace, a
#    theorem HealdFunctions.Stray in the source (names); unreached,
#    unreached_outside and unreached_tool_namespace, a def
#    HealdControls.strayHelper in the source (reachability; the tools'
#    own constants are told apart by origin, through the snapshot each
#    focused probe takes before the tools); native (axioms); kernel, R6's type
#    with R7's value (kernel); vacuous, weakened, reversed and projection
#    (statements), each of which must change exactly R6's digest against
#    the unchanged copy, whose digests must equal the regenerated
#    controls.txt. A fixture that changes R6's statement, or what it means,
#    proves its own proposition, never with R6's proof.
# 4. m6 and m47: a copy of Heald/Analysis.lean with the defect M6 or M47
#    of design 15.3, followed by the blocks of Examples.lean that R6 and R7
#    need, must fail by `decide` inside R6 or R7; m_twin, the copy without
#    a defect, elaborates.
#
# Every edit of a fixture and every span an m6 or m47 error must fall in
# comes from Lean's own parser (coordinator ruling R13): before any probe
# is written, the stage parses the committed Examples.lean with the
# parsing code of proofs/tools/Commands.lean, then five variants made from
# it whose R6 proof differs (a column-0 line comment between `by` and an
# indented `decide`, a column-0 block comment there, `apply Eq.symm` then
# `decide`, `:=` then `by` in column 0 on the next line, and `by rfl`),
# then the task's appendix and the pin cases made from it. spans: each
# fixture that replaces R6's proof, and each m6, m47 or m_twin copy, must
# be the same from every variant as from the committed file; the m6, m47
# and m_twin copies prove each theorem with their own `by decide`. The
# fixtures that keep R6's proof also run, as symm_<name>, on the `apply
# Eq.symm` variant, and m6 also runs, as m6_line_comment, m6_block_comment
# and m6_rfl, on the two comment variants and the `by rfl` one.
#
# pin (owner ruling R1, coordinator rulings R10 and R16): by Lean's spans,
# the committed file and each variant hold the appendix's header and
# commands byte for byte, each theorem up to its value's `:=`; each pin
# case, the appendix with an edit, pins the same (a twin, such as a proof
# with `by` in column 0) or differs (a must-fail case, such as R6's
# statement with one space added).
set -u
cd "$(dirname "$0")"

fail() { echo "proofs: FAIL: $*" >&2; exit 1; }

# cts <args>: test/support/controls.ts, run from the repository root.
cts() { (cd .. && bun test/support/controls.ts "$@"); }

committed_list="proofs/heald/dossier/controls-required.txt"
ok_line() { echo "proofs: controls OK: $1 controls, by name, reachability, axioms, kernel and statement digest"; }

# compare_controls <expected> <actual>: the comparison of controls.txt, as
# the real run calls it and as changed_digit calls it.
compare_controls() { cts --compare "$1" "$2"; }

# parse_round <n>: writes the probe that parses round <n>'s sources with the
# parsing code of proofs/tools/Commands.lean, and runs it in proofs/heald.
parse_round() {
  cts --parse-probe "$1" "$TMPDIR" >"$TMPDIR/controls-parse-$1.lean" ||
    { echo "proofs: FAIL: the parse probe of round $1 was not written" >&2; return 1; }
  if ! (cd heald && lake env lean "$TMPDIR/controls-parse-$1.lean") >"$TMPDIR/controls-parse-$1.log" 2>&1; then
    cat "$TMPDIR/controls-parse-$1.log" >&2
    echo "proofs: FAIL: Lean could not parse the sources of round $1" >&2
    return 1
  fi
}

# The probes the stage must run, written here apart from `controls.ts
# --probes` (review mxq82ic9-gsmi7e F1): the stage schedules the probes
# `--probes` prints and judges the verdicts of those it scheduled, so a row
# that list dropped would never be judged. The real probe; the focused
# fixtures; those of them that keep R6's proof, on the `symm` variant; the
# m6, m47 and m_twin copies.
required_probes="real
names_twin deleted renamed extra_theorem extra_tool_namespace
reachability_twin unreached unreached_outside unreached_tool_namespace
axioms_twin native kernel_twin kernel statements_twin vacuous weakened
reversed projection
symm_names_twin symm_renamed symm_extra_theorem symm_extra_tool_namespace
symm_reachability_twin symm_unreached symm_unreached_outside
symm_unreached_tool_namespace symm_axioms_twin symm_kernel_twin symm_kernel
symm_statements_twin
m_twin m6 m6_line_comment m6_block_comment m6_rfl m47"

# check_probe_names <probes>: fails, before any probe is written, naming
# each required probe <probes> does not list, each name it lists that is
# not required, and each name it lists more than once.
check_probe_names() {
  listed=$(printf '%s\n' "$1" | awk 'NF { print $1 }')
  wrong=0
  for want in $required_probes; do
    printf '%s\n' "$listed" | grep -qxF "$want" ||
      { echo "proofs: FAIL: the controls probe $want is required, but controls.ts --probes does not list it" >&2; wrong=1; }
  done
  for got in $listed; do
    case " $(echo $required_probes) " in
      *" $got "*) ;;
      *) echo "proofs: FAIL: controls.ts --probes lists $got, which is not a required controls probe" >&2; wrong=1 ;;
    esac
  done
  for twice in $(printf '%s\n' "$listed" | sort | uniq -d); do
    echo "proofs: FAIL: controls.ts --probes lists $twice more than once" >&2
    wrong=1
  done
  [ $wrong = 0 ]
}

# stage <list>: the stage, with <list> as the required list of controls.
stage() {
  list=$1
  bad=0
  pass() { echo "controls: PASS: $*"; }
  miss() { echo "controls: FAIL: $*" >&2; bad=1; }
  names=$(cts --required "$list") || { echo "controls: FAIL: the required list of controls cannot be read" >&2; return 1; }
  count=$(printf '%s\n' "$names" | grep -c .)

  # Lean's parse of each source of Examples.lean (coordinator ruling R13):
  # round 1 the committed copy; then the variants, made from it and its
  # parse; round 2 the variants. Every fixture edit and error span below
  # comes from these parses.
  sources=$(cts --sources 2) && [ -n "$sources" ] || { echo "proofs: FAIL: the controls sources could not be listed" >&2; return 1; }
  pin_sources=$(cts --sources 3) && [ -n "$pin_sources" ] || { echo "proofs: FAIL: the pin sources could not be listed" >&2; return 1; }
  cts --source committed "$TMPDIR" >"$TMPDIR/controls-source-committed.lean" ||
    { echo "proofs: FAIL: the committed source was not written" >&2; return 1; }
  parse_round 1 || return 1
  for source in $sources $pin_sources; do
    cts --source "$source" "$TMPDIR" >"$TMPDIR/controls-source-$source.lean" ||
      { echo "proofs: FAIL: the $source source was not written" >&2; return 1; }
  done
  parse_round 2 || return 1
  parse_round 3 || return 1
  if cts --spans "$TMPDIR" 2>"$TMPDIR/controls-spans.err"; then
    pass "spans (each fixture that replaces R6's proof, and each m6, m47 or m_twin copy, is the same from the committed file and from each of: $(echo $sources))"
  else
    cat "$TMPDIR/controls-spans.err" >&2
    miss "spans"
  fi
  # The statement pin (owner ruling R1, coordinator rulings R10 and R16),
  # from Lean's spans of the committed file, the variants, the appendix and
  # each pin case.
  if ! cts --pin "$TMPDIR" 2>"$TMPDIR/controls-pin.err"; then
    cat "$TMPDIR/controls-pin.err" >&2
    miss "pin"
  fi

  probes=$(cts --probes) || { echo "proofs: FAIL: the controls probes could not be listed" >&2; return 1; }
  check_probe_names "$probes" || return 1

  # Write every probe before any starts.
  while read -r name file root; do
    { mkdir -p "$(dirname "$TMPDIR/$file")" && cts --probe "$name" "$TMPDIR" "$list" >"$TMPDIR/$file"; } ||
      { echo "proofs: FAIL: the $name controls probe was not written" >&2; return 1; }
  done <<EOF
$probes
EOF

  # Elaborate them all, four at a time (task T02g, ruling C1); probes.sh
  # returns once every one has ended. It first removes every stale
  # controls-*.status, so a probe it never ran has no status.
  ran=0
  sh probes.sh controls <<EOF || ran=$?
$probes
EOF
  [ "$ran" -eq 0 ] || miss "proofs/probes.sh failed (exit $ran) on the controls probes"
  # Each probe's recorded exit status, in the list's order, or `none` when
  # its status file is missing or holds anything but a number; `none`
  # counts as failed.
  statuses=""
  while read -r name file root; do
    status=$(cat "$TMPDIR/controls-$name.status" 2>/dev/null) || status=none
    case $status in "" | *[!0-9]*) status=none ;; esac
    [ "$status" != none ] || miss "the $name probe has no exit status; it counts as failed"
    statuses="$statuses $name=$status"
  done <<EOF
$probes
EOF

  # 2: the real probe, regenerated and compared.
  real=1
  for entry in $statuses; do
    case $entry in real=0) real=0 ;; esac
  done
  if [ $real = 0 ] && cts --render "$TMPDIR/controls-real.json" "$list" >"$TMPDIR/controls.txt"; then
    grep '^controls: OK' "$TMPDIR/controls-real.log"
    if compare_controls proofs/heald/controls.txt "$TMPDIR/controls.txt"; then
      pass "the regenerated controls.txt equals proofs/heald/controls.txt byte for byte"
    else
      miss "the regenerated controls.txt differs from proofs/heald/controls.txt"
    fi
    if cts --digit-fixture "$TMPDIR/controls.txt" >"$TMPDIR/controls-digit.txt" && ! cmp -s "$TMPDIR/controls.txt" "$TMPDIR/controls-digit.txt"; then
      if compare_controls "$TMPDIR/controls-digit.txt" "$TMPDIR/controls.txt" 2>"$TMPDIR/controls-digit.err"; then
        miss "changed_digit: the comparison passed a copy with one hex digit changed"
      elif grep -q "the digest of Heald.Examples.R6_leftRecursion changed" "$TMPDIR/controls-digit.err"; then
        pass "changed_digit (fails naming Heald.Examples.R6_leftRecursion)"
      else
        cat "$TMPDIR/controls-digit.err" >&2
        miss "changed_digit failed for another reason"
      fi
    else
      miss "changed_digit: the fixture was not written"
    fi
    if cat "$TMPDIR/controls.txt" >"$TMPDIR/controls-copy.txt" && compare_controls "$TMPDIR/controls-copy.txt" "$TMPDIR/controls.txt"; then
      pass "changed_digit's twin, the unchanged copy"
    else
      miss "changed_digit's twin: the comparison failed an unchanged copy"
    fi
  else
    cat "$TMPDIR/controls-real.log" >&2
    miss "the five checks failed on Heald.Examples, or their texts could not be rendered"
  fi
  # The comparison with the search ran (owner ruling R18): the real probe's
  # log holds the line it prints when it passes. A failed real probe's log
  # was shown above.
  if ! sh compared.sh controls "$TMPDIR/controls-real.log"; then
    [ $real != 0 ] || cat "$TMPDIR/controls-real.log" >&2
    miss "real: the controls comparison with the search did not run: the real probe's log has no line 'modules: OK: controls: '"
  fi

  # 3 and 4: every fixture's verdict.
  for entry in $statuses; do
    name=${entry%%=*}
    status=${entry#*=}
    [ "$name" = real ] && continue
    if cts --verdict "$name" "$status" "$TMPDIR" "$list" 2>"$TMPDIR/controls-$name.verdict"; then
      pass "$name"
    else
      cat "$TMPDIR/controls-$name.verdict" >&2
      cat "$TMPDIR/controls-$name.log" >&2
      miss "$name"
    fi
  done

  [ $bad = 0 ] && echo "$count" >"$TMPDIR/controls-count"
  [ $bad = 0 ]
}

case ${1:-} in
  --stage)
    [ -n "${TMPDIR:-}" ] && [ -d "$TMPDIR" ] || fail "controls.sh --stage needs TMPDIR, an existing directory"
    # 1: controls_list_wiring, before the stage proper; its verdict is
    # printed now and decided with the others at the end.
    wiring=0
    if ! cts --repeat-fixture "$committed_list" >"$TMPDIR/controls-required-repeated.txt"; then
      echo "controls: FAIL: controls_list_wiring: the fixture was not written" >&2
      wiring=1
    elif (stage "$TMPDIR/controls-required-repeated.txt") >"$TMPDIR/controls-wiring.log" 2>&1; then
      cat "$TMPDIR/controls-wiring.log" >&2
      echo "controls: FAIL: controls_list_wiring: the stage passed a list with a repeated line" >&2
      wiring=1
    elif grep -qF "dossier/controls-required.txt: line 2 repeats line 1: $(head -n 1 "../$committed_list")" "$TMPDIR/controls-wiring.log"; then
      echo "controls: PASS: controls_list_wiring (a repeated line fails with readRequired's message)"
    else
      cat "$TMPDIR/controls-wiring.log" >&2
      echo "controls: FAIL: controls_list_wiring failed for another reason" >&2
      wiring=1
    fi
    rm -f "$TMPDIR/controls-count"
    staged=0
    stage "$committed_list" || staged=1
    if [ $wiring != 0 ] || [ $staged != 0 ] || [ ! -s "$TMPDIR/controls-count" ]; then
      fail "the controls stage"
    fi
    ok_line "$(cat "$TMPDIR/controls-count")"
    ;;
  *) fail "usage: sh proofs/controls.sh --stage" ;;
esac
