#!/bin/sh
# Lint-rule gate (skill gate-integrity). Lints the fixtures vendored from
# the skills repository's checks/effect-v4-lint, with the reference config
# vendored beside them, and requires every report expected.json lists:
# each must-fail fixture reports its rules, each clean control reports
# nothing, each inline directive is reported as having no effect, and no
# fixture fails to parse. It also requires the config's list of Effect
# modules to equal the namespaces the installed effect package exports.
#
# Blind spot: the fixtures use the skills repository's example layer table
# and vocabularies, not heald's. heald's own parameters in eslint.config.js
# get their own fixtures once the design sets the layer table.
set -eu
cd "$(dirname "$0")/../.."
here=tools/lint-check
bun "$here/modules.ts" "$here/bundle/eslint.rules.js" node_modules
summary=$(bun "$here/lint.ts" "$here/fixtures" "$here/expected.json")
echo "lint rules: OK ($summary)"
