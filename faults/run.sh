#!/usr/bin/env bash
# Plant one fault, then run the gate. Between runs, take over the stored copies that an honest change would also update. The last run counts.
set -uo pipefail
python3 faults/plant.py "$1"; G=proofs/heald/dossier/generated.txt
for i in 1 2 3; do
  bun run proofs > "run$i.out" 2>&1; x=$?; echo "=== $1 run $i: exit $x"; grep -nE 'FAIL|differs|not approved|no owner|unowned' "run$i.out" | grep -vE 'FAIL: (the examples stage|examples: )' | cut -c1-500 | head -14; tail -2 "run$i.out"
  [ $x = 0 ] && break
  n=$(find proofs/.tmp -name 'boundary-Theorems_Laws.json' | head -1); echo "parse: ${n:-none}"
  [ -n "$n" ] && cp "$n" test/docs/fixtures/boundary/parsed/Theorems_Laws.json
  git status --short | head
done
echo "=== RESULT $1: exit $x"
grep -nE "_private|Laws" "run$i.out" | tail -5 | cut -c1-300
