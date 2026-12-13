#!/bin/sh
# TSDoc gate (skill readable-functional-code): every exported declaration
# in src/ carries TSDoc. The gate and its cases are vendored from the
# skills repository and run beside their own pinned TypeScript 7.0.2
# (tools/tsdoc/package.json), because the lint toolchain stays on 6.0.3.
#
# First it runs the gate's own cases, which require the clean fixtures to
# pass with an exact count and the dirty and unparseable ones to fail, so a
# broken gate cannot pass (skill gate-integrity). Then it scans src/.
#
# Bootstrap exception, to be removed by the first tranche that adds
# src/: while src/ does not exist, the scan is skipped and says so. Once
# src/ exists the scan fails unless it finds at least one export.
set -eu
cd "$(dirname "$0")"
[ -d node_modules/typescript ] || {
  echo "tsdoc: FAIL: run bun install --cwd tools/tsdoc --frozen-lockfile" >&2
  exit 2
}
installed=$(python3 -c "import json; print(json.load(open(\"node_modules/typescript/package.json\"))[\"version\"])")
pinned=$(python3 -c "import json; print(json.load(open(\"package.json\"))[\"devDependencies\"][\"typescript\"])")
[ "$installed" = "$pinned" ] || {
  echo "tsdoc: FAIL: installed typescript $installed, pinned $pinned" >&2
  exit 2
}
summary=$(bun cases.ts "$PWD/tsdoc-gate.ts" "$PWD/fixtures")
echo "tsdoc: gate cases OK ($summary)"
cd ../..
if [ -d src ]; then
  bun tools/tsdoc/tsdoc-gate.ts --min 1 src
else
  echo "tsdoc: SKIP src/: it does not exist yet (bootstrap exception)"
fi
