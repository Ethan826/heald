#!/usr/bin/env bash
# Plant one fault, then run the gate. The stored parse of Laws.lean is deleted first, and check.sh writes a new one on the first run and
# fails, as its comment says. The second run counts.
set -uo pipefail
python3 faults/plant.py "$1"; S=test/docs/fixtures/boundary/parsed/Theorems_Laws.json; rm "$S"
for i in 1 2; do
  bun run proofs > "run$i.out" 2>&1; x=$?; echo "=== $1 run $i: exit $x"
  grep -nE 'proofs: FAIL|not approved|no owner|unowned' "run$i.out" | grep -vE 'FAIL: (the examples stage|examples: )' | cut -c1-600 | head -14; tail -2 "run$i.out"
  [ -f "$S" ] && echo "stored parse: present" || echo "stored parse: MISSING"
done
echo "=== RESULT $1: exit $x"
