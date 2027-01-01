#!/usr/bin/env bash
# Build heald's Lean modules and replay them with the toolchain's leanchecker. With a fault, the replay has to fail.
set -uo pipefail
[ "$1" = real ] || python3 faults/plant.py "$1"
cd proofs/heald; lake build Heald > build.out 2>&1; echo "=== $1 build: exit $?"; grep -n "sorry" build.out | head -3
M=$(cd .lake/build/lib/lean && find . -name '*.olean' | sed 's#^\./##; s/\.olean$//; s#/#.#g' | sort | tr '\n' ' '); echo "modules: $M"
/usr/bin/time -v lake env leanchecker $M > check.out 2> check.err; x=$?
echo "=== $1 leanchecker: exit $x"; head -8 check.out | cut -c1-400; grep -vE '^\s' check.err | head -8 | cut -c1-400; grep -E 'Maximum resident|Elapsed' check.err
exit 0
