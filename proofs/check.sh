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
# Then it runs the gate on heald's own proof project, proofs/heald, with
# the layout proof-dossier describes: Heald/ (sources), Heald/Axioms.lean,
# axioms-report.txt and theorems.txt.
#
# Bootstrap exception, to be removed by the tranche that writes the first
# approved statements: while proofs/heald has no root module Heald.lean,
# that step is skipped and says so. (The coordinator commits the staged
# project files, lakefile.toml, lean-toolchain and lake-manifest.json,
# before T02 writes any source, so the directory alone is not the sign.)
set -u
cd "$(dirname "$0")"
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

if [ -f heald/Heald.lean ]; then
  (cd heald && bash "$gate" Heald Heald/Axioms.lean axioms-report.txt theorems.txt) || fail "heald's proofs"
else
  echo "proofs: SKIP proofs/heald: it has no Heald.lean yet (bootstrap exception)"
fi
