#!/bin/sh
# Setup-failure gate (skill gate-integrity, "Scripts that delete
# directories"). Each script below deletes a directory. Each case makes the
# script's own setup fail and requires it to delete nothing outside its own
# directory.
#
# `rm` is a stand-in that records each path and deletes nothing. Every case
# runs in a victim directory with a .tmp and a .lake/build of its own, and
# compares the whole list of recorded paths with the expected one. The case
# list must name every script that tools/, proofs/ and the vendored scripts
# heald runs delete with, so a new one fails until it has a case.
#
# Blind spot: a deletion by any means but `rm` on PATH, such as rmSync in
# tools/tsdoc/cases.ts, is not recorded. For that script the case requires
# the setup failure to stop it.
set -eu
here=$(dirname "$0") || exit 1
CDPATH='' cd -- "$here/../.." || exit 1
repo=$(pwd -P)
[ -f tools/setup-failures/check.sh ] || exit 1
made=$(mktemp -d "${TMPDIR:-/tmp}/heald-setup.XXXXXX") || exit 1
made=$(CDPATH='' cd -- "$made" && pwd -P) || exit 1
trap '/bin/rm -rf "${made:?}"' EXIT
victim="$made/victim"
mkdir -p "$victim/.tmp" "$victim/.lake/build" "$made/temp" \
  "$made/rm" "$made/mktemp" "$made/dirname" "$made/other/proofs/.tmp"
cat > "$made/rm/rm" <<'SH'
#!/bin/sh
for path; do
  case $path in
    -*) ;;
    /*) printf '%s\n' "$path" ;;
    *) printf '%s\n' "$PWD/$path" ;;
  esac
done >> "$RECORD"
SH
for tool in mktemp dirname; do
  printf '#!/bin/sh\necho "%s: forced failure" >&2\nexit 1\n' "$tool" \
    > "$made/$tool/$tool"
done
chmod +x "$made/rm/rm" "$made/mktemp/mktemp" "$made/dirname/dirname"
RECORD="$made/record"
export RECORD
status=0
cases=0

# try <label> <failing tool or -> <expected paths> <command...>
# A path under the script's own temporary directory is recorded as TEMP.
try() {
  label=$1 tool=$2 want=$3
  shift 3
  cases=$((cases + 1))
  : > "$RECORD"
  path="$made/rm:$PATH"
  [ "$tool" = - ] || path="$made/rm:$made/$tool:$PATH"
  code=0
  (cd "$victim" && TMPDIR="$made/temp" PATH="$path" "$@") \
    > "$made/out" 2>&1 || code=$?
  got=$(sed "s#^$made/temp/.*#TEMP#; s#^$made/#OUTSIDE/#" "$RECORD" | sort -u)
  if [ "$code" -eq 0 ] || [ "$got" != "$want" ]; then
    echo "setup failures: FAIL: $label: exit $code, deletes [$got]," \
      "expected a failure that deletes [$want]" >&2
    tail -n 3 "$made/out" >&2
    status=1
  fi
}

skills="$repo/.claude/skills"
axioms="$skills/proof-dossier/check-axioms.sh"
baseline="$skills/agent-baseline/scripts/baseline.sh"

# The stand-in must bite: a script with the unsafe pattern is recorded.
# The dollar signs belong to the script that this line writes.
# shellcheck disable=SC2016
printf '%s\n' '#!/bin/sh' 'cd "$(mktemp -d)"' 'rm -rf "$PWD"' 'exit 1' \
  > "$made/unsafe.sh"
try "the unsafe control" mktemp OUTSIDE/victim sh "$made/unsafe.sh"

try "proofs/check.sh, dirname" dirname "" sh "$repo/proofs/check.sh"
try "proofs/functions.sh, dirname" dirname "" sh "$repo/proofs/functions.sh"
try "proofs/differential.sh, mktemp" mktemp "" sh "$repo/proofs/differential.sh"
try "tools/recursion/check.sh, mktemp" mktemp "" \
  sh "$repo/tools/recursion/check.sh"
try "tools/tsdoc/cases.ts, no temporary directory" - "" \
  env TMPDIR="$made/absent" bun "$repo/tools/tsdoc/cases.ts" \
  "$repo/tools/tsdoc/tsdoc-gate.ts" "$repo/tools/tsdoc/fixtures"
try "baseline.sh, mktemp" mktemp "" bash "$baseline" check "$repo/AGENTS.md"
try "check-axioms.sh, mktemp" mktemp "" \
  bash "$axioms" Heald Heald/Axioms.lean report theorems
try "check-axioms.sh, wrong directory" - TEMP \
  bash "$axioms" Heald Heald/Axioms.lean report theorems
try "tools/setup-failures/check.sh, mktemp" mktemp "" \
  sh "$repo/tools/setup-failures/check.sh"

# With CDPATH set, a relative cd could land in another project's proofs/.
# The copies are cut after their setup, so that no case starts the gate.
mkdir -p "$made/copy/proofs/heald"
: > "$made/copy/proofs/heald/.keep"
for name in check functions; do
  cases=$((cases + 1))
  cp "$repo/proofs/$name.sh" "$made/copy/proofs/$name.sh"
done
: > "$RECORD"
for name in check functions; do
  (cd "$made/copy" && CDPATH="$made/other" TMPDIR="$made/temp" \
    PATH="$made/rm:$PATH" sh "proofs/$name.sh") > "$made/out" 2>&1 || :
done
if grep -q "^$made/other/" "$RECORD" \
  || ! grep -q "^$made/copy/proofs/.tmp$" "$RECORD"; then
  echo "setup failures: FAIL: CDPATH moved a deletion:" >&2
  sort -u "$RECORD" >&2
  status=1
fi

expected=".claude/skills/agent-baseline/scripts/baseline.sh
.claude/skills/proof-dossier/check-axioms.sh
proofs/check.sh
proofs/differential.sh
proofs/functions.sh
tools/recursion/check.sh
tools/setup-failures/check.sh
tools/tsdoc/cases.ts"
found=$(git ls-files --cached --others --exclude-standard -- \
  tools proofs test docs "$baseline" "$axioms" \
  | while read -r file; do
    case $file in (*.md | *.patch) continue ;; esac
    if grep -qE 'rm -[a-z]*r|rmSync|rmdir|rmtree' "$file"; then echo "$file"; fi
  done | sort)
if [ "$found" != "$expected" ]; then
  echo "setup failures: FAIL: scripts that delete a directory changed:" >&2
  printf '%s\n' "$found" >&2
  status=1
fi
[ "$status" -eq 0 ] || exit 1
echo "setup failures: OK ($cases cases, 8 scripts)"
