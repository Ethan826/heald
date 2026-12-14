#!/usr/bin/env bash
# Proof gate for a Lean 4 project. Run it from the project root.
#
# Usage: check-axioms.sh <source-dir> <axioms-file> <committed-report> <theorem-list>
# Example: check-axioms.sh Resolver Resolver/Axioms.lean axioms-report.txt theorems.txt
#
# <theorem-list> holds one fully qualified theorem name per line; blank
# lines and lines starting with # are ignored. It must name exactly the
# theorems written in <source-dir>, which the gate reads back from the
# built environment, so a theorem left out of both the list and the
# report still fails. <source-dir> is relative to the project root, and
# its modules are <source-dir>.lean (if present) and every .lean file
# under it. The gate refuses symbolic links: it fails, before it deletes
# or searches anything, if .lake in the project root is one or if any
# exists under the project root outside .lake/. Exits 0 only if every
# check passes, 1 if a check fails and 2 on bad usage.
#
# The inventory step uses Lean's metaprogramming API (checked on Lean
# 4.35.0); a toolchain that changes it fails the gate rather than
# passing it.

set -euo pipefail

if [ $# -ne 4 ]; then
  echo "Usage: $0 <source-dir> <axioms-file> <committed-report> <theorem-list>" >&2
  exit 2
fi
SRC=${1%/} AXIOMS=$2 REPORT=$3 THEOREMS=$4
case $SRC in
  /* | ../* | . | '') echo "source dir must be a path below the project root" >&2; exit 2 ;;
esac
WORK=$(mktemp -d "${TMPDIR:-/tmp}/check-axioms.XXXXXX")
trap 'rm -rf "$WORK"' EXIT

fail() { echo "FAIL: $*" >&2; exit 1; }

# grep exits 0 on a match, 1 on none and 2 on an error. errexit cannot
# enforce "must not match", so each status is handled here.
must_not_match() {
  local what=$1 status=0
  shift
  grep "$@" || status=$?
  case $status in
    0) fail "$what" ;;
    1) ;;
    *) fail "grep could not run ($what)" ;;
  esac
}

# Symbolic links are outside the gate's input domain, so it refuses them
# before it deletes or searches anything: a symlinked .lake would make the
# clean below delete whatever build it points to (a dependency's, say), and
# the source search does not follow a symlinked source.
[ ! -L .lake ] ||
  fail ".lake in the project root is a symbolic link; the gate refuses symbolic links and removed nothing"
find . -path ./.lake -prune -o -type l -print > "$WORK/links" ||
  fail "could not list the symbolic links under the project root"
if [ -s "$WORK/links" ]; then
  fail "symbolic link under the project root: $(head -n 1 "$WORK/links"); the gate refuses symbolic links and removed nothing"
fi

[ -d "$SRC" ] || fail "source directory $SRC not found"
# Module names: <source-dir>.lean, then every .lean file under it.
MODULES=$(
  { if [ -f "$SRC.lean" ]; then echo "$SRC.lean"; fi
    find "$SRC" -name '*.lean' | LC_ALL=C sort; } |
    sed -e 's/\.lean$//' -e 's#/#.#g'
)
[ -n "$MODULES" ] || fail "no .lean files under $SRC"

# 1. Rebuild the project's own modules from scratch: the default targets,
# then every module under <source-dir> by name, since the default targets
# can leave out a file nothing imports. Only the root package's build
# directory, .lake/build, is removed; every dependency's build is kept (a
# bare `lake clean` deletes them all, so a project that requires Mathlib
# would rebuild it on every run). A root lakefile that mentions buildDir
# at all, even to set the default, fails the gate and nothing is removed,
# since the script cannot tell the build directory without guessing.
LAKEFILE_FOUND=0
for LAKEFILE in lakefile.toml lakefile.lean; do
  [ -f "$LAKEFILE" ] || continue
  LAKEFILE_FOUND=1
  must_not_match "$LAKEFILE mentions buildDir; the gate removes only .lake/build, so it removed nothing" \
    -q -e buildDir "$LAKEFILE"
done
[ "$LAKEFILE_FOUND" = 1 ] || fail "no lakefile.toml or lakefile.lean in the project root"
rm -rf .lake/build || fail "could not remove .lake/build"
MODULE_ARGS=()
while IFS= read -r module; do MODULE_ARGS+=("$module"); done <<< "$MODULES"
if ! { lake build && lake build "${MODULE_ARGS[@]}"; } > "$WORK/build.log" 2>&1; then
  tail -n 40 "$WORK/build.log" >&2
  fail "lake build failed"
fi

# 2. No placeholder in the project's own sources: every .lean file under
# the project root outside .lake/, not only the modules under <source-dir>,
# since `lake build` also builds the root package's other default targets.
# The scan also matches comments and files nothing builds, which errs on
# the safe side. The build log is not scanned: it holds the dependencies'
# warnings too, including ones replayed from cache, about declarations no
# reported theorem uses.
# One recursive grep, with no list of paths, so no number of sources can
# overflow an argument list. The symlink refusal above runs first, so -r
# meets no link to skip. --exclude-dir=.lake skips every directory named
# .lake at any depth: no project source may live under one. A sorry or
# admit in a comment or a string also fails the gate: it fails closed.
STATUS=0
grep -rnwE 'sorry|admit' --include='*.lean' --exclude-dir=.lake . || STATUS=$?
case $STATUS in
  0) fail "sorry or admit in the sources" ;;
  1) ;;
  *) fail "grep could not search the sources (exit $STATUS)" ;;
esac

# 3. Regenerate the axioms report. A placeholder anywhere it reaches, a
# dependency's included, shows up there as sorryAx, which fails the gate
# whatever the committed report says.
if ! lake env lean "$AXIOMS" > "$WORK/axioms.new" 2>&1; then
  cat "$WORK/axioms.new" >&2
  fail "lake env lean $AXIOMS failed"
fi
must_not_match "sorryAx in the regenerated axioms report" -nF sorryAx "$WORK/axioms.new"

# 4. The theorem list names exactly the theorems written in the sources,
# read from the built environment. A theorem counts if it has source
# declaration ranges and is not private, which leaves out generated
# lemmas (eq_1, injEq, sizeOf_spec). A private theorem cannot be named
# in the axioms file; the placeholder checks above still cover it.
[ -f "$THEOREMS" ] || fail "theorem list $THEOREMS not found"
{
  echo "import Lean"
  echo "$MODULES" | sed 's/^/import /'
  echo 'open Lean in'
  echo '#eval show CoreM Unit from do'
  echo '  let env ← getEnv'
  echo "  let mods : Array Name := #[$(echo "$MODULES" | sed 's/^/`/' | paste -sd, -)]"
  echo '  for (n, ci) in env.constants.map₁.toList do'
  echo '    if let .thmInfo _ := ci then'
  echo '      if let some idx := env.getModuleIdxFor? n then'
  echo '        if mods.contains env.header.moduleNames[idx.toNat]! && !isPrivateName n then'
  echo '          if (← findDeclarationRanges? n).isSome then'
  echo '            IO.println n'
} > "$WORK/Inventory.lean"
if ! lake env lean "$WORK/Inventory.lean" > "$WORK/inventory.raw" 2>&1; then
  cat "$WORK/inventory.raw" >&2
  fail "could not read the theorem inventory from the built project"
fi
LC_ALL=C sort -u "$WORK/inventory.raw" > "$WORK/inventory.txt"
STATUS=0
grep -v -e '^[[:space:]]*$' -e '^#' "$THEOREMS" > "$WORK/listed.raw" || STATUS=$?
[ "$STATUS" -le 1 ] || fail "grep could not read $THEOREMS"
LC_ALL=C sort -u "$WORK/listed.raw" > "$WORK/listed.txt"
[ -s "$WORK/inventory.txt" ] || fail "no theorems found under $SRC"
UNLISTED=$(LC_ALL=C comm -23 "$WORK/inventory.txt" "$WORK/listed.txt")
[ -z "$UNLISTED" ] || fail "theorems in $SRC missing from $THEOREMS: $(echo $UNLISTED)"
UNKNOWN=$(LC_ALL=C comm -13 "$WORK/inventory.txt" "$WORK/listed.txt")
[ -z "$UNKNOWN" ] || fail "theorems in $THEOREMS not found in $SRC: $(echo $UNKNOWN)"

# 5. Every listed theorem is in the report.
COUNT=0
while IFS= read -r name || [ -n "$name" ]; do
  case $name in '' | '#'*) continue ;; esac
  COUNT=$((COUNT + 1))
  awk -v p="'$name' " 'index($0, p) == 1 && /depends? on (any )?axioms/ { found = 1 }
    END { exit !found }' "$WORK/axioms.new" ||
    fail "theorem $name is missing from the axioms report"
done < "$THEOREMS"
[ "$COUNT" -gt 0 ] || fail "theorem list $THEOREMS names no theorems"

# 6. The regenerated report matches the committed one.
STATUS=0
diff -u "$REPORT" "$WORK/axioms.new" || STATUS=$?
case $STATUS in
  0) ;;
  1) fail "axioms report differs from $REPORT" ;;
  *) fail "diff could not compare against $REPORT" ;;
esac

echo "OK: own modules rebuilt, no placeholders, $COUNT theorems in an unchanged axioms report without sorryAx"
