#!/bin/sh
# The functions stage (task T02c, rulings C1 to C6): the inventory of
# heald's executable definitions with digests, proofs/heald/functions.txt
# (design 11.2), and the fixtures that show its checks bite.
#
#   sh proofs/functions.sh --stage   the stage alone, on the build and in
#                                    the TMPDIR it is given; proofs/check.sh
#                                    runs it so, after the identity stage,
#                                    on the gate's clean build.
#   sh proofs/functions.sh           (bun run proofs:functions) runs
#                                    `lake build` in proofs/heald, which
#                                    settles and never cleans, fails unless
#                                    Heald.olean exists, makes its own
#                                    proofs/.tmp, runs the stage, and
#                                    removes proofs/.tmp. It exists for the
#                                    mutant runs of ruling C7 and never
#                                    cleans or deletes a build.
#
# The stage writes every probe into TMPDIR from the committed sources (the
# Lean tool proofs/tools/Functions.lean, the cases file
# proofs/tools/FunctionsCases.lean, copies of Heald/Analysis.lean and
# Heald/Grammar.lean with the edits of test/support/functions.ts), then
# elaborates them all with `lake env lean` in proofs/heald through
# proofs/probes.sh, four at a time (task T02g, ruling C1), which returns
# once every one has ended; it reads each probe's exit status from its file
# (a missing or non-numeric one counts as failed), prints every fixture's
# verdict, and only then decides. In order:
#
# 1. Inventory: a probe that imports Heald runs ruling C1's checks against
#    dossier/functions-required.txt, then writes the 65 entries' texts, and
#    compares with the search over every constant its read of the Heald
#    modules, from each module's own data, by module and name, and the very
#    list its checks judged, by name (task T02g, ruling C2; owner ruling
#    R13). The stage fails unless the inventory's log holds the line that
#    comparison prints when it passes, `modules: OK: functions: `
#    (proofs/compared.sh, owner ruling R18).
# 2. Regeneration and comparison: test/support/functions.ts hashes the
#    texts into $TMPDIR/functions.txt, never the committed path. The stage
#    fails unless it equals proofs/heald/functions.txt byte for byte
#    (naming each entry whose digest changed), unless both files' names are
#    the required list's in order, and if the committed file's SHA-256
#    differs before and after the stage.
# 3. Fixtures (ruling C6). The digest fixtures run only the traversal and
#    serialization, and compare an edited copy with an unchanged copy from
#    the same run, over exactly the entries the copied module declares
#    (Analysis.lean's 41; Grammar.lean's lookup and seval): comment (none
#    of them changes), go_body (exactly shortestCycle), item_reorder
#    (exactly probe 5's nine), seval_body (exactly seval); twin, the unchanged Analysis.lean copy against the
#    committed lines; opaque_helper and partial_helper, which must fail
#    closed naming the helper. The controlled cases: roots, alpha,
#    metadata, framing and framing_fields (through the one function that
#    assembles every text), inductive_order, inductive_fields, and
#    root_true and root_quot (a root outside the Heald modules is its root
#    record alone, and is not refused; the Quot root has its own probe,
#    cases_quot) beside their twin root_heald; root_unknown, a constant
#    root absent from the environment, must fail closed naming it, beside
#    its twin root_true; expr_unknown, an expression root that references
#    the absent constant Heald.Cases.missing, must fail closed naming it,
#    and so must expr_proj_unknown, whose only absent reference is the
#    structure name of a projection on True, beside their twin expr_known,
#    the expression root True, whose text is its root record alone. The
#    inventory fixtures run ruling C1's checks: Heald.eval added,
#    Heald.check removed, Heald.seval._unary added, and an unreached tagged
#    shortestCycle.extra each fail with their own message, beside their
#    twins; a tagged private caseOwner.extra that its tagged entry
#    Heald.Cases.caseOwner reaches fails as no entry's auxiliary, since
#    the prefix is read on its kernel name, beside its twin, the same
#    helper public (private_auxiliary and public_auxiliary); two swapped lines fail the order check, naming both entries;
#    one changed hex digit fails the comparison, naming the entry, and the
#    unchanged copy passes.
# 4. Refusals (task T02f, ruling C1): the one probe cases_refused runs every
#    refusal the serialization can reach, and its twins, each row caught so
#    that none stops the others; test/support/functions.ts compares each
#    row with its expected text, kept apart from the probe, and names every
#    row that differs. Its rows include those of Modules.readProblems (task
#    T02g): a missing pair, an extra pair, a name in the wrong module, a
#    repeated pair, and their twin; and those of Modules.nameProblems (owner
#    ruling R13): a missing name, an extra name, a repeated name, and their
#    twin.
set -u
fail() { echo "proofs: FAIL: $*" >&2; exit 1; }
unset CDPATH
directory=$(dirname "$0") || fail "cannot locate functions.sh"
cd -P "$directory" || fail "cannot enter the proofs directory"
if [ "${PWD##*/}" != proofs ] || [ ! -f functions.sh ] ||
  [ ! -f heald/lean-toolchain ] ||
  ! python3 -c 'import json, sys; sys.exit(json.load(open("../package.json"))["name"] != "heald-parser")' 2>/dev/null; then
  fail "expected functions.sh in heald-parser's proofs directory"
fi
started=$(date +%s)

# fts <args>: test/support/functions.ts, run from the repository root.
fts() { (cd .. && bun test/support/functions.ts "$@"); }

# The message each must-fail probe prints.
functions_message() {
  case $1 in
    inventory_eval_added) echo "functions: the entry Heald.eval has no heald_exec tag" ;;
    inventory_check_removed) echo "functions: Heald.check has the heald_exec tag but is neither an entry nor an auxiliary of one" ;;
    inventory_unary_added) echo "functions: the entry Heald.seval._unary is under another entry's name: Heald.seval is a proper prefix of it" ;;
    unreached_auxiliary) echo "functions: Heald.shortestCycle.extra has the heald_exec tag and is under the entry Heald.shortestCycle, but the traversal from Heald.shortestCycle does not reach it" ;;
    opaque_helper) echo "functions: Heald.roundsExtra is an opaque constant, which the serialization does not handle (ruling C4)" ;;
    partial_helper) echo "functions: Heald.roundsLoop is an opaque constant, which the serialization does not handle (ruling C4)" ;;
    root_unknown) echo "functions: the root Heald.Cases.noSuchConstant is not in the environment (reached while serializing root.unknown)" ;;
    expr_unknown) echo "functions: the constant Heald.Cases.missing is referenced but is not in the environment (reached while serializing expr.unknown)" ;;
    expr_proj_unknown) echo "functions: the constant Heald.Cases.missing is referenced but is not in the environment (reached while serializing expr.proj_unknown)" ;;
    private_auxiliary) echo ".0.Heald.Cases.caseOwner.extra has the heald_exec tag but is neither an entry nor an auxiliary of one" ;;
  esac
}

# The probes that must fail, those that must pass, the digest fixtures and
# the controlled cases.
must_fail="inventory_eval_added inventory_check_removed inventory_unary_added unreached_auxiliary opaque_helper partial_helper root_unknown expr_unknown expr_proj_unknown private_auxiliary"
must_pass="analysis_base grammar_base unreached_twin cases_base cases_edited cases_quot public_auxiliary"
digest_fixtures="comment go_body item_reorder seval_body"
cases="roots alpha metadata framing framing_fields inductive_order inductive_fields root_true root_quot root_heald expr_known"

stage() {
  bad=0
  pass() { echo "functions: PASS: $*"; }
  miss() { echo "functions: FAIL: $*" >&2; bad=1; }
  before=$(fts --sha256 proofs/heald/functions.txt) || { echo "proofs: FAIL: cannot read proofs/heald/functions.txt" >&2; return 1; }
  probes=$(fts --probes) || { echo "proofs: FAIL: the functions probes could not be listed" >&2; return 1; }

  # Write every probe before any starts.
  while read -r name file root; do
    { mkdir -p "$(dirname "$TMPDIR/$file")" && fts --probe "$name" "$TMPDIR" >"$TMPDIR/$file"; } ||
      { echo "proofs: FAIL: the $name functions probe was not written" >&2; return 1; }
  done <<EOF
$probes
EOF

  # Elaborate them all, four at a time (task T02g, ruling C1); probes.sh
  # returns once every one has ended. It first removes every stale
  # functions-*.status, so a probe it never ran has no status.
  ran=0
  sh probes.sh functions <<EOF || ran=$?
$probes
EOF
  [ "$ran" -eq 0 ] || miss "proofs/probes.sh failed (exit $ran) on the functions probes"
  # A probe's recorded exit status, or `none` when its status file is
  # missing or holds anything but a number; `none` counts as failed.
  status_of() {
    recorded=$(cat "$TMPDIR/functions-$1.status" 2>/dev/null) || { echo none; return 0; }
    case $recorded in
      "" | *[!0-9]*) echo none ;;
      *) echo "$recorded" ;;
    esac
  }
  while read -r name file root; do
    [ "$(status_of "$name")" != none ] || miss "the $name probe has no exit status; it counts as failed"
  done <<EOF
$probes
EOF
  log() { cat "$TMPDIR/functions-$1.log" >&2; }

  # 1 and 2: the inventory, regenerated and compared.
  regenerated=0
  if [ "$(status_of inventory)" = 0 ] && fts --render "$TMPDIR/functions-inventory.json" >"$TMPDIR/functions.txt"; then
    regenerated=1
    grep '^functions: inventory OK' "$TMPDIR/functions-inventory.log"
  else
    log inventory
    miss "inventory: ruling C1's checks or the texts of the entries failed on proofs/heald"
  fi
  # The comparison with the search ran (owner ruling R18): the inventory's
  # log holds the line it prints when it passes. A failed inventory's log
  # was shown above.
  if ! sh compared.sh functions "$TMPDIR/functions-inventory.log"; then
    [ "$(status_of inventory)" != 0 ] || log inventory
    miss "inventory: the functions comparison with the search did not run: the inventory probe's log has no line 'modules: OK: functions: '"
  fi
  if fts --order proofs/heald/functions.txt; then pass "order of proofs/heald/functions.txt"; else miss "proofs/heald/functions.txt is not in the order of the required list"; fi
  if [ $regenerated = 1 ]; then
    if fts --order "$TMPDIR/functions.txt"; then pass "order of the regenerated functions.txt"; else miss "the regenerated functions.txt is not in the order of the required list"; fi
    if fts --compare proofs/heald/functions.txt "$TMPDIR/functions.txt"; then
      pass "the regenerated functions.txt equals proofs/heald/functions.txt byte for byte"
    else
      miss "the regenerated functions.txt differs from proofs/heald/functions.txt"
    fi
    # The comparison fixtures: one changed hex digit fails, naming the
    # entry; an unchanged copy passes.
    if fts --digit-fixture "$TMPDIR/functions.txt" >"$TMPDIR/functions-digit.txt" &&
      ! cmp -s "$TMPDIR/functions.txt" "$TMPDIR/functions-digit.txt"; then
      if fts --compare "$TMPDIR/functions-digit.txt" "$TMPDIR/functions.txt" 2>"$TMPDIR/functions-digit.err"; then
        miss "changed_digit: the comparison passed a copy with one hex digit changed"
      elif grep -q "^functions: the digest of Heald.shortestCycle changed: " "$TMPDIR/functions-digit.err"; then
        pass "changed_digit (fails naming Heald.shortestCycle)"
      else
        cat "$TMPDIR/functions-digit.err" >&2
        miss "changed_digit failed for another reason"
      fi
    else
      miss "changed_digit: the fixture was not written"
    fi
    if cat "$TMPDIR/functions.txt" >"$TMPDIR/functions-copy.txt" && fts --compare "$TMPDIR/functions-copy.txt" "$TMPDIR/functions.txt"; then
      pass "unchanged_copy"
    else
      miss "unchanged_copy: the comparison failed an unchanged copy"
    fi
  else
    miss "changed_digit and unchanged_copy: not run, since the inventory failed"
  fi
  # The order fixture: two swapped lines fail, naming both entries.
  if fts --order-fixture proofs/heald/functions.txt >"$TMPDIR/functions-order.txt"; then
    if fts --order "$TMPDIR/functions-order.txt" 2>"$TMPDIR/functions-order.err"; then
      miss "order: two swapped lines passed the order check"
    elif grep -q "line 2 is Heald.lowerAlts; proofs/heald/dossier/functions-required.txt has Heald.lowerExpr there" "$TMPDIR/functions-order.err" &&
      grep -q "line 3 is Heald.lowerExpr; proofs/heald/dossier/functions-required.txt has Heald.lowerAlts there" "$TMPDIR/functions-order.err"; then
      pass "order (fails naming Heald.lowerExpr and Heald.lowerAlts)"
    else
      cat "$TMPDIR/functions-order.err" >&2
      miss "order failed for another reason"
    fi
  else
    miss "order: the fixture was not written"
  fi

  # 3: the fixtures.
  for name in $must_pass; do
    if [ "$(status_of "$name")" = 0 ]; then pass "$name (elaborates)"; else log "$name"; miss "$name did not elaborate"; fi
  done
  for name in $must_fail; do
    if [ "$(status_of "$name")" = 0 ]; then
      log "$name"
      miss "$name passed; its check no longer bites"
    elif [ "$(status_of "$name")" != none ] && grep -qF "$(functions_message "$name")" "$TMPDIR/functions-$name.log"; then
      pass "$name (fails with its own message)"
    else
      log "$name"
      miss "$name failed for another reason"
    fi
  done
  for name in $digest_fixtures; do
    if [ "$(status_of "$name")" != 0 ]; then
      log "$name"
      miss "$name did not elaborate"
    elif fts --diff "$name" "$TMPDIR"; then
      pass "$name (changes exactly its expected entries)"
    else
      miss "$name"
    fi
  done
  if fts --twin "$TMPDIR"; then pass "twin (the unchanged Analysis.lean copy gives the committed digests)"; else miss "twin"; fi
  for name in $cases; do
    if fts --case "$name" "$TMPDIR"; then pass "$name"; else miss "$name"; fi
  done
  # The refusals (task T02f, ruling C1): one probe, every row compared with
  # its expected text, every wrong row named.
  if [ "$(status_of cases_refused)" != 0 ]; then
    log cases_refused
    miss "cases_refused did not elaborate"
  elif fts --refused "$TMPDIR"; then
    pass "cases_refused (each of its rows gives its expected refusal or acceptance)"
  else
    miss "cases_refused: a row does not give its expected text"
  fi

  after=$(fts --sha256 proofs/heald/functions.txt) || { echo "proofs: FAIL: cannot read proofs/heald/functions.txt after the stage" >&2; return 1; }
  if [ "$before" != "$after" ]; then miss "proofs/heald/functions.txt changed during the stage"; fi
  if [ $bad != 0 ]; then
    echo "proofs: FAIL: the functions stage" >&2
    return 1
  fi
  echo "proofs: functions OK: functions.txt regenerated from the build equals the committed file, in the required order; every digest, case and inventory fixture holds"
}

case ${1:-} in
  --stage)
    [ -n "${TMPDIR:-}" ] && [ -d "$TMPDIR" ] || fail "functions.sh --stage needs TMPDIR, an existing directory"
    stage || exit 1
    ;;
  "")
    TMPDIR="$PWD/.tmp"
    export TMPDIR
    rm -rf "$TMPDIR" || fail "cannot clear proofs/.tmp"
    mkdir -p "$TMPDIR" || fail "cannot create proofs/.tmp"
    trap 'rm -rf "$TMPDIR"' EXIT
    if ! (cd heald && lake build) >"$TMPDIR/functions-build.log" 2>&1; then
      cat "$TMPDIR/functions-build.log" >&2
      fail "lake build failed in proofs/heald"
    fi
    [ -f heald/.lake/build/lib/lean/Heald.olean ] || fail "proofs/heald/.lake/build/lib/lean/Heald.olean does not exist after lake build"
    stage || fail "proofs/heald"
    echo "proofs: functions done in $(( $(date +%s) - started )) seconds"
    ;;
  *) fail "usage: sh proofs/functions.sh [--stage]" ;;
esac
