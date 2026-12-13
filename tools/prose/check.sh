#!/bin/sh
# Prose gate: runs tell_lint.py over every Markdown file the repository
# tracks or has not yet ignored, and fails on any blocking finding.
#
# Not checked: the fixtures under tools/prose-fixtures/, and vendored copies
# (.claude/skills/, tools/lint-check/), which their own repository gates. With arguments, it checks
# exactly those files instead.
#
# Before the real run it proves the linter still bites: the must-fail
# fixture has to fail and the clean fixture has to pass, so a broken or
# emptied rule file cannot turn the gate green (skill gate-integrity).
set -eu
cd "$(dirname "$0")/../.."
lint="python3 tools/prose/tell_lint.py"

if $lint tools/prose-fixtures/must-fail.md >/dev/null 2>&1; then
  echo "prose: FAIL: the must-fail fixture passed; the linter no longer bites" >&2
  exit 2
fi
if ! $lint tools/prose-fixtures/clean.md >/dev/null 2>&1; then
  echo "prose: FAIL: the clean fixture failed" >&2
  exit 2
fi

if [ "$#" -gt 0 ]; then
  files=$(printf '%s\n' "$@")
else
  files=$(git ls-files --cached --others --exclude-standard -- '*.md' \
    ':!tools/prose-fixtures/**' ':!node_modules/**' \
    ':!.claude/skills/**' ':!tools/lint-check/**' | sort -u)
fi

if [ -z "$files" ]; then
  echo "prose: no Markdown files found; refusing to pass on an empty list" >&2
  exit 2
fi

status=0
count=0
for file in $files; do
  count=$((count + 1))
  keep="tools/prose/keep/$(printf '%s' "$file" | tr / _).json"
  if [ -f "$keep" ]; then
    $lint --keep "$keep" "$file" || status=1
  else
    $lint "$file" || status=1
  fi
done
echo "prose: checked $count file(s)"
exit "$status"
