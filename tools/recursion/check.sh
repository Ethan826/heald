#!/bin/sh
# Recursion audit (skill effect-v4, lint/README.md, "Local callable cycles").
# Runs the vendored, uncached audit on src/ with an empty list of approvals:
# the owner allows no approval records (docs/backlog.md, "Skills v4.0.0").
# The list is written to a fresh directory outside the repository, as the
# audit requires. A control then plants one recursive function in a copy of
# src/ and requires the audit to refuse exactly that.
#
# Blind spot: the audit sees cycles among functions of one module. A cycle
# through two modules, or through a function stored or passed as a value,
# is left to review.
set -eu
cd "$(dirname "$0")/../.."
repo=$(pwd -P)
# mktemp runs on its own line, so that a failure stops the script. Inside
# cd "$(...)" a failure leaves an empty path, cd stays in the repository, and
# the cleanup would delete it.
made=$(mktemp -d "${TMPDIR:-/tmp}/heald-recursion.XXXXXX")
trap 'rm -rf "${made:?}"' EXIT
work=$(cd "$made" && pwd -P)
case "$work" in
  "$repo" | "$repo"/*)
    echo "recursion audit: FAIL: the work directory is inside the repository" >&2
    exit 2 ;;
esac
printf '%s\n' '{"schemaVersion":1,"boundedRecursions":[]}' > "$work/approved.json"

audit() {
  (cd "$1" && bun .claude/skills/effect-v4/lint/recursion.audit.js \
    --root . --source-root src --approvals "$work/approved.json" \
    --min-files 21 --expect-file src/features/lower.ts \
    --expect-file src/format/balanced.ts \
    --expect-file src/format/sortedSearch.ts)
}

planted="$work/planted"
mkdir -p "$planted/.claude/skills/effect-v4"
cp -R "$repo/src" "$repo/eslint.config.js" "$repo/eslint.layers.json" \
  "$repo/tsconfig.json" "$repo/package.json" "$planted/"
cp -R "$repo/.claude/skills/effect-v4/lint" "$planted/.claude/skills/effect-v4/"
ln -s "$repo/node_modules" "$planted/node_modules"
cat >> "$planted/src/format/sortedSearch.ts" <<'TS'

/** Planted by tools/recursion/check.sh. */
export const planted = (n: number): number => n === 0 ? 0 : planted(n - 1)
TS

audit "$planted" > "$work/planted.report" 2>&1 &
control=$!
if ! audit "$repo" > "$work/report" 2>&1; then
  echo "recursion audit: FAIL"
  cat "$work/report"
  exit 1
fi
status=0
wait "$control" || status=$?
if [ "$status" -ne 1 ] || ! grep -q '"category":"unapproved-scc"' "$work/planted.report"; then
  echo "recursion audit: FAIL: the planted recursion was not refused (exit $status)"
  tail -c 2000 "$work/planted.report"
  exit 1
fi
echo "recursion audit: OK (src/ has no recursion; the planted one is refused)"
