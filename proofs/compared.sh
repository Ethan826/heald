#!/bin/sh
# Whether a tool's comparison with the search ran (task T02g, ruling C2;
# review mxqen3iy-asz9hj F1, owner ruling R18).
#
#   sh proofs/compared.sh <tool> <log>
#
# <tool> is identity, functions or controls, the label its tool passes to
# HealdFunctions.Modules.check. The script exits 0 when a line of <log>
# begins with `modules: OK: <tool>: `, the line that check prints when the
# tool's judged value equals the search, and 1 when none does or <log>
# cannot be read. Another tool's line does not count. It prints nothing on
# either verdict; each stage names the failure and shows the log its own
# way. On a wrong use it prints why and exits 2.
set -u

[ $# = 2 ] || { echo "proofs: FAIL: usage: sh proofs/compared.sh <tool> <log>" >&2; exit 2; }
case $1 in
  identity | functions | controls) ;;
  *) echo "proofs: FAIL: compared.sh: $1 is not identity, functions or controls" >&2; exit 2 ;;
esac

grep -q "^modules: OK: $1: " "$2" 2>/dev/null || exit 1
