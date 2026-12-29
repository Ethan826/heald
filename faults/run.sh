#!/bin/bash
# Pass only if the command fails and the reporter prints exactly the expected lines.
set -uo pipefail
want=$1; shift
"$@" > run.log 2>&1; code=$?
sed $'s/\x1b\\[[0-9;]*m//g' run.log | grep -E '^(did not run|not in the test list|no test list|missing|unexpected|unassigned|overlap)' \
  | grep -v 'test/suite-fixtures/' | LC_ALL=C sort > got.txt
LC_ALL=C sort "$want" > want.txt
grep -E '^ +(Tests|Test Files|Duration) |^ FAIL ' <(sed $'s/\x1b\\[[0-9;]*m//g' run.log)
echo "exit $code"; diff want.txt got.txt && [ "$code" -ne 0 ] && echo "CAUGHT with exactly the expected lines"
